/**
 * Translates exported chunks (scripts/translation/export-chunks.mts) to Arabic in
 * parallel via the local OpenCode server + SubQ Savant 1.4 Free
 * (opencode/subq-savant-1.4-free, cost 0). One fresh session per chunk; tag parity
 * is validated against the manifest before writing, with one corrective retry and
 * transient-error backoff. Resumable: chunks with valid existing outputs are skipped.
 *
 * Prereq: an OpenCode server listening locally, e.g.
 *   opencode serve --hostname 127.0.0.1 --port 4097
 *
 * Run:  pnpm exec tsx scripts/translation/translate-via-api.mts --dir <workspace>
 *       [--workers 10] [--base http://127.0.0.1:4097] [--model subq-savant-1.4-free]
 *       [--limit N]
 * Then: pnpm exec tsx scripts/translation/merge-chunks.mts --dir <workspace> --apply
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && i + 1 < args.length ? args[i + 1] : undefined;
};
const WORKSPACE = option("dir");
if (!WORKSPACE) {
  console.error("--dir <workspace> is required (directory containing manifest.json)");
  process.exit(1);
}
const BASE = option("base") ?? "http://127.0.0.1:4097";
const MODEL = option("model") ?? "muse-ember-1.1-free";
// The "max" variant only applies to the Savant model; Muse Ember takes no variant.
const VARIANT = option("variant") ?? (MODEL.includes("savant") ? "max" : undefined);
const WORKERS = Math.max(1, Number(option("workers") ?? 12));
const LIMIT = Number(option("limit") ?? Infinity);

const GLOSSARY_PATH = path.join(WORKSPACE, "glossary.json");
const glossaryTerms: string[] = fs.existsSync(GLOSSARY_PATH)
  ? ((JSON.parse(fs.readFileSync(GLOSSARY_PATH, "utf8")) as { terms?: Array<{ source: string }> }).terms ?? []).map((t) => t.source)
  : [];

function parseTagged(content: string): string[] {
  const tags: string[] = [];
  for (const m of content.matchAll(/<!-- field:([\s\S]*?) -->([\s\S]*?)<!-- \/field -->/g)) tags.push(m[1].trim());
  return tags;
}

async function createSession(): Promise<string> {
  const res = await fetch(`${BASE}/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`session create failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { id: string };
  return body.id;
}

async function sendMessage(sessionId: string, text: string): Promise<string> {
  const res = await fetch(`${BASE}/session/${sessionId}/message`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: { providerID: "opencode", modelID: MODEL },
      ...(VARIANT ? { variant: VARIANT } : {}),
      parts: [{ type: "text", text }],
    }),
    signal: AbortSignal.timeout(600_000),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    const err = new Error(`message failed (${res.status}): ${detail}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const data = (await res.json()) as { parts?: Array<{ type: string; text?: string }> };
  return (data.parts ?? [])
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text as string)
    .join("\n")
    .trim();
}

const RULES = `Translate the chunk below from English to Arabic.
Rules:
1. Keep every <!-- field:... --> and <!-- /field --> tag line EXACTLY as-is, same order, add/remove none.
2. Translate ONLY the text between tags. Reply with ONLY the translated content — no commentary, no explanations, no code fences.
3. Keep numbers, formulas, symbols and abbreviations (FASB, GAAP, ASC, SEC, PCAOB, AICPA, IFRS, IRS, SFAC) unchanged.
4. Use these canonical Arabic terms exactly: {GLOSSARY}
5. Preserve markdown structure (bold markers, lists, table pipes and separators).`;

function buildPrompt(chunkContent: string, glossaryForChunk: string[]): string {
  const glossary = glossaryForChunk.length > 0 ? glossaryForChunk.join(", ") : "(none for this chunk)";
  return `${RULES.replace("{GLOSSARY}", glossary)}\n\n--- CHUNK START ---\n${chunkContent}\n--- CHUNK END ---\nReturn only the translated chunk.`;
}

async function translateChunk(
  chunk: { file: string; fields: Array<{ tag: string }> },
  content: string,
  sessions: { id: string | null; used: number },
): Promise<string> {
  const expected = chunk.fields.map((f) => f.tag);
  const lower = content.toLowerCase();
  const usedTerms = glossaryTerms.filter((t) => lower.includes(t.toLowerCase()));
  const prompt = buildPrompt(content, usedTerms);

  let lastIssue = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    // Fresh session per chunk: reused sessions accumulate context and start failing
    // with fetch errors after a few large chunks (observed at reuse limit 8).
    if (!sessions.id || sessions.used >= 1) {
      sessions.id = await createSession();
      sessions.used = 0;
    }
    sessions.used++;
    let reply: string;
    try {
      reply = await sendMessage(
        sessions.id,
        attempt === 1
          ? prompt
          : `${prompt}\n\nYour previous reply was rejected: ${lastIssue}. Return ONLY the corrected translated chunk with every field block present, tags exact and in order.`,
      );
    } catch (error) {
      sessions.id = null; // the session may be stale after a failed request
      throw error;
    }
    const cleaned = reply.replace(/^```(?:markdown|md)?\s*/i, "").replace(/```\s*$/, "").trim();
    const tags = parseTagged(cleaned);
    if (JSON.stringify(tags) === JSON.stringify(expected)) {
      return cleaned + "\n";
    }
    lastIssue = `field tags mismatch (expected ${expected.length}, got ${tags.length}; missing: ${expected.filter((t) => !tags.includes(t)).slice(0, 3).join(", ") || "none"})`;
    sessions.id = null; // a corrective retry gets a fresh session
  }
  throw new Error(lastIssue);
}

function isAccountCap(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /free-models-per-day|free usage limit reached|credits to unlock/i.test(message);
}

async function translateWithRetry(
  chunk: { file: string; fields: Array<{ tag: string }> },
  content: string,
  sessions: { id: string | null; used: number },
): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await translateChunk(chunk, content, sessions);
    } catch (error) {
      if (isAccountCap(error)) throw error;
      const status = (error as { status?: number }).status;
      const message = error instanceof Error ? error.message : String(error);
      const transient =
        (typeof status === "number" && (status === 429 || status >= 500)) || /fetch failed|network|econnreset|etimedout|socket hang up/i.test(message);
      if (!transient || attempt >= 8) throw error;
      const delay = Math.min(60_000, 6_000 * attempt) + Math.random() * 4_000;
      console.warn(`[retry ${attempt}/8] ${chunk.file}: ${status ?? "error"} ${message.slice(0, 120)} — retrying in ${Math.round(delay / 1000)}s`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(WORKSPACE, "manifest.json"), "utf8")) as {
    chunks: Array<{ file: string; fields: Array<{ tag: string }> }>;
  };

  const todo: Array<{ file: string; fields: Array<{ tag: string }>; content: string }> = [];
  for (const chunk of manifest.chunks) {
    const outPath = path.join(WORKSPACE, chunk.file.replace(/^chunk/, "output_chunk"));
    if (fs.existsSync(outPath)) {
      const existing = fs.readFileSync(outPath, "utf8");
      if (JSON.stringify(parseTagged(existing)) === JSON.stringify(chunk.fields.map((f) => f.tag))) continue;
    }
    const content = fs.readFileSync(path.join(WORKSPACE, chunk.file), "utf8");
    todo.push({ ...chunk, content });
    if (todo.length >= LIMIT) break;
  }
  console.log(`workspace=${WORKSPACE} chunks=${manifest.chunks.length} toTranslate=${todo.length} workers=${WORKERS} model=${MODEL}`);

  let done = 0;
  let failed = 0;
  let cursor = 0;
  let capStreak = 0;
  let halted = false;
  const failures: string[] = [];
  const t0 = Date.now();

  async function worker(id: number): Promise<void> {
    // One session per worker, refreshed every 8 chunks (see translateChunk).
    const sessions = { id: null as string | null, used: 0 };
    while (cursor < todo.length && !halted) {
      const chunk = todo[cursor++];
      const outPath = path.join(WORKSPACE, chunk.file.replace(/^chunk/, "output_chunk"));
      try {
        const translated = await translateWithRetry(chunk, chunk.content, sessions);
        fs.writeFileSync(outPath, translated, "utf8");
        const lower = chunk.content.toLowerCase();
        const meta = {
          schema_version: 1,
          new_entities: [],
          alias_hypotheses: [],
          attribute_hypotheses: [],
          used_term_sources: glossaryTerms.filter((t) => lower.includes(t.toLowerCase())),
          conflicts: [],
        };
        fs.writeFileSync(outPath.replace(/\.md$/, ".meta.json"), JSON.stringify(meta, null, 2), "utf8");
        done++;
        capStreak = 0;
        if (done % 25 === 0 || done === todo.length) {
          const mins = ((Date.now() - t0) / 60000).toFixed(1);
          console.log(`[w${id}] progress ${done}/${todo.length} (${mins} min, ~${Math.round(done / Math.max(0.1, (Date.now() - t0) / 60000))}/min)`);
        }
      } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${chunk.file}: ${message.slice(0, 160)}`);
        console.warn(`[w${id}] FAILED ${chunk.file}: ${message.slice(0, 140)}`);
        if (isAccountCap(error)) {
          capStreak++;
          if (capStreak >= WORKERS * 3) {
            halted = true;
            console.warn(`[w${id}] account quota exhausted — halting; rerun to resume.`);
          }
        } else {
          capStreak = 0;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i + 1)));
  console.log(`\nDONE translated=${done} failed=${failed} of=${todo.length} in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  for (const f of failures.slice(0, 15)) console.log("  FAIL", f);
  if (failed > 0 && done === 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
