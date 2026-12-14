import { Compass, ArrowRight, TriangleAlert, Zap, Check, FileBarChart, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SectionHeader } from "@/components/study/section-header";
import { BulletList } from "@/components/study/content-blocks";
import { CalloutCard, CALLOUT_STYLES } from "@/components/study/callout-card";
import {
  isFailShortcutTitle,
  isTrapShortcutTitle,
  parseFailShortcutItems,
  parseTrapShortcutGroup,
} from "@/lib/strategy-groups";
import { blockItemText, type ExamStrategy, type TextItem } from "@/types/topic-content";

const FREQUENCY_LABEL: Record<string, string> = {
  LOW: "Low frequency on the exam",
  MEDIUM: "Medium frequency on the exam",
  HIGH: "High frequency on the exam",
};

function SubList({ title, items }: { title: string; items?: TextItem[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{title}</p>
      <BulletList items={items} />
    </div>
  );
}

export function ExamStrategySection({ strategy, number }: { strategy: ExamStrategy; number?: number }) {
  return (
    <div>
      <SectionHeader
        icon={Compass}
        label="Exam Strategy & Tips"
        number={number}
        iconClassName="text-violet-600 dark:text-violet-400"
        chipClassName="bg-violet-100 dark:bg-violet-950/40"
      />
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {strategy.frequency && <Badge variant="secondary">{FREQUENCY_LABEL[strategy.frequency]}</Badge>}

        {(strategy.triggers?.length ?? 0) > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {strategy.triggers.map((t, i) => (
              <div key={t.id ?? i} className="rounded-lg border bg-violet-50/50 p-3 text-sm dark:bg-violet-950/20">
                <p className="text-muted-foreground">
                  If you see <span className="text-foreground">{t.trigger}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-violet-700 dark:text-violet-400">
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  {t.action}
                </p>
                {t.answer && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-foreground/90">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.answer}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {(strategy.shortcuts?.length ?? 0) > 0 &&
          strategy.shortcuts!.map((group, gi) => {
            const groupTitle = group.title ?? "";
            const items = (group.items ?? []).map((item) => blockItemText(item));

            // "Most Students Miss Questions Because They:" — flat insight/Wrong/Right
            // items become typed phrasing cards, one stack per fail reason.
            if (isFailShortcutTitle(groupTitle)) {
              const entries = parseFailShortcutItems(items);
              return (
                <div key={group.id ?? gi}>
                  {groupTitle && <p className="mb-1.5 text-sm font-semibold">{groupTitle}</p>}
                  <div className="space-y-2">
                    {entries.map((entry, ei) => (
                      <div key={ei} className="space-y-2">
                        {entry.insight && (
                          <CalloutCard label={`Q${ei + 1} · Exam Insight`} icon={FileBarChart} {...CALLOUT_STYLES.examInsight} text={entry.insight} />
                        )}
                        {entry.wrong && (
                          <CalloutCard label="Wrong Phrasing" icon={X} {...CALLOUT_STYLES.examTrap} text={entry.wrong} />
                        )}
                        {entry.right && (
                          <CalloutCard label="Right Phrasing" icon={Check} {...CALLOUT_STYLES.example} text={entry.right} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            // "Common Exam Traps" / "Trap N: …" — each trap is a rose question card
            // plus an emerald correct-answer card. Consecutive trap groups share one
            // "Common Exam Traps" heading.
            if (isTrapShortcutTitle(groupTitle)) {
              const { heading, traps } = parseTrapShortcutGroup(groupTitle, items);
              const previousIsTrap = gi > 0 && isTrapShortcutTitle(strategy.shortcuts![gi - 1].title ?? "");
              return (
                <div key={group.id ?? gi}>
                  {!previousIsTrap && <p className="mb-1.5 text-sm font-semibold">{heading}</p>}
                  <div className="space-y-2">
                    {traps.map((trap, ti) => (
                      <div key={ti} className="space-y-2">
                        <CalloutCard label={trap.label} icon={TriangleAlert} {...CALLOUT_STYLES.examTrap} text={trap.question} />
                        {trap.answer && (
                          <CalloutCard label="Correct Answer" icon={Check} {...CALLOUT_STYLES.example} text={trap.answer} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            return (
              <div key={group.id ?? gi}>
                {group.title && <p className="mb-1.5 text-sm font-semibold">{group.title}</p>}
                <BulletList items={group.items ?? []} />
              </div>
            );
          })}

        <SubList title="Computation Shortcuts" items={strategy.computationShortcuts} />
        <SubList title="Managerial Interpretation" items={strategy.managerialInterpretation} />

        {(strategy.memoryAids?.length ?? 0) > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-semibold">Memory Aids &amp; Shortcuts</p>
            <BulletList items={strategy.memoryAids!} />
          </div>
        )}

        <SubList title="Elimination Strategy" items={strategy.eliminationStrategy} />
        <SubList title="Time Management" items={strategy.timeManagement} />
        <SubList title="Why Most Students Fail" items={strategy.failReasons} />

        {strategy.trap && (
          <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" />
            <p className="text-foreground/90">{strategy.trap}</p>
          </div>
        )}

        {strategy.shortcut && (
          <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
            <Zap className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-foreground/90">{strategy.shortcut}</p>
          </div>
        )}
      </div>
    </div>
  );
}
