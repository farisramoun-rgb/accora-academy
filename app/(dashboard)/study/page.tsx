"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, LayoutList, LayoutGrid } from "lucide-react";
import { CertTabs, type CertTabItem } from "@/components/study/cert-tabs";
import { ProgressOverviewCard } from "@/components/study/progress-overview-card";
import { BookAccordion, type BookData } from "@/components/study/book-accordion";
import { TopicGridCard } from "@/components/study/topic-grid-card";
import { StudyPlanCard, type StudyPlanData } from "@/components/study/study-plan-card";
import { WeakAreasCard, type WeakArea } from "@/components/study/weak-areas-card";
import { StudySuggestionsCard, type Suggestion } from "@/components/study/study-suggestions-card";
import { BookmarksCard, type BookmarkItem } from "@/components/study/bookmarks-card";
import { cn } from "@/lib/utils";

interface OverviewResponse {
  needsEntitlementSetup?: boolean;
  plan?: string;
  certifications: CertTabItem[];
  allCertifications: CertTabItem[];
  selectedSlug?: string;
  certification?: { id: string; name: string; slug: string; books: BookData[] };
  stats?: {
    topicsCompleted: number;
    totalTopics: number;
    studyTimeMinutes: number;
    avgScore: number;
    topicsMastered: number;
    overallProgressPercent: number;
  };
  studyPlan?: StudyPlanData;
  weakAreas?: WeakArea[];
  suggestions?: Suggestion[];
  bookmarks?: BookmarkItem[];
}

type StatusFilter = "ALL" | "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export default function StudyPage() {
  const searchParams = useSearchParams();
  const requestedSlug = searchParams.get("cert");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const fetchOverview = useCallback(async (slug: string | null) => {
    setLoading(true);
    setLoadError(false);
    try {
      const url = slug ? `/api/study/overview?cert=${slug}` : "/api/study/overview";
      const res = await fetch(url);
      if (!res.ok) {
        setData(null);
        setLoadError(true);
        return;
      }
      const json = await res.json();
      setData(json);
      setSelectedSlug(json.selectedSlug);
    } catch {
      setData(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview(requestedSlug);
    // Only the initial URL param should drive the first load — after that, tab clicks
    // (via handleSelect below) own selectedSlug, so this deliberately doesn't re-run on it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchOverview]);

  async function handleToggleBookmark(topicId: string) {
    await fetch("/api/study/bookmark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topicId }),
    });
    fetchOverview(selectedSlug);
  }

  async function handleToggleTracked(certificationId: string, tracked: boolean) {
    if (!data) return;
    const currentIds = data.certifications.map((c) => c.id);
    const nextIds = tracked
      ? [...currentIds, certificationId]
      : currentIds.filter((id) => id !== certificationId);

    await fetch("/api/study/certifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificationIds: nextIds }),
    });
    fetchOverview(selectedSlug);
  }

  async function handleSavePlan(update: { dailyGoal: number; weeklyGoal: number; targetExamDate: string | null }) {
    await fetch("/api/study/plan", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
    fetchOverview(selectedSlug);
  }

  if (loading && !data) {
    return <Loading size="lg" className="min-h-[50vh]" />;
  }

  if (!data) {
    // A failed request is not an empty catalogue — say so, and let the student retry instead of
    // hitting a dead-end "no courses" message after a slow cold load.
    if (loadError) {
      return (
        <EmptyState
          title="Couldn't load your courses"
          description="The request took too long or failed. Please try again."
        >
          <Button onClick={() => fetchOverview(selectedSlug ?? requestedSlug)} disabled={loading}>
            {loading ? "Retrying..." : "Try again"}
          </Button>
        </EmptyState>
      );
    }
    return (
      <EmptyState
        title="No courses available"
        description="Check back soon for new content."
      />
    );
  }

  if (data.needsEntitlementSetup || !data.certification || !data.stats || !data.studyPlan) {
    return (
      <EmptyState
        title="Choose your certification"
        description="Your plan is active, but you haven't picked which certification (and section, if applicable) to study yet."
      >
        <Button asChild>
          <Link href="/settings/billing">Choose in Settings &gt; Billing</Link>
        </Button>
      </EmptyState>
    );
  }

  const filteredBooks: BookData[] = data.certification.books.map((book) => ({
    ...book,
    chapters: book.chapters.map((chapter) => ({
      ...chapter,
      topics: chapter.topics.filter((topic) => {
        const matchesSearch = topic.title.toLowerCase().includes(search.toLowerCase());
        const matchesStatus =
          statusFilter === "ALL"
            ? true
            : statusFilter === "COMPLETED"
            ? topic.status === "COMPLETED" || topic.status === "MASTERED"
            : topic.status === statusFilter;
        return matchesSearch && matchesStatus;
      }),
    })),
  }));

  const allChapters = data.certification.books.flatMap((b) => b.chapters);
  const firstIncomplete = allChapters
    .flatMap((c) => c.topics.map((t) => ({ ...t, chapterSlug: c.slug })))
    .find((t) => t.status !== "COMPLETED" && t.status !== "MASTERED");
  const continueHref = firstIncomplete
    ? `/study/${firstIncomplete.chapterSlug}/${firstIncomplete.slug}`
    : "/study";

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Study", href: "/study" }, { label: data.certification.name }]} />
      <PageHeader title="Study" description="Learn, practice, and master every topic" />

      <CertTabs
        certifications={data.certifications}
        allCertifications={data.allCertifications}
        selectedSlug={data.selectedSlug ?? ""}
        plan={data.plan}
        onSelect={(slug) => {
          setSelectedSlug(slug);
          fetchOverview(slug);
        }}
        onToggleTracked={handleToggleTracked}
      />

      <ProgressOverviewCard
        certName={data.certification.name}
        stats={data.stats}
        continueHref={continueHref}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader className="flex-col items-stretch gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Course Content</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search topics..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 sm:w-56"
                />
              </div>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All Topics" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Topics</SelectItem>
                  <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center rounded-md border">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className={cn(viewMode === "list" && "bg-muted")}
                  onClick={() => setViewMode("list")}
                >
                  <LayoutList className="h-4 w-4" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className={cn(viewMode === "grid" && "bg-muted")}
                  onClick={() => setViewMode("grid")}
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredBooks.every((b) => b.chapters.every((c) => c.topics.length === 0)) ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No topics match your search.
              </p>
            ) : viewMode === "list" ? (
              <div>
                {filteredBooks.map((book, i) => (
                  <BookAccordion
                    key={book.id}
                    book={book}
                    defaultOpen={i === 0}
                    onToggleBookmark={handleToggleBookmark}
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {filteredBooks.flatMap((book) =>
                  book.chapters.flatMap((chapter) =>
                    chapter.topics.map((topic) => (
                      <TopicGridCard
                        key={topic.id}
                        topic={topic}
                        chapterSlug={chapter.slug}
                        chapterOrder={chapter.order}
                      />
                    ))
                  )
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <StudyPlanCard plan={data.studyPlan} onSave={handleSavePlan} />
          <WeakAreasCard areas={data.weakAreas ?? []} />
          <StudySuggestionsCard suggestions={data.suggestions ?? []} />
          <BookmarksCard bookmarks={data.bookmarks ?? []} />
        </div>
      </div>
    </div>
  );
}
