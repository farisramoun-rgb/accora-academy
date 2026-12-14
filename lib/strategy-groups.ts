/**
 * Parsers for the two Exam Strategy shortcut-group shapes the importer produces:
 *
 * 1. "Most Students Miss Questions Because They:" groups — flat items repeating
 *    [fail reason, "Wrong: …", "Right: …"] (some groups carry only fail reasons).
 * 2. "Common Exam Traps" / "Trap N: …" groups — one trap per group, items repeating
 *    ["Question:", question, "Correct answer:", answer]; in some topics the question
 *    lives only in the group title ("Trap 1: ?Which characteristic…?").
 *
 * Both split into typed entries so the renderer can show a card per info type
 * (insight / wrong / right phrasing, trap question / correct answer) without
 * changing any wording. Pure functions.
 */

export type FailShortcutEntry = {
  insight?: string;
  wrong?: string;
  right?: string;
};

export type TrapShortcutEntry = {
  label: string;
  question?: string;
  answer?: string;
};

export function isFailShortcutTitle(title: string): boolean {
  return /most students miss/i.test(title);
}

export function isTrapShortcutTitle(title: string): boolean {
  return /common exam traps?/i.test(title) || /(^|[\s—–-])trap\s*\d+\s*[:：]/i.test(title);
}

const WRONG_PREFIX = /^wrong[:：]\s*/i;
const RIGHT_PREFIX = /^right[:：]\s*/i;

export function parseFailShortcutItems(items: string[]): FailShortcutEntry[] {
  const entries: FailShortcutEntry[] = [];
  let current: FailShortcutEntry | null = null;

  for (const raw of items) {
    const text = raw.trim();
    if (!text) continue;
    if (WRONG_PREFIX.test(text)) {
      if (!current || current.wrong) {
        current = {};
        entries.push(current);
      }
      current.wrong = text.replace(WRONG_PREFIX, "").trim();
    } else if (RIGHT_PREFIX.test(text)) {
      if (!current || current.right) {
        current = {};
        entries.push(current);
      }
      current.right = text.replace(RIGHT_PREFIX, "").trim();
    } else {
      current = { insight: text };
      entries.push(current);
    }
  }

  return entries.filter((entry) => entry.insight || entry.wrong || entry.right);
}

const TRAP_TITLE_SEED = /trap\s*\d+\s*[:：]/i;
const TRAP_ITEM = /^trap\s*\d+\s*[:：]\s*/i;
const QUESTION_PREFIX = /^question[:：]\s*/i;
const ANSWER_PREFIX = /^correct answer[:：]\s*/i;

type TrapDraft = {
  seed?: string;
  questionParts: string[];
  answerParts: string[];
  mode: "question" | "answer" | null;
};

export function parseTrapShortcutGroup(
  title: string,
  items: string[],
): { heading: string; traps: TrapShortcutEntry[] } {
  const seedMatch = title.match(TRAP_TITLE_SEED);
  const heading = (
    seedMatch ? title.slice(0, seedMatch.index).replace(/[\s—–\-:?]+$/, "").trim() : title.trim()
  ) || "Common Exam Traps";

  const drafts: TrapDraft[] = [];
  const newDraft = (seed?: string): TrapDraft => {
    const draft: TrapDraft = { seed, questionParts: [], answerParts: [], mode: null };
    drafts.push(draft);
    return draft;
  };

  let current = newDraft(seedMatch ? title.slice(seedMatch.index).trim() : undefined);

  for (const raw of items) {
    const text = raw.trim();
    if (!text) continue;
    if (TRAP_ITEM.test(text)) {
      current = newDraft(text);
      continue;
    }
    if (QUESTION_PREFIX.test(text)) {
      current.mode = "question";
      const rest = text.replace(QUESTION_PREFIX, "").trim();
      if (rest) current.questionParts.push(rest);
      continue;
    }
    if (ANSWER_PREFIX.test(text)) {
      current.mode = "answer";
      const rest = text.replace(ANSWER_PREFIX, "").trim();
      if (rest) current.answerParts.push(rest);
      continue;
    }
    if (current.mode === "answer") current.answerParts.push(text);
    else current.questionParts.push(text);
  }

  const traps: TrapShortcutEntry[] = [];
  for (const draft of drafts) {
    const question = draft.questionParts.join("\n\n").trim() || undefined;
    const answer = draft.answerParts.join("\n\n").trim() || undefined;
    if (!draft.seed && !question && !answer) continue;

    let label: string;
    let resolvedQuestion = question;
    if (question) {
      label = draft.seed ?? "Common Exam Trap";
    } else if (draft.seed) {
      const split = draft.seed.match(/^(trap\s*\d+)\s*[:：]\s*([\s\S]+)$/i);
      if (split && split[2].trim()) {
        label = split[1].trim();
        resolvedQuestion = split[2].trim();
      } else {
        label = draft.seed;
      }
    } else {
      label = "Common Exam Trap";
    }
    traps.push({ label, question: resolvedQuestion, answer });
  }

  return { heading, traps };
}
