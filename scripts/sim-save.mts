/** Validates and saves hand-authored simulator specs.
 *
 *    npx tsx scripts/sim-save.mts scripts/sim-batches/specs-a.json [--force]
 *
 *  Input (either an array or { specs: [...] }):
 *    [{ topicId, conceptIndex, spec }]
 *
 *  Checks before writing:
 *    - zod schema (lib/simulation/spec.ts)
 *    - every output formula compiles and evaluates finite at defaults, all-min, all-max
 *    - title + insight present (caption strongly recommended)
 *    - existing valid spec is preserved unless --force
 *
 *  Exits 1 if any entry failed so authors can iterate.
 */
import { readFileSync } from "node:fs";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const { simulatorSpecSchema, parseSimulatorSpec } = await import("../lib/simulation/spec.ts");
const { compileFormula } = await import("../lib/simulation/eval.ts");

type Entry = { topicId: string; conceptIndex: number; spec: unknown };
type Failure = { topicId: string; conceptIndex: number; label?: string; reason: string };

const file = process.argv[2];
const force = process.argv.includes("--force");
if (!file) {
  console.error("usage: tsx scripts/sim-save.mts <batch.json> [--force]");
  process.exit(2);
}

const raw = JSON.parse(readFileSync(file, "utf8")) as Entry[] | { specs: Entry[] };
const entries: Entry[] = Array.isArray(raw) ? raw : raw.specs;
if (!Array.isArray(entries) || entries.length === 0) {
  console.error("batch file has no entries");
  process.exit(2);
}

function evaluateAll(spec: ReturnType<typeof parseSimulatorSpec>, pick: "default" | "min" | "max") {
  if (!spec) return;
  const scope: Record<string, number> = {};
  for (const param of spec.params) scope[param.name] = param[pick];
  for (const output of spec.outputs ?? []) {
    const fn = compileFormula(output.formula);
    const value = fn(scope);
    if (!Number.isFinite(value)) throw new Error(`output ${output.name} is not finite at ${pick}`);
    scope[output.name] = value;
  }
}

const prisma = new PrismaClient();
const byTopic = new Map<string, Entry[]>();
for (const entry of entries) {
  if (!entry?.topicId || typeof entry.conceptIndex !== "number") {
    console.error("entry missing topicId/conceptIndex:", JSON.stringify(entry).slice(0, 120));
    process.exit(2);
  }
  const list = byTopic.get(entry.topicId) ?? [];
  list.push(entry);
  byTopic.set(entry.topicId, list);
}

let saved = 0;
let skipped = 0;
const failures: Failure[] = [];

for (const [topicId, topicEntries] of byTopic) {
  const topic = await prisma.topic.findUnique({ where: { id: topicId }, select: { id: true, title: true, richContent: true } });
  if (!topic) {
    for (const entry of topicEntries) failures.push({ topicId, conceptIndex: entry.conceptIndex, reason: "topic not found" });
    continue;
  }
  const rich = (topic.richContent as Record<string, unknown> | null) ?? {};
  const sections = Array.isArray(rich.conceptSections) ? [...(rich.conceptSections as Record<string, unknown>[])] : [];
  let changed = false;

  for (const entry of topicEntries) {
    const section = sections[entry.conceptIndex];
    if (!section) {
      failures.push({ topicId, conceptIndex: entry.conceptIndex, reason: "conceptIndex out of range" });
      continue;
    }
    if (!force && parseSimulatorSpec(section.simulator)) {
      skipped += 1;
      continue;
    }
    const label = String(section.title ?? `section-${entry.conceptIndex}`);
    const parsed = simulatorSpecSchema.safeParse(entry.spec);
    if (!parsed.success) {
      failures.push({
        topicId,
        conceptIndex: entry.conceptIndex,
        label,
        reason: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
      });
      continue;
    }
    const spec = parsed.data;
    if (!spec.title || !spec.title.trim()) {
      failures.push({ topicId, conceptIndex: entry.conceptIndex, label, reason: "title is required" });
      continue;
    }
    if (!spec.insight || !spec.insight.trim()) {
      failures.push({ topicId, conceptIndex: entry.conceptIndex, label, reason: "insight is required" });
      continue;
    }
    try {
      evaluateAll(spec, "default");
      evaluateAll(spec, "min");
      evaluateAll(spec, "max");
    } catch (error) {
      failures.push({
        topicId,
        conceptIndex: entry.conceptIndex,
        label,
        reason: `formula error: ${error instanceof Error ? error.message : String(error)}`,
      });
      continue;
    }
    section.simulator = spec;
    changed = true;
    saved += 1;
  }

  if (changed) {
    // The richContent JSON column accepts Prisma's input type; the rebuilt object is plain JSON.
    await prisma.topic.update({ where: { id: topicId }, data: { richContent: { ...rich, conceptSections: sections } as never } });
  }
}

console.log(`saved: ${saved} | skipped (already valid): ${skipped} | failed: ${failures.length}`);
for (const failure of failures.slice(0, 30)) {
  console.log(`- [${failure.topicId}#${failure.conceptIndex}] ${failure.label ?? ""}: ${failure.reason.slice(0, 220)}`);
}
await prisma.$disconnect();
if (failures.length > 0) process.exit(1);
