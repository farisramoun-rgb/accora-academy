import { readFileSync } from "node:fs";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const { parseSimulatorSpec } = await import("../../lib/simulation/spec.ts");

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

topics.forEach((topic, index) => {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections)
    ? (rich!.conceptSections as Record<string, unknown>[])
    : [];
  const count = sections.filter((section) => !parseSimulatorSpec(section.simulator)).length;
  if (index >= 25 && index <= 29) {
    console.log("SLICE", index, topic.id, topic.title, "sections", sections.length, "pending", count);
  }
  if (count > 0) {
    console.log(index, topic.id, topic.title, "sections", sections.length, "pending", count);
  }
});
await prisma.$disconnect();
