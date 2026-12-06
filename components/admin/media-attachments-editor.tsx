"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Image as ImageIcon, Video, FileDown } from "lucide-react";
import type { MediaAttachment, MediaType } from "@/types/topic-content";

const MEDIA_TYPE_ICON: Record<MediaType, typeof ImageIcon> = {
  IMAGE: ImageIcon,
  VIDEO: Video,
  PDF: FileDown,
};

interface MediaAttachmentsEditorProps {
  media: MediaAttachment[];
  onChange: (media: MediaAttachment[]) => void;
}

export function MediaAttachmentsEditor({ media, onChange }: MediaAttachmentsEditorProps) {
  const [type, setType] = useState<MediaType>("IMAGE");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");

  function addMedia() {
    if (!url.trim()) return;
    onChange([...media, { id: `media-${Date.now()}`, type, url: url.trim(), label: label.trim() || url.trim() }]);
    setUrl("");
    setLabel("");
  }

  function removeMedia(id: string) {
    onChange(media.filter((m) => m.id !== id));
  }

  return (
    <div className="space-y-2">
      {media.map((m) => {
        const Icon = MEDIA_TYPE_ICON[m.type];
        return (
          <div key={m.id} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{m.label}</span>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => removeMedia(m.id)}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-2">
        <Select value={type} onValueChange={(v) => v && setType(v as MediaType)}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="IMAGE">Image</SelectItem>
            <SelectItem value="VIDEO">Video</SelectItem>
            <SelectItem value="PDF">PDF</SelectItem>
          </SelectContent>
        </Select>
        <Input placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} className="min-w-32 flex-1" />
        <Input placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} className="min-w-32 flex-1" />
        <Button type="button" variant="outline" size="sm" onClick={addMedia} disabled={!url.trim()}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>
    </div>
  );
}
