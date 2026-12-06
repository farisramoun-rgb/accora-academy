"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { History } from "lucide-react";

interface TopicVersionSummary {
  id: string;
  title: string;
  createdAt: string;
  createdBy: string | null;
}

interface VersionHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicId: string;
  onRestored: () => void;
}

export function VersionHistoryDialog({ open, onOpenChange, topicId, onRestored }: VersionHistoryDialogProps) {
  const [versions, setVersions] = useState<TopicVersionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(`/api/admin/topics/${topicId}/versions`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setVersions(data?.data ?? []))
      .finally(() => setLoading(false));
  }, [open, topicId]);

  async function handleRestore(versionId: string) {
    setRestoringId(versionId);
    await fetch(`/api/admin/topics/${topicId}/versions/${versionId}/restore`, { method: "POST" });
    setRestoringId(null);
    onOpenChange(false);
    onRestored();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[70vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Version History
          </DialogTitle>
          <DialogDescription>
            A snapshot is saved automatically every time this topic is edited.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : versions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No previous versions yet.</p>
        ) : (
          <div className="space-y-2">
            {versions.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{v.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(v.createdAt).toLocaleString()}
                    {v.createdBy ? ` • ${v.createdBy}` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={restoringId === v.id}
                  onClick={() => handleRestore(v.id)}
                >
                  {restoringId === v.id ? "Restoring..." : "Restore"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
