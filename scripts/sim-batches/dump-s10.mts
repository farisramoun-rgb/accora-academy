/** Corrected dump for slice s10: topic-offset 10, topic-limit 5.
 *  sim-pending.mts applies the offset twice (full list, then filtered pending list), so offsets > 0
 *  return empty. This applies the full-list slice only, which is the documented intent.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const { parseSimulatorSpec } = await import("../../lib/simulation/spec.ts");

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

const topicOffset = 10;
const topicLimit = 5;
const outPath = "scripts/sim-batches/pending-s10.json";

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

const sliceTopics = topics.slice(topicOffset, topicOffset + topicLimit);
const pendingTopics: Array<{
  topicId: string;
  topicTitle: string;
  certification: string;
  items: Array<{ conceptIndex: number; conceptLabel: string; context: string }>;
}> = [];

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
  pendingTopics.push({
    topicId: topic.id,
    topicTitle: topic.title,
    certification: topic.chapter?.certification?.name ?? "",
    items,
  });
}

const payload = {
  totalTopicsWithPending: pendingTopics.filter((t) => t.items.length > 0).length,
  totalPending: pendingTopics.reduce((sum, t) => sum + t.items.length, 0),
  topicOffset,
  topicLimit,
  topics: pendingTopics,
};
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload, null, 1), "utf8");
console.log(
  `slice s10: ${payload.totalTopicsWithPending} topics, ${payload.totalPending} concepts -> ${outPath}`,
);
await prisma.$disconnect();
