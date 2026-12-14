/**
 * Imports CPA (2026) topic documents into the website topic template.
 *
 * Sources (2026 folders only):
 *   C:\Users\Repair\Desktop\Accounting Platform\CPA\Content\<PART> 2026\X.Y.docx
 *   for PART in FAR, AUD, REG, TCP, ISC, BAR.
 *
 * The CPA documents use real Word heading styles:
 *   Heading1 → document sections (Learning Objective, Concept Explanation, …)
 *   Heading2 → concept titles / scenario titles
 *   Heading3 → sub-headings inside a concept, worked-example situation, memory aid, …
 * Assembly is driven by those levels, so every concept becomes its own card with
 * Definition / Plain Language / Example / Exam Insight parts, and every table in the
 * document is carried into the matching block (tables used to be replaced by
 * "[TABLE:nxm]" placeholders).
 *
 * Creates books/chapters/topics under the CPA certification when missing. Existing
 * topics are matched by chapter + topic number (stable URLs) and simulators are
 * preserved by concept title.
 *
 *   pnpm exec tsx scripts/import-cpa-topics.mts              # dry-run report (no writes)
 *   pnpm exec tsx scripts/import-cpa-topics.mts --apply      # create/update + backup first
 *   pnpm exec tsx scripts/import-cpa-topics.mts --apply --part FAR
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { enrichConceptSections } from "../lib/concept-parts.ts";

const APPLY = process.argv.includes("--apply");
const PART_FILTER = (() => {
  const i = process.argv.indexOf("--part");
  return i !== -1 ? process.argv[i + 1] : null;
})();
const PARTS = ["FAR", "AUD", "REG", "TCP", "ISC", "BAR"];
const CPA_CONTENT = "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content";
const TOC_FILES: Record<string, string> = {
  FAR: "Table content.docx",
  AUD: "AUD Content.docx",
  REG: "REG Content.docx",
  TCP: "Content.docx",
  ISC: "Content.docx",
  BAR: "BAR Content.docx",
};

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
   .replace(/&quot;/g, '"').replace(/&apos;/g, "'");

interface ParaRec {
  text: string;
  boldRatio: number;
  numId: string | null;
  ilvl: number;
  style: string;
}
type Table = string[][];

function parseParaXml(p: string): ParaRec {
  let text = "";
  let boldChars = 0;
  for (const r of p.matchAll(/<w:r\b[\s\S]*?<\/w:r>/g)) {
    let t = "";
    for (const m of r[0].matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/g)) {
      t += m[1] !== undefined ? decode(m[1]) : " ";
    }
    const isBold = /<w:b\/>|<w:b w:val="(?:1|true)"/.test(r[0]);
    text += t;
    if (isBold) boldChars += t.trim().length;
  }
  const trimmed = text.replace(/\s+/g, " ").trim();
  const ilvl = (p.match(/<w:ilvl w:val="(\d+)"/) || [])[1];
  const numId = (p.match(/<w:numId w:val="(\d+)"/) || [])[1];
  const style = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || "";
  return {
    text: trimmed,
    boldRatio: trimmed ? boldChars / Math.max(1, trimmed.replace(/\s/g, "").length) : 0,
    numId: numId || null,
    ilvl: ilvl !== undefined ? +ilvl : 0,
    style,
  };
}

function parseTableXml(tbl: string): Table {
  const rows: Table = [];
  for (const rm of tbl.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)) {
    const cells: string[] = [];
    for (const cm of rm[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)) {
      const paras = [...cm[0].matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((x) => parseParaXml(x[0]).text);
      cells.push(paras.filter(Boolean).join(" ").replace(/\s+/g, " ").trim());
    }
    if (cells.some(Boolean)) rows.push(cells);
  }
  return rows;
}

async function parseDocx(file: string) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const xml = await zip.file("word/document.xml")!.async("string");
  let numberingXml = "";
  if (zip.file("word/numbering.xml")) numberingXml = await zip.file("word/numbering.xml")!.async("string");

  const numToAbstract = new Map<string, string>();
  for (const m of numberingXml.matchAll(/<w:num w:numId="(\d+)"[^>]*>\s*<w:abstractNumId w:val="(\d+)"/g)) {
    numToAbstract.set(m[1], m[2]);
  }
  const abstractFmts = new Map<string, Map<string, string>>();
  for (const m of numberingXml.matchAll(/<w:abstractNum w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)) {
    const lvls = new Map<string, string>();
    for (const lm of m[2].matchAll(/<w:lvl w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g)) {
      const fmt = (lm[2].match(/<w:numFmt w:val="([^"]+)"/) || [])[1] || "bullet";
      lvls.set(lm[1], fmt);
    }
    abstractFmts.set(m[1], lvls);
  }
  const fmtFor = (numId: string, ilvl: number) => {
    const abs = numToAbstract.get(String(numId));
    if (!abs) return "bullet";
    return abstractFmts.get(abs)?.get(String(ilvl)) || "bullet";
  };

  const body = xml.slice(xml.indexOf("<w:body"));
  type El = { type: "p"; rec: ParaRec } | { type: "tbl"; rows: Table };
  const elems: El[] = [];
  let i = 0;
  while (i < body.length) {
    const pIdx = body.indexOf("<w:p", i);
    const tIdx = body.indexOf("<w:tbl", i);
    if (pIdx === -1 && tIdx === -1) break;
    if (tIdx !== -1 && (pIdx === -1 || tIdx < pIdx)) {
      const end = body.indexOf("</w:tbl>", tIdx);
      if (end === -1) break;
      elems.push({ type: "tbl", rows: parseTableXml(body.slice(tIdx, end + 8)) });
      i = end + 8;
    } else {
      const end = body.indexOf("</w:p>", pIdx);
      if (end === -1) break;
      const rec = parseParaXml(body.slice(pIdx, end + 6));
      if (rec.text) elems.push({ type: "p", rec });
      i = end + 6;
    }
  }
  return { elems, fmtFor };
}

// ---------------- text helpers ----------------
const isSep = (t: string) => /^[━─═\-]{3,}$/.test(t);
const clean = (t: string) => t.replace(/^[•●▪\-–—]\s*/, "").trim();
const EMOJI_RE = /^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u{2B00}-\u{2BFF}⬀-⬿✅❌🆕🎓📈📉]\s*/u;
const stripEmoji = (t: string) => t.replace(EMOJI_RE, "").trim();

function kvSegments(text: string): string[] | null {
  if (!text.includes(" | ")) return null;
  const segs = text.split(" | ").map((s) => s.trim()).filter(Boolean);
  if (segs.length < 3) return null;
  const ok = segs.filter((s) => /^[^:]{1,60}:\s*\S/.test(s) && s.length <= 95).length;
  return ok >= Math.ceil(segs.length * 0.6) ? segs : null;
}

function splitAtAnswer(text: string): [string, string | null] {
  const m = text.match(/✅\s*(Model\s+)?Answer:/) || text.match(/\sAnswer:\s*[A-D]\b/);
  if (!m || m.index === 0) return [text, null];
  return [text.slice(0, m.index).trim(), text.slice(m.index).trim()];
}

function findOptionMarkers(text: string) {
  const markers: Array<{ letter: string; start: number; textStart: number }> = [];
  const re = /([A-D])[.)]\s+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const idx = m.index;
    const prev = idx === 0 ? "" : text[idx - 1];
    if (idx !== 0 && !/[\s.!?]/.test(prev)) continue;
    const expected = "ABCD"[markers.length];
    if (m[1] !== expected) {
      if (markers.length === 0) continue;
      break;
    }
    markers.push({ letter: m[1], start: idx, textStart: re.lastIndex });
    if (markers.length === 4) break;
  }
  return markers.length >= 2 ? markers : null;
}

function splitOptions(text: string) {
  const markers = findOptionMarkers(text);
  if (!markers) return null;
  const question = text.slice(0, markers[0].start).trim();
  const options = markers.map((mk, idx) => {
    const end = idx + 1 < markers.length ? markers[idx + 1].start : text.length;
    return text.slice(mk.textStart, end).trim();
  });
  const [cleanLast, ans] = splitAtAnswer(options[options.length - 1]);
  if (ans) options[options.length - 1] = cleanLast;
  return { question, options, answer: ans };
}

// ---------------- section classification ----------------
type SectionId =
  | "objectives" | "concept" | "framework" | "worked" | "mistakes"
  | "strategy" | "quickcheck" | "scenario" | "summary" | "preamble";

function classifySection(text: string): SectionId | null {
  const t = stripEmoji(text);
  if (/^Learning Objective/i.test(t)) return "objectives";
  if (/^Concept Explanation/i.test(t)) return "concept";
  if (/^Core Framework|^Logic\s*\/\s*Formula\s*\/\s*Framework/i.test(t)) return "framework";
  if (/^Worked Example/i.test(t)) return "worked";
  if (/^Common Mistakes/i.test(t)) return "mistakes";
  if (/^Exam Strategy/i.test(t)) return "strategy";
  if (/^Quick Check/i.test(t)) return "quickcheck";
  if (/^Scenario-Based Application/i.test(t)) return "scenario";
  if (/^(Final Summary|Summary of Key Takeaways)/i.test(t)) return "summary";
  return null;
}

const EMOJI_START = /^[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u{2B00}-\u{2BFF}⬀-⬿]/u;

function headingLevel(rec: ParaRec): number {
  const m = /^Heading(\d)$/i.exec(rec.style);
  if (m) return Number(m[1]);
  if (rec.style === "Title") return 1;
  if (EMOJI_START.test(rec.text) && classifySection(rec.text) !== null && rec.text.length <= 120) return 1;
  return 0;
}

function isListItem(rec: ParaRec): boolean {
  return rec.numId !== null || rec.style === "ListParagraph" || /^[•●▪]\s/.test(rec.text);
}

function partKindOf(label: string): string {
  const t = stripEmoji(label).replace(/:$/, "").trim();
  if (/^(plain language|in plain|plain english)/i.test(t)) return "plainLanguage";
  if (/^definition/i.test(t)) return "definition";
  if (/^examples?\b/i.test(t)) return "example";
  if (/^analogy/i.test(t)) return "analogy";
  if (/^memory aid/i.test(t)) return "memoryAid";
  if (/^(key )?rule\b|^bright[- ]line|^prohibition/i.test(t)) return "rule";
  if (/insight|trap|exam tip|watch out|common error|pitfall|exam focus/i.test(t)) return "examInsight";
  return "body";
}

const INLINE_PART_RE =
  /^(Definition|Plain Language|In Plain Language|Examples?|Analogy|Exam Insight|Exam Tip|Key Rule|Rule|Memory Aid|Trap|(?:CPA|CMA|AUD|FAR|REG|TCP|ISC|BAR)\s+(?:AUD|FAR|REG|TCP|ISC|BAR)?\s*Insight)\s*:\s*(.+)$/i;

// ---------------- block helpers ----------------
let blockSeq = 0;
const bid = (prefix: string) => `${prefix}-${++blockSeq}`;
const item = (text: string) => ({ id: bid("item"), text: clean(text) });

function tableBlock(rows: Table, title?: string): any | null {
  const cleaned = rows
    .map((r) => r.map((c) => c.replace(/\s+/g, " ").trim()))
    .filter((r) => r.some(Boolean));
  if (!cleaned.length) return null;
  const width = Math.max(...cleaned.map((r) => r.length), 1);
  const norm = cleaned.map((r) => {
    const out = [...r];
    while (out.length < width) out.push("");
    return out.slice(0, width);
  });
  const header = norm[0];
  const headerCells = header.filter(Boolean).length;
  const hasHeader =
    norm.length > 1 &&
    headerCells >= Math.ceil(width * 0.6) &&
    header.every((c) => c.length <= 80);
  return {
    id: bid("blk"),
    kind: "table",
    ...(title ? { title } : {}),
    columns: hasHeader ? header : [],
    rows: hasHeader ? norm.slice(1) : norm,
  };
}

function pushTextBlock(blocks: any[], texts: string[]) {
  const text = texts.map((t) => t.trim()).filter(Boolean).join("\n\n");
  if (!text) return;
  const last = blocks[blocks.length - 1];
  if (last && (last.kind === "notes" || last.kind === "text") && !last.title) {
    last.text = `${last.text}\n\n${text}`;
  } else {
    blocks.push({ id: bid("blk"), kind: "text", text });
  }
}
function pushTitle(blocks: any[], title: string) {
  blocks.push({ id: bid("blk"), kind: "text", title, text: "" });
}
function pushTitleAndText(blocks: any[], title: string, text: string) {
  blocks.push({ id: bid("blk"), kind: "text", title, text });
}
function pushList(blocks: any[], items: any[], ordered: boolean) {
  if (!items.length) return;
  const kind = ordered ? "steps" : "bulletList";
  const key = ordered ? "steps" : "items";
  const last = blocks[blocks.length - 1];
  if (last && last.kind === kind) last[key].push(...items);
  else blocks.push({ id: bid("blk"), kind, [key]: items });
}
function pushTableBlock(blocks: any[], rows: Table, title?: string) {
  const block = tableBlock(rows, title);
  if (block) blocks.push(block);
}

function joinText(list: string[]): string {
  return list.map((t) => t.trim()).filter(Boolean).join("\n\n");
}

function blocksToText(blocks: any[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.text) out.push(b.text);
    for (const it of b.items ?? []) out.push(typeof it === "string" ? it : it.text);
    for (const st of b.steps ?? []) out.push(typeof st === "string" ? st : st.text);
    for (const row of b.rows ?? []) out.push(row.filter(Boolean).join(" — "));
  }
  return out.join("\n\n");
}

// ---------------- document assembly ----------------
interface ImportedTopic {
  title: string;
  chapterNum: number;
  topicNum: number;
  blueprint?: string;
  duration?: string;
  difficulty?: string;
  objectives: Array<{ id: string; text: string }>;
  conceptSections: Array<{ id: string; title?: string; parts: any[] }>;
  framework: { blocks: any[] };
  workedExample: any;
  commonMistakes: Array<{ id: string; mistake: string; correction: string; why?: string }>;
  examStrategy: any;
  mostStudentsFail: any[];
  quickCheck: any[];
  tbsPractice?: { prompt: string; modelAnswer: string };
  scenarioApplication?: any;
  finalSummary?: { blocks: any[] };
  contentIntro?: string;
  derivedTitle?: string;
}

// ---------------- fused-heading normalization ----------------
/**
 * Some CPA documents (mostly REG/TCP, a couple of ISC) were exported without clean
 * heading paragraphs: the section label and the following text landed in one paragraph,
 * e.g. "🟡 Concept Explanation What Is …? Section 501(c)(3) …". Others kept sub-headings
 * as bold-only paragraphs. These helpers rebuild virtual headings before assembly so the
 * heading-driven importer treats those documents exactly like the clean ones.
 */
const SECTION_PREFIX_RE =
  /^([\u{1F000}-\u{1FAFF}\u2600-\u27BF\u{2B00}-\u{2BFF}⬀-⬿])\s*(Learning Objective|Concept Explanation|Core Framework|Logic\s*\/\s*Formula\s*\/\s*Framework|Worked Example(?:\s*\([^)]*\))?(?:\s*[—–-]\s*[^:]{1,60})?|Common Mistakes|Exam Strategy(?:\s*&\s*Tips)?|Quick Check(?:\s*\([^)]*\))?|Scenario-Based Application|Summary of Key Takeaways|Final Summary)(?=\s|[:—–-]|$)[:—–-]?\s*([\s\S]*)$/u;

function splitConceptHeading(rest: string): { title?: string; body: string } {
  const t = rest.trim();
  if (!t) return { body: "" };
  const question = t.match(/^(.{10,140}?\?)\s+(.+)$/);
  if (question) return { title: question[1].trim(), body: question[2].trim() };
  const sentence = t.match(/^([^.?!]{10,120}\.)\s+(.+)$/);
  if (sentence && sentence[1].split(/\s+/).length <= 18) {
    return { title: sentence[1].replace(/\.$/, "").trim(), body: sentence[2].trim() };
  }
  const colon = t.match(/^(.{5,100}:)\s+(.+)$/);
  if (colon) return { title: colon[1].trim(), body: colon[2].trim() };
  return { body: t };
}

function splitInlineFragments(text: string): string[] {
  const parts = text.split(/\s*🔹\s*/u).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [text];
}

type SeqEl = { type: "p"; rec: ParaRec } | { type: "tbl"; rows: Table };

function normalizeElems(seq: SeqEl[]): SeqEl[] {
  const out: SeqEl[] = [];
  for (const el of seq) {
    if (el.type !== "p") {
      out.push(el);
      continue;
    }
    const rec = el.rec;
    const fused = rec.text.match(SECTION_PREFIX_RE);
    if (fused) {
      const rest = (fused[3] ?? "").trim();
      const keyword = `${fused[1]} ${fused[2]}`.replace(/\s+/g, " ").trim();
      if (!rest) {
        out.push(el);
        continue;
      }
      out.push({ type: "p", rec: { ...rec, text: keyword, style: "Heading1", numId: null, ilvl: 0, boldRatio: 1 } });
      if (classifySection(keyword) === "concept") {
        const { title, body } = splitConceptHeading(rest);
        if (title) out.push({ type: "p", rec: { ...rec, text: title, style: "Heading2", numId: null, ilvl: 0, boldRatio: 0 } });
        if (body) out.push({ type: "p", rec: { ...rec, text: body, style: "", numId: null, ilvl: 0, boldRatio: 0 } });
      } else {
        for (const piece of splitInlineFragments(rest)) {
          out.push({ type: "p", rec: { ...rec, text: piece, style: "", numId: null, ilvl: 0, boldRatio: 0 } });
        }
      }
      continue;
    }

    // "Pro Tips for XXX Exam Day 🔹 …" — split the label from its fused bullet items.
    const proTips = rec.text.match(/^(Pro Tips for .{2,60}? Exam Day)\b[\s:—–-]*(.*)$/i);
    if (proTips && !/^Heading/i.test(rec.style)) {
      out.push({ type: "p", rec: { ...rec, text: proTips[1].trim(), style: "Heading3", numId: null, ilvl: 0 } });
      const rest = proTips[2].trim();
      if (rest) {
        for (const piece of splitInlineFragments(rest)) {
          out.push({ type: "p", rec: { ...rec, text: piece, style: "", numId: null, ilvl: 0, boldRatio: 0 } });
        }
      }
      continue;
    }

    // Bold short paragraph → virtual Heading3 (documents without real heading styles).
    if (
      rec.numId === null &&
      !/^Heading/i.test(rec.style) &&
      rec.boldRatio >= 0.6 &&
      rec.text.length <= 170 &&
      !/^[🔹•●▪✅❌✗✓]/u.test(rec.text) &&
      !/^(Answer|Explanation)\s*:/i.test(rec.text) &&
      !/^[A-D][.)]\s/.test(rec.text)
    ) {
      out.push({ type: "p", rec: { ...rec, text: rec.text, style: "Heading3" } });
      continue;
    }

    out.push(el);
  }
  return out;
}

function assemble(
  elems: Array<{ type: "p"; rec: ParaRec } | { type: "tbl"; rows: Table }>,
  fmtFor: (numId: string, ilvl: number) => string,
): ImportedTopic {
  blockSeq = 0;
  const seq = normalizeElems(elems.filter((e) => !(e.type === "p" && isSep(e.rec.text))));
  const firstP = seq.find((e) => e.type === "p") as { type: "p"; rec: ParaRec } | undefined;
  const rawTitle = firstP?.rec.text ?? "";
  const titleMatch = rawTitle.match(/^(\d+\.\d+)\s+(.+)$/);
  const chapterNum = firstP ? Number((rawTitle.match(/^(\d+)\.(\d+)/) || [])[1] ?? 0) : 0;
  const topicNum = firstP ? Number((rawTitle.match(/^(\d+)\.(\d+)/) || [])[2] ?? 0) : 0;
  const docTitle = (titleMatch ? titleMatch[2] : rawTitle).trim();

  const topic: ImportedTopic = {
    title: docTitle,
    chapterNum,
    topicNum,
    objectives: [],
    conceptSections: [],
    framework: { blocks: [] },
    workedExample: { given: [], steps: [], conclusion: "" },
    commonMistakes: [],
    examStrategy: { triggers: [] },
    mostStudentsFail: [],
    quickCheck: [],
  };

  let section: SectionId = "preamble";
  let inConceptRegion = false;
  let preambleParas: string[] = [];
  let derivedTitle = "";

  // ---- concept builder
  let conceptParts: any[] = [];
  let curPart: { kind: string; title?: string; text: string[]; blocks: any[] } | null = null;
  let lastPartKind = "body";
  let curConceptTitle: string | undefined;
  let conceptStarted = false;

  const pushPart = () => {
    if (!curPart) return;
    const text = joinText(curPart.text);
    if (!text && curPart.blocks.length === 0) {
      curPart = null;
      return;
    }
    const p: any = { id: bid("part"), kind: curPart.kind, text };
    if (curPart.title) p.title = curPart.title;
    if (curPart.blocks.length) p.blocks = curPart.blocks;
    conceptParts.push(p);
    curPart = null;
  };
  const startPart = (kind: string, title?: string) => {
    pushPart();
    lastPartKind = kind;
    curPart = { kind, title, text: [], blocks: [] };
  };
  const ensurePart = () => {
    if (!curPart) curPart = { kind: lastPartKind, title: undefined, text: [], blocks: [] };
    return curPart;
  };
  const conceptText = (t: string) => {
    const cur = ensurePart();
    if (cur.blocks.length) {
      const kind = cur.kind;
      pushPart();
      lastPartKind = kind;
      curPart = { kind, text: [], blocks: [] };
    }
    curPart!.text.push(t);
  };
  const conceptList = (items: any[], ordered: boolean) => {
    const cur = ensurePart();
    pushList(cur.blocks, items, ordered);
  };
  const conceptTable = (rows: Table) => {
    const cur = ensurePart();
    if (cur.text.length) {
      const kind = cur.kind;
      pushPart();
      lastPartKind = kind;
      curPart = { kind, text: [], blocks: [] };
    }
    pushTableBlock(curPart!.blocks, rows);
  };
  const flushConcept = () => {
    pushPart();
    if (conceptParts.length === 0) {
      curConceptTitle = undefined;
      conceptStarted = false;
      return;
    }
    const sec: any = { id: bid("concept"), parts: conceptParts };
    if (curConceptTitle) sec.title = curConceptTitle;
    topic.conceptSections.push(sec);
    conceptParts = [];
    curConceptTitle = undefined;
    conceptStarted = false;
  };
  const startConcept = (title?: string) => {
    flushConcept();
    curConceptTitle = title;
    conceptStarted = true;
  };

  // ---- worked example builder
  let workedScenario: string[] = [];
  let workedSteps: any[] = [];
  let curStep: { id: string; text: string; blocks: any[] } | null = null;
  let workedPre: any[] = [];
  let workedGiven: string[] = [];
  let workedConclusion = "";
  let workedInsight = "";
  const workedSink = () => (curStep ? curStep.blocks : workedPre);
  const flushStep = () => {
    if (!curStep) return;
    if (curStep.text || curStep.blocks.length) workedSteps.push(curStep);
    curStep = null;
  };
  const workedList = (items: any[], ordered: boolean) => pushList(workedSink(), items, ordered);
  const workedTable = (rows: Table) => pushTableBlock(workedSink(), rows);
  const workedText = (t: string) => pushTextBlock(workedSink(), [t]);

  // ---- framework / summary / scenario sinks
  let workedStepTitled = "";
  const fwBlocks: any[] = [];
  const summaryBlocks: any[] = [];
  const scenarioBlocks: any[] = [];

  // ---- exam strategy state
  const triggers: any[] = [];
  const groups: Array<{ id: string; title?: string; items: any[] }> = [];
  let curGroup: { id: string; title?: string; items: any[] } | null = null;
  let failMode = false;
  let curFail: any = null;
  let lastFailGroupTitle = "";
  const newGroup = (title?: string) => {
    if (curGroup && (curGroup.items?.length ?? 0) === 0) {
      // Consecutive headings (e.g. "Memory Aids" → "Rules of Conduct" → mnemonic)
      // describe one group; fold them into a single title instead of empty groups.
      if (title) curGroup.title = curGroup.title ? `${curGroup.title} — ${title}` : title;
      return curGroup;
    }
    curGroup = { id: bid("sg"), title, items: [] };
    groups.push(curGroup);
    return curGroup;
  };
  const groupItem = (text: string) => {
    if (!curGroup) newGroup();
    curGroup!.items.push(item(text));
  };

  let pendingMistakeRows: Table = [];

  for (let i = 0; i < seq.length; i++) {
    const el = seq[i];

    if (el.type === "tbl") {
      switch (section) {
        case "concept": conceptTable(el.rows); break;
        case "framework": pushTableBlock(fwBlocks, el.rows); break;
        case "worked": workedTable(el.rows); break;
        case "scenario": pushTableBlock(scenarioBlocks, el.rows); break;
        case "summary": pushTableBlock(summaryBlocks, el.rows); break;
        case "mistakes": pendingMistakeRows.push(...el.rows); break;
        case "strategy": {
          const header = (el.rows[0] ?? []).join(" ").toLowerCase();
          if (header.includes("phrasing") || header.includes("what it is really testing")) {
            for (const row of el.rows.slice(1)) {
              if (!row.some(Boolean)) continue;
              triggers.push({ id: bid("trig"), trigger: row[0] ?? "", action: row[1] ?? "", answer: row[2] ?? undefined });
            }
          } else {
            const block = tableBlock(el.rows);
            if (block) {
              for (const row of block.rows ?? []) groupItem(row.filter(Boolean).join(" — "));
              if (block.columns?.length) groupItem(block.columns.join(" — "));
            }
          }
          break;
        }
        default: break;
      }
      continue;
    }

    const rec = el.rec;
    const text = rec.text;
    if (!text || isSep(text)) continue;

    // title / blueprint / duration lines (first paragraphs only)
    if (i === 0) continue;
    if (/^Blueprint Area:/i.test(text) || /^Blueprint:/i.test(text)) {
      topic.blueprint = text.replace(/^Blueprint Area:\s*/i, "").replace(/^Blueprint:\s*/i, "").trim();
      continue;
    }
    if (/^Duration:/i.test(text)) {
      const m = text.match(/Duration:\s*(\d+)\s*(?:minutes?|min)?/i);
      if (m) topic.duration = m[1];
      const d = text.match(/Difficulty:\s*\[?([^\]|]+)\]?/i);
      if (d) topic.difficulty = d[1].trim();
      continue;
    }

    const level = headingLevel(rec);
    const sid = classifySection(text);
    // "Core Framework: …" is a normal sub-heading inside Concept Explanation unless it is
    // the emoji section banner (🔵 Logic / Formula / Framework). Treating it as a top-level
    // section would cut the concept card short.
    const isFrameworkSubhead =
      sid === "framework" && !EMOJI_START.test(text) && /^Core Framework\b/i.test(stripEmoji(text));

    if (sid && !isFrameworkSubhead && (level === 1 || level === 2 || EMOJI_START.test(text) || (level === 3 && stripEmoji(text).length <= 90))) {
      flushConcept();
      flushStep();
      section = sid;
      inConceptRegion = sid === "concept" || (sid === "framework" && inConceptRegion);
      if (sid !== "concept") curConceptTitle = undefined;
      curGroup = null;
      failMode = false;
      curFail = null;
      // fused scenario text after the heading
      const rest = stripEmoji(text).replace(/^[^:]+:\s*/, "");
      if (sid === "scenario" && rest && rest !== stripEmoji(text)) {
        topic.scenarioApplication = { scenario: rest, blocks: [] };
      }
      continue;
    }

    // A Heading2 inside a nested framework block starts the next concept.
    if (
      level === 2 && inConceptRegion && (section === "framework" || section === "concept") &&
      !/^Core Framework\b/i.test(stripEmoji(text))
    ) {
      section = "concept";
      startConcept(text);
      if (!derivedTitle && topic.conceptSections.length === 0) derivedTitle = text;
      continue;
    }

    switch (section) {
      case "preamble":
        if (level === 0 && !isListItem(rec)) preambleParas.push(text);
        break;

      case "objectives":
        if (isListItem(rec) || level === 0) {
          const t = clean(text);
          if (t && !/^By the end of this topic/i.test(t)) topic.objectives.push({ id: bid("obj"), text: t });
        }
        break;

      case "concept": {
        // Some documents style "Core Framework: …" as Heading2 inside Concept Explanation.
        // It is a part of the current concept, not a new concept title.
        const isPartHeading = level === 2 && !EMOJI_START.test(text) && /^Core Framework\b/i.test(stripEmoji(text));
        if (level === 2 && !isPartHeading) {
          startConcept(text);
          if (!derivedTitle) derivedTitle = text;
          break;
        }
        if (level === 2 || level === 3) {
          startPart(partKindOf(text), text);
          break;
        }
        const inline = text.match(INLINE_PART_RE);
        if (inline) {
          startPart(partKindOf(inline[1]), inline[1].trim());
          if (inline[2].trim()) conceptText(inline[2].trim());
          break;
        }
        if (isListItem(rec)) {
          const ordered = rec.numId ? fmtFor(rec.numId, rec.ilvl) !== "bullet" : false;
          conceptList([item(text)], ordered);
        } else {
          conceptText(text);
        }
        break;
      }

      case "framework": {
        if (level >= 2) { pushTitle(fwBlocks, text); break; }
        if (isListItem(rec)) {
          const ordered = rec.numId ? fmtFor(rec.numId, rec.ilvl) !== "bullet" : false;
          pushList(fwBlocks, [item(text)], ordered);
        } else if (kvSegments(text)) {
          pushTableBlock(fwBlocks, [["Item", "Value"], ...kvSegments(text)!.map((s) => {
            const idx = s.indexOf(": ");
            return idx === -1 ? [s, ""] : [s.slice(0, idx), s.slice(idx + 2)];
          })]);
        } else {
          pushTextBlock(fwBlocks, [text]);
        }
        break;
      }

      case "worked": {
        if (level === 2) {
          workedScenario.push(/^Scenario:/i.test(text) ? text.replace(/^Scenario:\s*/i, "") : text);
          break;
        }
        if (level === 3) {
          if (/^(step\s*\d+|situation\s+[A-Z]|\d+\.\s)/i.test(text)) {
            flushStep();
            curStep = { id: bid("step"), text, blocks: [] };
          } else if (/^(final answer|conclusion|key takeaway|summary)/i.test(text)) {
            flushStep();
            curStep = { id: bid("step"), text, blocks: [] };
            workedStepTitled = text;
          } else {
            pushTitle(workedSink(), text);
          }
          break;
        }
        if (/^Scenario:/i.test(text)) {
          workedScenario.push(text.replace(/^Scenario:\s*/i, ""));
          break;
        }
        if (/^✅?\s*Key Takeaway:/i.test(text) || /^✅\s*Key Takeaway/i.test(text)) {
          workedInsight = text.replace(/^✅\s*/i, "").trim();
          break;
        }
        if (/^Given:/i.test(text)) {
          const rest = text.replace(/^Given:\s*/i, "");
          if (rest) workedGiven.push(rest);
          break;
        }
        if (isListItem(rec)) {
          const ordered = rec.numId ? fmtFor(rec.numId, rec.ilvl) !== "bullet" : false;
          workedList([item(text)], ordered);
        } else {
          workedText(text);
        }
        break;
      }

      case "mistakes":
        // tables are collected; stray paragraphs (e.g. an intro) are ignored
        break;

      case "strategy": {
        if (/^Most Students Fail/i.test(text)) {
          failMode = true;
          curFail = null;
          break;
        }
        if (/^Memory Aids?/i.test(text)) {
          failMode = false;
          curFail = null;
          lastFailGroupTitle = "";
          break;
        }
        if (level === 2) {
          failMode = /most students fail/i.test(text);
          if (!failMode) newGroup(text);
          break;
        }
        if (level === 3) {
          if (failMode && /^\d+\.\s/.test(text)) {
            curFail = {
              id: bid("fail"),
              insight: text.replace(/^\d+\.\s*/, "").trim(),
              wrongExample: "",
              rightExample: "",
            };
            topic.mostStudentsFail.push(curFail);
            break;
          }
          if (!failMode) {
            newGroup(text);
          }
          break;
        }
        if (failMode) {
          if (/^(❌|✗|Wrong:)/i.test(text)) {
            if (curFail) curFail.wrongExample = text.replace(/^(❌|✗)\s*/i, "").replace(/^Wrong:\s*/i, "").trim();
          } else if (/^(✅|✓|Right:)/i.test(text)) {
            if (curFail) curFail.rightExample = text.replace(/^(✅|✓)\s*/i, "").replace(/^Right:\s*/i, "").trim();
          } else if (isListItem(rec) || /^[🔹•●▪]/.test(text)) {
            // Documents that list each failure as a plain bullet instead of a numbered sub-heading.
            const raw = text.replace(/^\d+\.\s*/, "").trim();
            const corrected = raw.match(/^(.*?)\s*\(Correction:\s*([\s\S]*)\)\s*$/i);
            curFail = {
              id: bid("fail"),
              insight: corrected ? corrected[1].trim() : raw,
              wrongExample: "",
              rightExample: corrected ? corrected[2].trim() : "",
            };
            topic.mostStudentsFail.push(curFail);
          } else if (curFail) {
            curFail.insight = `${curFail.insight} ${text}`.trim();
          }
          break;
        }
        if (isListItem(rec) || /^[🔹•●▪]/.test(text)) {
          groupItem(stripEmoji(text));
        } else {
          groupItem(text);
        }
        break;
      }

      case "quickcheck":
        // parsed in a dedicated pass below
        break;

      case "scenario": {
        if (!topic.scenarioApplication) topic.scenarioApplication = { blocks: [] };
        if (/^Scenario:/i.test(text) && !topic.scenarioApplication.scenario) {
          topic.scenarioApplication.scenario = text.replace(/^Scenario:\s*/i, "");
        } else if (level >= 2) {
          pushTitle(scenarioBlocks, text);
        } else if (isListItem(rec)) {
          const ordered = rec.numId ? fmtFor(rec.numId, rec.ilvl) !== "bullet" : false;
          pushList(scenarioBlocks, [item(text)], ordered);
        } else {
          pushTextBlock(scenarioBlocks, [text]);
        }
        break;
      }

      case "summary": {
        if (level >= 2) pushTitle(summaryBlocks, text);
        else if (isListItem(rec)) {
          const ordered = rec.numId ? fmtFor(rec.numId, rec.ilvl) !== "bullet" : false;
          pushList(summaryBlocks, [item(text)], ordered);
        } else pushTextBlock(summaryBlocks, [text]);
        break;
      }
    }
  }

  flushConcept();
  flushStep();
  if (workedStepTitled && curStep) void curStep;

  // ---- common mistakes from collected table rows
  {
    const rows = pendingMistakeRows;
    let start = 0;
    if (rows.length && /mistake/i.test(rows[0][0] ?? "") && /correction/i.test(rows[0][1] ?? "")) start = 1;
    for (let r = start; r < rows.length; r++) {
      const row = rows[r];
      if (!row.some(Boolean)) continue;
      topic.commonMistakes.push({
        id: bid("cm"),
        mistake: row[0] ?? "",
        correction: row[1] ?? "",
        why: row[2] || undefined,
      });
    }
  }

  // ---- quick check pass (paragraph scan inside the Quick Check section)
  {
    const rawParas: string[] = [];
    let sec: SectionId = "preamble";
    for (const el of seq) {
      if (el.type !== "p") continue;
      const t = el.rec.text;
      const sid = classifySection(t);
      const level = headingLevel(el.rec);
      const isFrameworkSubhead =
        sid === "framework" && !EMOJI_START.test(t) && /^Core Framework\b/i.test(stripEmoji(t));
      if (sid && !isFrameworkSubhead && (level === 1 || level === 2 || EMOJI_START.test(t) || (level === 3 && stripEmoji(t).length <= 90))) {
        sec = sid;
        continue;
      }
      if (sec === "quickcheck" && level <= 3) rawParas.push(t);
    }

    const isQStart = (t: string) =>
      /^Q\d+\s*\(/.test(t) || /^Question\s+\d+/i.test(t) || /^Bonus Question/i.test(t) || /^\*\*Question\s+\d+/.test(t);
    const isOptStart = (t: string) => /^[A-D][.)]\s/.test(t);
    const isAnswerLine = (t: string) => /^(✅\s*)?(Model\s+)?Answer:/i.test(t) || (/^✅/.test(t) && /Answer:/i.test(t));
    const isExplanation = (t: string) => /^Explanation:/i.test(t);
    const isEssayStart = (t: string) => /Mini-Essay/i.test(t);

    const stripQuestionNumber = (t: string) =>
      t.replace(/^\*\*/, "").replace(/\*\*/g, "")
        .replace(/^Question\s+\d+\s*(?:\([^)]*\))?\s*[:—–-]\s*/i, "")
        .replace(/^Question\s+\d+\s*(?:\([^)]*\))?\s*/i, "")
        .replace(/^Bonus Question\s*[:—–-]\s*/i, "")
        .replace(/^Q\d+\s*\([^)]*\)\s*:\s*/, "")
        .trim();

    const cleanAnswerText = (t: string) =>
      t
        .replace(/^✅\s*Model Answer:\s*/i, "")
        .replace(/^Model Answer:\s*/i, "")
        .replace(/^✅\s*Answer:\s*[A-D]\s*[.:—-]?\s*/i, "")
        .replace(/^Answer:\s*[A-D]\s*[.:—-]?\s*/i, "")
        .replace(/^✅\s*Answer:\s*/i, "")
        .replace(/^Answer:\s*/i, "")
        .replace(/^Explanation:\s*/i, "")
        .trim();

    let i = 0;
    while (i < rawParas.length) {
      const start = rawParas[i];
      if (!isQStart(start) && !isEssayStart(start)) {
        i++;
        continue;
      }
      const title = stripQuestionNumber(start);
      i++;
      const stemParts: string[] = [];
      const options: string[] = [];
      let answerRaw = "";
      let explanationRaw = "";
      // The question-number heading sometimes carries the whole question (stem + options +
      // answer) in one paragraph; split it the same way as fused body paragraphs.
      if (title) {
        const splitTitle = splitOptions(title);
        if (splitTitle && splitTitle.options.length >= 2 && splitTitle.question) {
          stemParts.push(splitTitle.question);
          options.push(...splitTitle.options);
          if (splitTitle.answer) answerRaw = splitTitle.answer;
        } else {
          stemParts.push(title);
        }
      }

      while (i < rawParas.length && !isQStart(rawParas[i]) && !isEssayStart(rawParas[i])) {
        const p = rawParas[i];
        if (isAnswerLine(p)) {
          answerRaw = (answerRaw ? answerRaw + " " : "") + p;
        } else if (isExplanation(p)) {
          explanationRaw = (explanationRaw ? explanationRaw + " " : "") + p;
        } else if (isOptStart(p)) {
          const split = splitOptions(p);
          if (split && split.options.length >= 2 && !split.question) {
            options.push(...split.options);
            if (split.answer) answerRaw = (answerRaw ? answerRaw + " " : "") + split.answer;
          } else {
            const [optText, ans] = splitAtAnswer(p.replace(/^[A-D][.)]\s*/, ""));
            options.push(optText);
            if (ans) answerRaw = (answerRaw ? answerRaw + " " : "") + ans;
          }
        } else if (options.length === 0 && !answerRaw && !explanationRaw) {
          // Options are sometimes fused into the question paragraph ("… correct? A) … B) …").
          const split = splitOptions(p);
          if (split && split.options.length >= 2 && split.question) {
            stemParts.push(split.question);
            options.push(...split.options);
            if (split.answer) answerRaw = (answerRaw ? answerRaw + " " : "") + split.answer;
          } else {
            stemParts.push(p);
          }
        } else if (options.length) {
          options[options.length - 1] += " " + p;
        } else {
          stemParts.push(p);
        }
        i++;
      }

      const stem = stemParts.join(" ").replace(/\s+/g, " ").trim();
      const ansMatch = answerRaw.match(/(?:✅\s*)?(?:Model\s+)?Answer:\s*([A-D])\b/i);
      const correctIndex = ansMatch ? "ABCD".indexOf(ansMatch[1].toUpperCase()) : -1;
      const explanation = [answerRaw, explanationRaw]
        .join(" ")
        .replace(/(?:✅\s*)?(?:Model\s+)?Answer:\s*[A-D]\s*[.:—-]?/i, "")
        .replace(/^Explanation:\s*/i, "")
        .replace(/\s+/g, " ")
        .trim();

      if (options.length >= 2 && correctIndex >= 0) {
        topic.quickCheck.push({
          question: stem || title,
          options,
          correctIndex,
          explanation: explanation || undefined,
        });
      } else if (!options.length && (answerRaw || explanationRaw)) {
        // Scenario / essay question: keep it as Task-Based Simulation practice.
        const prompt = stem || title;
        const modelAnswer = cleanAnswerText([answerRaw, explanationRaw].join(" "));
        if (prompt && modelAnswer && !topic.tbsPractice) topic.tbsPractice = { prompt, modelAnswer };
      }
    }
  }

  // ---- worked example finalisation
  {
    const scenario = workedScenario.join(" ").replace(/\s+/g, " ").trim();
    if (scenario) topic.workedExample.scenario = scenario;
    if (workedGiven.length) topic.workedExample.given = workedGiven;
    else {
      const kv = kvSegments(scenario);
      if (kv) topic.workedExample.given = kv;
    }

    if (workedPre.length) {
      if (workedSteps.length === 0) {
        workedSteps.push({ id: bid("step"), text: "Solution", blocks: workedPre });
      } else {
        workedSteps[0].blocks = [...workedPre, ...(workedSteps[0].blocks ?? [])];
      }
    }

    const finalStep = [...workedSteps].reverse().find((s) => /^(final answer|conclusion|summary)/i.test(s.text ?? ""));
    if (finalStep) {
      workedConclusion = (finalStep.blocks?.length ? blocksToText(finalStep.blocks) : "").trim();
    }
    if (!workedConclusion) {
      const last = workedSteps[workedSteps.length - 1];
      if (last && /^(final answer|conclusion|summary)/i.test(last.text ?? "")) {
        workedConclusion = blocksToText(last.blocks ?? []).trim();
      }
    }
    if (!workedConclusion) {
      const all = [...workedSteps.flatMap((s) => s.blocks ?? []), ...workedPre];
      const conclusionBlock = all.find((b) => /conclusion|final answer/i.test(String(b.title ?? "")));
      if (conclusionBlock) workedConclusion = String(conclusionBlock.text ?? "").trim();
    }
    topic.workedExample.steps = workedSteps;
    topic.workedExample.conclusion = workedConclusion;
    if (workedInsight) topic.workedExample.examInsight = workedInsight;
    if (
      !topic.workedExample.scenario &&
      !topic.workedExample.steps.length &&
      !topic.workedExample.conclusion
    ) {
      topic.workedExample = undefined as never;
    }
  }

  // ---- exam strategy finalisation
  {
    const cleanedGroups = groups.filter((g) => g.items.length > 0);
    const es: any = {};
    if (triggers.length) es.triggers = triggers;
    if (cleanedGroups.length) es.shortcuts = cleanedGroups;
    topic.examStrategy = Object.keys(es).length ? es : undefined as never;
  }

  if (scenarioBlocks.length) {
    topic.scenarioApplication = { ...(topic.scenarioApplication ?? {}), blocks: scenarioBlocks };
  }
  // The banner "🔵 Logic / Formula / Framework" opens a framework section that runs until
  // the next document section; without this the collected blocks were silently dropped.
  if (fwBlocks.length) topic.framework = { blocks: fwBlocks };
  if (summaryBlocks.length) topic.finalSummary = { blocks: summaryBlocks };

  // ---- preamble / intro
  const intro = preambleParas.join("\n\n").trim();
  if (intro) topic.contentIntro = intro;

  topic.derivedTitle = derivedTitle || undefined;
  return topic;
}

// ---------------- main ----------------
function slugify(title: string): string {
  return title.toLowerCase().replace(/^[\d.]+\s+/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

function cleanTitle(t: string): string {
  return t
    .replace(/\s*[—–-]\s*\d+\s*(?:min|minutes)\s*(?:[—–-]\s*\[[^\]]*\])?\s*$/i, "")
    .replace(/\s*\(\s*\d+\s*(?:min|minutes)\s*\)\s*/i, " ")
    .replace(/\s*\[[^\]]*\]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function titleLooksInvalid(t: string): boolean {
  const s = stripEmoji(t).trim();
  return (
    !s ||
    /^(Learning Objective|Concept Explanation|Core Framework|Worked Example|Common Mistakes|Exam Strategy|Quick Check|Summary of Key Takeaways|Final Summary|Chapter\s+\d+)/i.test(s) ||
    s.length > 110
  );
}

async function loadTocTitles(part: string): Promise<Map<string, string>> {
  const file = path.join(CPA_CONTENT, `${part} 2026`, TOC_FILES[part] ?? "");
  const map = new Map<string, string>();
  if (!TOC_FILES[part] || !fs.existsSync(file)) return map;
  const { elems } = await parseDocx(file);
  const add = (key: string, raw: string) => {
    const title = cleanTitle(raw.replace(/^Chapter\s+\d+\s*:\s*/i, "").trim());
    if (title && !map.has(key)) map.set(key, title);
  };
  for (const el of elems) {
    if (el.type !== "p") continue;
    const t = el.rec.text;
    const direct = t.match(/^(\d+\.\d+)\s+(.+)$/);
    if (direct) add(direct[1], direct[2]);
    const inline = t.matchAll(/(\d+\.\d+)\s+(.+?)\s*(?:[—–-]\s*)?\(?\d+\s*(?:min|minutes)\)?/g);
    for (const m of inline) add(m[1], m[2]);
  }
  return map;
}

async function main() {
  config({ path: ".env.production", override: true });
  const { prisma } = await import("../lib/prisma.ts");

  const cert = await prisma.certification.findFirst({ where: { slug: "cpa" }, select: { id: true } });
  if (!cert) throw new Error("CPA certification not found");

  const problems: string[] = [];
  const report: any[] = [];

  for (const part of PARTS) {
    if (PART_FILTER && PART_FILTER !== part) continue;
    const dir = path.join(CPA_CONTENT, `${part} 2026`);
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".docx") && !f.startsWith("~$")).sort();
    const toc = await loadTocTitles(part);
    console.log(`\n== ${part}: ${files.length} files (toc titles ${toc.size})`);

    let book = await prisma.book.findFirst({ where: { certificationId: cert.id, title: part }, select: { id: true } });
    if (!book) {
      if (APPLY) {
        const maxOrder = await prisma.book.aggregate({ where: { certificationId: cert.id }, _max: { order: true } });
        book = await prisma.book.create({
          data: { certificationId: cert.id, title: part, slug: part.toLowerCase(), order: (maxOrder._max.order ?? 0) + 1 },
        });
        console.log(`  created book ${part}`);
      } else {
        console.log(`  [dry] would create book ${part}`);
      }
    }

    const chapterIds = new Map<number, string>();
    if (book) {
      const existing = await prisma.chapter.findMany({ where: { bookId: book.id }, select: { id: true, order: true } });
      for (const ch of existing) chapterIds.set(ch.order, ch.id);
    }

    for (const file of files) {
      if (!/^\d+\.\d+\.docx$/i.test(file)) {
        console.log(`SKIP ${part}/${file} (not a numbered topic file)`);
        continue;
      }
      const full = path.join(dir, file);
      try {
        const { elems, fmtFor } = await parseDocx(full);
        const t = assemble(elems, fmtFor);
        // The filename number (X.Y.docx) is authoritative.
        const fm = /^(\d+)\.(\d+)\.docx$/i.exec(file)!;
        t.chapterNum = Number(fm[1]);
        t.topicNum = Number(fm[2]);

        const tocTitle = toc.get(`${t.chapterNum}.${t.topicNum}`);
        const docTitle = cleanTitle(t.title);
        const title = !titleLooksInvalid(docTitle) ? docTitle : (tocTitle ?? t.derivedTitle ?? `Topic ${t.chapterNum}.${t.topicNum}`);
        t.title = title;
        const slug = `${slugify(part)}-${slugify(title)}`;

        const issues: string[] = [];
        if (t.objectives.length === 0) issues.push("no objectives");
        if (t.conceptSections.length === 0) issues.push("no concepts");
        if (t.quickCheck.length === 0) issues.push("no quickCheck");
        if (t.commonMistakes.length === 0) issues.push("no mistakes");
        if (!t.finalSummary?.blocks?.length) issues.push("no finalSummary");

        const rec = {
          part, file, title, chapter: t.chapterNum, topic: t.topicNum, slug,
          objectives: t.objectives.length,
          concepts: t.conceptSections.length,
          parts: t.conceptSections.reduce((a, c) => a + c.parts.length, 0),
          tables: t.conceptSections.reduce((a, c) => a + c.parts.reduce((b: number, p: any) => b + (p.blocks ?? []).filter((x: any) => x.kind === "table").length, 0), 0),
          frameworkBlocks: t.framework.blocks.length,
          workedSteps: t.workedExample?.steps?.length ?? 0,
          mistakes: t.commonMistakes.length,
          triggers: t.examStrategy?.triggers?.length ?? 0,
          failurePoints: t.mostStudentsFail.length,
          quickCheck: t.quickCheck.length,
          hasTbs: !!t.tbsPractice,
          hasScenario: !!t.scenarioApplication?.scenario,
          finalBlocks: t.finalSummary?.blocks?.length ?? 0,
          issues,
        };
        report.push(rec);
        if (issues.length) problems.push(`${part}/${file}: ${issues.join(", ")}`);

        if (APPLY && book) {
          let chapterId = chapterIds.get(t.chapterNum);
          if (!chapterId) {
            const created = await prisma.chapter.create({
              data: {
                bookId: book.id,
                certificationId: cert.id,
                title: `Chapter ${t.chapterNum}`,
                slug: `${slugify(part)}-chapter-${t.chapterNum}`,
                order: t.chapterNum,
              },
            });
            chapterId = created.id;
            chapterIds.set(t.chapterNum, chapterId);
          }

          const rich: any = {
            objectives: t.objectives.length ? t.objectives : undefined,
            conceptSections: (() => {
              // Re-shape the imported prose into the typed part cards (definition /
              // plain language / example / exam insight / tip / trap / rule / bullets)
              // without touching any wording; simulators ride along on the section.
              const enriched = enrichConceptSections(t.conceptSections) ?? t.conceptSections;
              t.conceptSections = enriched;
              return enriched.length ? enriched : undefined;
            })(),
            framework: t.framework.blocks.length ? { blocks: t.framework.blocks } : undefined,
            workedExample: t.workedExample,
            commonMistakes: t.commonMistakes.length ? t.commonMistakes : undefined,
            examStrategy: t.examStrategy,
            mostStudentsFail: t.mostStudentsFail.length ? t.mostStudentsFail : undefined,
            quickCheck: t.quickCheck.length ? t.quickCheck : undefined,
            tbsPractice: t.tbsPractice,
            scenarioApplication:
              t.scenarioApplication?.scenario || t.scenarioApplication?.blocks?.length ? t.scenarioApplication : undefined,
            finalSummary: t.finalSummary,
            learningTimeMinutes: t.duration ? Number(t.duration) || undefined : undefined,
          };

          const introParts = [
            t.blueprint ? `Blueprint Area: ${t.blueprint}` : "",
            t.contentIntro ?? "",
          ].filter(Boolean);
          const intro = introParts.join("\n\n").trim();

          const existingTopic = await prisma.topic.findFirst({
            where: { chapterId, order: t.topicNum },
            select: { id: true, slug: true, richContent: true },
          });

          if (existingTopic) {
            const prevRich: any = existingTopic.richContent ?? {};
            const prevSims = new Map<string, any>();
            const prevByIndex: any[] = [];
            for (const [idx, cs] of (prevRich.conceptSections ?? []).entries()) {
              prevByIndex[idx] = cs?.simulator;
              const key = String(cs?.title ?? "").trim().toLowerCase();
              if (key && cs?.simulator) prevSims.set(key, cs.simulator);
            }
            const conceptSections = (rich.conceptSections ?? []).map((cs: any, idx: number) => {
              const key = String(cs.title ?? "").trim().toLowerCase();
              const sim = (key && prevSims.get(key)) || prevByIndex[idx];
              return sim ? { ...cs, simulator: sim } : cs;
            });
            await prisma.topic.update({
              where: { id: existingTopic.id },
              data: {
                title,
                order: t.topicNum,
                content: intro || null,
                richContent: { ...rich, conceptSections: conceptSections.length ? conceptSections : undefined } as never,
                isPublished: true,
              },
            });
          } else {
            await prisma.topic.create({
              data: {
                chapterId,
                title,
                slug,
                order: t.topicNum,
                content: intro || undefined,
                richContent: rich as never,
                isPublished: true,
              },
            });
          }
        }

        console.log(
          `${issues.length ? "ISSUE" : "OK   "} ${part}/${file} "${t.title}" obj=${rec.objectives} concepts=${rec.concepts} parts=${rec.parts} tables=${rec.tables} qc=${rec.quickCheck}` +
            `${issues.length ? " [" + issues.join(",") + "]" : ""}`,
        );
      } catch (e: any) {
        problems.push(`${part}/${file}: ERROR ${e.message}`);
        console.log(`ERR  ${part}/${file} ${e.message}`);
      }
    }
  }

  console.log(`\nSUMMARY apply=${APPLY} topics=${report.length} problems=${problems.length}`);
  for (const p of problems.slice(0, 40)) console.log(`  ${p}`);
  fs.writeFileSync(
    path.join(process.env.TEMP ?? ".", "cpa-import-report.json"),
    JSON.stringify({ problems, report }, null, 2),
  );
  console.log(`report=${path.join(process.env.TEMP ?? ".", "cpa-import-report.json")}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
