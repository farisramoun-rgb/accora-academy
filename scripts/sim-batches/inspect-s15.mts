import { readFileSync } from "node:fs";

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
  const source =
    [prose, legacy].filter(Boolean).join("\n") ||
    "(no prose - author from the concept title and domain knowledge)";
  return `Concept: "${String(section.title ?? "(untitled)")}"\nContent:\n${source}`;
}

const prisma = new PrismaClient();
const topics = await prisma.topic.findMany({
  select: { id: true, title: true, richContent: true },
  orderBy: { title: "asc" },
});

const slice = topics.slice(15, 20);
const out = [];
for (const topic of slice) {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections)
    ? (rich!.conceptSections as Record<string, unknown>[])
    : [];
  const items = [];
  for (let index = 0; index < sections.length; index += 1) {
    if (parseSimulatorSpec(sections[index].simulator)) continue;
    items.push({
      conceptIndex: index,
      conceptLabel: String(sections[index].title ?? `section-${index}`),
      context: buildContext(topic.title, sections[index]),
    });
  }
  console.log(`TOPIC ${topic.id} | ${topic.title} | pending ${items.length}/${sections.length}`);
  out.push({ topicId: topic.id, topicTitle: topic.title, items });
}

const fs = await import("node:fs");
fs.writeFileSync("scripts/sim-batches/pending-s15-actual.json", JSON.stringify(out, null, 1), "utf8");
await prisma.$disconnect();
