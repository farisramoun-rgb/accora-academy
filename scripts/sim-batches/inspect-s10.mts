import { readFileSync } from "node:fs";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = /^([A-Za-z0-9_]+)\s*=\s*"?([^"]*)"?/.exec(line);
  if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
}

const { PrismaClient } = await import("@prisma/client");
const { parseSimulatorSpec } = await import("../../lib/simulation/spec.ts");
const prisma = new PrismaClient();
const topics = await prisma.topic.findMany({
  select: { id: true, title: true, richContent: true },
  orderBy: { title: "asc" },
});
console.log("topics", topics.length);
let idx = 0;
for (const topic of topics) {
  const rich = topic.richContent as Record<string, unknown> | null;
  const sections = Array.isArray(rich?.conceptSections)
    ? (rich!.conceptSections as Record<string, unknown>[])
    : [];
  const pending = sections.filter((s) => !parseSimulatorSpec(s.simulator)).length;
  if (pending > 0) {
    console.log(`${idx} | ${topic.id} | ${topic.title} | sections ${sections.length} | pending ${pending}`);
  }
  idx += 1;
}
await prisma.$disconnect();
