import type { ConceptPart, ConceptSection, ContentBlock } from "../types/topic-content";

/**
 * Turns imported concept prose into the structured, colourful part model the study
 * renderer understands.
 *
 * The CPA documents were authored as flowing prose with inline labels ("In plain
 * language:", "Example:", "Exam tip:", "CPA/REG insight:", …) and bullet lists. The
 * importer stores that prose as one `body` part per document paragraph run, so the
 * study page renders it as a flat wall of text. This module re-splits those runs at
 * the labels the authors actually used and gives each segment the part kind that
 * matches it, without changing any wording:
 *
 *   definition · plainLanguage · example · examInsight · examTip · examTrap ·
 *   rule · formula · memoryAid · analogy · concept · bullets
 *
 * Bullet lists become their own `bullets` card (or stay inside a titled concept card
 * when they belong to one), and tables keep riding with the paragraph that introduces
 * them. Pure functions only — safe to run from the importer, a backfill script, or a
 * unit test.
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

function isListBlock(block: ContentBlock): boolean {
  return block.kind === "bulletList" || block.kind === "steps";
}

interface Segment {
  kind: string;
  title?: string;
  text: string[];
  blocks: ContentBlock[];
}

function segmentText(segment: Segment): string {
  return segment.text.map((s) => s.trim()).filter(Boolean).join("\n\n");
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
 * Splits one `body` part into typed segments. A part's blocks always trail its text
 * (the importer pushes a new part when prose follows a table/list), so they are
 * attached to the segment they visually belong to: bullet lists become a `bullets`
 * card, tables stay with the paragraph that introduces them.
 */
function splitBodyPart(part: ConceptPart): ConceptPart[] {
  const paragraphs = (part.text ?? "")
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments: Segment[] = [];
  let current: Segment | null = null;
  const start = (kind: string, title?: string) => {
    current = { kind, title, text: [], blocks: [] };
    segments.push(current);
  };

  // A titled body part is a sub-concept: give it the concept card layout.
  if (part.title) start("concept", part.title);

  for (const paragraph of paragraphs) {
    const standalone = standaloneLabel(paragraph);
    if (standalone) {
      start(standalone.kind, standalone.title);
      continue;
    }
    const inline = paragraph.match(INLINE_SHAPE);
    if (inline) {
      const kind = partKindForLabel(inline[1]);
      if (kind) {
        start(kind, normalizeLabel(inline[1]));
        current!.text.push(inline[2].trim());
        continue;
      }
    }
    if (!current) start("body");
    current!.text.push(paragraph);
  }

  if (!current) start(part.title ? "concept" : "body");

  const blocks = part.blocks ?? [];
  const listBlocks = blocks.filter(isListBlock);
  const otherBlocks = blocks.filter((block) => !isListBlock(block));
  const last = segments[segments.length - 1];

  if (otherBlocks.length > 0) last.blocks.push(...otherBlocks);

  if (listBlocks.length > 0) {
    if (last.kind === "concept" && last.title) {
      // A titled sub-concept keeps its bullets inside its own card, under the intro line.
      last.blocks.push(...listBlocks);
    } else {
      let intro: string | undefined;
      const tail = last.text[last.text.length - 1];
      if (tail && /[:：]\s*$/.test(tail)) {
        intro = last.text.pop();
      } else if (!segmentText(last) && last.title) {
        // A bare label ("Examples include:") immediately followed by its list: the
        // label belongs to the list card, not an empty card of its own.
        intro = `${last.title}:`;
        if (last.blocks.length === 0) segments.pop();
      }
      segments.push({ kind: "bullets", text: intro ? [intro] : [], blocks: listBlocks });
    }
  }

  // A bare label at the very end ("Memory Aids") has no content of its own: keep its
  // wording as the closing line of the card before it instead of an empty callout.
  const tail = segments[segments.length - 1];
  if (
    segments.length > 1 &&
    tail.title &&
    !segmentText(tail) &&
    tail.blocks.length === 0
  ) {
    segments[segments.length - 2].text.push(`${tail.title}:`);
    segments.pop();
  }

  // Titled segments are real content (a heading, a formula, a callout label): never drop
  // them, or the section silently loses the words that were in that heading.
  return segments
    .filter((segment) => segment.title || segmentText(segment) || segment.blocks.length > 0)
    .map((segment, index) => toPart(part.id, index, segment));
}

/** Re-splits every `body` part in a concept section; other kinds pass through untouched. */
export function enrichConceptSection(section: ConceptSection): ConceptSection {
  const parts = section.parts;
  if (!parts || parts.length === 0) return section;

  const out: ConceptPart[] = [];
  for (const part of parts) {
    const kind = part.kind ?? "body";
    if (kind !== "body") {
      out.push(part);
      continue;
    }
    out.push(...splitBodyPart(part));
  }

  // A table-only body part (no title, no prose) belongs to the card that introduced it.
  const merged: ConceptPart[] = [];
  for (const part of out) {
    const empty = !part.text?.trim() && (part.blocks?.length ?? 0) === 0;
    if (empty && !part.title) continue;
    const tableOnly =
      (part.kind === "body" || part.kind === "concept") &&
      !part.title &&
      !part.text?.trim() &&
      (part.blocks?.length ?? 0) > 0 &&
      part.blocks!.every((block) => block.kind === "table");
    const previous = merged[merged.length - 1];
    if (tableOnly && previous) {
      previous.blocks = [...(previous.blocks ?? []), ...part.blocks!];
      continue;
    }
    merged.push(part);
  }

  return { ...section, parts: merged };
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
