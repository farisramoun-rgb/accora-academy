"use client";

import { Presentation, Calculator, FileText, IdCard, Download } from "lucide-react";
import type { AttachmentKind, AttachmentRecord } from "@/types/topic-content";
import { ATTACHMENT_KIND_LABELS } from "@/types/topic-content";

const ATTACHMENT_KIND_ICON: Record<AttachmentKind, typeof Presentation> = {
  SLIDES: Presentation,
  FORMULA_SHEET: Calculator,
  WORKED_EXAMPLE: FileText,
  REFERENCE_CARD: IdCard,
};

interface ResourceListProps {
  attachments: AttachmentRecord[];
  title?: string;
}

export function ResourceList({ attachments, title = "Resources" }: ResourceListProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="rounded-xl border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {attachments.map((a) => {
          const Icon = ATTACHMENT_KIND_ICON[a.kind];
          return (
            <a
              key={a.id}
              href={a.url.startsWith("http") || a.url.startsWith("/") ? a.url : `/api/resources/${a.id}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/50"
            >
              <Icon className="h-4 w-4 text-muted-foreground" />
              <span>{a.label}</span>
              <span className="text-xs text-muted-foreground">({ATTACHMENT_KIND_LABELS[a.kind]})</span>
              <Download className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          );
        })}
      </div>
    </div>
  );
}
