/**
 * Imports CPA (2026) topic documents into the website topic template.
 *
 * Sources (2026 folders only):
 *   C:\Users\Repair\Desktop\Accounting Platform\CPA\Content\<PART> 2026\X.Y.docx
 *   for PART in FAR, AUD, REG, TCP, ISC, BAR.
 *
 * Creates books/chapters/topics under the CPA certification when missing and fills
 * richContent in the document-template shape used by the study page:
 * objectives, conceptSections[].parts (definition/body/example/examInsight/analogy),
 * framework.blocks, workedExample (steps with blocks), commonMistakes, examStrategy
 * (triggers + shortcut groups + lists), quickCheck, tbsPractice, scenarioApplication,
 * finalSummary. Existing simulators are always preserved.
 *
 *   pnpm exec tsx scripts/import-cpa-topics.mts              # dry-run report (no writes)
 *   pnpm exec tsx scripts/import-cpa-topics.mts --apply      # create/update + backup first
 *   pnpm exec tsx scripts/import-cpa-topics.mts --apply --part FAR
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

const APPLY = process.argv.includes("--apply");
const PART_FILTER = (() => {
  const i = process.argv.indexOf("--part");
  return i !== -1 ? process.argv[i + 1] : null;
})();
const PARTS = ["FAR", "AUD", "REG", "TCP", "ISC", "BAR"];
const CPA_CONTENT = "C:\\Users\\Repair\\Desktop\\Accounting Platform\\CPA\\Content";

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
  if (zip.file("word/numbering.xml")) numberingXml = await zip.file("word/numbering.xml").async("string");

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
const isArrow = (t: string) => /^[↓↑→➔➜⬇⬆]/.test(t);
const clean = (t: string) => t.replace(/^[•\-–—]\s*/, "").trim();
const EMOJI_RE = /^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u{2B00}-\u{2BFF}⬀-⬿✅❌]\s*/u;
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

function parseQuestionStem(raw: string): { question: string; correctIndex: number; explanation?: string } | null {
  const expIdx = raw.indexOf(" Explanation:");
  const main = expIdx > 0 ? raw.slice(0, expIdx).trim() : raw;
  const explanation = expIdx > 0 ? raw.slice(expIdx + " Explanation:".length).trim() : undefined;
  const ansMatch = main.match(/✅\s*Answer:\s*([A-D])/i) || main.match(/\bAnswer:\s*([A-D])\b/);
  if (!ansMatch) return null;
  const correctIndex = "ABCD".indexOf(ansMatch[1].toUpperCase());
  const split = splitOptions(main.slice(0, ansMatch.index).trim());
  if (!split || split.options.length < 2) return null;
  return { question: split.question, correctIndex, explanation };
}

// ---------------- section classification ----------------
type SectionId =
  | "objectives" | "concept" | "framework" | "worked" | "mistakes"
  | "strategy" | "quickcheck" | "scenario" | "summary" | "preamble";

function classifySection(text: string): SectionId | null {
  const t = stripEmoji(text);
  if (/^Learning Objective/.test(t)) return "objectives";
  if (/^Concept Explanation/.test(t)) return "concept";
  if (/^Core Framework/.test(t)) return "framework";
  if (/^Worked Example/.test(t)) return "worked";
  if (/^Common Mistakes/.test(t)) return "mistakes";
  if (/^Exam Strategy/.test(t)) return "strategy";
  if (/^Quick Check/.test(t)) return "quickcheck";
  if (/^Scenario-Based Application/.test(t)) return "scenario";
  if (/^(Final Summary|Summary of Key Takeaways)/.test(t)) return "summary";
  return null;
}

const EMOJI_START = /^[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u{2B00}-\u{2BFF}⬀-⬿]/u;
const isSectionHeading = (t: string) => EMOJI_START.test(t) && classifySection(t) !== null && t.length <= 120;

function isHeadingLike(text: string, rec: ParaRec): boolean {
  if (rec.numId) return false;
  if (text.length > 88 || text.split(/\s+/).length > 13) return false;
  if (/[,;:]$/.test(text) || /[.!?]$/.test(text)) return false;
  if (/^[A-D][.)]/.test(text)) return false;
  return rec.boldRatio > 0.75 || /^[A-Z0-9]/.test(text) && !/[.!?]$/.test(text) && text.length <= 70 && (rec.boldRatio > 0.4 || /^[A-Z][A-Za-z ]{2,}$/.test(text.replace(/\d+\.\s*/, "")));
}

function isListItem(rec: ParaRec): boolean {
  return rec.numId !== null || rec.style === "ListParagraph" || /^•\s/.test(rec.text);
}

// ---------------- block building ----------------
let blockSeq = 0;
const bid = (prefix: string) => `${prefix}-${++blockSeq}`;
const item = (text: string) => ({ id: bid("item"), text: clean(text) });

function joinParas(texts: string[]): string {
  return texts.map((t) => t.trim()).filter(Boolean).join("\n\n");
}

interface BlockSink {
  blocks: any[];
}
function pushTextBlock(sink: BlockSink, texts: string[]) {
  const text = joinParas(texts);
  if (!text) return;
  const last = sink.blocks[sink.blocks.length - 1];
  if (last && (last.kind === "notes" || last.kind === "text") && !last.title) {
    last.text = `${last.text}\n\n${text}`;
  } else {
    sink.blocks.push({ id: bid("blk"), kind: "text", text });
  }
}
function pushTitle(sink: BlockSink, title: string) {
  sink.blocks.push({ id: bid("blk"), kind: "text", title, text: "" });
}
function pushBlock(sink: BlockSink, block: any) {
  sink.blocks.push(block);
}
function pushTableBlock(sink: BlockSink, rows: Table, title?: string) {
  if (!rows.length) return;
  const header = rows[0];
  const isHeader = rows.length > 1 && header.every((c) => c.length <= 60) && header.some((c) => c.length > 0);
  const block: any = {
    id: bid("blk"),
    kind: "table",
    ...(title ? { title } : {}),
    columns: isHeader ? header : [],
    rows: isHeader ? rows.slice(1) : rows,
  };
  sink.blocks.push(block);
}
function pushKvBlock(sink: BlockSink, segments: string[]) {
  const pairs = segments.map((s) => {
    const i = s.indexOf(": ");
    return i === -1 ? [s, ""] : [s.slice(0, i + 1), s.slice(i + 2)];
  });
  sink.blocks.push({
    id: bid("blk"),
    kind: "table",
    columns: ["Item", "Value"],
    rows: pairs,
  });
}

function isFlowText(text: string): boolean {
  return text.length <= 340 && (text.match(/→/g) ?? []).length >= 3;
}

interface SinkOpts {
  fmtFor: (numId: string, ilvl: number) => string;
}

/** Consumes a run of list items starting at idx; appends bulletList/steps blocks. */
function consumeList(
  seq: Array<{ type: "p"; rec: ParaRec } | { type: "tbl"; rows: Table }>,
  start: number,
  sink: BlockSink,
  fmtFor: SinkOpts["fmtFor"],
): number {
  let i = start;
  const items: any[] = [];
  let fmt = "bullet";
  while (i < seq.length) {
    const el = seq[i];
    if (el.type !== "p") break;
    const rec = el.rec;
    if (!isListItem(rec)) break;
    if (rec.numId) fmt = fmtFor(rec.numId, rec.ilvl);
    const t = clean(rec.text);
    if (t) items.push(item(t));
    i++;
  }
  if (items.length === 0) return start + 1;
  if (fmt === "bullet" || fmt === "none") {
    pushBlock(sink, { id: bid("blk"), kind: "bulletList", items });
  } else {
    pushBlock(sink, { id: bid("blk"), kind: "steps", steps: items });
  }
  return i;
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
  conceptSections: Array<{ id: string; title?: string; parts: Array<{ id: string; kind: string; text: string }> }>;
  framework: { mnemonic?: string; blocks: any[] };
  workedExample: { scenario?: string; given: string[]; steps: Array<{ id: string; text: string; reasoning?: string; blocks?: any[] }>; conclusion: string; examInsight?: string };
  commonMistakes: Array<{ id: string; mistake: string; correction: string; why?: string }>;
  examStrategy: any;
  quickCheck: Array<{ question: string; options: string[]; correctIndex: number; explanation?: string }>;
  tbsPractice?: { prompt: string; modelAnswer: string };
  scenarioApplication?: { scenario?: string; blocks: any[]; insight?: string };
  finalSummary?: { blocks: any[] };
  contentIntro?: string;
}

function assemble(elems: Array<{ type: "p"; rec: ParaRec } | { type: "tbl"; rows: Table }>, fmtFor: SinkOpts["fmtFor"]): ImportedTopic {
  blockSeq = 0;
  const seq = elems.filter((e) => !(e.type === "p" && isSep(e.rec.text)));
  const firstP = seq.find((e) => e.type === "p") as { type: "p"; rec: ParaRec };
  const titleMatch = firstP.rec.text.match(/^(\d+)\.(\d+)\s+(.+)$/);
  const chapterNum = titleMatch ? Number(titleMatch[1]) : 0;
  const topicNum = titleMatch ? Number(titleMatch[2]) : 0;
  const title = titleMatch ? titleMatch[3].trim() : firstP.rec.text;

  const topic: ImportedTopic = {
    title,
    chapterNum,
    topicNum,
    objectives: [],
    conceptSections: [],
    framework: { blocks: [] },
    workedExample: { given: [], steps: [], conclusion: "" },
    commonMistakes: [],
    examStrategy: { triggers: [] },
    quickCheck: [],
  };

  let section: SectionId = "preamble";
  let preambleParas: string[] = [];
  let conceptSink: { title?: string; paras: string[] } | null = null;
  let conceptParas: string[] = [];
  const flushConcept = () => {
    if (!conceptSink && conceptParas.length === 0) return;
    const defs: Array<{ kind: string; texts: string[] }> = [];
    for (const raw of conceptParas) {
      const t = raw.trim();
      if (!t) continue;
      if (/^Definition:/i.test(t) || /^Plain Language:/i.test(t) || /^Example:/i.test(t) || /^Analogy:/i.test(t) || /^Exam Insight:/i.test(t)) {
        const kind = t.split(":")[0].toLowerCase().replace(/\s+/g, "");
        const body = "Definition".localeCompare("Definition") === 0 && /^Definition:/i.test(t)
          ? t.slice(t.indexOf(":") + 1).trim()
          : t.slice(t.indexOf(":") + 1).trim();
        defs.push({ kind: kind === "plainlanguage" ? "definition" : kind, texts: body ? [body] : [] });
      } else if (defs.length === 0) {
        defs.push({ kind: "body", texts: [t] });
      } else {
        defs[defs.length - 1].texts.push(t);
      }
    }
    const parts = defs
      .filter((d) => d.texts.join(" ").trim())
      .map((d) => ({ id: bid("part"), kind: d.kind, text: joinParas(d.texts) }));
    const cs: any = { id: bid("concept"), parts };
    if (conceptSink?.title) cs.title = conceptSink.title;
    topic.conceptSections.push(cs);
    conceptSink = null;
    conceptParas = [];
  };

  let workedSink: BlockSink = { blocks: [] };
  let workedSteps: ImportedTopic["workedExample"]["steps"] = [];
  let curStep: { id: string; text: string; blocks: any[] } | null = null;
  const flushStep = () => {
    if (!curStep) return;
    workedSteps.push({ id: curStep.id, text: curStep.text, ...(curStep.blocks.length ? { blocks: curStep.blocks } : {}) });
    curStep = null;
  };
  let scenarioSink: BlockSink = { blocks: [] };
  let summarySink: BlockSink = { blocks: [] };
  let strategySink: BlockSink = { blocks: [] };

  let pendingTbs: { prompt: string } | null = null;
  let afterShortcutHeading = false;

  const addConceptPara = (t: string) => { conceptParas.push(t); };

  for (let i = 0; i < seq.length; i++) {
    const el = seq[i];
    if (el.type === "tbl") {
      const rows = el.rows;
      if (section === "concept") { /* tables inside concept go to a framework-style block in body part */ addConceptPara(`[TABLE:${rows.length}x${rows[0]?.length ?? 0}]`); }
      else if (section === "framework") pushTableBlock({ blocks: topic.framework.blocks }, rows);
      else if (section === "worked") {
        if (curStep) pushTableBlock({ blocks: curStep.blocks }, rows);
        else pushTableBlock(workedSink, rows);
      } else if (section === "scenario") pushTableBlock(scenarioSink, rows);
      else if (section === "summary") pushTableBlock(summarySink, rows);
      else if (section === "strategy") pushTableBlock(strategySink, rows);
      continue;
    }
    const rec = el.rec;
    let text = rec.text;
    if (!text || isSep(text)) continue;

    // Title + blueprint/duration
    if (i === 0 || (section === "preamble" && /^(\d+\.\d+)\s/.test(text) && i < 3)) {
      continue;
    }
    if (/^Blueprint Area:/.test(text) || /^Blueprint:/.test(text)) {
      topic.blueprint = text.replace(/^Blueprint Area:\s*/, "").replace(/^Blueprint:\s*/, "").trim();
      continue;
    }
    if (/^Duration:/.test(text)) {
      const m = text.match(/Duration:\s*([^\|]+)(?:\|\s*Difficulty:\s*\[?([^\]]+)\]?)?/i);
      if (m) { topic.duration = m[1].trim(); if (m[2]) topic.difficulty = m[2].trim(); }
      continue;
    }

    if (EMOJI_START.test(text)) {
      const sid = classifySection(text);
      if (sid && text.length <= 120) {
        flushConcept();
        flushStep();
        section = sid;
        // fused remainder after the heading (e.g. Exam Strategy intro or Scenario:)
        let rest = stripEmoji(text).replace(/^(Learning Objective|Concept Explanation|Core Framework[^:]*|Worked Example[^:]*|Common Mistakes|Exam Strategy & Tips|Quick Check[^:]*|Scenario-Based Application|Final Summary Table|Summary of Key Takeaways)\s*:?\s*/i, "").trim();
        const scenIdx = rest.indexOf(" Scenario:");
        if (scenIdx > 0) {
          const before = rest.slice(0, scenIdx).trim();
          const scen = rest.slice(scenIdx + 1).trim();
          if (before) {
            if (sid === "strategy") pushTextBlock(strategySink, [before]);
            else if (sid === "worked") { /* ignore */ }
            else if (sid === "concept") addConceptPara(before);
            else if (sid === "scenario") { topic.scenarioApplication = { scenario: scen, blocks: [] }; }
            else if (sid === "preamble") preambleParas.push(before);
          }
          if (sid === "scenario" && scen && !topic.scenarioApplication) {
            topic.scenarioApplication = { scenario: scen, blocks: [] };
          } else if (scen) {
            if (sid === "worked") topic.workedExample.scenario = topic.workedExample.scenario ? `${topic.workedExample.scenario} ${scen}` : scen;
            else if (sid === "concept") addConceptPara(scen);
          }
        } else if (rest && sid === "strategy") {
          pushTextBlock(strategySink, [rest]);
        } else if (rest && sid === "worked" && /^Scenario:/.test(rest)) {
          topic.workedExample.scenario = rest.replace(/^Scenario:\s*/, "");
        } else if (rest && sid === "scenario" && /^Scenario:/.test(rest)) {
          topic.scenarioApplication = { scenario: rest.replace(/^Scenario:\s*/, ""), blocks: [] };
        } else if (rest && sid === "concept") {
          addConceptPara(rest);
        }
        continue;
      }
    }

    // Fused next-word handling for exam strategy intros is unnecessary here (kept verbatim).

    switch (section) {
      case "preamble":
        preambleParas.push(text);
        break;
      case "objectives": {
        if (isListItem(rec)) {
          const t = clean(text);
          if (t) topic.objectives.push({ id: bid("obj"), text: t });
        } else if (topic.objectives.length === 0 && rec.boldRatio > 0.5) {
          // "By the end of this topic..." line — skip
        } else if (text) {
          topic.objectives.push({ id: bid("obj"), text: clean(text) });
        }
        break;
      }
      case "concept": {
        if (isHeadingLike(text, rec) && rec.boldRatio > 0.6 && text.length <= 88 && !/^(Definition|Example|Analogy|Exam Insight|Plain Language)/i.test(text)) {
          flushConcept();
          conceptSink = { title: text, paras: [] };
          conceptParas = [];
        } else if (isListItem(rec)) {
          // attach as a bullet-ish paragraph inside current part text
          addConceptPara(`• ${clean(text)}`);
        } else {
          addConceptPara(text);
        }
        break;
      }
      case "framework": {
        if (isListItem(rec)) {
          i = consumeList(seq, i, { blocks: topic.framework.blocks }, fmtFor) - 1;
        } else if (isHeadingLike(text, rec)) {
          pushTitle({ blocks: topic.framework.blocks }, text);
        } else if (kvSegments(text)) {
          pushKvBlock({ blocks: topic.framework.blocks }, kvSegments(text)!);
        } else if (isFlowText(text)) {
          pushTextBlock({ blocks: topic.framework.blocks }, [text]);
        } else {
          pushTextBlock({ blocks: topic.framework.blocks }, [text]);
        }
        break;
      }
      case "worked": {
        if (/^Step\s+\d+:/.test(text) && text.length <= 120 && rec.boldRatio > 0.4) {
          flushStep();
          curStep = { id: bid("step"), text, blocks: [] };
        } else if (/^Step-by-Step/.test(text) && text.length <= 60) {
          // subheading — keep as step-less note in scenario
          if (curStep) pushTextBlock({ blocks: curStep.blocks }, [text]);
          else pushTextBlock(workedSink, [text]);
        } else if (/^Scenario:/.test(text)) {
          topic.workedExample.scenario = (topic.workedExample.scenario ? topic.workedExample.scenario + " " : "") + text.replace(/^Scenario:\s*/, "");
        } else if (/^Required:/.test(text)) {
          if (curStep) pushTextBlock({ blocks: curStep.blocks }, [text]);
        } else if (/✅\s*Key Takeaway:/.test(text) || /^Key Takeaway:/.test(text)) {
          topic.workedExample.examInsight = text.replace(/^✅\s*/, "").replace(/^Key Takeaway:\s*/, "Key Takeaway: ");
        } else if (isListItem(rec)) {
          const sink = curStep ? { blocks: curStep.blocks } : workedSink;
          i = consumeList(seq, i, sink, fmtFor) - 1;
        } else {
          const sink = curStep ? { blocks: curStep.blocks } : workedSink;
          pushTextBlock(sink, [text]);
        }
        break;
      }
      case "mistakes": {
        // handled from tables below (kept here for stray paragraphs)
        break;
      }
      case "strategy": {
        if (/^If you see this phrasing/.test(text)) break;
        if (/^(Computation Shortcuts|Memory Aid|Elimination Strategy|Time Management|Most Students Fail)/i.test(text)) {
          afterShortcutHeading = true;
          pushTextBlock(strategySink, [text]);
        } else if (isListItem(rec)) {
          i = consumeList(seq, i, strategySink, fmtFor) - 1;
          afterShortcutHeading = true;
        } else {
          pushTextBlock(strategySink, [text]);
        }
        break;
      }
      case "quickcheck": {
        // collected in second pass below via raw scan — handled after loop
        break;
      }
      case "scenario": {
        if (!topic.scenarioApplication) topic.scenarioApplication = { blocks: [] };
        if (/^Scenario:/.test(text) && !topic.scenarioApplication.scenario) {
          topic.scenarioApplication.scenario = text.replace(/^Scenario:\s*/, "");
        } else if (isListItem(rec)) {
          i = consumeList(seq, i, scenarioSink, fmtFor) - 1;
        } else if (isHeadingLike(text, rec)) {
          pushTitle(scenarioSink, text);
        } else {
          pushTextBlock(scenarioSink, [text]);
        }
        break;
      }
      case "summary": {
        pushTextBlock(summarySink, [text]);
        break;
      }
    }
    void afterShortcutHeading;
    void pendingTbs;
  }

  flushConcept();
  flushStep();

  // ---- tables pass: mistakes, framework/scenario/worked tables already handled inline;
  // common-mistakes + exam-strategy tables + final summary tables come from table elements
  // in document order within their sections.
  {
    let sec: SectionId = "preamble";
    const mistakesRows: Table = [];
    const strategyTables: Table[] = [];
    const summaryTables: Table[] = [];
    let inMistakesHeading = false;
    for (const el of seq) {
      if (el.type === "p") {
        const sid = classifySection(el.rec.text);
        if (sid && isSectionHeading(el.rec.text)) sec = sid;
        if (sec === "mistakes" && el.rec.boldRatio > 0.5 && /Mistake|Correction|Why/i.test(el.rec.text)) inMistakesHeading = true;
      } else {
        if (sec === "mistakes") mistakesRows.push(...el.rows);
        else if (sec === "strategy") strategyTables.push(el.rows);
        else if (sec === "summary") summaryTables.push(el.rows);
      }
    }
    void inMistakesHeading;
    for (let r = 0; r < mistakesRows.length; r++) {
      const row = mistakesRows[r];
      const isHeader = /mistake/i.test(row[0] ?? "") && /correction/i.test(row[1] ?? "");
      if (isHeader || r === 0) continue;
      topic.commonMistakes.push({ id: bid("cm"), mistake: row[0] ?? "", correction: row[1] ?? "", why: row[2] ?? undefined });
    }
    for (const t of strategyTables) {
      // exam phrasing tables: [Phrasing, Asking, Answer]
      const header = (t[0] ?? []).join(" ").toLowerCase();
      if (header.includes("phrasing") || header.includes("asking")) {
        for (const row of t.slice(1)) {
          topic.examStrategy.triggers.push({ id: bid("trig"), trigger: row[0] ?? "", action: row[1] ?? "", answer: row[2] ?? undefined });
        }
      } else {
        pushTableBlock(strategySink, t);
      }
    }
    for (const t of summaryTables) pushTableBlock(summarySink, t);
  }

  // ---- quick check pass (raw paragraph scan within quickcheck section)
  {
    let inQC = false;
    let buf: string[] = [];
    let currentQ: string | null = null;
    const flushQ = () => {
      if (!currentQ) return;
      const parsed = parseQuestionStem(currentQ);
      if (parsed) topic.quickCheck.push({ question: parsed.question, options: [], correctIndex: parsed.correctIndex, explanation: parsed.explanation, ...(parsed as any) } as any);
      currentQ = null;
    };
    // Rebuild properly: collect option paragraphs separately.
    const rawParas: string[] = [];
    let sec: SectionId = "preamble";
    for (const el of seq) {
      if (el.type !== "p") continue;
      const t = el.rec.text;
      if (isSectionHeading(t)) {
        const sid = classifySection(t);
        if (sid) {
          sec = sid;
          if (sid === "quickcheck") inQC = true;
          else if (inQC && (sid === "scenario" || sid === "summary")) inQC = false;
          continue;
        }
      }
      if (inQC) rawParas.push(t);
    }
    void buf; void flushQ;
    // Parse sequential questions: stem para(s), option paras (A. / A) ...), answer para(s).
    let i = 0;
    const isQStart = (t: string) => /^Q\d+\s*\(/.test(t) || /^Question\s+\d+/i.test(t) || /^Bonus Question/i.test(t) || /^\*\*Question\s+\d+/.test(t);
    const isOptStart = (t: string) => /^[A-D][.)]\s/.test(t);
    const isEssayStart = (t: string) => /Mini-Essay/i.test(t);
    while (i < rawParas.length) {
      const t = rawParas[i];
      if (isQStart(t) || isEssayStart(t)) {
        const stemParts: string[] = [t.replace(/^\*\*/, "").replace(/\*\*/g, "").replace(/^Question\s+\d+\s*[:—-]\s*/i, "").replace(/^Bonus Question\s*[:—-]\s*/i, "").replace(/^Q\d+\s*\([^)]*\)\s*:\s*/, "").trim()];
        i++;
        const options: string[] = [];
        let answerText = "";
        // collect until next question or essay
        while (i < rawParas.length && !isQStart(rawParas[i]) && !isEssayStart(rawParas[i])) {
          const p = rawParas[i];
          if (isOptStart(p)) {
            const split = splitOptions(p);
            if (split && split.options.length >= 2 && split.question === "") {
              options.push(...split.options);
              if (split.answer) answerText = split.answer;
            } else {
              // check for fused answer inside this option para
              const [optText, ans] = splitAtAnswer(p.replace(/^[A-D][.)]\s*/, ""));
              options.push(optText);
              if (ans) answerText = ans;
            }
          } else if (/Answer:/.test(p) || /^✅/.test(p)) {
            answerText = (answerText ? answerText + " " : "") + p;
          } else if (options.length === 0) {
            stemParts.push(p);
          } else if (/^Explanation:/.test(p)) {
            answerText = (answerText ? answerText + " " : "") + p;
          } else {
            // continuation of last option or explanation
            if (answerText) answerText += " " + p;
            else if (options.length) options[options.length - 1] += " " + p;
            else stemParts.push(p);
          }
          i++;
        }
        const stemRaw = stemParts.join(" ");
        const essayM = stemRaw.match(/Mini-Essay/i) || /Scenario-Based/.test(stemRaw);
        if (essayM && !options.length) {
          // TBS / scenario essay: prompt = stem, answer in answerText
          const prompt = stemRaw.replace(/^.*?Mini-Essay[^:]*:\s*/i, "").replace(/^Question\s+\d+\s*[:—-]\s*/i, "").trim();
          const modelAnswer = answerText.replace(/^✅\s*Model Answer:\s*/i, "").replace(/^Model Answer:\s*/i, "").replace(/^✅\s*Answer:\s*[A-D]\s*/i, "").replace(/^Explanation:\s*/i, "").trim();
          if (prompt && modelAnswer) topic.tbsPractice = { prompt, modelAnswer };
          continue;
        }
        const joined = [...options.map((o, oi) => `${"ABCD"[oi]}) ${o}`), ...(answerText ? [answerText] : [])].join(" ");
        const full = [stemRaw, joined].filter(Boolean).join(" ");
        const parsed = parseQuestionStem(full);
        if (parsed) {
          const split = splitOptions(full.slice(0, (full.match(/✅\s*Answer:/) || full.match(/\bAnswer:\s*[A-D]\b/))?.index ?? full.length).trim());
          topic.quickCheck.push({
            question: parsed.question,
            options: split ? split.options : options,
            correctIndex: parsed.correctIndex,
            explanation: parsed.explanation,
          });
        }
      } else {
        i++;
      }
    }
  }

  // ---- worked example leftovers: scenario/given/conclusion heuristics
  {
    const we = topic.workedExample;
    const loose = workedSink.blocks;
    // First text block with "Scenario:" was handled inline; blocks that are plain paragraphs
    // before steps form the scenario/given if not set.
    const textBlocks = loose.filter((b) => b.kind === "text" && b.text?.trim());
    if (!we.scenario && textBlocks.length) {
      we.scenario = textBlocks[0].text.replace(/^Scenario:\s*/, "").trim();
    }
    // given: paragraphs containing " | " key-values before any step
    for (const b of loose) {
      if (b.kind === "text" && b.text && kvSegments(b.text) && we.given.length === 0) {
        we.given = kvSegments(b.text)!;
        break;
      }
    }
    // conclusion: last text block containing "Key Takeaway" or final paragraph
    const allStepsText = [...workedSteps.flatMap((s) => s.blocks ?? [])];
    const tailText = [...we.steps.flatMap((s) => s.blocks ?? []), ...loose].filter((b) => b.kind === "text");
    for (const b of tailText) {
      if (/Key Takeaway/i.test(b.text ?? "")) {
        we.conclusion = (b.text ?? "").replace(/^✅\s*/, "").trim();
      }
    }
    if (!we.conclusion && loose.length) {
      const last = [...loose].reverse().find((b) => b.kind === "text" && b.text?.trim());
      if (last) we.conclusion = last.text.trim();
    }
    we.steps = workedSteps;
  }

  // ---- strategy lists from strategySink
  {
    const es: any = topic.examStrategy;
    const groups: Array<{ id: string; title?: string; items: any[] }> = [];
    let currentGroup: { id: string; title?: string; items: any[] } | null = null;
    const listFor = (title: string) => {
      const key = title.toLowerCase();
      if (/computation/.test(key)) return "computationShortcuts";
      if (/memory/.test(key)) return "memoryAids";
      if (/elimination/.test(key)) return "eliminationStrategy";
      if (/time management/.test(key)) return "timeManagement";
      if (/most students fail|fail because/.test(key)) return "failReasons";
      if (/managerial/.test(key)) return "managerialInterpretation";
      return "shortcuts";
    };
    for (const b of strategySink.blocks) {
      if (b.kind === "text" && b.text && /^(Computation Shortcuts|Memory Aid|Elimination Strategy|Time Management|Most Students Fail|Managerial Interpretation)/i.test(b.text.trim())) {
        const title = b.text.trim().replace(/:$/, "");
        const dest = listFor(title);
        if (dest === "shortcuts") {
          currentGroup = { id: bid("sg"), title, items: [] };
          groups.push(currentGroup);
        } else {
          es[dest] = es[dest] ?? [];
          currentGroup = null;
        }
        (es as any).__currentList = dest === "shortcuts" ? null : dest;
        continue;
      }
      if (b.kind === "bulletList") {
        const dest = (es as any).__currentList as string | undefined;
        if (currentGroup) currentGroup.items.push(...b.items);
        else if (dest) (es[dest] ??= []).push(...b.items);
        else {
          currentGroup = { id: bid("sg"), items: [...b.items] };
          groups.push(currentGroup);
        }
        continue;
      }
      if (b.kind === "table") {
        (es.__tables ??= []).push(b);
      }
    }
    if (groups.length) es.shortcuts = groups;
    delete (es as any).__currentList;
    delete (es as any).__tables;
    if (es.triggers.length === 0) delete es.triggers;
  }

  if (scenarioSink.blocks.length && !topic.scenarioApplication?.blocks?.length) {
    topic.scenarioApplication = { ...(topic.scenarioApplication ?? {}), blocks: scenarioSink.blocks };
  }
  if (summarySink.blocks.length) {
    topic.finalSummary = { blocks: summarySink.blocks };
  }
  const intro = preambleParas.join("\n\n").trim();
  if (intro) topic.contentIntro = intro;

  return topic;
}

// ---------------- main ----------------
function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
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
    console.log(`\n== ${part}: ${files.length} files`);

    let book = await prisma.book.findFirst({ where: { certificationId: cert.id, title: part }, select: { id: true } });
    if (!book) {
      if (APPLY) {
        const maxOrder = await prisma.book.aggregate({ where: { certificationId: cert.id }, _max: { order: true } });
        book = await prisma.book.create({ data: { certificationId: cert.id, title: part, slug: part.toLowerCase(), order: (maxOrder._max.order ?? 0) + 1 } });
        console.log(`  created book ${part}`);
      } else {
        console.log(`  [dry] would create book ${part}`);
      }
    }

    const chapterNums = new Map<number, { id: string; maxTopic: number }>();
    if (book) {
      const existing = await prisma.chapter.findMany({ where: { bookId: book.id }, select: { id: true, order: true } });
      for (const ch of existing) {
        const max = await prisma.topic.aggregate({ where: { chapterId: ch.id }, _max: { order: true } });
        chapterNums.set(ch.order, { id: ch.id, maxTopic: max._max.order ?? 0 });
      }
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
        // The filename number (X.Y.docx) is authoritative — some documents' title lines
        // don't start with it (missing/garbled first paragraph), which previously produced
        // chapter 0 / wrong topic orders and duplicates.
        const fileMatch = /^(\d+)\.(\d+)\.docx$/i.exec(file);
        if (fileMatch) {
          t.chapterNum = Number(fileMatch[1]);
          t.topicNum = Number(fileMatch[2]);
        }
        const slug = `${slugify(part)}-${slugify(t.title)}`;
        const issues: string[] = [];
        if (t.objectives.length === 0) issues.push("no objectives");
        if (t.conceptSections.length === 0) issues.push("no concepts");
        if (t.quickCheck.length === 0) issues.push("no quickCheck");
        if (t.commonMistakes.length === 0) issues.push("no mistakes");
        if (!t.finalSummary?.blocks?.length) issues.push("no finalSummary");
        const rec = {
          part, file, title: t.title, chapter: t.chapterNum, topic: t.topicNum, slug,
          objectives: t.objectives.length,
          concepts: t.conceptSections.length,
          parts: t.conceptSections.reduce((a, c) => a + c.parts.length, 0),
          frameworkBlocks: t.framework.blocks.length,
          workedSteps: t.workedExample.steps.length,
          mistakes: t.commonMistakes.length,
          triggers: t.examStrategy.triggers?.length ?? 0,
          quickCheck: t.quickCheck.length,
          hasTbs: !!t.tbsPractice,
          hasScenario: !!t.scenarioApplication?.scenario,
          finalBlocks: t.finalSummary?.blocks?.length ?? 0,
          issues,
        };
        report.push(rec);
        if (issues.length) problems.push(`${part}/${file}: ${issues.join(", ")}`);

        if (APPLY && book) {
          let ch = chapterNums.get(t.chapterNum);
          if (!ch) {
            const created = await prisma.chapter.create({
              data: { bookId: book.id, certificationId: cert.id, title: `Chapter ${t.chapterNum}`, slug: `${slugify(part)}-chapter-${t.chapterNum}`, order: t.chapterNum },
            });
            ch = { id: created.id, maxTopic: 0 };
            chapterNums.set(t.chapterNum, ch);
          }
          const order = t.topicNum;
          const rich: any = {
            objectives: t.objectives.length ? t.objectives : undefined,
            conceptSections: t.conceptSections.length ? t.conceptSections : undefined,
            framework: t.framework.blocks.length ? { blocks: t.framework.blocks } : undefined,
            workedExample:
              t.workedExample.steps.length || t.workedExample.conclusion
                ? { scenario: t.workedExample.scenario, given: t.workedExample.given, steps: t.workedExample.steps, conclusion: t.workedExample.conclusion, examInsight: t.workedExample.examInsight }
                : undefined,
            commonMistakes: t.commonMistakes.length ? t.commonMistakes : undefined,
            examStrategy: Object.keys(t.examStrategy).length ? t.examStrategy : undefined,
            quickCheck: t.quickCheck.length ? t.quickCheck : undefined,
            tbsPractice: t.tbsPractice,
            scenarioApplication: t.scenarioApplication?.scenario || t.scenarioApplication?.blocks?.length ? t.scenarioApplication : undefined,
            finalSummary: t.finalSummary,
            learningTimeMinutes: t.duration ? Number((t.duration.match(/\d+/) ?? [null])[0]) || undefined : undefined,
            ...(t.blueprint ? { questionsRange: t.blueprint } : {}),
          };
          const existingTopic = await prisma.topic.findFirst({ where: { chapterId: ch.id, slug }, select: { id: true, richContent: true } });
          const intro = t.contentIntro ?? t.blueprint ?? "";
          if (existingTopic) {
            const prevRich: any = existingTopic.richContent ?? {};
            const preservedSims = (prevRich.conceptSections ?? []).map((s: any) => s.simulator);
            const conceptSections = (rich.conceptSections ?? []).map((cs: any, i: number) => (preservedSims[i] ? { ...cs, simulator: preservedSims[i] } : cs));
            await prisma.topic.update({
              where: { id: existingTopic.id },
              data: { order, title: t.title, content: intro || undefined, richContent: { ...rich, conceptSections: conceptSections.length ? conceptSections : rich.conceptSections } as never },
            });
          } else {
            await prisma.topic.create({
              data: {
                chapterId: ch.id,
                title: t.title,
                slug,
                order,
                content: intro || undefined,
                richContent: rich as never,
                isPublished: true,
              },
            });
          }
        }
        console.log(`${issues.length ? "ISSUE" : "OK   "} ${part}/${file} "${t.title}" obj=${rec.objectives} concepts=${rec.concepts} parts=${rec.parts} qc=${rec.quickCheck}${issues.length ? " [" + issues.join(",") + "]" : ""}`);
      } catch (e: any) {
        problems.push(`${part}/${file}: ERROR ${e.message}`);
        console.log(`ERR  ${part}/${file} ${e.message}`);
      }
    }
  }

  console.log(`\nSUMMARY apply=${APPLY} topics=${report.length} problems=${problems.length}`);
  for (const p of problems.slice(0, 40)) console.log(`  ${p}`);
  fs.writeFileSync(path.join(process.env.TEMP ?? ".", "cpa-import-report.json"), JSON.stringify({ problems, report }, null, 2));
  console.log(`report=${path.join(process.env.TEMP ?? ".", "cpa-import-report.json")}`);
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
