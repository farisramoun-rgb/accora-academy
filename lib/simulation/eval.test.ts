import { describe, expect, test } from "vitest";
import { compileFormula, evaluateOutputs } from "@/lib/simulation/eval";

function compileAll(outputs: Array<{ name: string; formula: string }>) {
  const compiled: Record<string, ((scope: Record<string, number>) => number) | undefined> = {};
  for (const o of outputs) {
    try {
      compiled[o.name] = compileFormula(o.formula);
    } catch {
      compiled[o.name] = undefined;
    }
  }
  return compiled;
}

describe("evaluateOutputs", () => {
  test("resolves outputs that reference other outputs, in any order", () => {
    const outputs = [
      { name: "accrualMinusCash", formula: "accrualNetIncome - cashBasisIncome" },
      { name: "accrualNetIncome", formula: "revenueEarned - expensesIncurred" },
      { name: "cashBasisIncome", formula: "revenueCollected - expensesPaid" },
    ];
    const values = evaluateOutputs(outputs, compileAll(outputs), {
      revenueEarned: 120000,
      expensesIncurred: 70000,
      revenueCollected: 0,
      expensesPaid: 50000,
    });
    expect(values.accrualNetIncome).toBe(50000);
    expect(values.cashBasisIncome).toBe(-50000);
    expect(values.accrualMinusCash).toBe(100000);
  });

  test("unresolvable outputs become null instead of throwing", () => {
    const outputs = [
      { name: "a", formula: "missingParam + 1" },
      { name: "b", formula: "a + 1" },
      { name: "c", formula: "x * 2" },
    ];
    const values = evaluateOutputs(outputs, compileAll(outputs), { x: 21 });
    expect(values.a).toBeNull();
    expect(values.b).toBeNull();
    expect(values.c).toBe(42);
  });

  test("cycles resolve to null", () => {
    const outputs = [
      { name: "a", formula: "b + 1" },
      { name: "b", formula: "a + 1" },
    ];
    const values = evaluateOutputs(outputs, compileAll(outputs), {});
    expect(values.a).toBeNull();
    expect(values.b).toBeNull();
  });

  test("supports ** power syntax", () => {
    const fn = compileFormula("2 ** 3 + x ^ 2");
    expect(fn({ x: 3 })).toBe(17);
  });
});
