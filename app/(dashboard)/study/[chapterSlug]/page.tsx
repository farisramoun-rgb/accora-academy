"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { TopicCard } from "@/components/study/topic-card";
import { Loading } from "@/components/shared/loading";
import { Breadcrumbs } from "@/components/dashboard/breadcrumbs";
import { ResourceList } from "@/components/study/resource-list";
import { SaveOfflineButton } from "@/components/study/save-offline-button";

export default function ChapterPage() {
  const params = useParams();
  const chapterSlug = params.chapterSlug as string;
  const [chapter, setChapter] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch(`/api/study/chapter/${chapterSlug}`);
        const data = await res.json();
        setChapter(data.data);
      } catch {
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [chapterSlug]);

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;
  if (!chapter) return <div>Chapter not found</div>;

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Study", href: "/study" },
          ...(chapter.book ? [{ label: chapter.book.title }] : []),
          { label: chapter.title },
        ]}
      />
      <PageHeader title={chapter.title} description={chapter.description}>
        <SaveOfflineButton chapterSlug={chapterSlug} topicSlugs={chapter.topics.map((t: any) => t.slug)} />
      </PageHeader>

      <ResourceList attachments={chapter.attachments ?? []} title="Chapter Resources" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {chapter.topics.map((topic: any) => (
          <TopicCard key={topic.id} topic={topic} chapterSlug={chapterSlug} />
        ))}
      </div>
    </div>
  );
}
