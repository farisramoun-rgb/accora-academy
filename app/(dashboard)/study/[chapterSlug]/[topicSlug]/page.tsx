"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bookmark, BookmarkCheck, Maximize, Minimize, ChevronLeft, ChevronRight, Image as ImageIcon, Video, FileDown, Languages, ListChecks, Lock } from "lucide-react";
import { toast } from "sonner";
import { TopicMetaCards } from "@/components/study/topic-meta-cards";
import { SectionHeader } from "@/components/study/section-header";
import { LearningObjectivesSection } from "@/components/study/learning-objectives-section";
import { ConceptExplanationSection } from "@/components/study/concept-explanation-section";
import { FrameworkSection } from "@/components/study/framework-section";
import { WorkedExampleSection } from "@/components/study/worked-example-section";
import { CommonMistakesSection } from "@/components/study/common-mistakes-section";
import { ExamStrategySection } from "@/components/study/exam-strategy-section";
import { MostStudentsFailSection } from "@/components/study/most-students-fail-section";
import { ScenarioApplicationSection } from "@/components/study/scenario-application-section";
import { TbsPracticeSection } from "@/components/study/tbs-practice-section";
import { FinalSummarySection } from "@/components/study/final-summary-section";
import { RichText } from "@/components/study/content-blocks";
import { QuickCheckDialog } from "@/components/study/quick-check-dialog";
import { Notes } from "@/components/study/notes";
import { TopicAiPanel } from "@/components/ai/topic-ai-panel";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { ResourceList } from "@/components/study/resource-list";
import { ListenButton } from "@/components/study/listen-button";
import { trackEvent } from "@/lib/analytics";
import { frameworkHasContent, type TopicRichContent, type AttachmentRecord } from "@/types/topic-content";
import { getUserAccount } from "@/actions/account";
import { usePreferences } from "@/hooks/use-preferences";
import { cn } from "@/lib/utils";

interface TopicResponse {
  id: string;
  title: string;
  content: string | null;
  richContent: TopicRichContent | null;
  richContentAr: TopicRichContent | null;
  titleAr: string | null;
  contentAr: string | null;
  attachments: AttachmentRecord[];
  order: number;
  updatedAt: string;
  isBookmarked: boolean;
  previousTopicSlug: string | null;
  nextTopicSlug: string | null;
  lessons: { id: string; title: string; content: string }[];
  chapter: {
    id: string;
    title: string;
    order: number;
    certification: { name: string };
    book: { id: string; title: string };
  };
  progress?: { status: string } | null;
}

const STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  MASTERED: "Mastered",
};

/** Mirrors the topic API's 403 `topic_locked` payload (app/api/study/topic/.../route.ts). */
interface LockedTopicInfo {
  reason: "preview_limit" | "not_entitled";
  planName?: string;
  topicPreviewLimit?: number | null;
  topic?: { title?: string; chapterTitle?: string; bookTitle?: string; certificationName?: string };
}

/** Mirrors the topic API's 403 `chapter_locked` payload (prerequisite-gated chapter). */
interface ChapterLockedInfo {
  prerequisiteTitle: string | null;
  requiredPercent: number | null;
  currentPercent: number | null;
  prerequisiteChapterSlug?: string | null;
}

export default function TopicPage() {
  const params = useParams();
  const chapterSlug = params.chapterSlug as string;
  const topicSlug = params.topicSlug as string;
  const [topic, setTopic] = useState<TopicResponse | null>(null);
  const [locked, setLocked] = useState<LockedTopicInfo | null>(null);
  const [chapterLocked, setChapterLocked] = useState<ChapterLockedInfo | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [quickCheckOpen, setQuickCheckOpen] = useState(false);
  const [availableLanguages, setAvailableLanguages] = useState<string[]>(["en"]);
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [canUseTts, setCanUseTts] = useState(false);
  // Next/Previous Topic navigates to a different [chapterSlug]/[topicSlug] match, which remounts
  // this page component — but the browser's actual fullscreen state (tied to document.documentElement,
  // which is never removed) survives that navigation. Lazily reading it on init keeps this state
  // truthful instead of resetting to "not fullscreen" and silently dropping the collapsed layout.
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== "undefined" && !!document.fullscreenElement
  );
  const { setForceSidebarCollapsed } = usePreferences();
  // Applies the user's saved language preference as the initial language exactly once per
  // page session — after that, manual toggles (via the button below) win on subsequent
  // topic navigations instead of snapping back to the saved default every time.
  const appliedPreferredLangRef = useRef(false);

  // User-behavior analytics: one topic_viewed event per topic opened.
  const topicViewedRef = useRef<string | null>(null);
  useEffect(() => {
    if (topic?.id && topicViewedRef.current !== topic.id) {
      topicViewedRef.current = topic.id;
      trackEvent("topic_viewed", { topic_id: topic.id, topic_title: topic.title });
    }
  }, [topic?.id, topic?.title]);

  const fetchTopic = useCallback(async () => {
    setLoading(true);
    setLocked(null);
    setChapterLocked(null);
    try {
      const [topicRes, entitlementRes, accountResult] = await Promise.all([
        fetch(`/api/study/topic/${chapterSlug}/${topicSlug}`),
        fetch("/api/entitlements"),
        appliedPreferredLangRef.current ? Promise.resolve(null) : getUserAccount(),
      ]);
      const data = await topicRes.json();
      // Plan-gated and chapter-locked topics come back as 403s with no `data` — show why instead
      // of collapsing every failure into "Topic not found".
      if (topicRes.status === 403 && data.code === "topic_locked") {
        setTopic(null);
        setLocked(data as LockedTopicInfo);
      } else if (topicRes.status === 403 && data.code === "chapter_locked") {
        setTopic(null);
        setChapterLocked({
          prerequisiteTitle: data.lockStatus?.prerequisiteTitle ?? null,
          requiredPercent: data.lockStatus?.requiredPercent ?? null,
          currentPercent: data.lockStatus?.currentPercent ?? null,
          prerequisiteChapterSlug: data.prerequisiteChapterSlug ?? null,
        });
      } else {
        setTopic(data.data);
        setIsBookmarked(!!data.data?.isBookmarked);
      }

      if (entitlementRes.ok) {
        const entitlementData = await entitlementRes.json();
        setAvailableLanguages(entitlementData.data?.languages ?? ["en"]);
        setCanUseTts(!!entitlementData.data?.tts);
      }

      if (accountResult && !appliedPreferredLangRef.current) {
        appliedPreferredLangRef.current = true;
        if (accountResult.data?.profile?.preferredLang === "ar") {
          setLanguage("ar");
        }
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [chapterSlug, topicSlug]);

  useEffect(() => {
    fetchTopic();
  }, [fetchTopic]);

  // Tracks the real fullscreen state (not just "did we last click the button") so the icon
  // still flips back to Maximize if the user exits via Esc or the browser's own UI instead of
  // this button.
  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(!!document.fullscreenElement);
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Fullscreen is meant to maximize reading space, so the dashboard sidebar collapses with it —
  // via the transient override, never the user's persisted sidebar preference — and reverts the
  // moment fullscreen ends or this page is left.
  useEffect(() => {
    Promise.resolve().then(() => setForceSidebarCollapsed(isFullscreen));
    return () => setForceSidebarCollapsed(false);
  }, [isFullscreen, setForceSidebarCollapsed]);

  async function handleToggleBookmark() {
    if (!topic) return;
    setIsBookmarked((prev) => !prev);
    await fetch("/api/study/bookmark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topicId: topic.id }),
    });
  }

  async function handleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        toast.error("Fullscreen isn't supported in this browser.");
      }
    } catch {
      toast.error("Couldn't enter fullscreen — your browser may be blocking it.");
    }
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  if (chapterLocked) {
    return (
      <EmptyState
        icon={<Lock className="h-8 w-8 text-muted-foreground" />}
        title="This chapter is locked"
        description={`Complete "${chapterLocked.prerequisiteTitle ?? "the previous chapter"}" to ${chapterLocked.requiredPercent ?? 0}% to unlock it.${
          chapterLocked.currentPercent !== null ? ` You're at ${chapterLocked.currentPercent}%.` : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          {chapterLocked.prerequisiteChapterSlug && (
            <Button asChild>
              <Link href={`/study/${chapterLocked.prerequisiteChapterSlug}`}>Go to prerequisite chapter</Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href={`/study/${chapterSlug}`}>Back to chapter</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/study">All your topics</Link>
          </Button>
        </div>
      </EmptyState>
    );
  }

  if (locked) {
    const isPreviewLimit = locked.reason === "preview_limit";
    const planName = locked.planName ?? "your current";
    return (
      <EmptyState
        icon={<Lock className="h-8 w-8 text-muted-foreground" />}
        title={isPreviewLimit ? "You've reached your free preview" : "This topic isn't in your plan"}
        description={
          isPreviewLimit
            ? `${locked.topic?.title ?? "This topic"} is one of the first ${locked.topicPreviewLimit ?? 5} topics included in the ${planName} preview of ${locked.topic?.bookTitle ?? "this section"}. Upgrade to unlock the full course.`
            : `${locked.topic?.certificationName ?? "This certification"}${locked.topic?.bookTitle ? ` — ${locked.topic.bookTitle}` : ""} isn't part of your ${planName} selection. Upgrade or choose it in Settings > Billing.`
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          {isPreviewLimit ? (
            <Button asChild>
              <Link href="/pricing">See plans &amp; upgrade</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/settings/billing">Choose in Settings &gt; Billing</Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href="/pricing">View all plans</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/study">Back to your topics</Link>
          </Button>
        </div>
      </EmptyState>
    );
  }

  if (!topic) {
    return (
      <EmptyState
        title="Topic not found"
        description="This topic doesn't exist or may have been moved."
      >
        <Button variant="outline" asChild>
          <Link href="/study">Back to your topics</Link>
        </Button>
      </EmptyState>
    );
  }

  const canUseArabic = availableLanguages.includes("ar");
  const isArabic = language === "ar" && canUseArabic;
  // When Arabic is selected and a full Arabic mirror exists, render from it (every
  // section — worked example, framework, mistakes, strategy — in Arabic); otherwise
  // render the English rich content with legacy per-field Arabic overrides below.
  const rich = isArabic && topic.richContentAr ? topic.richContentAr : topic.richContent;
  const conceptSections = rich?.conceptSections ?? [];
  const hasArabicContent = !!(
    topic.richContentAr ||
    topic.titleAr ||
    topic.contentAr ||
    conceptSections.some((s) => s.titleAr || s.definitionAr || s.plainLanguageAr || s.analogyAr || s.bodyAr || s.examInsightAr)
  );

  const displayTitle = isArabic && topic.titleAr ? topic.titleAr : topic.title;
  const displayContent = isArabic && topic.contentAr ? topic.contentAr : topic.content;
  const objectives = rich?.objectives ?? [];

  const status = topic.progress?.status ?? "NOT_STARTED";

  // Sequential numbering across the content sections that actually have content — computed
  // here rather than hardcoded, so an empty/skipped section doesn't leave a gap in the numbers.
  const hasConceptSection =
    conceptSections.some(
      (s) => s.definition || s.plainLanguage || s.analogy || s.body || s.examInsight ||
        s.definitionAr || s.plainLanguageAr || s.analogyAr || s.bodyAr || s.examInsightAr ||
        (s.parts?.some((p) => p.text?.trim() || (p.blocks?.length ?? 0) > 0))
    ) || topic.lessons.length > 0;
  const hasFramework = frameworkHasContent(rich?.framework);
  const hasWorkedExample = !!rich?.workedExample;
  const hasCommonMistakes = !!rich?.commonMistakes && rich.commonMistakes.length > 0;
  const hasExamStrategy = !!rich?.examStrategy;
  const hasMostStudentsFail = !!rich?.mostStudentsFail && rich.mostStudentsFail.length > 0;
  const hasQuickCheck = !!rich?.quickCheck && rich.quickCheck.length > 0;
  const hasScenarioApplication = !!rich?.scenarioApplication?.scenario || (rich?.scenarioApplication?.blocks?.length ?? 0) > 0;
  const hasTbsPractice = !!rich?.tbsPractice?.prompt;
  const hasFinalSummary = (rich?.finalSummary?.blocks?.length ?? 0) > 0;
  let sectionCounter = 0;
  const sectionNumber = (has: boolean) => (has ? ++sectionCounter : undefined);
  const conceptNumber = sectionNumber(hasConceptSection);
  const frameworkNumber = sectionNumber(hasFramework);
  const workedExampleNumber = sectionNumber(hasWorkedExample);
  const commonMistakesNumber = sectionNumber(hasCommonMistakes);
  const examStrategyNumber = sectionNumber(hasExamStrategy);
  const mostStudentsFailNumber = sectionNumber(hasMostStudentsFail);
  const quickCheckNumber = sectionNumber(hasQuickCheck);
  const scenarioNumber = sectionNumber(hasScenarioApplication);
  const tbsNumber = sectionNumber(hasTbsPractice);
  const finalSummaryNumber = sectionNumber(hasFinalSummary);

  // The stored intro text starts with a bare "Concept Explanation" heading line; the page
  // already has its own title hierarchy, so drop that duplicated line before rendering.
  // CPA intro lines also embed "Blueprint Area: … Estimated Weighting: … Duration: …
  // Difficulty: … Status: …" — the meta segments now render as cards above and the
  // blueprint/weighting/status line is dropped entirely, so strip them all from the
  // displayed intro to avoid duplication.
  const introContent =
    (displayContent?.replace(/^\s*Concept Explanation\s*(?:\n+|$)/, "").trim() || null)?.replace(
      /\s*Blueprint Area:[\s\S]*?2026 AICPA\/CIMA Aligned/gi,
      " ",
    ).replace(/Blueprint Area:[^\n]*/gi, "").replace(
      /\s*Duration:\s*\d+\s*minutes/gi,
      "",
    ).replace(/\s*Difficulty:\s*\[[^\]]*\]/gi, "").replace(/\s*Difficulty:\s*(Easy|Medium|Hard)\b/gi, "").replace(/\s{2,}/g, " ").replace(/\s+([.,])/g, "$1").trim() || null;

  const speakableText = [
    displayTitle,
    ...objectives.map((o) => (isArabic && o.textAr ? o.textAr : o.text)),
    ...conceptSections.flatMap((s) => [
      isArabic && s.titleAr ? s.titleAr : s.title,
      isArabic && s.definitionAr ? s.definitionAr : s.definition,
      isArabic && s.plainLanguageAr ? s.plainLanguageAr : s.plainLanguage,
      isArabic && s.analogyAr ? s.analogyAr : s.analogy,
      isArabic && s.bodyAr ? s.bodyAr : s.body,
      isArabic && s.examInsightAr ? s.examInsightAr : s.examInsight,
      ...(s.parts?.map((p) => p.text) ?? []),
    ]),
  ]
    .filter((s): s is string => !!s)
    .join(". ");

  return (
    <div
      className={cn(
        "grid gap-6 lg:h-[calc(100dvh-8rem)] lg:grid-rows-[minmax(0,1fr)]",
        isFullscreen ? "lg:grid-cols-1" : "lg:grid-cols-[1fr_360px]"
      )}
    >
      <div className="min-h-0 space-y-6 overflow-y-auto pr-1 lg:pb-6" dir={isArabic ? "rtl" : "ltr"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <Link href="/study" className="hover:text-foreground">
              {topic.chapter.certification.name}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="hover:text-foreground">{topic.chapter.book.title}</span>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/study/${chapterSlug}`} className="hover:text-foreground">
              {topic.chapter.order}. {topic.chapter.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-foreground">
              Topic {topic.chapter.order}.{topic.order}
            </span>
            <Badge variant="secondary" className="ml-1">
              {STATUS_LABEL[status] ?? status}
            </Badge>
          </nav>

          <div className="flex items-center gap-1">
            {canUseTts && <ListenButton text={speakableText} lang={isArabic ? "ar" : "en"} />}
            {canUseArabic && (
              <Button
                variant={isArabic ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={() => setLanguage(isArabic ? "en" : "ar")}
                title={hasArabicContent ? "Switch language" : "Arabic translation not available for this topic yet"}
              >
                <Languages className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" onClick={handleToggleBookmark}>
              {isBookmarked ? (
                <BookmarkCheck className="h-4 w-4 fill-primary text-primary" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </Button>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleFullscreen}
              title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {isArabic && !hasArabicContent && (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground" dir="ltr">
            An Arabic translation isn't available for this topic yet — showing English content.
          </p>
        )}

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Topic {topic.chapter.order}.{topic.order}
          </p>
          <h1 className="text-3xl font-bold">{displayTitle}</h1>
          {introContent && (
            <div className="mt-3 text-muted-foreground">
              <RichText text={introContent} size="base" />
            </div>
          )}
        </div>

        {rich && (
          <TopicMetaCards
            examWeight={rich.examWeight}
            learningTimeMinutes={rich.learningTimeMinutes}
            difficulty={rich.difficulty}
            questionsRange={rich.questionsRange}
            tbsChance={rich.tbsChance}
            lastUpdated={new Date(topic.updatedAt).toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          />
        )}

        {objectives.length > 0 && <LearningObjectivesSection objectives={objectives} isArabic={isArabic} />}

        {hasConceptSection && conceptSections.length > 0 ? (
          <ConceptExplanationSection
            sections={conceptSections}
            isArabic={isArabic}
            fallbackTitle={displayTitle}
            number={conceptNumber}
          />
        ) : (
          topic.lessons.map((lesson) => (
            <div key={lesson.id} className="rounded-xl border bg-card p-6">
              <h2 className="mb-3 text-lg font-semibold">{lesson.title}</h2>
              <div className="text-foreground/90">
                <RichText text={lesson.content} />
              </div>
            </div>
          ))
        )}

        {rich?.framework && <FrameworkSection framework={rich.framework} number={frameworkNumber} />}

        {rich?.workedExample && <WorkedExampleSection example={rich.workedExample} number={workedExampleNumber} />}

        {hasCommonMistakes && (
          <CommonMistakesSection mistakes={rich!.commonMistakes!} number={commonMistakesNumber} />
        )}

        {rich?.examStrategy && <ExamStrategySection strategy={rich.examStrategy} number={examStrategyNumber} />}

        {rich?.media && rich.media.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Attachments</h3>
            <div className="flex flex-wrap gap-2">
              {rich.media.map((m) => (
                <a
                  key={m.id}
                  href={m.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/50"
                >
                  {m.type === "IMAGE" && <ImageIcon className="h-4 w-4 text-muted-foreground" />}
                  {m.type === "VIDEO" && <Video className="h-4 w-4 text-muted-foreground" />}
                  {m.type === "PDF" && <FileDown className="h-4 w-4 text-muted-foreground" />}
                  {m.label || m.url}
                </a>
              ))}
            </div>
          </div>
        )}

        {hasMostStudentsFail && (
          <MostStudentsFailSection
            points={rich!.mostStudentsFail!}
            number={mostStudentsFailNumber}
            isArabic={isArabic}
          />
        )}

        {hasQuickCheck && (
          <div>
            <SectionHeader
              icon={ListChecks}
              label="Quick Check"
              number={quickCheckNumber}
              iconClassName="text-indigo-600 dark:text-indigo-400"
              chipClassName="bg-indigo-100 dark:bg-indigo-950/40"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div>
                <p className="font-medium">Ready to check your understanding?</p>
                <p className="text-sm text-muted-foreground">Answer a few quick questions.</p>
              </div>
              <Button onClick={() => setQuickCheckOpen(true)}>
                Start Practice ({rich!.quickCheck!.length} Questions)
              </Button>
            </div>
          </div>
        )}

        {hasScenarioApplication && rich?.scenarioApplication && (
          <ScenarioApplicationSection scenario={rich.scenarioApplication} number={scenarioNumber} />
        )}

        {hasTbsPractice && rich?.tbsPractice && (
          <TbsPracticeSection tbs={rich.tbsPractice} number={tbsNumber} />
        )}

        {hasFinalSummary && rich?.finalSummary && (
          <FinalSummarySection summary={rich.finalSummary} number={finalSummaryNumber} />
        )}

        <ResourceList attachments={topic.attachments} />

        <Notes topicId={topic.id} />

        <div className="flex items-center justify-between border-t pt-4">
          <Button variant="outline" disabled={!topic.previousTopicSlug} asChild={!!topic.previousTopicSlug}>
            {topic.previousTopicSlug ? (
              <Link href={`/study/${chapterSlug}/${topic.previousTopicSlug}`} className="flex items-center gap-1.5">
                <ChevronLeft className="h-4 w-4 shrink-0" />
                Previous Topic
              </Link>
            ) : (
              <span className="flex items-center gap-1.5">
                <ChevronLeft className="h-4 w-4 shrink-0" />
                Previous Topic
              </span>
            )}
          </Button>
          <Button disabled={!topic.nextTopicSlug} asChild={!!topic.nextTopicSlug}>
            {topic.nextTopicSlug ? (
              <Link href={`/study/${chapterSlug}/${topic.nextTopicSlug}`} className="flex items-center gap-1.5">
                Next Topic
                <ChevronRight className="h-4 w-4 shrink-0" />
              </Link>
            ) : (
              <span className="flex items-center gap-1.5">
                Next Topic
                <ChevronRight className="h-4 w-4 shrink-0" />
              </span>
            )}
          </Button>
        </div>
      </div>

      {!isFullscreen && (
        <div className="hidden min-h-0 overflow-hidden rounded-xl border bg-card lg:block">
          <TopicAiPanel topicId={topic.id} topicTitle={topic.title} />
        </div>
      )}

      {rich?.quickCheck && (
        <QuickCheckDialog
          open={quickCheckOpen}
          onOpenChange={setQuickCheckOpen}
          questions={rich.quickCheck}
          topicId={topic.id}
        />
      )}
    </div>
  );
}
