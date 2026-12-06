"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Award,
  TrendingUp,
  Globe,
  Calculator,
  Landmark,
  Scale,
  Briefcase,
  ArrowRight,
  Columns3,
  Search,
  Layers,
  HelpCircle,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { PLANS } from "@/lib/plan-config";
import { certAccessLabel } from "@/lib/plan-labels";

const ICON_MAP: Record<string, LucideIcon> = {
  Award,
  TrendingUp,
  Globe,
  Calculator,
  Landmark,
  Scale,
  Briefcase,
  GraduationCap,
};

export interface CertData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  studyHours: number | null;
  difficulty: string | null;
  passRate: number | null;
  eligibility: string | null;
  examSections: string[];
  /** Published curriculum size + real question counts, computed on the server. */
  bookCount?: number;
  chapterCount?: number;
  topicCount?: number;
  questionCount?: number;
}

type SortKey = "recommended" | "hours-asc" | "hours-desc" | "pass-desc";

function difficultyTone(d: string | null) {
  if (d === "Very Hard") return "text-destructive";
  if (d === "Hard") return "text-amber-600 dark:text-amber-500";
  return "text-muted-foreground";
}

/** Plan-access legend, derived from the real PLANS config that entitlement enforcement uses. */
const PLAN_ACCESS_ORDER: (keyof typeof PLANS)[] = ["FREE", "STARTER", "PRO", "ELITE", "UNLIMITED"];
const planAccessLegend = PLAN_ACCESS_ORDER.map(
  (key) => `${PLANS[key].name} — ${certAccessLabel(key as Parameters<typeof certAccessLabel>[0])}`,
).join("  ·  ");

export function CertificationsExplorer({ certifications }: { certifications: CertData[] }) {
  const difficulties = useMemo(
    () => Array.from(new Set(certifications.map((c) => c.difficulty).filter((d): d is string => !!d))),
    [certifications]
  );
  const [query, setQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("recommended");
  const [compareOn, setCompareOn] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = certifications.filter((c) => {
      if (difficultyFilter !== "all" && c.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q) ||
        c.examSections.some((s) => s.toLowerCase().includes(q))
      );
    });
    if (sort === "hours-asc") {
      list = [...list].sort((a, b) => (a.studyHours ?? Infinity) - (b.studyHours ?? Infinity));
    } else if (sort === "hours-desc") {
      list = [...list].sort((a, b) => (b.studyHours ?? -1) - (a.studyHours ?? -1));
    } else if (sort === "pass-desc") {
      list = [...list].sort((a, b) => (b.passRate ?? -1) - (a.passRate ?? -1));
    }
    return list;
  }, [certifications, query, difficultyFilter, sort]);

  return (
    <div className="mt-12">
      <div className="mb-8 flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, body, or exam section…"
            aria-label="Search certifications"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDifficultyFilter("all")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              difficultyFilter === "all" ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            All
          </button>
          {difficulties.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficultyFilter(d)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                difficultyFilter === d ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {d}
            </button>
          ))}
          <Select value={sort} onValueChange={(v) => v && setSort(v as SortKey)}>
            <SelectTrigger className="w-[170px]" aria-label="Sort certifications">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recommended">Recommended</SelectItem>
              <SelectItem value="hours-asc">Hours: low to high</SelectItem>
              <SelectItem value="hours-desc">Hours: high to low</SelectItem>
              <SelectItem value="pass-desc">Pass rate: high to low</SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant={compareOn ? "secondary" : "outline"}
            size="sm"
            onClick={() => setCompareOn((v) => !v)}
          >
            <Columns3 className="h-4 w-4" aria-hidden="true" />
            Compare
          </Button>
        </div>
      </div>

      <div className="mb-6 flex flex-col items-center gap-1">
        <p className="text-xs text-muted-foreground">
          {filtered.length} certification path{filtered.length === 1 ? "" : "s"}
          {query.trim() ? ` matching “${query.trim()}”` : ""}
        </p>
        <p className="text-center text-xs text-muted-foreground">
          Study time, difficulty, and pass rate are approximate published figures and vary by section or sitting.
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No certifications match your search. Try a different name or section.
        </p>
      ) : compareOn ? (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b">
                  <th className="sticky left-0 z-10 bg-card p-3 text-left font-medium text-muted-foreground"></th>
                  {filtered.map((c) => (
                    <th key={c.id} className="p-3 text-left font-semibold">
                      <Link href={`/certifications/${c.slug}`} className="hover:text-primary hover:underline">
                        {c.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Sections", (c: CertData) => c.examSections.join(", ") || "—"],
                    ["Curriculum", (c: CertData) => (c.topicCount ? `${(c.chapterCount ?? 0)} chapters · ${c.topicCount.toLocaleString()} topics` : "—")],
                    ["Practice questions", (c: CertData) => (c.questionCount ? c.questionCount.toLocaleString() : "—")],
                    ["Study time", (c: CertData) => (c.studyHours ? `~${c.studyHours.toLocaleString()} hrs` : "—")],
                    ["Difficulty", (c: CertData) => c.difficulty ?? "—"],
                    ["Pass rate", (c: CertData) => (c.passRate ? `~${c.passRate}%` : "—")],
                    ["Eligibility", (c: CertData) => c.eligibility ?? "—"],
                  ] as [string, (c: CertData) => string][]
                ).map(([label, fn]) => (
                  <tr key={label} className="border-b last:border-0">
                    <td className="sticky left-0 z-10 bg-card p-3 font-medium text-muted-foreground">{label}</td>
                    {filtered.map((c) => (
                      <td key={c.id} className="p-3">
                        {fn(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">{planAccessLegend}</p>
        </div>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c, i) => {
            const Icon = (c.icon && ICON_MAP[c.icon]) || GraduationCap;
            return (
              <RevealOnScroll key={c.id} delay={i * 0.06}>
                <div
                  className="flex h-full flex-col rounded-xl border-t-2 border bg-gradient-to-b from-primary/[0.04] to-card p-6 shadow-sm"
                  style={{ borderTopColor: c.color ?? undefined }}
                >
                  <div
                    className="inline-flex w-fit rounded-lg p-3"
                    style={{ backgroundColor: c.color ? `${c.color}1a` : undefined }}
                    aria-hidden="true"
                  >
                    <Icon className="h-6 w-6" style={{ color: c.color ?? undefined }} />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{c.name}</h3>
                  {c.description && <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>}

                  {c.examSections.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {c.examSections.map((s) => (
                        <span key={s} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  {(c.topicCount ?? 0) > 0 || (c.questionCount ?? 0) > 0 ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {c.topicCount ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span className="font-semibold">{c.topicCount.toLocaleString()}</span>
                          <span className="text-muted-foreground">topics</span>
                        </div>
                      ) : null}
                      {c.questionCount ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span className="font-semibold">{c.questionCount.toLocaleString()}</span>
                          <span className="text-muted-foreground">questions</span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-auto space-y-1.5 pt-4">
                    {c.studyHours !== null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Study time</span>
                        <span className="font-medium">~{c.studyHours.toLocaleString()} hrs</span>
                      </div>
                    )}
                    {c.difficulty !== null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Difficulty</span>
                        <span className={cn("font-medium", difficultyTone(c.difficulty))}>{c.difficulty}</span>
                      </div>
                    )}
                    {c.passRate !== null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Pass rate</span>
                        <span className="font-medium">~{c.passRate}%</span>
                      </div>
                    )}
                    {c.eligibility && (
                      <div className="flex justify-between gap-3 text-xs">
                        <span className="shrink-0 text-muted-foreground">Eligibility</span>
                        <span className="text-right font-medium">{c.eligibility}</span>
                      </div>
                    )}
                    <Button className="mt-3 w-full rounded-full" size="sm" asChild>
                      <Link href={`/certifications/${c.slug}`}>
                        View curriculum
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </RevealOnScroll>
            );
          })}
        </div>
      )}
    </div>
  );
}
