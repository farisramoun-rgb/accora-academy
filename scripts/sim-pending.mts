/** Dumps pending concept sections (those without a valid simulator spec) for hand-authoring.
 *
 *  Sliced by TOPIC (never mid-topic) so parallel authors never write to the same Topic row.
 *
 *    npx tsx scripts/sim-pending.mts --topic-offset 0 --topic-limit 6 --out scripts/sim-batches/pending-a.json
 *
 *  Output shape:
 *    { totalTopicsWithPending, totalPending, topics: [{ topicId, topicTitle, certification, items: [
 *        { conceptIndex, conceptLabel, context } ] }] }
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const { parseSimulatorSpec } = await import("../lib/simulation/spec.ts");

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
  const inline = process.argv.find((value) => value.startsWith(`--${name}=`));
  return inline ? inline.slice(name.length + 3) : fallback;
}

function buildContext(topicTitle: string, section: Record<string, unknown>): string {
  const parts = Array.isArray(section.parts) ? (section.parts as Record<string, unknown>[]) : [];
  const prose = parts
    .map((part) => String(part.text ?? "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 1800);
  const legacy = [section.definition, section.plainLanguage, section.body, section.examInsight]
    .filter((value): value is string => typeof value === "string")
    .join("\n")
    .slice(0, 1800);
  const source = [prose, legacy].filter(Boolean).join("\n") || "(no prose - author from the concept title and domain knowledge)";
  return `Concept: "${String(section.title ?? "(untitled)")}"\nContent:\n${source}`;
}

const topicOffset = Number(arg("topic-offset", "0"));
const topicLimit = Number(arg("topic-limit", "999"));
const outPath = arg("out", "scripts/sim-batches/pending.json")!;

const prisma = new PrismaClient();
const topics = await prisma.topic.findMany({
  select: {
    id: true,
    title: true,
    richContent: true,
    chapter: { select: { certification: { select: { name: true } } } },
  },
  orderBy: { title: "asc" },
});

// Slice the FULL topic list first, then collect pending sections inside the slice. Slicing the
// filtered list instead would shift offsets as topics complete, making parallel slices collide.
const sliceTopics = topics.slice(topicOffset, topicOffset + topicLimit);

const pendingTopics: Array<{
  topicId: string;
  topicTitle: string;
  certification: string;
  items: Array<{ conceptIndex: number; conceptLabel: string; context: string }>;
}> = [];

let totalPending = 0;
for (const topic of topics) {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections) ? (rich!.conceptSections as Record<string, unknown>[]) : [];
  for (const section of sections) {
    if (!parseSimulatorSpec(section.simulator)) totalPending += 1;
  }
}

for (const topic of sliceTopics) {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections) ? (rich!.conceptSections as Record<string, unknown>[]) : [];
  const items: Array<{ conceptIndex: number; conceptLabel: string; context: string }> = [];
  for (let index = 0; index < sections.length; index += 1) {
    if (parseSimulatorSpec(sections[index].simulator)) continue;
    items.push({
      conceptIndex: index,
      conceptLabel: String(sections[index].title ?? `section-${index}`),
      context: buildContext(topic.title, sections[index]),
    });
  }
  if (items.length > 0) {
    pendingTopics.push({
      topicId: topic.id,
      topicTitle: topic.title,
      certification: topic.chapter?.certification?.name ?? "",
      items,
    });
  }
}

const payload = {
  totalTopicsWithPending: pendingTopics.length,
  totalPending,
  topicOffset,
  topicLimit,
  topics: pendingTopics,
};
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload, null, 1), "utf8");
console.log(
  `pending: ${totalPending} concepts across ${pendingTopics.length} topics | slice: ${pendingTopics.length} topics, ` +
    `${pendingTopics.reduce((sum, topic) => sum + topic.items.length, 0)} concepts -> ${outPath}`,
);
await prisma.$disconnect();
