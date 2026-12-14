/**
 * Worked-example conclusions often end with summary tables stored as plain text lines
 * ("Owner investment — Assets ↑, Equity ↑ — Investments by owners", "Revenues —
 * $40,000"). This groups runs of such separator-delimited lines into real tables so
 * they render as tables instead of a bullet/text wall. Pure function; wording is
 * preserved verbatim (only the separators become column boundaries).
 */

export type ConclusionSegment =
  | { kind: "text"; text: string }
  | { kind: "table"; rows: string[][] };

const SEPARATOR = /\s—\s/;

function rowFields(paragraph: string): string[] | null {
  if (paragraph.length > 140) return null;
  const fields = paragraph.split(SEPARATOR).map((f) => f.trim());
  if (fields.length < 2 || fields.some((f) => !f)) return null;
  return fields;
}

/**
 * Splits conclusion text into prose chunks and table row-runs. A run needs at least
 * three consecutive lines with the same field count, so ordinary two-line definition
 * pairs ("Cash — Increases by $100,000" / "Equity — Increases by $100,000") stay text.
 */
export function splitTextIntoTables(text: string): ConclusionSegment[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const segments: ConclusionSegment[] = [];
  let textBuffer: string[] = [];
  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ kind: "text", text: textBuffer.join("\n\n") });
      textBuffer = [];
    }
  };

  let i = 0;
  while (i < paragraphs.length) {
    const fields = rowFields(paragraphs[i]);
    if (!fields) {
      textBuffer.push(paragraphs[i]);
      i++;
      continue;
    }
    // Collect the run of same-width rows.
    const rows: string[][] = [];
    let j = i;
    while (j < paragraphs.length) {
      const next = rowFields(paragraphs[j]);
      if (!next || next.length !== fields.length) break;
      rows.push(next);
      j++;
    }
    if (rows.length >= 3) {
      flushText();
      segments.push({ kind: "table", rows });
      i = j;
    } else {
      textBuffer.push(paragraphs[i]);
      i++;
    }
  }
  flushText();
  return segments;
}
