"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Save } from "lucide-react";

interface NotesProps {
  initialNotes?: {
    id: string;
    title: string;
    content: string;
  }[];
  topicId?: string;
  onSave?: (data: { title: string; content: string }) => void;
}

export function Notes({ initialNotes = [], topicId, onSave }: NotesProps) {
  const [notes, setNotes] = useState(initialNotes);
  const [selectedNote, setSelectedNote] = useState<string | null>(
    initialNotes[0]?.id || null
  );
  const [title, setTitle] = useState(initialNotes[0]?.title || "");
  const [content, setContent] = useState(initialNotes[0]?.content || "");

  const handleSave = () => {
    if (onSave && title.trim()) {
      onSave({ title, content });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Notes</h3>
        <Button size="sm" onClick={handleSave}>
          <Save className="mr-2 h-4 w-4" aria-hidden="true" />
          Save
        </Button>
      </div>

      <div className="space-y-2">
        <Label htmlFor="note-title" className="sr-only">Note title</Label>
        <input
          id="note-title"
          type="text"
          autoComplete="off"
          placeholder="Note title…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Label htmlFor="note-content" className="sr-only">Note content</Label>
        <Textarea
          id="note-content"
          placeholder="Start writing your notes…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="min-h-[200px]"
        />
      </div>
    </div>
  );
}
