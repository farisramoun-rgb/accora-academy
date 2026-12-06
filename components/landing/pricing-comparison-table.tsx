import { Fragment } from "react";
import { Check, Minus } from "lucide-react";
import { PLANS, type PlanType } from "@/lib/plan-config";
import { certAccessLabel, languageLabel, aiMessagesLabel } from "@/lib/plan-labels";

const PLAN_ORDER: PlanType[] = ["FREE", "STARTER", "PRO", "ELITE", "UNLIMITED"];

type Cell = { text: string } | { check: boolean };

interface Row {
  label: string;
  values: Record<PlanType, Cell>;
}

function fromLabel(fn: (plan: PlanType) => string): Record<PlanType, Cell> {
  return Object.fromEntries(PLAN_ORDER.map((p) => [p, { text: fn(p) }])) as Record<PlanType, Cell>;
}

function fromCheck(fn: (plan: PlanType) => boolean): Record<PlanType, Cell> {
  return Object.fromEntries(PLAN_ORDER.map((p) => [p, { check: fn(p) }])) as Record<PlanType, Cell>;
}

function mockExamAccessLabel(plan: PlanType): string {
  const n = PLANS[plan].mockExamAccessCount;
  return n === null ? "Unlimited" : `${n} exam${n === 1 ? "" : "s"}`;
}

function mockExamRetakesLabel(plan: PlanType): string {
  const n = PLANS[plan].mockExamRetakes;
  return n === null ? "Unlimited" : `${n} retake${n === 1 ? "" : "s"}`;
}

function questionPoolLabel(plan: PlanType): string {
  const n = PLANS[plan].questionPoolCap;
  return n === null ? "Unlimited" : String(n);
}

function ticketPriorityLabel(plan: PlanType): string {
  return PLANS[plan].ticketPriority === "HIGH" ? "High" : "Normal";
}

// Every row is derived from the real lib/stripe.ts PLANS config, not a hand-typed duplicate —
// if a plan's limits ever change there, this table can't silently drift out of sync.
const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Content Access",
    rows: [
      { label: "Certifications", values: fromLabel(certAccessLabel) },
      { label: "Content language", values: fromLabel(languageLabel) },
      { label: "Offline access", values: fromCheck((p) => PLANS[p].offlineAccess) },
      { label: "Text-to-speech", values: fromCheck((p) => PLANS[p].tts) },
    ],
  },
  {
    title: "Practice & Exams",
    rows: [
      { label: "Mock exam access", values: fromLabel(mockExamAccessLabel) },
      { label: "Mock exam retakes", values: fromLabel(mockExamRetakesLabel) },
      { label: "Question pool", values: fromLabel(questionPoolLabel) },
      { label: "Custom quiz builder", values: fromCheck((p) => PLANS[p].customQuizBuilder) },
      { label: "Problem review & flagging", values: fromCheck((p) => PLANS[p].problemReview) },
      { label: "Adaptive difficulty", values: fromCheck((p) => PLANS[p].adaptiveDifficulty) },
    ],
  },
  {
    title: "AI Tutor",
    rows: [{ label: "AI tutor messages", values: fromLabel(aiMessagesLabel) }],
  },
  {
    title: "Progress & Analytics",
    rows: [
      { label: "Chapter mastery breakdown", values: fromCheck((p) => PLANS[p].topicBreakdown) },
      { label: "Mock exam pass probability", values: fromCheck((p) => PLANS[p].passProbability) },
    ],
  },
  {
    title: "Support",
    rows: [
      { label: "Ticket priority", values: fromLabel(ticketPriorityLabel) },
      { label: "Dedicated support agent", values: fromCheck((p) => PLANS[p].dedicatedAgent) },
    ],
  },
];

function CellValue({ cell }: { cell: Cell }) {
  if ("check" in cell) {
    return cell.check ? (
      <Check className="mx-auto h-4 w-4 text-primary" aria-label="Included" />
    ) : (
      <Minus className="mx-auto h-4 w-4 text-muted-foreground/40" aria-label="Not included" />
    );
  }
  return <span>{cell.text}</span>;
}

/**
 * Full feature-by-feature comparison, every value sourced directly from the real `PLANS`
 * config in `lib/stripe.ts` — the same source of truth that drives actual entitlement
 * enforcement, so this table can never advertise a limit the app doesn't actually apply.
 */
export function PricingComparisonTable() {
  return (
    <div id="compare" className="mt-16 scroll-mt-24">
      <h3 className="text-center text-2xl font-bold tracking-tight">Compare plans in detail</h3>
      <div className="mt-8 overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="sticky left-0 z-10 bg-card p-3 text-left font-medium text-muted-foreground">
                Feature
              </th>
              {PLAN_ORDER.map((p) => (
                <th key={p} className="p-3 text-center">
                  <div className="font-semibold">{PLANS[p].name}</div>
                  <div className="text-xs font-normal text-muted-foreground">
                    {PLANS[p].price === 0 ? "Free" : `$${PLANS[p].price}/mo`}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SECTIONS.map((section) => (
              <Fragment key={section.title}>
                <tr className="border-b bg-muted/40">
                  <td colSpan={PLAN_ORDER.length + 1} className="p-2 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {section.title}
                  </td>
                </tr>
                {section.rows.map((row) => (
                  <tr key={row.label} className="border-b last:border-0">
                    <td className="sticky left-0 z-10 bg-card p-3 font-medium">{row.label}</td>
                    {PLAN_ORDER.map((p) => (
                      <td key={p} className="p-3 text-center text-muted-foreground">
                        <CellValue cell={row.values[p]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
