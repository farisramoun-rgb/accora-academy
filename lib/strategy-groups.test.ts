import { describe, expect, test } from "vitest";
import {
  isFailShortcutTitle,
  isTrapShortcutTitle,
  parseFailShortcutItems,
  parseTrapShortcutGroup,
} from "@/lib/strategy-groups";

describe("shortcut group classification", () => {
  test("recognizes fail-phrasing and trap group titles", () => {
    expect(isFailShortcutTitle("If You See This Phrasing, Think This ? Most Students Miss Questions Because They:")).toBe(true);
    expect(isFailShortcutTitle("If You See This Phrasing, Think This: ? Pro Tips for Exam Day:")).toBe(false);
    expect(isTrapShortcutTitle("Common Exam Traps ? Trap 1: Selling Old Equipment")).toBe(true);
    expect(isTrapShortcutTitle("Trap 2: Owner Investment")).toBe(true);
    expect(isTrapShortcutTitle("If You See This Phrasing, Think This: ? FIFO:")).toBe(false);
  });
});

describe("parseFailShortcutItems", () => {
  test("splits repeating insight / Wrong / Right triples and strips prefixes", () => {
    expect(
      parseFailShortcutItems([
        "Use outdated SFAC No. 6 definitions",
        "Wrong: Asset = probable future economic benefit.",
        "Right: Asset = present economic resource controlled as a result of past events.",
        "Think dividends are expenses",
        "Wrong: Dividends reduce net income.",
        "Right: Dividends reduce retained earnings.",
      ]),
    ).toEqual([
      {
        insight: "Use outdated SFAC No. 6 definitions",
        wrong: "Asset = probable future economic benefit.",
        right: "Asset = present economic resource controlled as a result of past events.",
      },
      {
        insight: "Think dividends are expenses",
        wrong: "Dividends reduce net income.",
        right: "Dividends reduce retained earnings.",
      },
    ]);
  });

  test("keeps insight-only groups as insight entries", () => {
    expect(
      parseFailShortcutItems([
        "Memorize due process steps out of order: Remember the comment period follows the exposure draft.",
        "Ignore the entity type: Always check public, private, or governmental first.",
      ]),
    ).toEqual([
      { insight: "Memorize due process steps out of order: Remember the comment period follows the exposure draft." },
      { insight: "Ignore the entity type: Always check public, private, or governmental first." },
    ]);
  });
});

describe("parseTrapShortcutGroup", () => {
  test("parses a Trap 1 group into heading, question, and correct answer", () => {
    const { heading, traps } = parseTrapShortcutGroup("Common Exam Traps ? Trap 1: Selling Old Equipment", [
      "Question:",
      "A manufacturing company sells old equipment. Is the difference revenue?",
      "Correct answer:",
      "No. It is a gain or loss, not revenue, because selling old equipment is peripheral.",
    ]);

    expect(heading).toBe("Common Exam Traps");
    expect(traps).toEqual([
      {
        label: "Trap 1: Selling Old Equipment",
        question: "A manufacturing company sells old equipment. Is the difference revenue?",
        answer: "No. It is a gain or loss, not revenue, because selling old equipment is peripheral.",
      },
    ]);
  });

  test("falls back to the Common Exam Traps heading for bare Trap N groups", () => {
    const { heading, traps } = parseTrapShortcutGroup("Trap 2: Owner Investment", [
      "Question: An owner contributes cash. Is this revenue?",
      "Correct answer: No. It is an investment by owners and does not affect net income.",
    ]);

    expect(heading).toBe("Common Exam Traps");
    expect(traps[0].label).toBe("Trap 2: Owner Investment");
    expect(traps[0].question).toBe("An owner contributes cash. Is this revenue?");
    expect(traps[0].answer).toBe("No. It is an investment by owners and does not affect net income.");
  });

  test("recovers the question from the title when items carry only the answer", () => {
    const { heading, traps } = parseTrapShortcutGroup(
      "Common Exam Traps ? Trap 1: ?Which characteristic is most important: relevance or comparability??",
      ["Correct answer:", "Relevance, because relevance is fundamental and comparability is enhancing."],
    );

    expect(heading).toBe("Common Exam Traps");
    expect(traps).toEqual([
      {
        label: "Trap 1",
        question: "?Which characteristic is most important: relevance or comparability??",
        answer: "Relevance, because relevance is fundamental and comparability is enhancing.",
      },
    ]);
  });
});
