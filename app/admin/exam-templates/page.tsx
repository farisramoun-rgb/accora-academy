"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Loading } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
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
import { Plus, Pencil, Trash2, Clock, HelpCircle, CalendarClock } from "lucide-react";
import {
  ExamTemplateFormDialog,
  type CertOption,
  type ExamTemplateEditable,
} from "@/components/admin/exam-template-form-dialog";
import type { ExamTemplateSummary } from "@/types/exam-template";

export default function AdminExamTemplatesPage() {
  const [templates, setTemplates] = useState<ExamTemplateSummary[]>([]);
  const [certifications, setCertifications] = useState<CertOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExamTemplateEditable | null>(null);

  const fetchTemplates = useCallback(async () => {
    const res = await fetch("/api/admin/exam-templates");
    const data = await res.json();
    setTemplates(data.data ?? []);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchTemplates(),
      fetch("/api/study")
        .then((r) => r.json())
        .then((data) => setCertifications((data.data ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })))),
    ]).finally(() => setLoading(false));
  }, [fetchTemplates]);

  async function handleSubmit(data: Record<string, unknown>, questionIds: string[]) {
    let templateId = editing?.id;
    if (templateId) {
      await fetch(`/api/admin/exam-templates/${templateId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } else {
      const res = await fetch("/api/admin/exam-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const created = await res.json();
      templateId = created.data.id;
    }

    await fetch(`/api/admin/exam-templates/${templateId}/pool`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionIds }),
    });

    setFormOpen(false);
    setEditing(null);
    fetchTemplates();
  }

  async function handleEdit(id: string) {
    const res = await fetch(`/api/admin/exam-templates/${id}`);
    const data = await res.json();
    setEditing(data.data);
    setFormOpen(true);
  }

  async function handleDelete(id: string) {
    await fetch(`/api/admin/exam-templates/${id}`, { method: "DELETE" });
    fetchTemplates();
  }

  async function handleTogglePublish(t: ExamTemplateSummary) {
    await fetch(`/api/admin/exam-templates/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !t.isPublished }),
    });
    fetchTemplates();
  }

  if (loading) return <Loading size="lg" className="min-h-[50vh]" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Exam Templates" description="Build Mock Exams, Practice Tests, and Custom Exam templates.">
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Template
        </Button>
      </PageHeader>

      {templates.length === 0 ? (
        <EmptyState title="No exam templates yet" description="Create one to assign a question pool and rules." />
      ) : (
        <div className="space-y-2">
          {templates.map((t) => (
            <div key={t.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-medium">{t.title}</p>
                  <Badge variant="outline">{t.examType}</Badge>
                  {t.certification && <span className="text-xs text-muted-foreground">{t.certification.name}</span>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <HelpCircle className="h-3 w-3" />
                    {t.poolSize} in pool / {t.questionCount} used
                  </span>
                  {t.timeLimit && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {t.timeLimit} min
                    </span>
                  )}
                  {t.releaseAt && (
                    <span className="flex items-center gap-1">
                      <CalendarClock className="h-3 w-3" />
                      Releases {new Date(t.releaseAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
              <button onClick={() => handleTogglePublish(t)}>
                <Badge variant={t.isPublished ? "default" : "outline"}>
                  {t.isPublished ? "Published" : "Draft"}
                </Badge>
              </button>
              <Button size="icon-sm" variant="ghost" onClick={() => handleEdit(t.id)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" />}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete &quot;{t.title}&quot;?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Students who already took this exam keep their results. This can&apos;t be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => handleDelete(t.id)}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ))}
        </div>
      )}

      <ExamTemplateFormDialog
        key={editing?.id ?? "new"}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        certifications={certifications}
        initial={editing}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
