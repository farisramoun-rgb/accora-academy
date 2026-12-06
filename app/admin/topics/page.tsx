"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Plus, GripVertical, BookOpen, Pencil, Trash2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TopicFormDialog,
  type ChapterOption,
  type TopicTemplate,
} from "@/components/admin/topic-form-dialog";
import { ChapterFormDialog, type EditableChapter } from "@/components/admin/chapter-form-dialog";
import { BookFormDialog, type EditableBook } from "@/components/admin/book-form-dialog";
import { CertificationFormDialog, type EditableCertification } from "@/components/admin/certification-form-dialog";
import { TopicAdminRow, type AdminTopic } from "@/components/admin/topic-admin-row";
import { useAuth } from "@/hooks/use-auth";

interface AdminChapter {
  id: string;
  title: string;
  description: string | null;
  order: number;
  isPublished: boolean;
  bookId: string;
  prerequisiteChapterId: string | null;
  unlockThreshold: number | null;
  topics: AdminTopic[];
}

interface AdminBook {
  id: string;
  title: string;
  order: number;
  chapters: AdminChapter[];
}

interface AdminCertification {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  studyHours: number | null;
  difficulty: string | null;
  passRate: number | null;
  eligibility: string | null;
  examSections: string[];
  books: AdminBook[];
}

export default function AdminTopicsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkChapterId = searchParams.get("chapterId");
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [certifications, setCertifications] = useState<AdminCertification[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [dragTopic, setDragTopic] = useState<{ chapterId: string; topicId: string } | null>(null);
  const [dragChapter, setDragChapter] = useState<{ bookId: string; chapterId: string } | null>(null);

  const [chapterFormOpen, setChapterFormOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<EditableChapter | null>(null);
  const [chapterFormBookId, setChapterFormBookId] = useState<string | null>(null);

  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<EditableBook | null>(null);
  const [bookFormCertId, setBookFormCertId] = useState<string | null>(null);

  const [certFormOpen, setCertFormOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<EditableCertification | null>(null);

  const [expandedBooks, setExpandedBooks] = useState<Set<string>>(new Set());
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());

  function toggleBookExpanded(bookId: string) {
    setExpandedBooks((prev) => {
      const next = new Set(prev);
      if (next.has(bookId)) next.delete(bookId);
      else next.add(bookId);
      return next;
    });
  }

  function toggleChapterExpanded(chapterId: string) {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  }

  const fetchTopics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/topics");
      if (!res.ok) {
        setCertifications([]);
        return;
      }
      const json = await res.json();
      setCertifications(json.data ?? []);
    } catch {
      setCertifications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTopics();
  }, [fetchTopics]);

  // Lets the topic editor's breadcrumb (Topics > Cert > Book > Chapter) actually go somewhere —
  // expands the right book/chapter and scrolls to it instead of just landing on the flat list.
  useEffect(() => {
    if (!deepLinkChapterId || certifications.length === 0) return;
    const book = certifications
      .flatMap((c) => c.books)
      .find((b) => b.chapters.some((c) => c.id === deepLinkChapterId));
    if (!book) return;

    Promise.resolve().then(() => {
      setExpandedBooks((prev) => new Set(prev).add(book.id));
      setExpandedChapters((prev) => new Set(prev).add(deepLinkChapterId));
    });

    const timer = setTimeout(() => {
      document.getElementById(`admin-chapter-${deepLinkChapterId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
    return () => clearTimeout(timer);
  }, [deepLinkChapterId, certifications]);

  const chapterOptions: ChapterOption[] = certifications.flatMap((cert) =>
    cert.books.flatMap((book) =>
      book.chapters.map((chapter) => ({
        id: chapter.id,
        title: chapter.title,
        certificationId: cert.id,
        certificationName: cert.name,
        bookId: book.id,
        bookTitle: book.title,
      }))
    )
  );

  const certificationOptions = certifications.map((cert) => ({ id: cert.id, name: cert.name }));

  const bookOptions = certifications.flatMap((cert) =>
    cert.books.map((book) => ({ id: book.id, title: book.title, certificationId: cert.id }))
  );

  async function handleCreate(data: {
    chapterId: string;
    title: string;
    content: string;
    template: TopicTemplate;
    isPublished: boolean;
  }) {
    const res = await fetch("/api/admin/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not create this topic.");
      return;
    }
    toast.success("Topic created");
    setCreateOpen(false);
    fetchTopics();
  }


  async function handleDelete(topicId: string) {
    const res = await fetch(`/api/admin/topics/${topicId}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not delete this topic.");
      return;
    }
    toast.success("Topic deleted");
    fetchTopics();
  }

  async function handleDuplicate(topicId: string) {
    const res = await fetch(`/api/admin/topics/${topicId}/duplicate`, { method: "POST" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not duplicate this topic.");
      return;
    }
    toast.success("Topic duplicated");
    fetchTopics();
  }

  async function handleTogglePublish(topic: AdminTopic) {
    const res = await fetch(`/api/admin/topics/${topic.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !topic.isPublished }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not update this topic.");
      return;
    }
    toast.success(topic.isPublished ? "Topic set to draft" : "Topic published");
    fetchTopics();
  }

  async function handleTopicDrop(chapter: AdminChapter, targetTopicId: string) {
    if (!dragTopic || dragTopic.chapterId !== chapter.id || dragTopic.topicId === targetTopicId) {
      setDragTopic(null);
      return;
    }
    const ids = chapter.topics.map((t) => t.id);
    const fromIndex = ids.indexOf(dragTopic.topicId);
    const toIndex = ids.indexOf(targetTopicId);
    ids.splice(toIndex, 0, ids.splice(fromIndex, 1)[0]);
    setDragTopic(null);

    const res = await fetch("/api/admin/topics/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topicIds: ids }),
    });
    if (!res.ok) {
      toast.error("Could not save the new topic order.");
      return;
    }
    toast.success("Topic order saved");
    fetchTopics();
  }

  async function handleCertSubmit(data: {
    name: string;
    description: string | null;
    icon: string | null;
    color: string | null;
    studyHours: number | null;
    difficulty: string | null;
    passRate: number | null;
    eligibility: string | null;
    examSections: string[];
  }) {
    const res = editingCert
      ? await fetch(`/api/admin/certifications/${editingCert.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        })
      : await fetch("/api/admin/certifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not save this certification.");
      return;
    }

    toast.success(editingCert ? "Certification saved" : "Certification created");
    setCertFormOpen(false);
    setEditingCert(null);
    fetchTopics();
  }

  async function handleBookSubmit(data: { title: string; description: string | null; isPublished: boolean }) {
    const res = editingBook
      ? await fetch(`/api/admin/books/${editingBook.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        })
      : await fetch("/api/admin/books", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data, certificationId: bookFormCertId }),
        });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not save this book.");
      return;
    }

    toast.success(editingBook ? "Book saved" : "Book created");
    setBookFormOpen(false);
    setEditingBook(null);
    setBookFormCertId(null);
    fetchTopics();
  }

  async function handleChapterSubmit(data: {
    title: string;
    description: string | null;
    isPublished: boolean;
    prerequisiteChapterId: string | null;
    unlockThreshold: number | null;
    bookId: string;
  }) {
    const res = editingChapter
      ? await fetch(`/api/admin/chapters/${editingChapter.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        })
      : await fetch("/api/admin/chapters", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Could not save this chapter.");
      return;
    }

    toast.success(editingChapter ? "Chapter saved" : "Chapter created");
    setChapterFormOpen(false);
    setEditingChapter(null);
    setChapterFormBookId(null);
    fetchTopics();
  }

  async function handleDeleteChapter(chapterId: string) {
    const res = await fetch(`/api/admin/chapters/${chapterId}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error ?? "Could not delete this chapter.");
      return;
    }
    toast.success("Chapter deleted");
    fetchTopics();
  }

  async function handleChapterDrop(book: AdminBook, targetChapterId: string) {
    if (!dragChapter || dragChapter.bookId !== book.id || dragChapter.chapterId === targetChapterId) {
      setDragChapter(null);
      return;
    }
    const ids = book.chapters.map((c) => c.id);
    const fromIndex = ids.indexOf(dragChapter.chapterId);
    const toIndex = ids.indexOf(targetChapterId);
    ids.splice(toIndex, 0, ids.splice(fromIndex, 1)[0]);
    setDragChapter(null);

    const res = await fetch("/api/admin/chapters/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterIds: ids }),
    });
    if (!res.ok) {
      toast.error("Could not save the new chapter order.");
      return;
    }
    toast.success("Chapter order saved");
    fetchTopics();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Manage Topics" description="Create, edit, and organize course topics.">
        {isAdmin && (
          <Button
            variant="outline"
            onClick={() => {
              setEditingCert(null);
              setCertFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Certificate
          </Button>
        )}
        <Button onClick={() => setCreateOpen(true)} disabled={chapterOptions.length === 0}>
          <Plus className="h-4 w-4" />
          New Topic
        </Button>
      </PageHeader>

      {certifications.length === 0 ? (
        <EmptyState title="No certifications yet" description="Add a certification, book, and chapter before creating topics." />
      ) : (
        <div className="space-y-5">
          {certifications.map((cert) => {
            const hasBooks = cert.books.length > 0;
            return (
            <div key={cert.id} className="border-l-4 border-primary/30 pl-4">
              <div className="flex items-center justify-between gap-2 py-1">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-lg font-semibold">{cert.name}</h2>
                  {!hasBooks && <span className="text-sm text-muted-foreground">No books yet</span>}
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingCert(cert);
                        setCertFormOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingBook(null);
                        setBookFormCertId(cert.id);
                        setBookFormOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add Book
                    </Button>
                  </div>
                )}
              </div>
              {hasBooks && (
                <div className="mt-3 space-y-3 border-l border-border pl-4">
                {cert.books.map((book) => {
                  const bookOpen = expandedBooks.has(book.id);
                  const topicCount = book.chapters.reduce((sum, c) => sum + c.topics.length, 0);
                  return (
                    <Collapsible key={book.id} open={bookOpen} onOpenChange={() => toggleBookExpanded(book.id)}>
                      <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
                        <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left text-sm font-medium">
                          <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", bookOpen && "rotate-180")} />
                          <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                          {book.title}
                          <span className="font-normal text-muted-foreground">
                            ({book.chapters.length} chapters, {topicCount} topics)
                          </span>
                        </CollapsibleTrigger>
                        {isAdmin && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingChapter(null);
                              setChapterFormBookId(book.id);
                              setChapterFormOpen(true);
                            }}
                          >
                            <Plus className="h-4 w-4" />
                            Add Chapter
                          </Button>
                        )}
                      </div>
                      <CollapsibleContent className="pt-3">
                        {book.chapters.length === 0 ? (
                          <p className="pl-6 text-sm text-muted-foreground">No modules in this book yet.</p>
                        ) : (
                          <div className="space-y-3 border-l border-border pl-4">
                          {book.chapters.map((chapter) => {
                            const chapterOpen = expandedChapters.has(chapter.id);
                            return (
                              <Card
                                key={chapter.id}
                                id={`admin-chapter-${chapter.id}`}
                                size="sm"
                                draggable
                                onDragStart={() => setDragChapter({ bookId: book.id, chapterId: chapter.id })}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => handleChapterDrop(book, chapter.id)}
                                className={cn(dragChapter?.chapterId === chapter.id && "opacity-50")}
                              >
                                <Collapsible open={chapterOpen} onOpenChange={() => toggleChapterExpanded(chapter.id)}>
                                  <CardHeader className="flex-row items-center justify-between space-y-0">
                                    <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                                      <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" />
                                      <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", chapterOpen && "rotate-180")} />
                                      <CardTitle className="text-base">{chapter.title}</CardTitle>
                                    </CollapsibleTrigger>
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm text-muted-foreground">
                                        {chapter.topics.length} topics
                                      </span>
                                      {isAdmin && (
                                        <>
                                          <Button
                                            size="icon-sm"
                                            variant="ghost"
                                            onClick={() => {
                                              setEditingChapter(chapter);
                                              setChapterFormBookId(chapter.bookId);
                                              setChapterFormOpen(true);
                                            }}
                                          >
                                            <Pencil className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            size="icon-sm"
                                            variant="ghost"
                                            onClick={() => handleDeleteChapter(chapter.id)}
                                          >
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </CardHeader>
                                  <CollapsibleContent>
                                    <CardContent>
                                      {chapter.topics.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No topics in this chapter yet.</p>
                                      ) : (
                                        <div className="space-y-1">
                                          {chapter.topics.map((topic) => (
                                            <TopicAdminRow
                                              key={topic.id}
                                              topic={topic}
                                              onEdit={() => router.push(`/admin/topics/${topic.id}`)}
                                              onDelete={() => handleDelete(topic.id)}
                                              onDuplicate={() => handleDuplicate(topic.id)}
                                              onTogglePublish={() => handleTogglePublish(topic)}
                                              isDragging={dragTopic?.topicId === topic.id}
                                              onDragStart={() => setDragTopic({ chapterId: chapter.id, topicId: topic.id })}
                                              onDragOver={(e) => e.preventDefault()}
                                              onDrop={() => handleTopicDrop(chapter, topic.id)}
                                            />
                                          ))}
                                        </div>
                                      )}
                                    </CardContent>
                                  </CollapsibleContent>
                                </Collapsible>
                              </Card>
                            );
                          })}
                          </div>
                        )}
                      </CollapsibleContent>
                    </Collapsible>
                  );
                })}
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      <TopicFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        chapters={chapterOptions}
        certifications={certificationOptions}
        books={bookOptions}
        onSubmit={handleCreate}
      />


      <CertificationFormDialog
        key={editingCert?.id ?? "new-cert"}
        open={certFormOpen}
        onOpenChange={(open) => {
          setCertFormOpen(open);
          if (!open) setEditingCert(null);
        }}
        initial={editingCert}
        onSubmit={handleCertSubmit}
      />

      <BookFormDialog
        key={editingBook?.id ?? `new-book-${bookFormCertId}`}
        open={bookFormOpen}
        onOpenChange={(open) => {
          setBookFormOpen(open);
          if (!open) {
            setEditingBook(null);
            setBookFormCertId(null);
          }
        }}
        initial={editingBook}
        onSubmit={handleBookSubmit}
      />

      <ChapterFormDialog
        key={editingChapter?.id ?? `new-chapter-${chapterFormBookId}`}
        open={chapterFormOpen}
        onOpenChange={(open) => {
          setChapterFormOpen(open);
          if (!open) {
            setEditingChapter(null);
            setChapterFormBookId(null);
          }
        }}
        books={
          (certifications.find((cert) => cert.books.some((b) => b.id === chapterFormBookId))?.books ?? []).map(
            (b) => ({ id: b.id, title: b.title })
          )
        }
        defaultBookId={chapterFormBookId ?? undefined}
        otherChapters={
          (certifications
            .flatMap((cert) => cert.books)
            .find((b) => b.id === chapterFormBookId)?.chapters ?? []).filter((c) => c.id !== editingChapter?.id)
        }
        initial={editingChapter}
        onSubmit={handleChapterSubmit}
      />
    </div>
  );
}
