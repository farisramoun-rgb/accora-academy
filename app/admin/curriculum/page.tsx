"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, ChevronDown, Lock, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CertificationFormDialog,
  type EditableCertification,
} from "@/components/admin/certification-form-dialog";
import {
  ChapterFormDialog,
  type EditableChapter,
} from "@/components/admin/chapter-form-dialog";
import { BookFormDialog, type EditableBook } from "@/components/admin/book-form-dialog";

interface AdminCert {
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
  bookCount: number;
  chapterCount: number;
  topicCount: number;
}

interface AdminBook {
  id: string;
  title: string;
  description: string | null;
  order: number;
  isPublished: boolean;
  chapterCount: number;
  topicCount: number;
}

interface AdminChapter {
  id: string;
  title: string;
  description: string | null;
  order: number;
  isPublished: boolean;
  topicCount: number;
  bookId: string;
  prerequisiteChapterId: string | null;
  unlockThreshold: number | null;
  prerequisiteChapter: { id: string; title: string } | null;
}

export default function AdminCurriculumPage() {
  const [certifications, setCertifications] = useState<AdminCert[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCertId, setExpandedCertId] = useState<string | null>(null);
  const [booksByCert, setBooksByCert] = useState<Record<string, AdminBook[]>>({});
  const [expandedBookId, setExpandedBookId] = useState<string | null>(null);
  const [chaptersByBook, setChaptersByBook] = useState<Record<string, AdminChapter[]>>({});

  const [certFormOpen, setCertFormOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<EditableCertification | null>(null);

  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<EditableBook | null>(null);
  const [bookFormCertId, setBookFormCertId] = useState<string | null>(null);

  const [chapterFormOpen, setChapterFormOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<EditableChapter | null>(null);
  const [chapterFormBookId, setChapterFormBookId] = useState<string | null>(null);

  const fetchCertifications = useCallback(async () => {
    const res = await fetch("/api/admin/certifications");
    const data = await res.json();
    setCertifications(data.data ?? []);
  }, []);

  const fetchBooks = useCallback(async (certId: string) => {
    const res = await fetch(`/api/admin/books?certificationId=${certId}`);
    const data = await res.json();
    setBooksByCert((prev) => ({ ...prev, [certId]: data.data ?? [] }));
  }, []);

  const fetchChapters = useCallback(async (bookId: string) => {
    const res = await fetch(`/api/admin/chapters?bookId=${bookId}`);
    const data = await res.json();
    setChaptersByBook((prev) => ({ ...prev, [bookId]: data.data ?? [] }));
  }, []);

  useEffect(() => {
    fetchCertifications().finally(() => setLoading(false));
  }, [fetchCertifications]);

  function toggleExpandCert(certId: string) {
    if (expandedCertId === certId) {
      setExpandedCertId(null);
      return;
    }
    setExpandedCertId(certId);
    setExpandedBookId(null);
    if (!booksByCert[certId]) fetchBooks(certId);
  }

  function toggleExpandBook(bookId: string) {
    if (expandedBookId === bookId) {
      setExpandedBookId(null);
      return;
    }
    setExpandedBookId(bookId);
    if (!chaptersByBook[bookId]) fetchChapters(bookId);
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
    if (editingCert) {
      await fetch(`/api/admin/certifications/${editingCert.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } else {
      await fetch("/api/admin/certifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    }
    setCertFormOpen(false);
    setEditingCert(null);
    fetchCertifications();
  }

  async function handleDeleteCert(id: string) {
    await fetch(`/api/admin/certifications/${id}`, { method: "DELETE" });
    fetchCertifications();
  }

  async function handleBookSubmit(data: { title: string; description: string | null; isPublished: boolean }) {
    if (editingBook) {
      await fetch(`/api/admin/books/${editingBook.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } else if (bookFormCertId) {
      await fetch("/api/admin/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, certificationId: bookFormCertId }),
      });
    }
    setBookFormOpen(false);
    setEditingBook(null);
    const certId = bookFormCertId;
    setBookFormCertId(null);
    if (certId) {
      fetchBooks(certId);
      fetchCertifications();
    }
  }

  async function handleDeleteBook(certId: string, bookId: string) {
    const res = await fetch(`/api/admin/books/${bookId}`, { method: "DELETE" });
    if (res.ok) {
      fetchBooks(certId);
      fetchCertifications();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error ?? "Could not delete this book.");
    }
  }

  async function handleChapterSubmit(data: {
    title: string;
    description: string | null;
    isPublished: boolean;
    prerequisiteChapterId: string | null;
    unlockThreshold: number | null;
    bookId: string;
  }) {
    if (editingChapter) {
      await fetch(`/api/admin/chapters/${editingChapter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } else {
      await fetch("/api/admin/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    }
    setChapterFormOpen(false);
    setEditingChapter(null);
    const bookId = data.bookId;
    setChapterFormBookId(null);
    if (bookId) {
      fetchChapters(bookId);
      if (expandedCertId) fetchBooks(expandedCertId);
      fetchCertifications();
    }
  }

  async function handleDeleteChapter(bookId: string, chapterId: string) {
    await fetch(`/api/admin/chapters/${chapterId}`, { method: "DELETE" });
    fetchChapters(bookId);
    if (expandedCertId) fetchBooks(expandedCertId);
    fetchCertifications();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Certification & Curriculum" description="Manage certifications, books, modules, and prerequisite locking.">
        <Button
          onClick={() => {
            setEditingCert(null);
            setCertFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Certification
        </Button>
      </PageHeader>

      {certifications.length === 0 ? (
        <EmptyState title="No certifications yet" description="Add your first certification to get started." />
      ) : (
        <div className="space-y-3">
          {certifications.map((cert) => {
            const isExpanded = expandedCertId === cert.id;
            const books = booksByCert[cert.id] ?? [];
            return (
              <Card key={cert.id}>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <button onClick={() => toggleExpandCert(cert.id)} className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown className={cn("h-4 w-4 transition-transform text-muted-foreground", isExpanded && "rotate-180")} />
                    <div>
                      <CardTitle className="text-base">{cert.name}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {cert.bookCount} books · {cert.chapterCount} modules · {cert.topicCount} topics
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingCert(cert);
                        setCertFormOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" />}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete &quot;{cert.name}&quot;?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {cert.bookCount > 0
                              ? `This certification has ${cert.bookCount} books. Remove them first.`
                              : "This can't be undone."}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction variant="destructive" onClick={() => handleDeleteCert(cert.id)}>
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent className="space-y-3 border-t pt-4">
                    {books.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No books yet.</p>
                    ) : (
                      books.map((book) => {
                        const bookExpanded = expandedBookId === book.id;
                        const chapters = chaptersByBook[book.id] ?? [];
                        return (
                          <div key={book.id} className="rounded-lg border">
                            <div className="flex items-center gap-2 p-2.5">
                              <button
                                onClick={() => toggleExpandBook(book.id)}
                                className="flex flex-1 items-center gap-2 text-left"
                              >
                                <ChevronDown
                                  className={cn("h-4 w-4 shrink-0 transition-transform text-muted-foreground", bookExpanded && "rotate-180")}
                                />
                                <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium">
                                    {book.order}. {book.title}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {book.chapterCount} modules · {book.topicCount} topics
                                  </p>
                                </div>
                              </button>
                              <Badge variant={book.isPublished ? "default" : "outline"}>
                                {book.isPublished ? "Published" : "Draft"}
                              </Badge>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => {
                                  setEditingBook(book);
                                  setBookFormCertId(cert.id);
                                  setBookFormOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => handleDeleteBook(cert.id, book.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>

                            {bookExpanded && (
                              <div className="space-y-2 border-t p-2.5">
                                {chapters.length === 0 ? (
                                  <p className="text-sm text-muted-foreground">No modules yet.</p>
                                ) : (
                                  chapters.map((chapter) => (
                                    <div key={chapter.id} className="flex items-center gap-2 rounded-lg border p-2.5">
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium">
                                          {chapter.order}. {chapter.title}
                                        </p>
                                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                                          <span>{chapter.topicCount} topics</span>
                                          {chapter.prerequisiteChapter && (
                                            <span className="flex items-center gap-1">
                                              <Lock className="h-3 w-3" />
                                              Needs {chapter.unlockThreshold}% on {chapter.prerequisiteChapter.title}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <Badge variant={chapter.isPublished ? "default" : "outline"}>
                                        {chapter.isPublished ? "Published" : "Draft"}
                                      </Badge>
                                      <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        onClick={() => {
                                          setEditingChapter(chapter);
                                          setChapterFormBookId(book.id);
                                          setChapterFormOpen(true);
                                        }}
                                      >
                                        <Pencil className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        onClick={() => handleDeleteChapter(book.id, chapter.id)}
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </div>
                                  ))
                                )}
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
                                  Add Module
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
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
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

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
        books={(expandedCertId ? booksByCert[expandedCertId] : []) ?? []}
        defaultBookId={chapterFormBookId ?? undefined}
        otherChapters={(chaptersByBook[chapterFormBookId ?? ""] ?? []).filter((c) => c.id !== editingChapter?.id)}
        initial={editingChapter}
        onSubmit={handleChapterSubmit}
      />
    </div>
  );
}
