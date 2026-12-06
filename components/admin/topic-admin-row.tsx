"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { GripVertical, Pencil, Trash2, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TopicRichContent } from "@/types/topic-content";

export interface AdminTopic {
  id: string;
  title: string;
  order: number;
  isPublished: boolean;
  content: string | null;
  richContent?: TopicRichContent | null;
  titleAr?: string | null;
  contentAr?: string | null;
}

interface TopicAdminRowProps {
  topic: AdminTopic;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onTogglePublish: () => void;
  isDragging?: boolean;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
}

export function TopicAdminRow({
  topic,
  onEdit,
  onDelete,
  onDuplicate,
  onTogglePublish,
  isDragging,
  onDragStart,
  onDragOver,
  onDrop,
}: TopicAdminRowProps) {
  const [deleting, setDeleting] = useState(false);

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        "flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted/50",
        isDragging && "opacity-50"
      )}
    >
      <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" />

      <button
        type="button"
        onClick={onEdit}
        title="Open to preview, edit, or add rich content"
        className="flex-1 truncate text-left text-sm hover:underline"
      >
        {topic.title}
      </button>

      <button onClick={onTogglePublish}>
        <Badge variant={topic.isPublished ? "default" : "outline"}>
          {topic.isPublished ? "Published" : "Draft"}
        </Badge>
      </button>

      <Button size="icon-sm" variant="ghost" onClick={onDuplicate} title="Duplicate as template">
        <Copy className="h-4 w-4" />
      </Button>

      <Button size="icon-sm" variant="ghost" onClick={onEdit}>
        <Pencil className="h-4 w-4" />
      </Button>

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" />}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &quot;{topic.title}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the topic and its lessons. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                onDelete();
                setDeleting(false);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
