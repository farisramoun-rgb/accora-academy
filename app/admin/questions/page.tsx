"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Plus, Upload, Eye, Pencil, Trash2, Search } from "lucide-react";
import { QuestionFormDialog, type TopicOption } from "@/components/admin/question-form-dialog";
import { QuestionPreviewDialog } from "@/components/admin/question-preview-dialog";
import { QuestionBulkImportDialog } from "@/components/admin/question-bulk-import-dialog";
import type { BankQuestion } from "@/types/question-bank";

interface AdminChapter {
  id: string;
  title: string;
  topics: { id: string; title: string }[];
}
interface AdminBook {
  id: string;
  chapters: AdminChapter[];
}
interface AdminCertification {
  id: string;
  name: string;
  books: AdminBook[];
}

export default function AdminQuestionsPage() {
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [topicFilter, setTopicFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BankQuestion | null>(null);
  const [previewing, setPreviewing] = useState<BankQuestion | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const fetchQuestions = useCallback(async () => {
    const res = await fetch("/api/admin/questions");
    const data = await res.json();
    setQuestions(data.data ?? []);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchQuestions(),
      fetch("/api/admin/topics")
        .then((r) => r.json())
        .then((json) => {
          const certs: AdminCertification[] = json.data ?? [];
          const flat: TopicOption[] = certs.flatMap((cert) =>
            cert.books.flatMap((book) =>
              book.chapters.flatMap((chapter) =>
                chapter.topics.map((topic) => ({
                  id: topic.id,
                  title: topic.title,
                  certificationName: cert.name,
                  certificationId: cert.id,
                }))
              )
            )
          );
          setTopics(flat);
        }),
    ]).finally(() => setLoading(false));
  }, [fetchQuestions]);

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (typeFilter !== "ALL" && q.type !== typeFilter) return false;
      if (difficultyFilter !== "ALL" && q.difficulty !== difficultyFilter) return false;
      if (topicFilter !== "ALL" && q.topicId !== topicFilter) return false;
      if (search && !q.question.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [questions, typeFilter, difficultyFilter, topicFilter, search]);

  async function handleSubmit(data: Record<string, unknown>) {
    if (editing) {
      await fetch(`/api/admin/questions/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } else {
      await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    }
    setFormOpen(false);
    setEditing(null);
    fetchQuestions();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/admin/questions/${id}`, { method: "DELETE" });
    fetchQuestions();
  }

  async function handleTogglePublish(q: BankQuestion) {
    await fetch(`/api/admin/questions/${q.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !q.isPublished }),
    });
    fetchQuestions();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Question Bank" description="Create, tag, and manage MCQ and TBS questions.">
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Bulk Import
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Question
          </Button>
        </div>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search questions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56 pl-8"
          />
        </div>
        <Select value={typeFilter} onValueChange={(v) => v && setTypeFilter(v)}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            <SelectItem value="MCQ">MCQ</SelectItem>
            <SelectItem value="TBS">TBS</SelectItem>
          </SelectContent>
        </Select>
        <Select value={difficultyFilter} onValueChange={(v) => v && setDifficultyFilter(v)}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Difficulties</SelectItem>
            <SelectItem value="EASY">Easy</SelectItem>
            <SelectItem value="MEDIUM">Medium</SelectItem>
            <SelectItem value="HARD">Hard</SelectItem>
          </SelectContent>
        </Select>
        <Select value={topicFilter} onValueChange={(v) => v && setTopicFilter(v)}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Topics" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Topics</SelectItem>
            {topics.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No questions found" description="Create a question or adjust your filters." />
      ) : (
        <div className="space-y-2">
          {filtered.map((q) => (
            <div key={q.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{q.question}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="outline">{q.type}</Badge>
                  <Badge variant="secondary">{q.difficulty}</Badge>
                  {q.topic && <span>{q.topic.title}</span>}
                </div>
              </div>
              <button onClick={() => handleTogglePublish(q)}>
                <Badge variant={q.isPublished ? "default" : "outline"}>
                  {q.isPublished ? "Published" : "Draft"}
                </Badge>
              </button>
              <Button size="icon-sm" variant="ghost" onClick={() => setPreviewing(q)} title="Preview">
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => {
                  setEditing(q);
                  setFormOpen(true);
                }}
                title="Edit"
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" />}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this question?</AlertDialogTitle>
                    <AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => handleDelete(q.id)}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ))}
        </div>
      )}

      <QuestionFormDialog
        key={editing?.id ?? "new"}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        topics={topics}
        initial={editing}
        onSubmit={handleSubmit}
      />

      <QuestionPreviewDialog
        open={!!previewing}
        onOpenChange={(open) => !open && setPreviewing(null)}
        question={previewing}
      />

      <QuestionBulkImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={fetchQuestions} />
    </div>
  );
}
