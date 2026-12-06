"use client";

import { useState, type ReactNode } from "react";
import { Bot, Lightbulb, BookOpen, FileText, Sparkles, Send, CalendarRange } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = ["Chat", "Explain", "Practice", "Study Plan", "Review"] as const;
type Tab = (typeof TABS)[number];

const SUGGESTIONS = [
  { icon: Lightbulb, label: "Explain" },
  { icon: BookOpen, label: "Study" },
  { icon: FileText, label: "Practice" },
  { icon: Sparkles, label: "Summarize" },
];

function BotBubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
        <Bot className="h-3.5 w-3.5 text-primary-foreground" />
      </div>
      <div className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed">{children}</div>
    </div>
  );
}

/** Recreation of the real /ai tutor page: the same 5 tabs (Chat/Explain/Practice/Study Plan/
 * Review) as `app/(dashboard)/ai/page.tsx` — each one clickable, swapping in a compact static
 * preview of that tab's real layout (see `components/ai/*-panel.tsx`), same as the outer
 * satellite nodes swap the whole card. No live AI calls here, same as the rest of this
 * showcase — it's a recreation, not a working assistant. */
export function AITutorScreen() {
  const [tab, setTab] = useState<Tab>("Chat");

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2">
        <Bot className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">AI Tutor</h3>
      </div>
      <p className="text-xs text-muted-foreground">Ask anything about a topic, any time.</p>

      <div className="mt-3 flex gap-1 border-b" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === tab}
            onClick={() => setTab(t)}
            className={cn(
              "border-b-2 px-2.5 py-1.5 text-[11px] font-medium transition-colors",
              t === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-background p-3">
        {tab === "Chat" && (
          <>
            <BotBubble>
              Hi Student! I&rsquo;m your AI tutor. Ask me anything about accounting concepts, exam
              strategies, practice problems, or anything else you need help with. What would you
              like to learn today?
            </BotBubble>

            <div className="mt-3 flex flex-wrap gap-1.5 pl-8">
              {SUGGESTIONS.map((s) => (
                <span
                  key={s.label}
                  className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] text-muted-foreground"
                >
                  <s.icon className="h-3 w-3" aria-hidden="true" />
                  {s.label}
                </span>
              ))}
            </div>

            <div className="mt-auto pt-3">
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-1.5">
                <span className="flex-1 text-xs text-muted-foreground">Ask me anything about accounting…</span>
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Send className="h-3 w-3" />
                </div>
              </div>
              <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                AI Tutor can make mistakes. Please verify important information.
              </p>
            </div>
          </>
        )}

        {tab === "Explain" && (
          <>
            <div className="flex gap-2">
              <div className="flex-1 rounded-md border bg-muted/40 px-3 py-1.5 text-xs text-foreground">
                deferred tax liabilities
              </div>
              <div className="flex items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Explain
              </div>
            </div>
            <div className="mt-3 flex-1 overflow-hidden rounded-lg border p-2.5">
              <p className="text-xs font-semibold">Deferred Tax Liabilities</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Taxes owed in future periods due to temporary differences between book and tax
                accounting.
              </p>
              <p className="mt-2 text-[11px] font-semibold text-muted-foreground">Key Principles</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-[11px] text-muted-foreground">
                <li>Arise from timing differences, not permanent ones</li>
                <li>Recorded at the enacted future tax rate</li>
              </ul>
            </div>
          </>
        )}

        {tab === "Practice" && (
          <>
            <div className="flex gap-2">
              <div className="flex-1 rounded-md border bg-muted/40 px-3 py-1.5 text-xs text-foreground">
                bond amortization
              </div>
              <div className="flex items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground">
                <FileText className="h-3 w-3" aria-hidden="true" />
                Generate
              </div>
            </div>
            <div className="mt-3 flex-1 overflow-hidden">
              <BotBubble>
                A $100,000 bond is issued at $96,150 with a 5-year term. Using the effective
                interest method, calculate year 1&rsquo;s amortization of the discount.
                <br />
                <span className="text-muted-foreground">Step 1: Find the market rate&hellip;</span>
              </BotBubble>
            </div>
          </>
        )}

        {tab === "Study Plan" && (
          <>
            <div className="flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground w-fit">
              <CalendarRange className="h-3 w-3" aria-hidden="true" />
              Generate My Study Plan
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              Based on your weak areas: Leases, Bond Amortization
            </p>
            <div className="mt-3 flex-1 overflow-hidden">
              <BotBubble>
                Here&rsquo;s your week: <strong>Mon–Tue</strong> Leases review + 10 practice
                questions, <strong>Wed</strong> Bond Amortization drills, <strong>Thu–Fri</strong>{" "}
                mixed practice exam.
              </BotBubble>
            </div>
          </>
        )}

        {tab === "Review" && (
          <>
            <p className="text-[11px] font-medium">Topics to review</p>
            <div className="mt-2 space-y-1.5">
              {[
                { title: "Leases", score: 54 },
                { title: "Bond Amortization", score: 61 },
              ].map((area) => (
                <div key={area.title} className="flex items-center justify-between rounded-lg border p-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                    <span>{area.title}</span>
                    <span className="text-muted-foreground">{area.score}%</span>
                  </div>
                  <span className="rounded-md border px-2 py-0.5 text-[10px] text-muted-foreground">Discuss with AI</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
