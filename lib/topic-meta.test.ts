import { describe, expect, test } from "vitest";
import { normalizeDifficulty, parseTopicMeta } from "@/lib/topic-meta";

describe("parseTopicMeta", () => {
  test("parses the CPA intro header line", () => {
    expect(
      parseTopicMeta(
        "Blueprint Area: Area I ? Conceptual Framework Estimated Weighting: Part of 25%?35% Duration: 18 minutes Difficulty: [Hard] Status: ? 2026 AICPA/CIMA Aligned",
      ),
    ).toEqual({ learningTimeMinutes: 18, difficulty: "Hard" });
  });

  test("parses the learning-objective meta line", () => {
    expect(parseTopicMeta("Duration: 22 minutes | Difficulty: [Medium]")).toEqual({
      learningTimeMinutes: 22,
      difficulty: "Medium",
    });
  });

  test("normalizes range difficulties from mojibake", () => {
    expect(parseTopicMeta("Duration: 15 minutes Difficulty: [Easy?Medium]")).toEqual({
      learningTimeMinutes: 15,
      difficulty: "Easy–Medium",
    });
    expect(normalizeDifficulty(" Easy ? Medium ")).toBe("Easy – Medium");
  });

  test("falls back to plain difficulty words and tolerates absence", () => {
    expect(parseTopicMeta("Difficulty: hard topic")).toEqual({ difficulty: "Hard" });
    expect(parseTopicMeta("Concept Explanation\n\nSome body text.")).toEqual({});
  });
});
