import { describe, expect, test } from "vitest";
import { containsExamInsight, splitExamInsightSegments } from "@/lib/exam-insight";
import { frameworkHasContent, type Framework } from "@/types/topic-content";

describe("splitExamInsightSegments", () => {
  test("extracts a trailing labelled insight from a step text block", () => {
    const text = [
      "Element classification:",
      "Investments by Owners",
      "Equation:",
      "Exam insight:",
      "Owner investments increase equity, but they are not revenue.",
    ].join("\n\n");

    expect(splitExamInsightSegments(text)).toEqual([
      { kind: "text", text: "Element classification:\n\nInvestments by Owners\n\nEquation:" },
      { kind: "examInsight", text: "Owner investments increase equity, but they are not revenue." },
    ]);
  });

  test("handles an inline label and stops at the next step heading", () => {
    const text = [
      "Exam Insight: FIFO produces the same ending inventory under both systems.",
      "Step 5: Perpetual LIFO",
      "Under perpetual LIFO, each sale uses the newest costs available.",
    ].join("\n\n");

    expect(splitExamInsightSegments(text)).toEqual([
      { kind: "examInsight", text: "FIFO produces the same ending inventory under both systems." },
      { kind: "text", text: "Step 5: Perpetual LIFO\n\nUnder perpetual LIFO, each sale uses the newest costs available." },
    ]);
  });

  test("stops at structural labels and short label lines, keeps every word", () => {
    const text = [
      "Total assets do not change.",
      "Exam insight:",
      "Buying an asset is not immediately an expense.",
      "Event: The owner invests $100,000 cash.",
      "June 1 sale:",
      "The latest cost is $14.",
    ].join("\n\n");

    const segments = splitExamInsightSegments(text);
    expect(segments.map((s) => s.kind)).toEqual(["text", "examInsight", "text"]);
    expect(segments[2].text).toBe("Event: The owner invests $100,000 cash.\n\nJune 1 sale:\n\nThe latest cost is $14.");
    const rejoined = segments.map((s) => s.text).join(" ");
    for (const word of ["Buying", "expense", "Event:", "June", "$14"]) expect(rejoined).toContain(word);
  });

  test("merges adjacent insights and leaves plain text untouched", () => {
    expect(splitExamInsightSegments("Just a normal paragraph.\n\nAnother one.")).toEqual([
      { kind: "text", text: "Just a normal paragraph.\n\nAnother one." },
    ]);
    expect(containsExamInsight("Just a normal paragraph.")).toBe(false);
    expect(containsExamInsight("Reason:\n\nExam Insight: Check the gate.")).toBe(true);
  });
});

describe("frameworkHasContent", () => {
  test("rejects empty and title-only frameworks", () => {
    expect(frameworkHasContent(undefined)).toBe(false);
    expect(frameworkHasContent({})).toBe(false);
    expect(frameworkHasContent({ blocks: [] })).toBe(false);
    expect(
      frameworkHasContent({
        blocks: [{ id: "b1", kind: "text", text: "", title: "Decision Tree" }],
      } satisfies Framework),
    ).toBe(false);
  });

  test("accepts frameworks with any visible content", () => {
    expect(frameworkHasContent({ mnemonic: "CARE" })).toBe(true);
    expect(frameworkHasContent({ notes: "Some notes" })).toBe(true);
    expect(frameworkHasContent({ steps: [{ id: "s1", text: "First do this" }] })).toBe(true);
    expect(
      frameworkHasContent({
        blocks: [{ id: "b1", kind: "bulletList", items: [{ text: "One" }] }],
      }),
    ).toBe(true);
    expect(
      frameworkHasContent({
        blocks: [{ id: "b1", kind: "table", rows: [["A", "B"]] }],
      }),
    ).toBe(true);
  });
});
