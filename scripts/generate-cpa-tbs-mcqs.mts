/**
 * Generates CPA TBS cases and new MCQs with the free OpenRouter model (same provider
 * as the simulator pipeline; NO paid fallback — OpenRouter models must be ":free").
 *
 * Targets (resumable, counted from the DB each round):
 * - TBS: 8 task-based cases per section (FAR/AUD/REG/TCP/ISC/BAR), spread across the
 *   section's topics. After each round every generated case is attached to all 30 of
 *   the section's MOKA templates (poolQuestions + questionCount), so mocks serve
 *   MCQs first then cases (existing startTemplate ordering).
 * - MCQ: 100 new questions per section, spread round-robin across the section's
 *   topics. Options are shuffled deterministically; explanations must not reference
 *   option letters (validated in lib/generated-questions).
 *
 * Usage:
 *   pnpm exec tsx scripts/generate-cpa-tbs-mcqs.mts [--dry-run] [--limit N]
 *       [--workers N] [--loop] [--only tbs|mcq] [--model <id>]
 */
import { readFileSync } from "node:fs";
import {
  parseGeneratedMcq,
  parseGeneratedTbs,
  shuffleGeneratedOptions,
  type GeneratedMcq,
  type GeneratedTbs,
} from "../lib/generated-questions.ts";

// Load .env.local before Prisma is imported (same pattern as generate-simulators).
const envText = readFileSync(".env.local", "utf8");
for (const line of envText.split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();

const args = process.argv.slice(2);
const hasFlag = (name: string) => args.includes(`--${name}`);
const option = (name: string): string | undefined => {
  const index = args.indexOf(`--${name}`);
  return index !== -1 && index + 1 < args.length ? args[index + 1] : undefined;
};
const DRY_RUN = hasFlag("dry-run");
const LOOP = hasFlag("loop");
const LIMIT = Number(option("limit") ?? Infinity);
const WORKERS = Math.max(1, Number(option("workers") ?? 2));
const ONLY = option("only"); // "tbs" | "mcq" | undefined

const TBS_PER_SECTION = 8;
const MCQ_PER_SECTION = 100;
const CREATED_BY_TBS = "gen:cpa-tbs";
const CREATED_BY_MCQ = "gen:cpa-mcq";

// ---- provider (free only: generic endpoint as configured, or OpenRouter :free) -----
interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
type CallModel = (system: string, messages: ChatMessage[]) => Promise<string>;

function resolveProvider(): CallModel {
  const generic = process.env.SIM_API_KEY && process.env.SIM_API_BASE;
  const openRouterKey = process.env.OPENROUTER_API_KEY?.startsWith("sk-or-") && process.env.OPENROUTER_API_KEY.length > 30;
  const cliModel = option("model");

  if (generic) {
    const base = String(process.env.SIM_API_BASE).replace(/\/$/, "");
    const model = cliModel ?? process.env.SIM_MODEL;
    if (!model) throw new Error("Generic provider needs a model id: set SIM_MODEL in .env.local or pass --model.");
    console.log(`Provider: OpenAI-compatible | endpoint: ${base} | model: ${model}`);
    return openAiCall(base, String(process.env.SIM_API_KEY), model);
  }
  if (openRouterKey) {
    const model = cliModel ?? process.env.SIMULATOR_MODEL;
    if (!model) throw new Error("OpenRouter needs a model id: set SIMULATOR_MODEL in .env.local or pass --model.");
    if (!model.includes(":free")) {
      throw new Error(`Refusing non-free OpenRouter model "${model}". Generation is free-tier only — set a ":free" model.`);
    }
    console.log(`Provider: OpenRouter | model: ${model}`);
    return openAiCall("https://openrouter.ai/api/v1", String(process.env.OPENROUTER_API_KEY), model, true);
  }
  throw new Error("No usable free model key — set SIM_API_KEY + SIM_API_BASE (+ SIM_MODEL), or OPENROUTER_API_KEY with a :free SIMULATOR_MODEL.");
}

function openAiCall(base: string, apiKey: string, model: string, isOpenRouter = false): CallModel {
  return async (system, messages) => {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        max_tokens: 8_000,
        temperature: 0.4,
        messages: [{ role: "system", content: system }, ...messages],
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

function isAccountCap(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /free-models-per-day|free usage limit reached|credits to unlock/i.test(message);
}

function extractJson(text: string): unknown {
  const stripped = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("no JSON object in response");
  return JSON.parse(stripped.slice(start, end + 1));
}

// ---- prompts ------------------------------------------------------------------------
const TBS_SYSTEM = `You author CPA-style task-based simulation (TBS) cases for an accounting certification academy.
You return ONLY minified JSON — no prose, no markdown fences.

JSON shape:
{"title":string,"scenario":string,"tasks":[{"prompt":string,"answer":string}]}

Rules:
- "scenario": a self-contained mini-case of 150-280 words about a named company/organization, containing ALL concrete numbers, dates, and facts needed to answer every task. No references to external documents, exhibits, or prior topics.
- "tasks": 3-5 tasks. Each prompt is a specific instruction requiring application or computation (not recall alone). Each answer is a concise model solution with the key figures/amounts and the governing rule stated.
- Use U.S. GAAP / AICPA standards appropriate to the section. Dates and amounts must be internally consistent across scenario and answers.
- Vary the industry and fact pattern from generic textbook examples.`;

const MCQ_SYSTEM = `You author CPA-style multiple-choice questions for an accounting certification academy.
You return ONLY minified JSON — no prose, no markdown fences.

JSON shape:
{"stem":string,"options":[string,string,string,string],"correctIndex":0,
 "explanation":string,"difficulty":"EASY"|"MEDIUM"|"HARD","problemType":"CONCEPTUAL"|"CALCULATION"}

Rules:
- Exactly 4 options, all distinct and plausible; exactly one defensible correct answer.
- "explanation" (at least 2 sentences) explains why the correct option is right and why the key distractors are wrong, WITHOUT referring to option letters (say "the correct treatment is…" not "option B").
- For computational topics, give concrete numbers in the stem and a verifiable calculation in the explanation.
- problemType: "CALCULATION" when the item requires computing a number, otherwise "CONCEPTUAL".`;

// ---- jobs ---------------------------------------------------------------------------
interface SectionInfo {
  slug: string;
  title: string;
  bookId: string;
  topics: Array<{ id: string; title: string; order: number; chapterOrder: number; context: string }>;
}

function topicContext(topicTitle: string, rich: unknown): string {
  const sections = Array.isArray((rich as { conceptSections?: unknown })?.conceptSections)
    ? ((rich as { conceptSections: Record<string, unknown>[] }).conceptSections)
    : [];
  const prose = sections
    .flatMap((s) => (Array.isArray(s.parts) ? (s.parts as Record<string, unknown>[]) : []))
    .map((p) => String(p.text ?? "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 2400);
  return `Topic: "${topicTitle}"\nTopic content excerpt:\n${prose || "(no excerpt — author from domain knowledge)"}`;
}

async function loadSections(): Promise<SectionInfo[]> {
  const cpa = await prisma.certification.findUnique({ where: { slug: "cpa" }, select: { id: true } });
  if (!cpa) throw new Error("CPA certification not found");
  const books = await prisma.book.findMany({
    where: { certificationId: cpa.id },
    select: { id: true, title: true, slug: true },
    orderBy: { order: "asc" },
  });
  const sections: SectionInfo[] = [];
  for (const book of books) {
    const topics = await prisma.topic.findMany({
      where: { chapter: { bookId: book.id } },
      select: { id: true, title: true, order: true, richContent: true, chapter: { select: { order: true } } },
      orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
    });
    sections.push({
      slug: (book.slug ?? book.title).toUpperCase(),
      title: book.title,
      bookId: book.id,
      topics: topics.map((t) => ({
        id: t.id,
        title: t.title,
        order: t.order,
        chapterOrder: t.chapter.order,
        context: topicContext(t.title, t.richContent),
      })),
    });
  }
  return sections;
}

type Job =
  | { kind: "tbs"; section: SectionInfo; topic: SectionInfo["topics"][number]; caseIndex: number }
  | { kind: "mcq"; section: SectionInfo; topic: SectionInfo["topics"][number] };

async function collectJobs(sections: SectionInfo[]): Promise<Job[]> {
  const jobs: Job[] = [];

  if (ONLY !== "mcq") {
    for (const section of sections) {
      const existing = await prisma.question.count({
        where: { createdBy: CREATED_BY_TBS, topic: { chapter: { bookId: section.bookId } } },
      });
      const slots: number[] = [];
      for (let i = 0; i < TBS_PER_SECTION; i++) {
        slots.push(Math.min(section.topics.length - 1, Math.floor(((i + 0.5) * section.topics.length) / TBS_PER_SECTION)));
      }
      for (let i = existing; i < TBS_PER_SECTION; i++) {
        const topic = section.topics[slots[i]];
        if (topic) jobs.push({ kind: "tbs", section, topic, caseIndex: i + 1 });
      }
    }
  }

  if (ONLY !== "tbs") {
    for (const section of sections) {
      const existingRows = await prisma.question.groupBy({
        by: ["topicId"],
        where: { createdBy: CREATED_BY_MCQ, topic: { chapter: { bookId: section.bookId } } },
        _count: true,
      });
      const perTopic = new Map<string, number>(existingRows.map((r) => [r.topicId ?? "", r._count]));
      let remaining = MCQ_PER_SECTION - existingRows.reduce((a, r) => a + r._count, 0);
      while (remaining > 0) {
        let best = section.topics[0];
        let bestCount = Infinity;
        for (const topic of section.topics) {
          const c = perTopic.get(topic.id) ?? 0;
          if (c < bestCount) {
            bestCount = c;
            best = topic;
          }
        }
        if (!best) break;
        jobs.push({ kind: "mcq", section, topic: best });
        perTopic.set(best.id, bestCount + 1);
        remaining--;
      }
    }
  }

  return jobs.slice(0, Number.isFinite(LIMIT) ? LIMIT : jobs.length);
}

// ---- generation ---------------------------------------------------------------------
async function generateOnce(
  callModel: CallModel,
  system: string,
  userPrompt: string,
  parse: (raw: unknown) => { ok: boolean; value?: unknown; issues?: string[] },
): Promise<unknown> {
  let lastIssue = "";
  let lastRaw = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const messages: ChatMessage[] =
      attempt === 1
        ? [{ role: "user", content: userPrompt }]
        : [
            { role: "user", content: userPrompt },
            { role: "assistant", content: lastRaw.slice(0, 800) || "(empty)" },
            { role: "user", content: `Your JSON was rejected for this reason: ${lastIssue}. Return corrected JSON only.` },
          ];
    lastRaw = await callModel(system, messages);
    let parsed: unknown;
    try {
      parsed = extractJson(lastRaw);
    } catch (e) {
      lastIssue = `Not valid JSON: ${e instanceof Error ? e.message : String(e)}`;
      continue;
    }
    const result = parse(parsed);
    if (result.ok) return result.value;
    lastIssue = result.issues?.join("; ") ?? "invalid shape";
  }
  throw new Error(lastIssue || "generation failed");
}

async function callWithRetry(fn: () => Promise<unknown>, label: string): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (isAccountCap(error)) throw error;
      const status =
        (error as { status?: number }).status ??
        (error instanceof Error && /rate.?limit|overloaded|429|5\d\d/i.test(error.message) ? 429 : undefined);
      const transient = typeof status === "number" && (status === 429 || status >= 500);
      if (!transient || attempt >= 6) throw error;
      const delay = Math.min(90_000, 10_000 * attempt) + Math.random() * 5_000;
      console.warn(`[retry ${attempt}/6] ${label}: ${status ?? "error"} — retrying in ${Math.round(delay / 1000)}s`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

const INDUSTRIES = [
  "a regional healthcare provider", "a manufacturer of industrial pumps", "a public university",
  "a SaaS software company", "a retail chain", "a municipal utility", "a logistics company",
  "a community bank", "a construction contractor", "a nonprofit arts organization",
  "a pharmaceutical distributor", "an insurance agency", "a hotel group", "an energy producer",
  "a food processing company", "a government agency",
];

async function processJob(callModel: CallModel, job: Job, cpaId: string): Promise<string> {
  if (job.kind === "tbs") {
    const industry = INDUSTRIES[(job.caseIndex * 3 + job.section.title.length) % INDUSTRIES.length];
    const userPrompt = [
      `Section: CPA ${job.section.slug}`,
      job.topic.context,
      "",
      `Author TBS case #${job.caseIndex} for this section, anchored on the topic above. Center the scenario on ${industry} with a fact pattern distinct from stock textbook examples.`,
      "Return the JSON now.",
    ].join("\n");
    const value = (await callWithRetry(
      () => generateOnce(callModel, TBS_SYSTEM, userPrompt, (raw) => parseGeneratedTbs(raw) as never),
      `${job.section.slug} TBS ${job.topic.title}`,
    )) as GeneratedTbs;
    const row = await prisma.question.create({
      data: {
        question: value.title,
        tbsScenario: value.scenario,
        tbsTasks: value.tasks as never,
        difficulty: "HARD",
        type: "TBS",
        topicId: job.topic.id,
        certificationId: cpaId,
        isPublished: true,
        createdBy: CREATED_BY_TBS,
      },
      select: { id: true },
    });
    return row.id;
  }

  const userPrompt = [
    `Section: CPA ${job.section.slug}`,
    job.topic.context,
    "",
    "Author ONE new MCQ on the topic above, testing application rather than pure recall where the topic allows it.",
    "Return the JSON now.",
  ].join("\n");
  const value = (await callWithRetry(
    () => generateOnce(callModel, MCQ_SYSTEM, userPrompt, (raw) => parseGeneratedMcq(raw) as never),
    `${job.section.slug} MCQ ${job.topic.title}`,
  )) as GeneratedMcq;
  const { newOptions, order } = shuffleGeneratedOptions(value.stem, value.options);
  const row = await prisma.question.create({
    data: {
      question: value.stem,
      options: newOptions,
      correctAnswer: value.options[value.correctIndex],
      explanation: value.explanation,
      difficulty: value.difficulty,
      problemType: value.problemType,
      type: "MCQ",
      topicId: job.topic.id,
      certificationId: cpaId,
      isPublished: true,
      createdBy: CREATED_BY_MCQ,
    },
    select: { id: true },
  });
  void order;
  return (row as { id: string }).id;
}

/** Adds every generated TBS case of a section to all of that section's MOKA template
 *  pools (idempotent) and refreshes questionCount to the pool size. */
async function attachTbsToTemplates(sections: SectionInfo[]): Promise<number> {
  let attached = 0;
  for (const section of sections) {
    const tbs = await prisma.question.findMany({
      where: { createdBy: CREATED_BY_TBS, topic: { chapter: { bookId: section.bookId } } },
      select: { id: true },
    });
    if (tbs.length === 0) continue;
    const templates = await prisma.examTemplate.findMany({
      where: { title: { startsWith: `MOKA CPA ${section.slug}` } },
      select: { id: true, poolQuestions: { select: { questionId: true } } },
    });
    for (const template of templates) {
      const have = new Set(template.poolQuestions.map((p) => p.questionId));
      const missing = tbs.map((t) => t.id).filter((id) => !have.has(id));
      if (missing.length === 0) continue;
      await prisma.examTemplateQuestion.createMany({
        data: missing.map((questionId) => ({ templateId: template.id, questionId })),
        skipDuplicates: true,
      });
      const poolSize = have.size + missing.length;
      await prisma.examTemplate.update({ where: { id: template.id }, data: { questionCount: poolSize } });
      attached += missing.length;
    }
  }
  return attached;
}

async function runBatch(callModel: CallModel, jobs: Job[], cpaId: string) {
  let generated = 0;
  let failed = 0;
  const failures: Array<{ label: string; error: string }> = [];
  let cursor = 0;
  let capStreak = 0;
  let halted = false;

  async function worker(id: number): Promise<void> {
    while (cursor < jobs.length && !halted) {
      const job = jobs[cursor++];
      const label = `${job.section.slug} ${job.kind.toUpperCase()} ${job.topic.title}`;
      try {
        await processJob(callModel, job, cpaId);
        generated++;
        capStreak = 0;
        console.log(`[w${id}] generated ${generated + failed}/${jobs.length}: ${label}`);
      } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : String(error);
        failures.push({ label, error: message });
        console.warn(`[w${id}] FAILED ${generated + failed}/${jobs.length}: ${label}: ${message.slice(0, 140)}`);
        if (isAccountCap(error)) {
          capStreak++;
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
  const attached = await attachTbsToTemplates(await loadSections());
  console.log(`\n=== ROUND DONE === generated=${generated} failed=${failed} of=${jobs.length} tbsLinksAttached=${attached}`);
  for (const f of failures.slice(0, 15)) console.log(`  FAIL ${f.label}: ${f.error.slice(0, 160)}`);
  const fs = await import("node:fs");
  await fs.promises.writeFile(
    "scripts/cpa-generated-report.json",
    JSON.stringify({ generated, failed, attached, failures }, null, 2),
    "utf8",
  );
  return { generated, failed, failures };
}

async function main() {
  const sections = await loadSections();
  const cpa = await prisma.certification.findUnique({ where: { slug: "cpa" }, select: { id: true } });
  if (!cpa) throw new Error("CPA certification not found");

  if (DRY_RUN) {
    const jobs = await collectJobs(sections);
    const tbs = jobs.filter((j) => j.kind === "tbs").length;
    const mcq = jobs.filter((j) => j.kind === "mcq").length;
    console.log(`[dry-run] planned jobs: TBS=${tbs} MCQ=${mcq} total=${jobs.length}`);
    for (const job of jobs.slice(0, 12)) {
      console.log(`  ${job.kind.toUpperCase()} ${job.section.slug} :: ${job.topic.title}${job.kind === "tbs" ? ` (case ${job.caseIndex})` : ""}`);
    }
    if (jobs.length > 12) console.log(`  …and ${jobs.length - 12} more`);
    await prisma.$disconnect();
    return;
  }

  const callModel = resolveProvider();

  for (let round = 1; ; round++) {
    const jobs = await collectJobs(sections);
    console.log(`\n=== Round ${round} ===\nJobs to generate: ${jobs.length}${LOOP ? " (loop mode: rate-limit-only failures trigger a cooldown and retry)" : ""}`);
    if (jobs.length === 0) {
      const attached = await attachTbsToTemplates(sections);
      console.log(`All targets reached. Final TBS links attached: ${attached}. Done.`);
      break;
    }
    const { failures } = await runBatch(callModel, jobs, cpa.id);
    const onlyRateLimited =
      failures.length > 0 &&
      failures.every((f) => /429|5\d\d|rate.?limit|free-models|quota|credits|overloaded|provider returned error|fetch failed|network|econnreset|etimedout|timed\s?out|timeout|aborted|socket hang up/i.test(f.error));
    if (!LOOP || !onlyRateLimited || round >= 40) {
      if (failures.length > 0 && !onlyRateLimited) console.log("Non-retryable failures remain — see scripts/cpa-generated-report.json.");
      break;
    }
    console.log("Only rate-limit / transient-network failures remain — sleeping 30 minutes for the quota to trickle/reset...");
    await new Promise((resolve) => setTimeout(resolve, 30 * 60_000));
  }
  await prisma.$disconnect();
}

main()
  .catch((error) => {
    console.error("Fatal:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
