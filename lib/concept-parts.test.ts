import { describe, expect, test } from "vitest";
import { enrichConceptSection, looksLikeHeading, partKindForLabel } from "@/lib/concept-parts";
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

  test("splits labels inside an already-typed part", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "definition",
          title: "Definition",
          text: [
            "The benefits of information must justify its cost.",
            "In plain language:",
            "Do not require disclosures whose costs exceed their benefits.",
            "Examples:",
          ].join("\n\n"),
        },
        {
          id: "p2",
          kind: "definition",
          text: "",
          blocks: [{ id: "t1", kind: "table", columns: ["Information"], rows: [["Fair value disclosures"]] }],
        },
      ],
    };

    const parts = enrichConceptSection(section).parts!;
    expect(parts.map((part) => part.kind)).toEqual(["definition", "plainLanguage", "example"]);
    expect(parts.map((part) => part.title)).toEqual(["Definition", "In plain language", "Examples"]);
    expect(parts[1].text).toBe("Do not require disclosures whose costs exceed their benefits.");
    expect(parts[2].blocks?.[0].kind).toBe("table");
  });

  test("splits labels used as bullet items into their own cards", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "definition",
          title: "Definition",
          text: "",
          blocks: [
            {
              id: "b1",
              kind: "bulletList",
              items: [
                { text: "The benefits must justify the costs." },
                { text: "In plain language:" },
                { text: "Do not require disclosures whose costs exceed their benefits." },
              ],
            },
          ],
        },
      ],
    };

    const parts = enrichConceptSection(section).parts!;
    expect(parts.map((part) => part.kind)).toEqual(["definition", "plainLanguage"]);
    expect(parts.map((part) => part.title)).toEqual(["Definition", "In plain language"]);
    expect(parts[0].blocks?.[0].kind).toBe("bulletList");
    const list = parts[1].blocks?.[0];
    expect(list?.kind).toBe("bulletList");
    expect(list?.items?.[0]).toMatchObject({ text: "Do not require disclosures whose costs exceed their benefits." });
  });

  test("splits manual sub-headings into concept cards and keeps list prose with its card", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "plainLanguage",
          title: "Plain Language",
          text: [
            "Capitalize costs needed to ready the asset.",
            "Land",
            "Land is not depreciated because it has an indefinite life.",
            "Buildings",
            "Costs capitalized to buildings include:",
          ].join("\n\n"),
          blocks: [{ id: "b1", kind: "bulletList", items: [{ text: "Purchase price" }] }],
        },
        {
          id: "p2",
          kind: "plainLanguage",
          text: "Ordinary repairs are expensed.\n\nMachinery and Equipment\n\nCosts capitalized to machinery include:",
          blocks: [{ id: "b2", kind: "bulletList", items: [{ text: "Freight-in" }] }],
        },
      ],
    };

    const parts = enrichConceptSection(section).parts!;
    expect(parts.map((part) => part.kind)).toEqual(["plainLanguage", "concept", "concept", "concept"]);
    expect(parts.map((part) => part.title)).toEqual([
      "Plain Language",
      "Land",
      "Buildings",
      "Machinery and Equipment",
    ]);
    // The closing Buildings line (its own importer part) stays inside the Buildings card,
    // after the list it follows.
    expect(parts[2].blocks?.map((block) => block.kind)).toEqual(["bulletList", "text"]);
    expect(parts[3].blocks?.[0].kind).toBe("bulletList");
  });

  test("does not split journal-entry lines, formulas, or table-header rows", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "concept",
          title: "Journal Entries",
          text: [
            "Purchase:",
            "Dr. Cash",
            "Cr. Accounts Receivable",
            "Bad Debt Expense = Required Ending Allowance - Allowance Before Adjustment",
            "Pension AFS Securities FX Translation Cash Flow Hedges Total",
          ].join("\n\n"),
        },
      ],
    };

    const parts = enrichConceptSection(section).parts!;
    expect(parts).toHaveLength(1);
    expect(parts[0].text).toContain("Dr. Cash");
    expect(parts[0].text).toContain("Pension AFS Securities FX Translation Cash Flow Hedges Total");
  });

  test("folds a dangling memory-aid label forward into the mnemonic card", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "concept",
          title: "Part 1: The Four Basic Assumptions",
          text: "Assumptions are foundational conditions.\n\nMemory aid:",
        },
        {
          id: "p2",
          kind: "concept",
          title: "EGMP",
          text: "",
          blocks: [{ id: "t1", kind: "table", columns: ["Letter", "Assumption"], rows: [["E", "Economic Entity"]] }],
        },
      ],
    };

    const once = enrichConceptSection(section);
    const parts = once.parts!;
    expect(parts.map((part) => part.kind)).toEqual(["concept", "memoryAid"]);
    expect(parts[1].title).toBe("Memory aid: EGMP");
    expect(parts[1].blocks?.[0].kind).toBe("table");
    expect(enrichConceptSection(once)).toEqual(once);
  });

  test("folds a dangling formula label into the following example card", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "body",
          text: "The method allocates cost.\n\nFormula:\n\nExample:",
          blocks: [{ id: "b1", kind: "bulletList", items: [{ text: "Cost: $100,000" }] }],
        },
      ],
    };

    const once = enrichConceptSection(section);
    const parts = once.parts!;
    expect(parts.map((part) => part.kind)).toEqual(["body", "example"]);
    expect(parts[1].title).toBe("Formula: Example");
    expect(parts[1].blocks?.[0].kind).toBe("bulletList");
    expect(enrichConceptSection(once)).toEqual(once);
  });

  test("merges post-list continuation prose into the card above it", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "example",
          title: "Example:",
          text: "",
          blocks: [{ id: "b1", kind: "bulletList", items: [{ text: "Cost: $100,000" }] }],
        },
        { id: "p2", kind: "plainLanguage", text: "Annual depreciation = $11,250" },
      ],
    };

    const parts = enrichConceptSection(section).parts!;
    expect(parts).toHaveLength(1);
    expect(parts[0].kind).toBe("example");
    expect(parts[0].blocks?.map((block) => block.kind)).toEqual(["bulletList", "text"]);
    expect(parts[0].blocks?.[1].text).toContain("$11,250");
  });

  test("retags a concept heading that starts with a known label prefix", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "concept",
          title: "Formula: Straight-Line",
          text: "Divide the depreciable base by the useful life.",
        },
      ],
    };

    const [part] = enrichConceptSection(section).parts!;
    expect(part.kind).toBe("formula");
    expect(part.title).toBe("Formula: Straight-Line");
    expect(part.text).toBe("Divide the depreciable base by the useful life.");
  });

  test("converts a leading heading in an untitled part into a concept card", () => {
    const section: ConceptSection = {
      id: "s1",
      parts: [
        {
          id: "p1",
          kind: "plainLanguage",
          text: "Major Depreciation Methods\n\n1. Straight-Line Method\n\nThe simplest method.",
        },
      ],
    };

    const parts = enrichConceptSection(section).parts!;
    expect(parts.map((part) => part.kind)).toEqual(["concept", "concept"]);
    expect(parts.map((part) => part.title)).toEqual(["Major Depreciation Methods", "1. Straight-Line Method"]);
    expect(parts[1].text).toBe("The simplest method.");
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

describe("looksLikeHeading", () => {
  test("accepts manual document headings", () => {
    expect(looksLikeHeading("Land")).toBe(true);
    expect(looksLikeHeading("Measurement")).toBe(true);
    expect(looksLikeHeading("Machinery and Equipment")).toBe(true);
    expect(looksLikeHeading("2. Available-for-Sale Debt Securities")).toBe(true);
    expect(looksLikeHeading("A) Relevance")).toBe(true);
    expect(looksLikeHeading("Purchase:")).toBe(true);
    expect(looksLikeHeading("What Goes to Net Income for HTM Securities?")).toBe(true);
  });

  test("rejects journal lines, formulas, table rows, and sentences", () => {
    expect(looksLikeHeading("Dr. Cash")).toBe(false);
    expect(looksLikeHeading("Cr. Investment in AFS Debt Securities")).toBe(false);
    expect(looksLikeHeading("Ending Retained Earnings =")).toBe(false);
    expect(looksLikeHeading("Bad Debt Expense = Required Ending Allowance - Allowance Before Adjustment")).toBe(false);
    expect(looksLikeHeading("Pension AFS Securities FX Translation Cash Flow Hedges Total")).toBe(false);
    expect(looksLikeHeading("Common APIC Retained AOCI Treasury NCI Total")).toBe(false);
    expect(looksLikeHeading("Is the promise conditional or unconditional?")).toBe(false);
    expect(looksLikeHeading("Land is not depreciated because it generally has an indefinite useful life.")).toBe(false);
    expect(looksLikeHeading("Costs capitalized to land include:")).toBe(false);
    expect(looksLikeHeading("Then")).toBe(false);
    expect(looksLikeHeading("Where")).toBe(false);
    expect(looksLikeHeading("Year 1")).toBe(false);
  });
});
