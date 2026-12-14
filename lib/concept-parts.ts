import { blockItemText, type ConceptPart, type ConceptSection, type ContentBlock, type ContentBlockItem } from "../types/topic-content";

/**
 * Turns imported concept prose into the structured, colourful part model the study
 * renderer understands.
 *
 * The CPA documents were authored as flowing prose with inline labels ("In plain
 * language:", "Example:", "Exam tip:", "CPA/REG insight:", …), and the importer also
 * keeps some labels as bullet items. This module re-splits every part at the labels the
 * authors actually used and gives each segment the part kind that matches it, without
 * changing any wording:
 *
 *   definition · plainLanguage · example · examInsight · examTip · examTrap ·
 *   rule · formula · memoryAid · analogy · concept · bullets
 *
 * Bullet lists become their own `bullets` card (or stay inside the card they belong to),
 * and tables keep riding with the paragraph that introduces them. Pure functions only —
 * safe to run from the importer, a backfill script, or a unit test.
 */

type LabelKind = {
  kind: string;
  /** Original label wording, kept so the card says exactly what the document said. */
  title: string;
};

const LABEL_RULES: Array<{ pattern: RegExp; kind: string }> = [
  { pattern: /^(in )?plain (language|english)$/i, kind: "plainLanguage" },
  { pattern: /^definition$/i, kind: "definition" },
  { pattern: /^analogy$/i, kind: "analogy" },
  { pattern: /^memory aids?$/i, kind: "memoryAid" },
  { pattern: /^formulas?$/i, kind: "formula" },
  { pattern: /^journal entr(y|ies)$/i, kind: "example" },
  {
    pattern: /^(critical |bar |cpa aud )?(exam )?trap$|^pitfall$/i,
    kind: "examTrap",
  },
  {
    pattern: /^(critical |bar |cpa aud )?(exam )?(tip|focus)$/i,
    kind: "examTip",
  },
  {
    pattern:
      /^(exam insight|important exam (point|distinction)|exam (point|wording to remember))$|insight$|^why this matters( for bar)?$/i,
    kind: "examInsight",
  },
  {
    pattern: /^((key|critical|important|exam|critical exam) )?rules?$|^key principles?$|^the rule$/i,
    kind: "rule",
  },
  { pattern: /^(for )?examples?( include)?$/i, kind: "example" },
  { pattern: /^(key )?concepts?$/i, kind: "concept" },
];

const LABEL_SHAPE = /^([A-Za-z][A-Za-z0-9 ’'&/(),.\-–—]{1,60}):?$/;
const INLINE_SHAPE = /^([A-Za-z][A-Za-z0-9 ’'&/(),.\-–—]{1,60}):\s*([\s\S]+)$/;

function normalizeLabel(value: string): string {
  return value.replace(/[:：]\s*$/, "").replace(/\s+/g, " ").trim();
}

/** Part kind for a document label ("Exam Tip" → "examTip"), or null if it is just prose. */
export function partKindForLabel(label: string): string | null {
  const text = normalizeLabel(label);
  if (!text) return null;
  for (const rule of LABEL_RULES) {
    if (rule.pattern.test(text)) return rule.kind;
  }
  return null;
}

function labelAtStart(paragraph: string): LabelKind | null {
  const m = paragraph.match(INLINE_SHAPE);
  if (!m) return null;
  const kind = partKindForLabel(m[1]);
  if (!kind) return null;
  return { kind, title: normalizeLabel(m[1]) };
}

function standaloneLabel(paragraph: string): LabelKind | null {
  const m = paragraph.match(LABEL_SHAPE);
  if (!m) return null;
  const kind = partKindForLabel(m[1]);
  if (!kind) return null;
  return { kind, title: normalizeLabel(m[1]) };
}

const HEADING_STOPWORDS = new Set([
  "of", "and", "the", "in", "for", "to", "vs", "a", "an", "on", "or", "by", "with", "as", "at",
  "from", "are", "is", "not", "does", "do", "what", "when", "how", "why", "be",
]);

function headingWordKey(word: string): string {
  return word.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * Manual headings the documents store as plain paragraphs ("Land", "Measurement",
 * "2. Available-for-Sale Debt Securities", "What Goes to Net Income?"). They are short,
 * title-case lines with no sentence punctuation. Journal-entry lines ("Dr. Cash"),
 * formula lines ("Ending Retained Earnings ="), amounts, and flattened table-header
 * rows are deliberately rejected so a table of contents never splits a statement.
 */
export function looksLikeHeading(paragraph: string): boolean {
  const text = paragraph.trim().replace(/[:：]\s*$/, "").trim();
  if (text.length < 3 || text.length > 80) return false;
  if (/^(dr|cr)\b\.?\s/i.test(text)) return false;
  if (text.includes(",")) return false;
  if (/[=×÷≤≥→$•|]/.test(text)) return false;
  const questionAt = text.indexOf("?");
  if (questionAt !== -1 && questionAt !== text.length - 1 && text[questionAt + 1] !== '"' && text[questionAt + 1] !== "”") return false;
  const core = text.replace(/["”’')\]]+$/, "");
  if (/[.?!;]$/.test(core) && !core.endsWith("?")) return false;
  if (/[.?!;]$/.test(text) && !text.endsWith("?") && !text.endsWith('?"') && !text.endsWith("?”")) return false;

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 12) return false;
  if (!/^[A-Z0-9“‘"'(]/.test(text)) return false;
  if (/^(years?|periods?|months?)\s+\d+$/i.test(text)) return false;
  if (words.length === 1 && FLOW_HEADING_WORDS.has(headingWordKey(words[0]))) return false;

  // Numbered / lettered / "Part N" headings are structural even when a word is lowercase.
  if (/^\d{1,2}[.)]\s+\S/.test(text) || /^[A-D][)]\s+\S/.test(text) || /^part\s+\d+\b/i.test(text)) return true;

  const significant = words.filter((w) => /[A-Za-z]/.test(w) && !HEADING_STOPWORDS.has(headingWordKey(w)));
  if (significant.length === 0) return false;
  const caps = significant.filter((w) => /^[A-Z0-9“‘"']/.test(w));
  if (caps.length / significant.length < 0.6) return false;

  if (significant.length === 1) {
    const word = significant[0].replace(/[^A-Za-z]/g, "");
    if (/^[A-Z]+$/.test(word) && word.length > 5) return false;
    return true;
  }

  // Flattened table-header rows: four or more plain capitalised nouns, no connectors.
  const hasStopword = words.some((w) => HEADING_STOPWORDS.has(headingWordKey(w)));
  const hasStructure = /[(]|\d|-/.test(text);
  if (significant.length >= 4 && !hasStopword && !hasStructure && caps.length === significant.length) return false;

  return true;
}

/** Part kind for a label prefix at the start of a title ("Formula: Straight-Line" →
 *  "formula"), or null when the title does not start with a known label. */
function labelPrefixKind(title: string): string | null {
  const m = title.match(/^([A-Za-z][A-Za-z0-9 ’'&/().\-–—]{1,40})[:：]\s+\S/);
  if (!m) return null;
  return partKindForLabel(m[1]);
}

function normalizedHeading(text: string): string {
  return text.replace(/[:：]\s*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// Single-word flow markers inside flattened formulas/computations ("Then", "Where",
// "Year 1" rows of a depreciation schedule) are not headings: splitting on them would
// fragment one worked computation across many cards.
const FLOW_HEADING_WORDS = new Set([
  "then", "where", "when", "thus", "hence", "therefore", "alternatively", "overall", "total",
  "meanwhile", "finally", "ask",
]);

interface Segment {
  kind: string;
  title?: string;
  text: string[];
  blocks: ContentBlock[];
}

function segmentText(segment: Segment): string {
  return segment.text.map((s) => s.trim()).filter(Boolean).join("\n\n");
}

function isEmptySegment(segment: Segment): boolean {
  return !segmentText(segment) && segment.blocks.length === 0;
}

function toPart(sourceId: string, index: number, segment: Segment): ConceptPart {
  const part: ConceptPart = {
    id: index === 0 ? sourceId : `${sourceId}-${index}`,
    kind: segment.kind,
    text: segmentText(segment),
  };
  if (segment.title) part.title = segment.title;
  if (segment.blocks.length > 0) part.blocks = segment.blocks;
  return part;
}

/**
 * Splits one part into typed segments — including parts the importer already typed
 * (`definition`, `example`, `concept`, …), because those often carry several labels in
 * their body ("In plain language:", "Examples:", "Exam rule:") or in their bullet list
 * ("In plain language:" as an item). Every label the documents use starts a new card of
 * its own kind; heading text and bullet items stay with the card they belong to.
 *
 * A part's blocks always trail its text (the importer pushes a new part when prose
 * follows a table/list), so blocks attach to the segment they visually belong to.
 */
function splitPart(part: ConceptPart): ConceptPart[] {
  const baseKind = part.kind ?? "body";
  const paragraphs = (part.text ?? "")
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments: Segment[] = [];
  let current: Segment | null = null;
  const start = (kind: string, title?: string) => {
    current = { kind, title, text: [], blocks: [] };
    segments.push(current);
    return current;
  };

  // Body parts with a title are sub-concepts; typed parts keep their own kind and title
  // as the first card.
  if (baseKind !== "body") start(baseKind, part.title);
  else if (part.title) start("concept", part.title);

  const beginLabel = (kind: string, title: string) => {
    // Reuse an empty card of the same kind instead of stacking two identical labels.
    if (current && isEmptySegment(current) && current.kind === kind) {
      current.title ??= title;
      return;
    }
    start(kind, title);
  };

  for (const paragraph of paragraphs) {
    const standalone = standaloneLabel(paragraph);
    if (standalone) {
      beginLabel(standalone.kind, standalone.title);
      continue;
    }
    const inline = paragraph.match(INLINE_SHAPE);
    if (inline) {
      const kind = partKindForLabel(inline[1]);
      if (kind) {
        beginLabel(kind, normalizeLabel(inline[1]));
        current!.text.push(inline[2].trim());
        continue;
      }
    }
    if (looksLikeHeading(paragraph)) {
      const title = paragraph.trim().replace(/[:：]\s*$/, "");
      const segment = current as Segment | null;
      // A heading repeated as the part's own title is already the card label: skip the copy.
      if (segment?.title && normalizedHeading(segment.title) === normalizedHeading(title)) continue;
      if (segment && !segment.title && isEmptySegment(segment)) {
        segment.kind = "concept";
        segment.title = title;
      } else {
        start("concept", title);
      }
      continue;
    }
    if (!current) start("body");
    current!.text.push(paragraph);
  }

  /** Appends a run of bullet items to the current card, creating the cyan key-points
   *  card when the items follow an untitled prose intro. Unsplit lists keep their
   *  original block id so re-running the enrichment is a no-op. */
  const appendBulletItems = (items: ContentBlockItem[], blockId: string, suffix?: string) => {
    if (items.length === 0) return;
    if (!current) start("body");
    if (current!.kind === "body" && !current!.title) {
      const intro = current!.text[current!.text.length - 1];
      const hasIntro = !!intro && /[:：]\s*$/.test(intro);
      if (hasIntro) current!.text.pop();
      start("bullets");
      if (hasIntro) current!.text.push(intro);
    }
    current!.blocks.push({ id: suffix ? `${blockId}-${suffix}` : blockId, kind: "bulletList", items });
  };

  for (const block of part.blocks ?? []) {
    if (block.kind === "bulletList") {
      let group: ContentBlockItem[] = [];
      let sawLabel = false;
      let groupSeq = 0;
      const flush = (boundary = false) => {
        if (group.length === 0) return;
        appendBulletItems(group, block.id, boundary || sawLabel ? `list-${groupSeq++}` : undefined);
        group = [];
      };
      for (const item of block.items ?? []) {
        const label = standaloneLabel(blockItemText(item));
        if (label) {
          flush(true);
          sawLabel = true;
          beginLabel(label.kind, label.title);
          continue;
        }
        group.push(typeof item === "string" ? { text: item } : item);
      }
      flush();
      continue;
    }
    if (!current) start("body");
    current!.blocks.push(block);
  }

  if (!current) start(baseKind === "body" ? "body" : baseKind, part.title);

  // Titled segments are real content (a heading, a formula, a callout label): never drop
  // them, or the section silently loses the words that were in that heading.
  return segments
    .filter((segment) => segment.title || segmentText(segment) || segment.blocks.length > 0)
    .map((segment, index) => toPart(part.id, index, segment));
}

/** Re-splits every part in a concept section into typed cards and keeps the tables with
 *  the card that introduced them. */
export function enrichConceptSection(section: ConceptSection): ConceptSection {
  const parts = section.parts;
  if (!parts || parts.length === 0) return section;

  const out: ConceptPart[] = [];
  for (const part of parts) out.push(...splitPart(part));

  // Pass 1: move untitled content onto the card it belongs to.
  const merged: ConceptPart[] = [];
  for (const part of out) {
    const hasTitle = !!part.title;
    const hasText = !!part.text?.trim();
    const blocks = part.blocks ?? [];
    const previous = merged[merged.length - 1];
    const previousEmptyCard = !!previous?.title && !previous.text?.trim() && (previous.blocks?.length ?? 0) === 0;

    // A table-only part (no title, no prose) belongs to the card that introduced it.
    const tableOnly = !hasTitle && !hasText && blocks.length > 0 && blocks.every((block) => block.kind === "table");
    if (tableOnly && previous) {
      previous.blocks = [...(previous.blocks ?? []), ...blocks];
      continue;
    }

    // Untitled content right after a bare label card ("Examples:") fills that card, so
    // the label and the table/list it introduces end up in the same callout.
    if (!hasTitle && previousEmptyCard) {
      if (hasText) previous.text = [previous.text?.trim(), part.text!.trim()].filter(Boolean).join("\n\n");
      if (blocks.length > 0) previous.blocks = [...(previous.blocks ?? []), ...blocks];
      continue;
    }

    // Prose after a list/table belongs to the card above it (the importer starts a new
    // part there): an example's result line, a closing note under a heading. Keep it as
    // a trailing text block so it renders after the list/table it follows.
    if (
      !hasTitle &&
      hasText &&
      blocks.length === 0 &&
      previous &&
      previous.kind !== "body" &&
      (previous.blocks?.length ?? 0) > 0
    ) {
      previous.blocks = [...(previous.blocks ?? []), { id: `${part.id}-text`, kind: "text", text: part.text!.trim() }];
      continue;
    }

    if (!hasTitle && !hasText && blocks.length === 0) continue;
    merged.push(part);
  }

  // Pass 2: a label card that never received content ("Memory aid:", "Formula:") belongs
  // to the card after it — the mnemonic table, the formula prose, the example that
  // follows. Fold its wording into that card's title (stable on re-runs, unlike a text
  // line, which would split again) and retag a generic concept card with the label kind.
  // Descriptive concept headings stay as compact heading cards. A label at the very end
  // of a section keeps its wording as the closing line of the card before it.
  const result: ConceptPart[] = [];
  for (let i = 0; i < merged.length; i++) {
    const part = merged[i];
    // A concept heading whose title starts with a known label ("Memory Aid: …",
    // "Formula: …") takes that label's card style; its wording is unchanged.
    if (part.kind === "concept" && part.title) {
      const prefixKind = labelPrefixKind(part.title);
      if (prefixKind && prefixKind !== "concept") part.kind = prefixKind;
    }
    const empty = !!part.title && !part.text?.trim() && (part.blocks?.length ?? 0) === 0;
    if (!empty) {
      result.push(part);
      continue;
    }
    const labelKind = partKindForLabel(part.title!);
    if (!labelKind) {
      result.push(part);
      continue;
    }
    const next = merged[i + 1];
    if (next) {
      const cleanLabel = part.title!.replace(/[:：]\s*$/, "").trim();
      const cleanNextTitle = next.title?.replace(/[:：]\s*$/, "").trim();
      next.title = cleanNextTitle ? `${cleanLabel}: ${cleanNextTitle}` : cleanLabel;
      const nextHasContent = !!next.text?.trim() || (next.blocks?.length ?? 0) > 0;
      if (nextHasContent && next.kind === "concept" && labelKind !== "concept") next.kind = labelKind;
      continue;
    }
    const previous = result[result.length - 1];
    if (previous) {
      const line = /[:：]$/.test(part.title!) ? part.title! : `${part.title!}:`;
      previous.text = [previous.text?.trim(), line].filter(Boolean).join("\n\n");
      continue;
    }
    result.push(part);
  }

  return { ...section, parts: result };
}

export function enrichConceptSections(sections: ConceptSection[] | undefined): ConceptSection[] | undefined {
  if (!sections || sections.length === 0) return sections;
  return sections.map(enrichConceptSection);
}

/** Whole rich-content payload helper (keeps every other section untouched). */
export function enrichRichContent<T extends Record<string, unknown>>(rich: T): T {
  if (!Array.isArray(rich.conceptSections)) return rich;
  return {
    ...rich,
    conceptSections: enrichConceptSections(rich.conceptSections as ConceptSection[]),
  };
}
