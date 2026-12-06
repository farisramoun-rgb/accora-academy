"use client";

import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Heading2, Bold, Italic, List, ImageIcon, Table, Eye, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}

export function MarkdownEditor({ value, onChange, rows = 6, placeholder }: MarkdownEditorProps) {
  const [preview, setPreview] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // window.prompt() isn't available in every environment this admin panel runs in (it throws
  // "prompt() is not supported" rather than showing a dialog), so image URL / table size are
  // collected through real in-app dialogs instead.
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [tableCols, setTableCols] = useState("3");
  const [tableRows, setTableRows] = useState("2");

  function wrapSelection(before: string, after: string = before, placeholderText = "text") {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || placeholderText;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  function insertAtLineStart(prefix: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const next = value.slice(0, lineStart) + prefix + value.slice(lineStart);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  }

  function insertBlock(text: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    // GFM tables (and other block content) need a blank line before them to parse correctly —
    // pad one in unless the cursor's already at the start of a fresh line.
    const needsLeadingBreak = start > 0 && value[start - 1] !== "\n";
    const insert = `${needsLeadingBreak ? "\n\n" : ""}${text}\n\n`;
    const next = value.slice(0, start) + insert + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + insert.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function confirmInsertImage() {
    const url = imageUrl.trim();
    if (!url) return;
    wrapSelection("![", `](${url})`, "alt text");
    setImageDialogOpen(false);
    setImageUrl("");
  }

  function confirmInsertTable() {
    const cols = Math.max(1, Math.min(10, parseInt(tableCols, 10) || 1));
    const dataRows = Math.max(1, Math.min(20, parseInt(tableRows, 10) || 1));

    const header = `| ${Array.from({ length: cols }, (_, i) => `Column ${i + 1}`).join(" | ")} |`;
    const divider = `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`;
    const body = Array.from({ length: dataRows }, () => `| ${Array.from({ length: cols }, () => " ").join(" | ")} |`);

    insertBlock([header, divider, ...body].join("\n"));
    setTableDialogOpen(false);
    setTableCols("3");
    setTableRows("2");
  }

  return (
    <div className="rounded-lg border">
      <div className="flex items-center gap-0.5 border-b p-1">
        <Button type="button" size="icon-xs" variant="ghost" title="Heading" onClick={() => insertAtLineStart("## ")}>
          <Heading2 className="h-3.5 w-3.5" />
        </Button>
        <Button type="button" size="icon-xs" variant="ghost" title="Bold" onClick={() => wrapSelection("**")}>
          <Bold className="h-3.5 w-3.5" />
        </Button>
        <Button type="button" size="icon-xs" variant="ghost" title="Italic" onClick={() => wrapSelection("*")}>
          <Italic className="h-3.5 w-3.5" />
        </Button>
        <Button type="button" size="icon-xs" variant="ghost" title="Bullet list" onClick={() => insertAtLineStart("- ")}>
          <List className="h-3.5 w-3.5" />
        </Button>
        <Button type="button" size="icon-xs" variant="ghost" title="Insert image" onClick={() => setImageDialogOpen(true)}>
          <ImageIcon className="h-3.5 w-3.5" />
        </Button>
        <Button type="button" size="icon-xs" variant="ghost" title="Insert table" onClick={() => setTableDialogOpen(true)}>
          <Table className="h-3.5 w-3.5" />
        </Button>
        <div className="ml-auto flex items-center rounded-md border">
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            className={cn(!preview && "bg-muted")}
            title="Edit"
            onClick={() => setPreview(false)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            className={cn(preview && "bg-muted")}
            title="Preview"
            onClick={() => setPreview(true)}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {preview ? (
        <div className="prose prose-sm dark:prose-invert max-w-none p-3" style={{ minHeight: `${rows * 1.5}rem` }}>
          {value.trim() ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown>
          ) : (
            <p className="text-muted-foreground">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          placeholder={placeholder}
          // Monospace so a table's pipes/columns visually line up while typing — in a
          // proportional font it's very easy to type into the wrong cell (e.g. overwrite the
          // "---" divider row) without noticing, which breaks GFM table parsing entirely.
          className="rounded-none border-none font-mono text-sm focus-visible:ring-0"
        />
      )}

      <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Image</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="markdown-image-url">Image URL</Label>
            <Input
              id="markdown-image-url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
              onKeyDown={(e) => e.key === "Enter" && confirmInsertImage()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setImageDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={confirmInsertImage} disabled={!imageUrl.trim()}>
              Insert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={tableDialogOpen} onOpenChange={setTableDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert Table</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="markdown-table-cols">Columns</Label>
              <Input
                id="markdown-table-cols"
                type="number"
                min={1}
                max={10}
                value={tableCols}
                onChange={(e) => setTableCols(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="markdown-table-rows">Rows (excl. header)</Label>
              <Input
                id="markdown-table-rows"
                type="number"
                min={1}
                max={20}
                value={tableRows}
                onChange={(e) => setTableRows(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTableDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={confirmInsertTable}>
              Insert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
