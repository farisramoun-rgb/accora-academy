/** Read-only dump for slice s30 (topics 30..34 by title), mirroring sim-pending.mts
 *  without its second (offset-applied-again) slice. Writes pending-s30.json. */
import { readFileSync, writeFileSync } from "node:fs";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const { parseSimulatorSpec } = await import("../../lib/simulation/spec.ts");

function buildContext(_topicTitle: string, section: Record<string, unknown>): string {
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

const prisma = new PrismaClient();
const topics = await prisma.topic.findMany({
  select: { id: true, title: true, richContent: true, chapter: { select: { certification: { select: { name: true } } } } },
  orderBy: { title: "asc" },
});
const slice = topics.slice(30, 35);
const out = {
  totalTopicsWithPending: 0,
  totalPending: 0,
  topics: [] as Array<Record<string, unknown>>,
};
for (const topic of topics) {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections) ? (rich!.conceptSections as Record<string, unknown>[]) : [];
  out.totalPending += sections.filter((s) => !parseSimulatorSpec(s.simulator)).length;
}
for (const topic of slice) {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections) ? (rich!.conceptSections as Record<string, unknown>[]) : [];
  const items: Array<Record<string, unknown>> = [];
  for (let index = 0; index < sections.length; index += 1) {
    if (parseSimulatorSpec(sections[index].simulator)) continue;
    items.push({
      conceptIndex: index,
      conceptLabel: String(sections[index].title ?? `section-${index}`),
      context: buildContext(topic.title, sections[index]),
    });
  }
  if (items.length > 0) {
    out.totalTopicsWithPending += 1;
    out.topics.push({
      topicId: topic.id,
      topicTitle: topic.title,
      certification: topic.chapter?.certification?.name ?? "",
      items,
    });
  }
}
writeFileSync("scripts/sim-batches/pending-s30.json", JSON.stringify(out, null, 1), "utf8");
console.log(
  `pending in DB: ${out.totalPending} | slice s30: ${out.totalTopicsWithPending} topics, ` +
    `${out.topics.reduce((sum: number, t: any) => sum + t.items.length, 0)} concepts`,
);
await prisma.$disconnect();
