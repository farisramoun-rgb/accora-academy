import { describe, expect, test } from "vitest";
import { splitTextIntoTables } from "@/lib/conclusion-tables";

describe("splitTextIntoTables", () => {
  test("groups three-field transaction summary lines into a table", () => {
    const text = [
      "Final classification:",
      "Owner investment — Assets ↑, Equity ↑ — Investments by owners",
      "Services for cash — Assets ↑, Equity ↑ — Revenue",
      "Dividend — Assets ↓, Equity ↓ — Distributions to owners",
      "The equation balances.",
    ].join("\n\n");

    expect(splitTextIntoTables(text)).toEqual([
      { kind: "text", text: "Final classification:" },
      {
        kind: "table",
        rows: [
          ["Owner investment", "Assets ↑, Equity ↑", "Investments by owners"],
          ["Services for cash", "Assets ↑, Equity ↑", "Revenue"],
          ["Dividend", "Assets ↓, Equity ↓", "Distributions to owners"],
        ],
      },
      { kind: "text", text: "The equation balances." },
    ]);
  });

  test("groups two-field income summary lines into a table", () => {
    const text = ["Revenues — $40,000", "Expenses — $(8,000)", "Net income — $27,200"].join("\n\n");
    expect(splitTextIntoTables(text)).toEqual([
      {
        kind: "table",
        rows: [
          ["Revenues", "$40,000"],
          ["Expenses", "$(8,000)"],
          ["Net income", "$27,200"],
        ],
      },
    ]);
  });

  test("keeps short definition pairs and prose as text", () => {
    const text = [
      "Cash — Increases by $100,000",
      "Equity — Increases by $100,000",
      "Element classification:",
      "Investments by Owners",
    ].join("\n\n");

    expect(splitTextIntoTables(text)).toEqual([{ kind: "text", text }]);
  });

  test("preserves every word across segments", () => {
    const text = [
      "Intro sentence here.",
      "Alpha — One — First",
      "Beta — Two — Second",
      "Gamma — Three — Third",
      "Closing sentence here.",
    ].join("\n\n");
    const segments = splitTextIntoTables(text);
    const rejoined = segments
      .map((s) => (s.kind === "table" ? s.rows.map((r) => r.join(" — ")).join("\n\n") : s.text))
      .join("\n\n");
    expect(rejoined).toBe(text);
  });
});
