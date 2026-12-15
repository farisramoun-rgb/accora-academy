/**
 * Parses the duration/difficulty header lines baked into imported topic text:
 *
 *   "… Duration: 18 minutes Difficulty: [Hard] Status: …"   (intro line)
 *   "Duration: 22 minutes | Difficulty: [Hard]"             (learning-objective line)
 *
 * Difficulty values may be ranges ("[Easy?Medium]" in mojibake, i.e. Easy–Medium);
 * the "?" separator is normalized back to an en dash. Pure helper for the CPA
 * meta backfill and any future import.
 */

export interface TopicMetaFromText {
  learningTimeMinutes?: number;
  difficulty?: string;
}

export function normalizeDifficulty(raw: string): string {
  return raw
    .replace(/\?/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseTopicMeta(text: string): TopicMetaFromText {
  const out: TopicMetaFromText = {};
  const duration = text.match(/Duration:\s*(\d+)\s*minutes/i);
  if (duration) out.learningTimeMinutes = Number.parseInt(duration[1], 10);

  const bracketed = text.match(/Difficulty:\s*\[([^\]]{1,40})\]/i);
  if (bracketed) {
    const difficulty = normalizeDifficulty(bracketed[1]);
    if (difficulty) out.difficulty = difficulty;
  } else {
    const plain = text.match(/Difficulty:\s*(Easy|Medium|Hard)\b/i);
    if (plain) out.difficulty = plain[1].charAt(0).toUpperCase() + plain[1].slice(1).toLowerCase();
  }
  return out;
}
