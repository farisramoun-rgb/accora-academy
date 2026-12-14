import type {
  ConceptPart,
  ConceptSection,
  ContentBlock,
  Framework,
  FinalSummary,
} from "../types/topic-content";

/**
 * Fills "Formula:" gaps in imported CPA content. The source documents label formula
 * slots ("Formula:") but the formula itself only appears in the topic's summary /
 * quick-reference tables, so imported topics show an empty formula label followed by
 * the example. This module:
 *
 *   1. copies a formula carried in a part title ("Formula: Annual Expense = …") into
 *      the (empty) body of its formula card,
 *   2. retags concept cards titled "Formula:" whose body is a formula as `formula`,
 *   3. inserts a formula card before a dangling "Formula:" part when a formula-like
 *      table cell in the same topic matches its heading context with a unique,
 *      sufficiently strong keyword match.
 *
 * Nothing is rewritten: inserted text is copied verbatim from a table cell or part
 * line already in the same topic. Unmatched gaps are reported, never guessed.
 */

const FORMULA_TITLE_PREFIX = /^formula[:：]\s*/i;
const FORMULA_TITLE_ONLY = /^formula[:：]?\s*$/i;

export function isFormulaLikeText(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 220) return false;
  if (/[÷×]/.test(t)) return true;
  if (/=/.test(t)) {
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length > 30) return false;
    const hasOperator = /[÷×+\-−]/.test(t) || /\s\?\s/.test(t);
    const sentencey = /\b(because|whether|which|students|companies|company)\b/i.test(t) && /[.!?]$/.test(t);
    return hasOperator || !sentencey;
  }
  // Imported documents carry mojibake operators ("(Cost ? Salvage) ? Useful Life"):
  // short lines whose every token is capitalised/a symbol read as formulas.
  if (/\s\?\s/.test(t)) {
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length <= 12 && words.every((w) => /^[A-Z0-9(%+*/=]/.test(w) || /^[+\-−÷×?]/.test(w))) return true;
  }
  return false;
}

export interface FormulaCandidate {
  text: string;
  /** Row context from the source table (other cells in the row), used for matching. */
  label: string;
}

function collectFromBlocks(blocks: ContentBlock[] | undefined, out: FormulaCandidate[]) {
  for (const block of blocks ?? []) {
    if (block.kind !== "table") continue;
    for (const row of block.rows ?? []) {
      row.forEach((cell, ci) => {
        const text = String(cell ?? "").trim();
        if (!isFormulaLikeText(text)) return;
        const label = row.filter((_, i) => i !== ci).map((c) => String(c ?? "").trim()).filter(Boolean).join(" ");
        out.push({ text, label });
      });
    }
  }
}

/** Every formula-like line already in the topic: table cells plus standalone part
 *  texts (e.g. a "Depletion Rate" card whose body is the rate formula). */
export function collectFormulaCandidates(input: {
  conceptSections?: ConceptSection[];
  framework?: Framework;
  finalSummary?: FinalSummary;
}): FormulaCandidate[] {
  const out: FormulaCandidate[] = [];
  collectFromBlocks(input.framework?.blocks, out);
  collectFromBlocks(input.finalSummary?.blocks, out);
  for (const section of input.conceptSections ?? []) {
    for (const part of section.parts ?? []) {
      collectFromBlocks(part.blocks, out);
      const body = (part.text ?? "").trim();
      if (body && isFormulaLikeText(body) && !body.includes("\n")) {
        out.push({ text: body.replace(/\n{2,}[\s\S]*$/, "").trim(), label: part.title ?? "" });
      }
      for (const block of part.blocks ?? []) {
        if (block.kind === "text" && block.text && isFormulaLikeText(block.text)) {
          out.push({ text: block.text.trim(), label: block.title ?? part.title ?? "" });
        }
      }
    }
  }
  const seen = new Set<string>();
  return out.filter((candidate) => {
    const key = candidate.text.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const TOKEN_STOPLIST = new Set([
  "formula", "example", "definition", "plain", "language", "exam", "insight", "concept",
  "method", "using", "used", "when", "what", "this", "that", "with", "from", "into",
  "over", "under", "first", "second", "third", "part", "chapter",
]);

/** Label prefixes that are not the candidate's subject ("Memory Aids: Pension
 *  Expense …", "Step 2: Subtract Amortization …"). */
const GENERIC_LABEL_PREFIXES = new Set(["memory", "aids", "step", "key", "note", "tip", "important"]);

function distinctiveTokens(text: string): Map<string, number> {
  const tokens = new Map<string, number>();
  for (const raw of text.match(/[A-Za-z][A-Za-z0-9-]*/g) ?? []) {
    const token = raw.toLowerCase();
    if (token.length < 3 || TOKEN_STOPLIST.has(token)) continue;
    const acronym = /^[A-Z]{3,6}$/.test(raw);
    const weight = acronym || token.length >= 6 ? 2 : 1;
    tokens.set(token, Math.max(tokens.get(token) ?? 0, weight));
  }
  return tokens;
}

function matchScore(contextTokens: Set<string>, label: string): { score: number; distinct: number; maxTokenLength: number } {
  let score = 0;
  let distinct = 0;
  let maxTokenLength = 0;
  for (const [token, weight] of distinctiveTokens(label)) {
    if (contextTokens.has(token)) {
      score += weight;
      distinct++;
      maxTokenLength = Math.max(maxTokenLength, token.length);
    }
  }
  return { score, distinct, maxTokenLength };
}

export interface FormulaFillInsertion {
  sectionTitle?: string;
  partId: string;
  context: string;
  formula: string;
  matchedLabel: string;
  score: number;
}

export interface FormulaFillResult {
  sections: ConceptSection[];
  inserted: FormulaFillInsertion[];
  unmatched: Array<{ sectionTitle?: string; partId: string; context: string }>;
}

function titleFormulaBody(title: string | undefined): string | null {
  if (!title) return null;
  const m = title.match(/^formula[:：]\s+(.+)$/i);
  return m && isFormulaLikeText(m[1]) ? m[1].trim() : null;
}

function isDanglingFormulaPart(part: ConceptPart): boolean {
  if (isFormulaLikeText(part.text ?? "") && part.text?.trim()) return false;
  if (titleFormulaBody(part.title)) return false;
  if (FORMULA_TITLE_PREFIX.test(part.title ?? "") || FORMULA_TITLE_ONLY.test(part.title ?? "")) return true;
  return part.kind === "formula";
}

/**
 * Applies the three repairs (title copy, retag, matched insertion) section by section.
 * Pure: inputs are not mutated (parts are rebuilt).
 */
export function fillMissingFormulas(
  sections: ConceptSection[] | undefined,
  candidates: FormulaCandidate[],
): FormulaFillResult {
  const inserted: FormulaFillInsertion[] = [];
  const unmatched: FormulaFillResult["unmatched"] = [];
  if (!sections || sections.length === 0) return { sections: sections ?? [], inserted, unmatched };

  const outSections = sections.map((section) => {
    const parts: ConceptPart[] = (section.parts ?? []).map((part) => {
      const next: ConceptPart = { ...part, blocks: part.blocks ? [...part.blocks] : undefined };

      // 1) Formula carried in the title belongs in the empty body too.
      const fromTitle = titleFormulaBody(next.title);
      if (fromTitle && !next.text?.trim()) next.text = fromTitle;

      // 2) A "Formula:"-titled concept card whose body is a formula is a formula card.
      if (next.kind !== "formula" && FORMULA_TITLE_ONLY.test((next.title ?? "").trim()) && isFormulaLikeText(next.text ?? "")) {
        next.kind = "formula";
      }
      return next;
    });

    // 3) Insert matched formulas before dangling "Formula:" parts.
    const original = [...parts];
    const withInsertions: ConceptPart[] = [];
    original.forEach((part, pi) => {
      if (!isDanglingFormulaPart(part)) {
        withInsertions.push(part);
        return;
      }
      // Context comes from the heading immediately before the gap plus the part's
      // own title (its own method/subject), never the following part — that heading
      // introduces the *next* item — and never the section title, which names the
      // whole topic (e.g. both pension plan types) and would match unrelated formulas.
      const contextParts = [original[pi - 1]?.title ?? "", part.title ?? ""];
      const context = [...contextParts.filter(Boolean), section.title ?? ""].join(" ").trim();
      const contextTokens = new Set(distinctiveTokens(contextParts.join(" ")).keys());

      let best: FormulaCandidate | null = null;
      let bestScore = 0;
      let bestDistinct = 0;
      let bestMaxTokenLength = 0;
      let secondScore = 0;
      const tied: FormulaCandidate[] = [];
      for (const candidate of candidates) {
        if (candidate.text.toLowerCase() === (part.text ?? "").trim().toLowerCase()) continue;
        // The candidate's subject (first substantive label token) must appear in the
        // heading context; incidental words in a row's description cell ("cost",
        // "equity" in an enterprise-value row) must not pull in a wrong formula.
        const labelTokens = distinctiveTokens(candidate.label);
        const subjectToken = [...labelTokens.keys()].find((token) => !GENERIC_LABEL_PREFIXES.has(token));
        if (subjectToken && !contextTokens.has(subjectToken)) continue;
        const { score, distinct, maxTokenLength } = matchScore(contextTokens, candidate.label);
        if (score > bestScore) {
          secondScore = bestScore;
          bestScore = score;
          bestDistinct = distinct;
          bestMaxTokenLength = maxTokenLength;
          best = candidate;
          tied.length = 0;
          tied.push(candidate);
        } else if (score === bestScore && score > 0) {
          tied.push(candidate);
          secondScore = score;
        } else if (score > secondScore) {
          secondScore = score;
        }
      }

      // Duplicate variants of the same method's formula (the same table appearing in
      // a quick-reference and in the final summary) tie on score; they all name the
      // same method, so the first in document order is a safe pick. Ties between
      // different methods stay unmatched.
      const firstTokenOf = (label: string) => distinctiveTokens(label).keys().next().value ?? "";
      const tieIsSameMethod =
        tied.length > 1 && tied.every((candidate) => firstTokenOf(candidate.label) === firstTokenOf(tied[0].label));

      const confident =
        best !== null &&
        bestScore >= 2 &&
        (bestScore > secondScore || tieIsSameMethod) &&
        (bestDistinct >= 2 || bestMaxTokenLength >= 8);
      if (best && confident) {
        let id = `${part.id}-formula`;
        if (withInsertions.some((p) => p.id === id)) id = `${id}-2`;
        withInsertions.push({ id, kind: "formula", title: "Formula", text: best.text });
        inserted.push({
          sectionTitle: section.title,
          partId: part.id,
          context: context.trim(),
          formula: best.text,
          matchedLabel: best.label,
          score: bestScore,
        });

        // Clean the dangling label now that the formula has its own card.
        const cleaned: ConceptPart = { ...part };
        if (cleaned.title && FORMULA_TITLE_PREFIX.test(cleaned.title)) {
          const rest = cleaned.title.replace(FORMULA_TITLE_PREFIX, "").trim();
          if (rest) cleaned.title = rest;
          else delete cleaned.title;
        }
        if (cleaned.kind === "formula" && !isFormulaLikeText(cleaned.text ?? "")) cleaned.kind = "body";
        withInsertions.push(cleaned);
      } else {
        unmatched.push({ sectionTitle: section.title, partId: part.id, context: context.trim() });
        withInsertions.push(part);
      }
    });

    return { ...section, parts: withInsertions };
  });

  return { sections: outSections, inserted, unmatched };
}
