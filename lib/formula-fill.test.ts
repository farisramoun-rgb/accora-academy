import { describe, expect, test } from "vitest";
import { collectFormulaCandidates, fillMissingFormulas, isFormulaLikeText } from "@/lib/formula-fill";
import type { ConceptSection } from "@/types/topic-content";

describe("isFormulaLikeText", () => {
  test("recognizes entered formulas, including mojibake operators", () => {
    expect(isFormulaLikeText("(Cost ? Salvage) ? Useful Life")).toBe(true);
    expect(isFormulaLikeText("Beginning Book Value × 2 ÷ Life")).toBe(true);
    expect(isFormulaLikeText("Annual depreciation = $11,250")).toBe(true);
    expect(isFormulaLikeText("Allocation % for Product X = Sales Value of X at Split-off ? Total Sales Value")).toBe(true);
  });

  test("rejects prose", () => {
    expect(isFormulaLikeText("Depreciation begins when the asset is ready for its intended use, not necessarily when it is first used.")).toBe(false);
    expect(isFormulaLikeText("Owner investments increase equity, but they are not revenue.")).toBe(false);
    expect(isFormulaLikeText("")).toBe(false);
  });
});

describe("fillMissingFormulas", () => {
  test("inserts the matching table formula before a dangling Formula: example card", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        title: "Depreciation Methods",
        parts: [
          { id: "p1", kind: "concept", title: "1. Straight-Line Method", text: "The most common and simplest method." },
          {
            id: "p2",
            kind: "example",
            title: "Formula: Example",
            text: "",
            blocks: [{ id: "b1", kind: "bulletList", items: [{ text: "Cost: $100,000" }] }],
          },
          { id: "p3", kind: "concept", title: "3. Double-Declining Balance Method", text: "An accelerated method." },
          {
            id: "p4",
            kind: "table",
            title: "Quick Reference",
            text: "",
            blocks: [
              {
                id: "t1",
                kind: "table",
                columns: ["Method", "Formula"],
                rows: [
                  ["Straight-Line", "(Cost ? Salvage) ? Useful Life"],
                  ["Double-Declining Balance", "Beginning Book Value × 2 ÷ Life"],
                ],
              },
            ],
          },
        ],
      },
    ];

    const candidates = collectFormulaCandidates({ conceptSections: sections });
    const result = fillMissingFormulas(sections, candidates);
    const parts = result.sections[0].parts!;

    expect(result.inserted).toHaveLength(1);
    expect(result.inserted[0].matchedLabel).toContain("Straight-Line");
    expect(parts.map((p) => p.kind)).toEqual(["concept", "formula", "example", "concept", "table"]);
    expect(parts[1].text).toBe("(Cost ? Salvage) ? Useful Life");
    expect(parts[2].title).toBe("Example");
    expect(parts[2].blocks?.[0].kind).toBe("bulletList");
  });

  test("retags a Formula:-titled concept card whose body is a formula", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        parts: [
          {
            id: "p1",
            kind: "concept",
            title: "Formula:",
            text: "Allocation % for Product X = Sales Value of X at Split-off ? Total Sales Value of All Products",
          },
        ],
      },
    ];

    const result = fillMissingFormulas(sections, []);
    expect(result.sections[0].parts![0].kind).toBe("formula");
    expect(result.inserted).toHaveLength(0);
  });

  test("copies a title-carried formula into the empty body", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        parts: [
          {
            id: "p1",
            kind: "formula",
            title: "Formula: Annual Expense = Total Grant-Date Fair Value ? Total Vesting Period",
            text: "",
          },
        ],
      },
    ];

    const result = fillMissingFormulas(sections, []);
    expect(result.sections[0].parts![0].text).toBe("Annual Expense = Total Grant-Date Fair Value ? Total Vesting Period");
    expect(result.inserted).toHaveLength(0);
  });

  test("allows tied duplicate variants of the same method formula", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        parts: [
          { id: "p1", kind: "concept", title: "1. Straight-Line Method", text: "The simplest method." },
          { id: "p2", kind: "example", title: "Formula: Example", text: "" },
        ],
      },
    ];

    const result = fillMissingFormulas(sections, [
      { text: "(Cost ? Salvage) ? Useful Life", label: "Straight-Line Even allocation" },
      { text: "Depreciable Base ? Useful Life", label: "Straight-Line Most common method" },
    ]);
    expect(result.inserted).toHaveLength(1);
    expect(result.inserted[0].formula).toBe("(Cost ? Salvage) ? Useful Life");
  });

  test("rejects acronym-only and section-title-only matches", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        title: "Defined Contribution vs. Defined Benefit Plans",
        parts: [
          { id: "p1", kind: "concept", title: "2. Interest Cost", text: "The obligation grows over time." },
          { id: "p2", kind: "plainLanguage", title: "Formula: Plain Language", text: "The pension obligation is a long-term liability." },
        ],
      },
    ];

    const result = fillMissingFormulas(sections, [
      { text: "Expense = employer contribution", label: "Defined contribution plan" },
    ]);
    expect(result.inserted).toHaveLength(0);
    expect(result.unmatched).toHaveLength(1);
  });

  test("rejects candidates whose subject token is absent from the heading context", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        parts: [
          { id: "p1", kind: "concept", title: "1. The Cost of Equity () & CAPM", text: "CAPM intro." },
          { id: "p2", kind: "concept", title: "Formula:", text: "" },
        ],
      },
    ];

    const result = fillMissingFormulas(sections, [
      {
        text: "The Bridge: Equity Value = Enterprise Value ? Total Debt + Cash & Equivalents",
        label: "Enterprise Value vs. Equity Value (cost of capital bridge)",
      },
    ]);
    expect(result.inserted).toHaveLength(0);
    expect(result.unmatched).toHaveLength(1);
  });

  test("leaves dangling labels unmatched when no candidate confidently matches", () => {
    const sections: ConceptSection[] = [
      {
        id: "s1",
        parts: [
          { id: "p1", kind: "concept", title: "What Is Depreciation?", text: "Systematic allocation of cost." },
          { id: "p2", kind: "formula", title: "Formula", text: "Depreciation begins when the asset is ready for its intended use." },
        ],
      },
    ];

    const result = fillMissingFormulas(sections, [
      { text: "(Cost ? Salvage) ? Useful Life", label: "Straight-Line" },
    ]);
    expect(result.inserted).toHaveLength(0);
    expect(result.unmatched).toHaveLength(1);
    expect(result.sections[0].parts).toHaveLength(2);
  });
});
