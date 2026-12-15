/** Generates a concept-simulator spec for every concept section and writes it into
 *  Topic.richContent.conceptSections[].simulator — a ONE-TIME batch run.
 *
 *  Usage:
 *    npx tsx scripts/generate-simulators.mts [--force] [--limit N] [--workers N] [--wait]
 *                                            [--certification cma] [--topic "topic-slug"]
 *
 *  - Skips concepts whose existing simulator already validates (idempotent; --force re-generates).
 *  - Writes each spec to the DB as soon as it validates, so an interrupted run resumes cleanly.
 *  - Formula concepts get "formula" specs (sliders + computed outputs + sweep chart); conceptual
 *    concepts get "scenario" specs (toggles + outcome comparison) — the model decides per concept.
 *
 *  Providers (first match wins; all via .env.local):
 *    1. Any OpenAI-compatible endpoint:  SIM_API_KEY + SIM_API_BASE (+ SIM_MODEL), e.g. Groq:
 *       SIM_API_BASE="https://api.groq.com/openai/v1", SIM_MODEL="llama-3.3-70b-versatile"
 *    2. OpenRouter:                      OPENROUTER_API_KEY (+ SIMULATOR_MODEL)
 *    3. Anthropic:                       ANTHROPIC_API_KEY
 *  `--wait` polls .env.local instead of failing fast (useful when the key lands mid-monitoring).
 */
import { readFileSync } from "node:fs";
import AnthropicSdk from "@anthropic-ai/sdk";

// Load .env.local before Prisma/Anthropic are imported.
const envText = readFileSync(".env.local", "utf8");
for (const line of envText.split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { simulatorSpecSchema, parseSimulatorSpec } = await import("../lib/simulation/spec");
const { PrismaClient } = await import("@prisma/client");

const prisma = new PrismaClient();

// ---- CLI ----------------------------------------------------------------------------------------------
const args = process.argv.slice(2);
const hasFlag = (name: string) => args.includes(`--${name}`);
const option = (name: string): string | undefined => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 && index + 1 < args.length ? args[index + 1] : undefined;
};
const FORCE = hasFlag("force");
const LIMIT = Number(option("limit") ?? Infinity);
const WORKERS = Math.max(1, Number(option("workers") ?? 4));
const CERT_FILTER = option("certification");
const TOPIC_FILTER = option("topic");
const WAIT_FOR_KEY = hasFlag("wait");
const CLI_MODEL = option("model");

// ---- prompt -------------------------------------------------------------------------------------------
const SYSTEM = `You author interactive concept simulators for an accounting certification academy (CPA/CMA style).
You return ONLY minified JSON — no prose, no markdown fences.

JSON shape:
{"kind":"formula"|"scenario",
 "title":string?, "caption":string?, "insight":string?,
 "params":[{"name":identifier,"label":string,"min":number,"max":number,"step":number,"default":number,"unit":string?,"description":string?}] (MAX 6 params total),
 "outputs":[{"name":identifier,"label":string,"formula":string,"precision":0..4?,"emphasis":bool?}] (MAX 3, REQUIRED for kind "formula"),
 "scenarios":[{"label":string,"description":string,"changes":[{"name":identifier,"value":number}]}] (1..5, REQUIRED for kind "scenario"),
 "chart":{"sweep":paramName,"series":[outputName,1..3],"xAxisLabel":string?,"yAxisLabel":string?} (optional)}

Rules:
- ALL formulas use ONLY param names from "params"; arithmetic + - * / % ^, parentheses, functions min/max/abs/round/floor/ceil/sqrt/pow. No other variables; no currency formatting inside formulas.
- Param ranges must be realistic for the exam context (units like $, %, units, days, years). The default must sit inside [min,max]; step small enough to feel continuous.
- kind "formula": the concept has a computable relationship (ratios, break-even, depreciation, costing, rollforwards). 2-4 params, 1-3 outputs, and a chart sweeping the most interesting param when the relationship is continuous (omit the chart for step/threshold relationships).
- kind "scenario": the concept is conceptual or threshold-based (recognition criteria, controls, conservatism). 1-3 params representing the decision drivers, 3-5 scenarios with the BASE case FIRST, and outputs wherever a comparable number is meaningful. A chart is welcome when the scenarios share outputs (each scenario then reads as an output comparison).
- Every number must compute cleanly across the whole param range (no division by zero reachable).
- Names must match exactly (case-sensitive identifiers): output formulas reference params, chart series reference outputs, scenario changes reference params.
- Keep labels/units/descriptions in the language of the source content (English).`;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

type CallModel = (messages: ChatMessage[]) => Promise<string>;
let callModel: CallModel;

/** ---- provider resolution (generic OpenAI-compatible > OpenRouter > Anthropic) ---- */
const OPENAI_COMPATIBLE = "/chat/completions";

/** Waits for any usable key to appear in .env.local (polls every 20 s). */
async function waitForAnyKey(maxHours = 12): Promise<boolean> {
  const done = () =>
    (process.env.SIM_API_KEY && process.env.SIM_API_BASE) ||
    (process.env.OPENROUTER_API_KEY?.startsWith("sk-or-") && process.env.OPENROUTER_API_KEY.length > 30) ||
    (process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.startsWith("sk-ant-test") && process.env.ANTHROPIC_API_KEY.length > 30);
  if (done()) return true;
  const deadline = Date.now() + maxHours * 3_600_000;
  console.log("Waiting for a usable model key in .env.local (polling every 20s, giving up in 12h)...");
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20_000));
    const text = readFileSync(".env.local", "utf8");
    for (const name of ["SIM_API_KEY", "SIM_API_BASE", "SIM_MODEL", "OPENROUTER_API_KEY", "ANTHROPIC_API_KEY"]) {
      const line = text.split(/\r?\n/).find((entry) => entry.startsWith(name));
      const value = line?.replace(new RegExp(`^${name}\\s*=\\s*"?|"?$`, "g"), "").trim();
      if (value && process.env[name] === undefined) process.env[name] = value;
    }
    if (done()) {
      console.log("Valid key detected — starting.");
      return true;
    }
  }
  console.error("Timed out waiting for a usable model key.");
  return false;
}

async function resolveProvider(): Promise<CallModel> {
  const goodAnthropic =
    process.env.ANTHROPIC_API_KEY &&
    !process.env.ANTHROPIC_API_KEY.startsWith("sk-ant-test") &&
    process.env.ANTHROPIC_API_KEY.length > 30;
  const goodOpenRouter = process.env.OPENROUTER_API_KEY?.startsWith("sk-or-") && process.env.OPENROUTER_API_KEY.length > 30;
  const generic = process.env.SIM_API_KEY && process.env.SIM_API_BASE;

  if (!generic && !goodOpenRouter && !goodAnthropic) {
    if (!WAIT_FOR_KEY) {
      console.error("No usable model key — set SIM_API_KEY + SIM_API_BASE (+ SIM_MODEL) in .env.local, or OPENROUTER_API_KEY, or a real ANTHROPIC_API_KEY. Pass --wait to poll for it.");
      process.exit(1);
    }
    if (!(await waitForAnyKey())) process.exit(1);
  }
  const nowGeneric = process.env.SIM_API_KEY && process.env.SIM_API_BASE;
  const nowOpenRouter = process.env.OPENROUTER_API_KEY?.startsWith("sk-or-") && process.env.OPENROUTER_API_KEY.length > 30;

  if (nowGeneric) {
    const base = String(process.env.SIM_API_BASE).replace(/\/$/, "");
    const apiKey = String(process.env.SIM_API_KEY);
    const model = CLI_MODEL ?? process.env.SIM_MODEL;
    if (!model) {
      console.error("Generic provider needs a model id: set SIM_MODEL in .env.local or pass --model <id>.");
      process.exit(1);
    }
    console.log(`Provider: OpenAI-compatible | endpoint: ${base} | model: ${model}`);
    return openAiCompatibleCall(base, apiKey, model);
  }

  if (nowOpenRouter) {
    const model = CLI_MODEL ?? process.env.SIMULATOR_MODEL;
    if (!model) {
      console.error("OpenRouter needs a model id: set SIMULATOR_MODEL in .env.local or pass --model <id>.");
      process.exit(1);
    }
    console.log(`Provider: OpenRouter | model: ${model}`);
    return openAiCompatibleCall("https://openrouter.ai/api/v1", String(process.env.OPENROUTER_API_KEY), model);
  }

  // lib/anthropic captures the key at construction, so import it only after the key exists.
  const { anthropic, AI_MODELS } = await import("../lib/anthropic");
  const model = CLI_MODEL ?? AI_MODELS.chat;
  console.log(`Provider: Anthropic | model: ${model}`);
  return async (messages) => {
    const response = await anthropic.messages.create(
      { model, max_tokens: 1600, temperature: 0.3, system: SYSTEM, messages },
      { timeout: 120_000 },
    );
    return response.content
      .filter((block): block is AnthropicSdk.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");
  };
}

function openAiCompatibleCall(base: string, apiKey: string, model: string): CallModel {
  const isOpenRouter = base.includes("openrouter.ai");
  return async (messages) => {
    const response = await fetch(`${base}${OPENAI_COMPATIBLE}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        // Reasoning models (e.g. nemotron-ultra) spend completion tokens on hidden reasoning
        // before emitting JSON; too small a cap yields empty/truncated content.
        max_tokens: 8_000,
        temperature: 0.3,
        messages: [{ role: "system", content: SYSTEM }, ...messages],
        ...(isOpenRouter ? { reasoning: { effort: "low" } } : {}),
      }),
      signal: AbortSignal.timeout(180_000),
    });
    if (!response.ok) {
      let detail = "";
      try {
        const body = (await response.json()) as { error?: { message?: string } | string };
        detail = typeof body.error === "string" ? body.error : body.error?.message ?? JSON.stringify(body).slice(0, 200);
      } catch {
        // body wasn't JSON
      }
      const error = new Error(`Model request failed (${response.status})${detail ? `: ${detail}` : ""}`) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? "";
  };
}

callModel = await resolveProvider();

interface ConceptJob {
  topicId: string;
  topicTitle: string;
  certification: string;
  conceptIndex: number;
  conceptLabel: string;
  context: string;
}

function extractJson(text: string): unknown {
  const stripped = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("no JSON object in response");
  return JSON.parse(stripped.slice(start, end + 1));
}

function buildContext(topicTitle: string, section: Record<string, unknown>): string {
  const parts = Array.isArray(section.parts) ? (section.parts as Record<string, unknown>[]) : [];
  const prose = parts
    .map((part) => String(part.text ?? "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 2400);
  const legacy = [section.definition, section.plainLanguage, section.body, section.examInsight]
    .filter((value): value is string => typeof value === "string")
    .join("\n")
    .slice(0, 2400);
  const source = [prose, legacy].filter(Boolean).join("\n") || "(no prose — author from the title's domain knowledge)";
  return [
    `Topic: "${topicTitle}"`,
    `Concept: "${String(section.title ?? "(untitled)")}"`,
    "Concept content:",
    source,
    "",
    "Author the simulator JSON for THIS concept now. Decide kind formula vs scenario from whether a real computable relationship exists.",
  ].join("\n");
}

async function generateOne(job: ConceptJob): Promise<unknown> {
  let lastIssue = "";
  let lastRaw = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const messages =
      attempt === 1
        ? [{ role: "user" as const, content: job.context }]
        : [
            { role: "user" as const, content: job.context },
            { role: "assistant" as const, content: lastRaw.slice(0, 800) || "(empty)" },
            { role: "user" as const, content: `Your JSON was rejected for this reason: ${lastIssue}. Return corrected JSON only.` },
          ];

    lastRaw = await callModel(messages);

    let parsed: unknown;
    try {
      parsed = extractJson(lastRaw);
    } catch (parseError) {
      lastIssue = `Not valid JSON: ${parseError instanceof Error ? parseError.message : parseError}`;
      continue;
    }
    const result = simulatorSpecSchema.safeParse(parsed);
    if (result.success) return result.data;
    lastIssue = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
  }
  throw new Error(lastIssue || "generation failed");
}

/** Transient errors (429 rate limit / 5xx overloads) retry with backoff; schema failures are already
 *  retried inside generateOne and must NOT loop again here. Free-tier providers stall often, so the
 *  ladder is long. */
function isAccountCap(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /free-models-per-day|free usage limit reached|credits to unlock/i.test(message);
}

async function generateWithRetry(job: ConceptJob, tries = 10): Promise<unknown> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await generateOne(job);
    } catch (error) {
      // Account-wide quota exhaustion will not clear by retrying this request — fail fast so the
      // round ends quickly and the loop can sleep instead of grinding an 8-minute ladder per job.
      if (isAccountCap(error)) throw error;
      const status = (error as { status?: number }).status
        ?? (error as { error?: { status?: number } }).error?.status
        ?? (error instanceof Error && /rate.?limit|overloaded|429|5\d\d/i.test(error.message) ? 429 : undefined);
      const transient = typeof status === "number" && (status === 429 || status >= 500);
      if (!transient || attempt >= tries) throw error;
      const delay = Math.min(90_000, 10_000 * attempt) + Math.random() * 5_000;
      console.warn(`[retry ${attempt}/${tries}] ${job.topicTitle} → "${job.conceptLabel}": ${status ?? "error"} — retrying in ${Math.round(delay / 1000)}s`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function saveSpec(job: ConceptJob, spec: unknown): Promise<void> {
  const topic = await prisma.topic.findUnique({ where: { id: job.topicId }, select: { richContent: true } });
  if (!topic) throw new Error("topic vanished mid-run");
  const rich = (topic.richContent as Record<string, unknown> | null) ?? {};
  const sections = Array.isArray(rich.conceptSections) ? [...(rich.conceptSections as Record<string, unknown>[])] : [];
  if (sections[job.conceptIndex]) sections[job.conceptIndex].simulator = spec;
  await prisma.topic.update({
    where: { id: job.topicId },
    // The richContent JSON column accepts Prisma's input type; the rebuilt object is plain JSON.
    data: { richContent: { ...rich, conceptSections: sections } as never },
  });
}

async function collectJobs(): Promise<ConceptJob[]> {
  const topics = await prisma.topic.findMany({
    where: {
      chapter: { certification: CERT_FILTER ? { slug: CERT_FILTER } : undefined },
      ...(TOPIC_FILTER ? { slug: TOPIC_FILTER } : {}),
    },
    select: {
      id: true,
      title: true,
      richContent: true,
      chapter: { select: { certification: { select: { name: true, slug: true } } } },
    },
  });

  const jobs: ConceptJob[] = [];
  for (const topic of topics) {
    const rich = topic.richContent as Record<string, unknown> | null;
    const sections = Array.isArray(rich?.conceptSections) ? (rich!.conceptSections as Record<string, unknown>[]) : [];
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index];
      if (!FORCE && parseSimulatorSpec(section.simulator)) continue;
      jobs.push({
        topicId: topic.id,
        topicTitle: topic.title,
        certification: topic.chapter.certification?.name ?? "",
        conceptIndex: index,
        conceptLabel: String(section.title ?? `section-${index}`),
        context: buildContext(topic.title, section),
      });
    }
  }
  return jobs;
}

async function runBatch(todo: ConceptJob[], skipped: number): Promise<{ generated: number; failed: number; failures: { topic: string; concept: string; error: string }[] }> {
  let generated = 0;
  let failed = 0;
  const failures: { topic: string; concept: string; error: string }[] = [];
  let cursor = 0;
  let capStreak = 0;
  let halted = false;

  async function worker(id: number): Promise<void> {
    while (cursor < todo.length && !halted) {
      const job = todo[cursor++];
      try {
        const spec = await generateWithRetry(job);
        await saveSpec(job, spec);
        generated += 1;
        capStreak = 0;
        const kind = typeof (spec as { kind?: string }).kind === "string" ? (spec as { kind: string }).kind : "?";
        console.log(`[w${id}] generated ${generated + failed}/${todo.length}: ${job.topicTitle} → "${job.conceptLabel}" (${kind})`);
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        failures.push({ topic: job.topicTitle, concept: job.conceptLabel, error: message });
        console.warn(`[w${id}] FAILED ${generated + failed}/${todo.length}: ${job.topicTitle} → "${job.conceptLabel}": ${message.slice(0, 140)}`);
        if (isAccountCap(error)) {
          capStreak += 1;
          if (capStreak >= WORKERS * 5) {
            halted = true;
            console.warn(`[w${id}] account quota exhausted (${capStreak} consecutive) — ending this round early.`);
          }
        } else {
          capStreak = 0;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i + 1)));

  console.log("\n=== ROUND DONE ===");
  console.log(JSON.stringify({ generated, failed, of: todo.length, skipped }, null, 2));
  if (failures.length > 0) {
    console.log("\nFailures:");
    for (const failure of failures.slice(0, 20)) console.log(`- ${failure.topic} → ${failure.concept}: ${failure.error.slice(0, 160)}`);
  }
  await import("node:fs").then((fs) =>
    fs.promises.writeFile("scripts/simulators-report.json", JSON.stringify({ requested: todo.length, generated, failed, failures }, null, 2), "utf8"),
  );
  return { generated, failed, failures };
}

async function main() {
  const LOOP = hasFlag("loop");
  for (let round = 1; ; round += 1) {
    const jobs = await collectJobs();
    const skipped = jobs.length === 0 ? 0 : 0; // skipped count is implied by jobs vs total
    const todo = jobs.slice(0, Number.isFinite(LIMIT) ? LIMIT : jobs.length);
    console.log(`\n=== Round ${round} ===\nTopics to generate: ${todo.length}${LOOP ? " (loop mode: rate-limit-only failures trigger a cooldown and retry)" : ""}`);
    if (todo.length === 0) {
      console.log("Every concept has a valid simulator spec. All done.");
      break;
    }

    const { failures } = await runBatch(todo, skipped);

    const onlyRateLimited =
      failures.length > 0 &&
      failures.every((f) => /429|5\d\d|rate.?limit|free-models|quota|credits|fetch failed|network|econnreset|etimedout|timed\s?out|timeout|aborted|socket hang up/i.test(f.error));
    if (!LOOP || !onlyRateLimited || round >= 40) {
      if (failures.length > 0 && !onlyRateLimited) console.log("Non-retryable failures remain — see scripts/simulators-report.json.");
      break;
    }
    console.log("Only rate-limit / transient-network failures remain — sleeping 30 minutes for the quota to trickle/reset...");
    await new Promise((resolve) => setTimeout(resolve, 30 * 60_000));
  }
}

main()
  .catch((error) => {
    console.error("Fatal:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
