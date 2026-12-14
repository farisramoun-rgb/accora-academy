import { looksLikeHeading } from "./concept-parts";

/**
 * Worked examples often bury exam-insight callouts inside step text blocks and the
 * conclusion ("Exam insight:\n\n<insight>"), where they render as plain paragraphs.
 * This splits such text into ordered text / exam-insight segments so the renderer can
 * show each insight as its own violet card in place, without changing any wording.
 * Pure function — safe for any imported worked example.
 */

export type ExamInsightSegment = {
  kind: "text" | "examInsight";
  text: string;
};

const INSIGHT_LABEL = /^exam insight[:：]\s*/i;
const STRUCTURAL_LABEL =
  /^(event|given|solution|conclusion|equation|reason|element classification|journal entr(y|ies)?|analysis|computation|calculation)[:：]/i;

/** A paragraph that ends an exam-insight run: the next step, a structural label
 *  ("Equation:", "Event: …"), a short label line ("June 1 sale:"), a heading, or a
 *  table-row line ("Owner investment — Assets ↑, Equity ↑ — Revenue") from a summary
 *  table stored as text. */
function isTerminator(paragraph: string): boolean {
  if (/^step\s+\d+/i.test(paragraph)) return true;
  if (STRUCTURAL_LABEL.test(paragraph)) return true;
  if (/[:：]$/.test(paragraph) && paragraph.length <= 60 && paragraph.split(/\s+/).length <= 6) return true;
  const fields = paragraph.split(/\s—\s/).map((f) => f.trim());
  if (fields.length >= 3 && fields.every(Boolean) && paragraph.length <= 140) return true;
  if (fields.length === 2 && fields[0].length <= 40 && fields[1].length <= 40) return true;
  return looksLikeHeading(paragraph);
}

export function containsExamInsight(text: string): boolean {
  return text
    .split(/\n{2,}/)
    .some((paragraph) => INSIGHT_LABEL.test(paragraph.trim()));
}

export function splitExamInsightSegments(text: string): ExamInsightSegment[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const segments: ExamInsightSegment[] = [];
  const push = (kind: ExamInsightSegment["kind"], chunk: string) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    const last = segments[segments.length - 1];
    if (last && last.kind === kind) {
      last.text = `${last.text}\n\n${trimmed}`;
    } else {
      segments.push({ kind, text: trimmed });
    }
  };

  let i = 0;
  while (i < paragraphs.length) {
    const paragraph = paragraphs[i];
    const label = paragraph.match(INSIGHT_LABEL);
    if (!label) {
      push("text", paragraph);
      i++;
      continue;
    }
    const parts: string[] = [];
    const inlineRest = paragraph.slice(label[0].length).trim();
    if (inlineRest) parts.push(inlineRest);
    i++;
    while (i < paragraphs.length && !INSIGHT_LABEL.test(paragraphs[i]) && !isTerminator(paragraphs[i])) {
      parts.push(paragraphs[i]);
      i++;
    }
    if (parts.length > 0) push("examInsight", parts.join("\n\n"));
  }

  return segments;
}
