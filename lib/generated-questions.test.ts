import { describe, expect, test } from "vitest";
import {
  cleanGeneratedText,
  parseGeneratedMcq,
  parseGeneratedTbs,
  shuffleGeneratedOptions,
} from "@/lib/generated-questions";

describe("cleanGeneratedText", () => {
  test("strips markdown bold and zero-width characters", () => {
    const zwj = String.fromCharCode(0x200d);
    expect(cleanGeneratedText(`**Bold** word${zwj}  with   spaces`)).toBe("Bold word with spaces");
  });
});

describe("parseGeneratedMcq", () => {
  const valid = {
    stem: "Which of the following is an enhancing qualitative characteristic of useful financial information?",
    options: ["Relevance", "Faithful representation", "Verifiability", "Materiality"],
    correctIndex: 2,
    explanation:
      "Verifiability is an enhancing characteristic because knowledgeable independent observers can reach consensus that information faithfully represents what it purports to represent. Relevance and faithful representation are fundamental, and materiality is entity-specific.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  };

  test("accepts a well-formed MCQ", () => {
    const result = parseGeneratedMcq(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.correctIndex).toBe(2);
      expect(result.value.difficulty).toBe("MEDIUM");
    }
  });

  test("rejects duplicate options and out-of-range answers", () => {
    expect(parseGeneratedMcq({ ...valid, options: ["A", "A", "B", "C"] }).ok).toBe(false);
    expect(parseGeneratedMcq({ ...valid, correctIndex: 4 }).ok).toBe(false);
    expect(parseGeneratedMcq({ ...valid, options: ["A", "B", "C"] }).ok).toBe(false);
  });

  test("rejects explanations that reference option letters or are too thin", () => {
    expect(parseGeneratedMcq({ ...valid, explanation: "Option C is correct because it matches the framework definition of verifiability in every respect here." }).ok).toBe(false);
    expect(parseGeneratedMcq({ ...valid, explanation: "Because it is enhancing." }).ok).toBe(false);
  });
});

describe("parseGeneratedTbs", () => {
  const validTbs = {
    title: "Lease Classification Review",
    scenario:
      "A retailer leases warehouse equipment for eight years with annual payments of $120,000. The equipment has a ten-year economic life and a fair value of $700,000. The present value of the lease payments is $610,000. The retailer is a private company and has already recorded the lease as an operating lease at commencement. At year-end, management asks the controller to reassess the classification and to quantify the first-year expense difference because the company's lender has flagged the lease liability balance. You are the controller. You have the lease agreement, the amortization schedule provided by the lessor, and the company's discount rate of 6 percent. Ownership does not transfer, there is no purchase option, and the equipment is not specialized. Prepare the analysis requested below using U.S. GAAP.",
    tasks: [
      {
        prompt: "Determine whether the lease should be classified as a finance lease or an operating lease and cite the criterion met.",
        answer:
          "Finance lease. The present value of the lease payments ($610,000) represents substantially all of the fair value ($700,000), meeting the present-value criterion, so finance lease classification is required.",
      },
      {
        prompt: "Compute the first-year total expense under finance lease accounting.",
        answer:
          "Total first-year expense is interest of $36,600 (6% of the initial liability) plus straight-line amortization of the right-of-use asset over eight years, recognized separately, which front-loads total expense compared with a single operating lease cost.",
      },
      {
        prompt: "State the journal entry needed at commencement if the lease was recorded as operating.",
        answer:
          "Reclassify the lease: debit right-of-use asset and lease liability for the present value measurement under finance lease guidance, removing the operating lease balances, with no effect on initial net income.",
      },
    ],
  };

  test("accepts a well-formed TBS case", () => {
    const result = parseGeneratedTbs(validTbs);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.tasks).toHaveLength(3);
  });

  test("rejects thin scenarios and too few tasks", () => {
    expect(parseGeneratedTbs({ ...validTbs, scenario: "A company has a lease." }).ok).toBe(false);
    expect(parseGeneratedTbs({ ...validTbs, tasks: validTbs.tasks.slice(0, 2) }).ok).toBe(false);
    expect(
      parseGeneratedTbs({
        ...validTbs,
        tasks: validTbs.tasks.map((t, i) => (i === 0 ? { ...t, answer: "Finance." } : t)),
      }).ok,
    ).toBe(false);
  });
});

describe("shuffleGeneratedOptions", () => {
  test("is deterministic and keeps every option", () => {
    const a = shuffleGeneratedOptions("stem?", ["A", "B", "C", "D"]);
    const b = shuffleGeneratedOptions("stem?", ["A", "B", "C", "D"]);
    expect(a.newOptions).toEqual(b.newOptions);
    expect([...a.newOptions].sort()).toEqual(["A", "B", "C", "D"]);
  });
});
