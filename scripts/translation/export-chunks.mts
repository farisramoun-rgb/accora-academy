/**
 * Exports CMA/CPA topic content to translation chunks (adapted translate-book
 * workflow for structured DB content instead of books):
 *
 *   topic fields -> tagged chunk files (<= ~6000 chars each) -> manifest.json
 *   (SHA-256 per chunk + field mapping back to DB paths).
 *
 * Sub-agents translate each chunk file to Arabic (output_chunkNNNN.md), then
 * scripts/translation/merge-chunks.mts validates and writes richContentAr/titleAr/
 * contentAr. Resumable: topics that already have richContentAr are skipped (--force
 * to re-export).
 *
 * Run:  pnpm exec tsx scripts/translation/export-chunks.mts [--certification cpa|cma]
 *       [--book FAR] [--limit N] [--topic-title <substr>] [--force] [--out <dir>]
 */
import { config } from "dotenv";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

config({ path: ".env.production", override: true });

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && i + 1 < args.length ? args[i + 1] : undefined;
};
const CERT = (option("certification") ?? "cpa").toLowerCase();
const BOOK = option("book")?.toUpperCase();
const LIMIT = Number(option("limit") ?? Infinity);
const TOPIC_TITLE = option("topic-title")?.toLowerCase();
const FORCE = args.includes("--force");
const CHUNK_MAX = Number(option("chunk-max") ?? 6000);

const defaultOut = path.join(
  process.env.TEMP ?? ".",
  "opencode",
  "accora-ar-translation",
  `${CERT}${BOOK ? `-${BOOK.toLowerCase()}` : ""}_temp`,
);
const OUT_DIR = option("out") ?? defaultOut;

type Any = Record<string, any>;
type FieldPath = Array<string | number>;
interface Field {
  tag: string;
  topicId: string;
  path: FieldPath;
  text: string;
}

const hasLetters = (s: string) => /[A-Za-z]/.test(s);

function walkBlocks(fields: Field[], topicId: string, blocks: Any[] | undefined, base: FieldPath, tagBase: string) {
  (blocks ?? []).forEach((block, bi) => {
    const at = (extra: FieldPath, text: unknown) => {
      const t = String(text ?? "").trim();
      if (t && hasLetters(t)) fields.push({ tag: `${tagBase}.b${bi}${extra.map((e) => `.${e}`).join("")}`, topicId, path: [...base, bi, ...extra], text: t });
    };
    at(["text"], block.text);
    at(["title"], block.title);
    (block.items ?? []).forEach((item: Any, ii: number) => {
      if (typeof item === "string") at(["items", ii], item);
      else at(["items", ii, "text"], item?.text);
    });
    (block.steps ?? []).forEach((step: Any, si: number) => {
      if (typeof step === "string") at(["steps", si], step);
      else at(["steps", si, "text"], step?.text);
    });
    (block.rows ?? []).forEach((row: string[], ri: number) => {
      row.forEach((cell, ci) => at(["rows", ri, ci], cell));
    });
    (block.columns ?? []).forEach((col: string, ci: number) => at(["columns", ci], col));
  });
}

function walkTextList(fields: Field[], topicId: string, list: Any[] | undefined, pathBase: FieldPath, tagBase: string) {
  (list ?? []).forEach((item, i) => {
    if (typeof item === "string") {
      if (item.trim() && hasLetters(item)) fields.push({ tag: `${tagBase}.${i}`, topicId, path: [...pathBase, i], text: item.trim() });
    } else if (item && typeof item === "object") {
      const text = String(item.text ?? "").trim();
      if (text && hasLetters(text)) fields.push({ tag: `${tagBase}.${i}.text`, topicId, path: [...pathBase, i, "text"], text });
    }
  });
}

function collectTopicFields(topic: Any): Field[] {
  const fields: Field[] = [];
  const add = (tag: string, pathArr: FieldPath, text: unknown) => {
    const t = String(text ?? "").trim();
    if (t && hasLetters(t)) fields.push({ tag, topicId: topic.id, path: pathArr, text: t });
  };

  add("title", ["__topic__", "title"], topic.title);
  add("content", ["__topic__", "content"], topic.content);

  const rich = (topic.richContent ?? {}) as Any;

  (rich.objectives ?? []).forEach((o: Any, i: number) => add(`objectives.${i}.text`, ["objectives", i, "text"], o.text));

  (rich.conceptSections ?? []).forEach((s: Any, si: number) => {
    const base = ["conceptSections", si];
    const tag = `conceptSections.${si}`;
    add(`${tag}.title`, [...base, "title"], s.title);
    for (const key of ["definition", "plainLanguage", "analogy", "body", "examInsight"] as const) {
      add(`${tag}.${key}`, [...base, key], s[key]);
    }
    (s.parts ?? []).forEach((p: Any, pi: number) => {
      const pBase = [...base, "parts", pi];
      const pTag = `${tag}.parts.${pi}`;
      add(`${pTag}.title`, [...pBase, "title"], p.title);
      add(`${pTag}.text`, [...pBase, "text"], p.text);
      walkBlocks(fields, topic.id, p.blocks, [...pBase, "blocks"], `${pTag}.blocks`);
    });
  });

  const fw = rich.framework;
  if (fw) {
    add("framework.mnemonic", ["framework", "mnemonic"], fw.mnemonic);
    add("framework.mnemonicMeaning", ["framework", "mnemonicMeaning"], fw.mnemonicMeaning);
    add("framework.notes", ["framework", "notes"], fw.notes);
    (fw.steps ?? []).forEach((st: Any, i: number) => add(`framework.steps.${i}.text`, ["framework", "steps", i, "text"], st.text));
    walkBlocks(fields, topic.id, fw.blocks, ["framework", "blocks"], "framework.blocks");
  }

  const we = rich.workedExample;
  if (we) {
    add("workedExample.scenario", ["workedExample", "scenario"], we.scenario);
    (we.given ?? []).forEach((g: string, i: number) => add(`workedExample.given.${i}`, ["workedExample", "given", i], g));
    (we.steps ?? []).forEach((st: Any, i: number) => {
      add(`workedExample.steps.${i}.text`, ["workedExample", "steps", i, "text"], st.text);
      add(`workedExample.steps.${i}.reasoning`, ["workedExample", "steps", i, "reasoning"], st.reasoning);
      walkBlocks(fields, topic.id, st.blocks, ["workedExample", "steps", i, "blocks"], `workedExample.steps.${i}.blocks`);
    });
    add("workedExample.conclusion", ["workedExample", "conclusion"], we.conclusion);
    add("workedExample.examInsight", ["workedExample", "examInsight"], we.examInsight);
  }

  (rich.commonMistakes ?? []).forEach((m: Any, i: number) => {
    add(`commonMistakes.${i}.mistake`, ["commonMistakes", i, "mistake"], m.mistake);
    add(`commonMistakes.${i}.correction`, ["commonMistakes", i, "correction"], m.correction);
    add(`commonMistakes.${i}.why`, ["commonMistakes", i, "why"], m.why);
  });

  const es = rich.examStrategy;
  if (es) {
    add("examStrategy.trap", ["examStrategy", "trap"], es.trap);
    add("examStrategy.shortcut", ["examStrategy", "shortcut"], es.shortcut);
    (es.triggers ?? []).forEach((t: Any, i: number) => {
      add(`examStrategy.triggers.${i}.trigger`, ["examStrategy", "triggers", i, "trigger"], t.trigger);
      add(`examStrategy.triggers.${i}.action`, ["examStrategy", "triggers", i, "action"], t.action);
      add(`examStrategy.triggers.${i}.answer`, ["examStrategy", "triggers", i, "answer"], t.answer);
    });
    (es.shortcuts ?? []).forEach((g: Any, gi: number) => {
      add(`examStrategy.shortcuts.${gi}.title`, ["examStrategy", "shortcuts", gi, "title"], g.title);
      walkTextList(fields, topic.id, g.items, ["examStrategy", "shortcuts", gi, "items"], `examStrategy.shortcuts.${gi}.items`);
    });
    for (const key of ["computationShortcuts", "managerialInterpretation", "memoryAids", "eliminationStrategy", "timeManagement", "failReasons"] as const) {
      walkTextList(fields, topic.id, es[key], ["examStrategy", key], `examStrategy.${key}`);
    }
  }

  (rich.mostStudentsFail ?? []).forEach((p: Any, i: number) => {
    add(`mostStudentsFail.${i}.insight`, ["mostStudentsFail", i, "insight"], p.insight);
    add(`mostStudentsFail.${i}.wrongExample`, ["mostStudentsFail", i, "wrongExample"], p.wrongExample);
    add(`mostStudentsFail.${i}.rightExample`, ["mostStudentsFail", i, "rightExample"], p.rightExample);
  });

  (rich.quickCheck ?? []).forEach((q: Any, i: number) => {
    add(`quickCheck.${i}.question`, ["quickCheck", i, "question"], q.question);
    (q.options ?? []).forEach((o: string, oi: number) => add(`quickCheck.${i}.options.${oi}`, ["quickCheck", i, "options", oi], o));
    add(`quickCheck.${i}.explanation`, ["quickCheck", i, "explanation"], q.explanation);
  });

  const sa = rich.scenarioApplication;
  if (sa) {
    add("scenarioApplication.scenario", ["scenarioApplication", "scenario"], sa.scenario);
    add("scenarioApplication.insight", ["scenarioApplication", "insight"], sa.insight);
    walkBlocks(fields, topic.id, sa.blocks, ["scenarioApplication", "blocks"], "scenarioApplication.blocks");
  }

  const tbs = rich.tbsPractice;
  if (tbs) {
    add("tbsPractice.prompt", ["tbsPractice", "prompt"], tbs.prompt);
    add("tbsPractice.modelAnswer", ["tbsPractice", "modelAnswer"], tbs.modelAnswer);
  }

  walkBlocks(fields, topic.id, rich.finalSummary?.blocks, ["finalSummary", "blocks"], "finalSummary.blocks");

  return fields;
}

async function main() {
  const { prisma } = await import("../../lib/prisma.ts");
  const cert = await prisma.certification.findUnique({ where: { slug: CERT }, select: { id: true } });
  if (!cert) throw new Error(`certification ${CERT} not found`);

  const topics = await prisma.topic.findMany({
    where: {
      chapter: {
        book: {
          certificationId: cert.id,
          ...(BOOK ? { slug: BOOK.toLowerCase() } : {}),
        },
      },
    },
    select: { id: true, title: true, content: true, richContent: true, richContentAr: true, order: true, chapter: { select: { order: true } } },
    orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
  });

  const selected = topics
    .filter((t) => (FORCE || !t.richContentAr) && (!TOPIC_TITLE || t.title.toLowerCase().includes(TOPIC_TITLE)))
    .slice(0, LIMIT);

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.copyFileSync("scripts/translation/glossary.json", path.join(OUT_DIR, "glossary.json"));

  const manifestChunks: Array<{ file: string; sha256: string; fields: Array<{ tag: string; topicId: string; path: FieldPath }> }> = [];
  let chunkNo = 0;
  let buffer: Field[] = [];
  let bufferChars = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    chunkNo++;
    const file = `chunk${String(chunkNo).padStart(4, "0")}.md`;
    const firstTopic = buffer[0].topicId;
    const content =
      `<!-- chunk:${String(chunkNo).padStart(4, "0")} certification:${CERT} -->\n\n` +
      buffer.map((f) => `<!-- field:${f.tag} -->\n${f.text}\n<!-- /field -->`).join("\n\n") +
      "\n";
    const filePath = path.join(OUT_DIR, file);
    fs.writeFileSync(filePath, content, "utf8");
    manifestChunks.push({
      file,
      sha256: createHash("sha256").update(content).digest("hex"),
      fields: buffer.map((f) => ({ tag: f.tag, topicId: f.topicId, path: f.path })),
    });
    void firstTopic;
    buffer = [];
    bufferChars = 0;
  };

  for (const topic of selected) {
    const fields = collectTopicFields(topic);
    for (const field of fields) {
      const size = field.text.length + field.tag.length + 32;
      if (bufferChars + size > CHUNK_MAX && buffer.length > 0) flush();
      buffer.push(field);
      bufferChars += size;
    }
    // One topic boundary flush keeps chunks topic-aligned for pilot runs.
    if (LIMIT <= 3) flush();
  }
  flush();

  const manifest = {
    version: 1,
    certification: CERT,
    book: BOOK ?? null,
    createdAt: new Date().toISOString(),
    topics: selected.map((t) => ({ id: t.id, title: t.title })),
    chunks: manifestChunks,
  };
  fs.writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

  console.log(`cert=${CERT} book=${BOOK ?? "*"} topicsExported=${selected.length} chunks=${manifestChunks.length}`);
  console.log(`workspace: ${OUT_DIR}`);
  console.log(`next: spawn one sub-agent per chunk (see SKILL.md Step 4), then run scripts/translation/merge-chunks.mts --dir "${path.basename(OUT_DIR)}" --apply from the workspace parent`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
