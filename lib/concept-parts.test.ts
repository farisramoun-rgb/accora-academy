import { describe, expect, test } from "vitest";
import { enrichConceptSection, partKindForLabel } from "@/lib/concept-parts";
import type { ConceptSection } from "@/types/topic-content";

describe("partKindForLabel", () => {
  test("maps the labels the CPA documents actually use", () => {
    expect(partKindForLabel("Definition")).toBe("definition");
    expect(partKindForLabel("In plain language")).toBe("plainLanguage");
    expect(partKindForLabel("Plain English")).toBe("plainLanguage");
    expect(partKindForLabel("Example")).toBe("example");
    expect(partKindForLabel("Examples include")).toBe("example");
    expect(partKindForLabel("Exam tip")).toBe("examTip");
    expect(partKindForLabel("BAR exam tip")).toBe("examTip");
    expect(partKindForLabel("Exam trap")).toBe("examTrap");
    expect(partKindForLabel("Critical exam trap")).toBe("examTrap");
    expect(partKindForLabel("Exam insight")).toBe("examInsight");
    expect(partKindForLabel("CPA/REG insight")).toBe("examInsight");
    expect(partKindForLabel("Important exam point")).toBe("examInsight");
    expect(partKindForLabel("Exam wording to remember")).toBe("examInsight");
    expect(partKindForLabel("Exam rule")).toBe("rule");
    expect(partKindForLabel("Key principles")).toBe("rule");
    expect(partKindForLabel("Formula")).toBe("formula");
    expect(partKindForLabel("Memory aid")).toBe("memoryAid");
    expect(partKindForLabel("Journal entry")).toBe("example");
  });

  test("leaves ordinary prose and structural labels alone", () => {
    expect(partKindForLabel("Note")).toBeNull();
    expect(partKindForLabel("Step 1")).toBeNull();
    expect(partKindForLabel("Interpretation")).toBeNull();
    expect(partKindForLabel("The auditor should")).toBeNull();
  });
});

describe("enrichConceptSection", () => {
  test("splits inline labels into typed parts without changing wording", () => {
    const section: ConceptSection = {
      id: "s1",
      title: "Accrual vs Cash",
      parts: [
        {
          id: "p1",
          kind: "body",
          text: [
            "Accrual accounting recognizes revenue when earned.",
            "In plain language:",
            "Revenue is recorded when the work is done.",
            "Example:",
            "A company bills in December and collects in January.",
            "Exam tip:",
            "Do not confuse accrual income with operating cash flow.",
          ].join("\n\n"),
        },
      ],
    };

    const result = enrichConceptSection(section);
    const kinds = result.parts!.map((part) => part.kind);
    expect(kinds).toEqual(["body", "plainLanguage", "example", "examTip"]);
    expect(result.parts!.map((part) => part.text)).toEqual([
      "Accrual accounting recognizes revenue when earned.",
      "Revenue is recorded when the work is done.",
      "A company bills in December and collects in January.",
      "Do not confuse accrual income with operating cash flow.",
    ]);
  });

  test("keeps a titled body part as a concept card", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [{ id: "p1", kind: "body", title: "Primary Users", text: "Investors and lenders." }],
    };
    const [part] = enrichConceptSection(section).parts!;
    expect(part.kind).toBe("concept");
    expect(part.title).toBe("Primary Users");
    expect(part.text).toBe("Investors and lenders.");
  });

  test("turns trailing bullet lists into a bullets card with the intro line", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "body",
          text: "Users need information about:",
          blocks: [
            {
              id: "b1",
              kind: "bulletList",
              items: [{ id: "i1", text: "Assets" }, { id: "i2", text: "Liabilities", level: 1 }],
            },
          ],
        },
      ],
    };
    const parts = enrichConceptSection(section).parts!;
    expect(parts).toHaveLength(1);
    expect(parts[0].kind).toBe("bullets");
    expect(parts[0].text).toBe("Users need information about:");
    expect(parts[0].blocks).toHaveLength(1);
  });

  test("keeps bullets inside a titled concept card", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "body",
          title: "Economic Resources",
          text: "Users need to understand:",
          blocks: [{ id: "b1", kind: "bulletList", items: [{ text: "Assets" }] }],
        },
      ],
    };
    const [part] = enrichConceptSection(section).parts!;
    expect(part.kind).toBe("concept");
    expect(part.blocks).toHaveLength(1);
  });

  test("keeps a heading whole when its first paragraph starts with a label", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "body",
          title: "Cost of Equity = Risk-Free Rate + Beta × Market Risk Premium",
          text: "BAR Trap: If the risk-free rate rises, the discount rate usually rises.",
        },
      ],
    };
    const parts = enrichConceptSection(section).parts!;
    expect(parts.map((part) => part.kind)).toEqual(["concept", "examTrap"]);
    expect(parts[0].title).toBe("Cost of Equity = Risk-Free Rate + Beta × Market Risk Premium");
  });

  test("does not lose a bare label at the end of a part", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "body",
          title: "For premium:",
          text: "Interest revenue is lower than cash interest.\n\nMemory Aids",
        },
      ],
    };
    const [part] = enrichConceptSection(section).parts!;
    expect(part.text).toBe("Interest revenue is lower than cash interest.\n\nMemory Aids:");
  });

  test("merges a table-only part into the card that introduced it", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        { id: "p1", kind: "body", title: "Users", text: "The primary users are:" },
        { id: "p2", kind: "body", text: "", blocks: [{ id: "t1", kind: "table", columns: ["User"], rows: [["Investor"]] }] },
      ],
    };
    const parts = enrichConceptSection(section).parts!;
    expect(parts).toHaveLength(1);
    expect(parts[0].kind).toBe("concept");
    expect(parts[0].blocks?.[0].kind).toBe("table");
  });

  test("is idempotent", () => {
    const section: ConceptSection = {
      id: "s1",
      title: "Concept",
      parts: [
        { id: "p1", kind: "body", title: "Sub", text: "Intro:\n\nPlain text." },
        { id: "p2", kind: "body", text: "Exam tip:\n\nWatch the date." },
      ],
    };
    const once = enrichConceptSection(section);
    const twice = enrichConceptSection(once);
    expect(twice).toEqual(once);
  });
});
