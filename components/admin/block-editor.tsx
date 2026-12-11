"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import type { ContentBlock, TextItem } from "@/types/topic-content";
import { blockItemText } from "@/types/topic-content";

const BLOCK_KIND_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "text", label: "Paragraph" },
  { value: "notes", label: "Notes" },
  { value: "bulletList", label: "Bullet List" },
  { value: "steps", label: "Numbered Steps" },
  { value: "table", label: "Table" },
];

let idCounter = 0;
function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${idCounter++}`;
}

function emptyBlock(kind: string): ContentBlock {
  const base: ContentBlock = { id: newId("block"), kind, title: "" };
  if (kind === "bulletList") base.items = [];
  if (kind === "steps") base.steps = [];
  if (kind === "table") {
    base.columns = ["Column 1", "Column 2"];
    base.rows = [["", ""]];
  }
  if (kind === "text" || kind === "notes") base.text = "";
  return base;
}

/** Editable list of short text items (string items from storage are normalized on edit). */
export function TextItemListEditor({
  label,
  items,
  onChange,
}: {
  label?: string;
  items: TextItem[];
  onChange: (items: TextItem[]) => void;
}) {
  function update(index: number, text: string) {
    onChange(items.map((it, i) => (i === index ? { id: typeof it === "object" ? it.id ?? newId("item") : newId("item"), text } : it)));
  }
  return (
    <div className="space-y-1.5">
      {label && <Label>{label}</Label>}
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            placeholder="A point..."
            value={blockItemText(item)}
            onChange={(e) => update(i, e.target.value)}
          />
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...items, { id: newId("item"), text: "" }])}
      >
        <Plus className="h-4 w-4" />
        Add Item
      </Button>
    </div>
  );
}

function TableEditor({
  block,
  onChange,
}: {
  block: ContentBlock;
  onChange: (block: ContentBlock) => void;
}) {
  const columns = block.columns ?? [];
  const rows = block.rows ?? [];

  function setColumn(i: number, value: string) {
    onChange({ ...block, columns: columns.map((c, j) => (j === i ? value : c)) });
  }
  function addColumn() {
    const next = [...columns, `Column ${columns.length + 1}`];
    onChange({ ...block, columns: next, rows: rows.map((r) => [...r, ""]) });
  }
  function removeColumn(i: number) {
    if (columns.length <= 1) return;
    onChange({
      ...block,
      columns: columns.filter((_, j) => j !== i),
      rows: rows.map((r) => r.filter((_, j) => j !== i)),
    });
  }
  function setCell(r: number, c: number, value: string) {
    onChange({ ...block, rows: rows.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? value : cell)) : row)) });
  }
  function addRow() {
    onChange({ ...block, rows: [...rows, Array.from({ length: Math.max(columns.length, 1) }, () => "")] });
  }
  function removeRow(r: number) {
    onChange({ ...block, rows: rows.filter((_, ri) => ri !== r) });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Columns:</span>
        {columns.map((c, i) => (
          <span key={i} className="flex items-center gap-1">
            <Input className="w-36" value={c} onChange={(e) => setColumn(i, e.target.value)} />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeColumn(i)}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </span>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addColumn}>
          <Plus className="h-4 w-4" />
          Column
        </Button>
      </div>
      {rows.map((row, r) => (
        <div key={r} className="flex items-start gap-2">
          <div className="grid flex-1 gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(columns.length, 1)}, minmax(0, 1fr))` }}>
            {row.map((cell, c) => (
              <Textarea
                key={c}
                rows={2}
                placeholder={`Row ${r + 1}, column ${c + 1}`}
                value={cell}
                onChange={(e) => setCell(r, c, e.target.value)}
              />
            ))}
          </div>
          <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeRow(r)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={addRow}>
        <Plus className="h-4 w-4" />
        Add Row
      </Button>
    </div>
  );
}

/** Editor for the document-style content blocks (paragraph / list / steps / table)
 *  used by framework, worked-example steps, scenario application, and final summary. */
export function ContentBlocksEditor({
  blocks,
  onChange,
}: {
  blocks: ContentBlock[];
  onChange: (blocks: ContentBlock[]) => void;
}) {
  function updateBlock(index: number, patch: Partial<ContentBlock>) {
    onChange(blocks.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  }
  function changeKind(index: number, kind: string) {
    const current = blocks[index];
    const fresh = emptyBlock(kind);
    onChange(blocks.map((b, i) => (i === index ? { ...fresh, id: b.id, title: b.title, text: kind === "text" || kind === "notes" ? b.text ?? "" : fresh.text } : b)));
    void current;
  }
  function removeBlock(index: number) {
    onChange(blocks.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      {blocks.map((block, i) => (
        <div key={block.id} className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={block.kind} onValueChange={(v) => changeKind(i, v ?? "")}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BLOCK_KIND_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              className="min-w-40 flex-1"
              placeholder="Block title (optional)"
              value={block.title ?? ""}
              onChange={(e) => updateBlock(i, { title: e.target.value })}
            />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeBlock(i)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>

          {(block.kind === "text" || block.kind === "notes") && (
            <Textarea
              rows={4}
              placeholder="Paragraph text — blank lines separate paragraphs; a line ending in ':' followed by short lines becomes a bullet list on the topic page."
              value={block.text ?? ""}
              onChange={(e) => updateBlock(i, { text: e.target.value })}
            />
          )}

          {block.kind === "bulletList" && (
            <TextItemListEditor items={block.items ?? []} onChange={(items) => updateBlock(i, { items })} />
          )}

          {block.kind === "steps" && (
            <div className="space-y-1.5">
              {(block.steps ?? []).map((step, si) => (
                <div key={si} className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-center text-xs text-muted-foreground">{si + 1}</span>
                  <Input
                    placeholder="A step..."
                    value={blockItemText(step as TextItem)}
                    onChange={(e) =>
                      updateBlock(i, {
                        steps: (block.steps ?? []).map((s, j) =>
                          j === si ? { id: typeof s === "object" ? s.id ?? newId("step") : newId("step"), text: e.target.value } : s,
                        ),
                      })
                    }
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => updateBlock(i, { steps: (block.steps ?? []).filter((_, j) => j !== si) })}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => updateBlock(i, { steps: [...(block.steps ?? []), { id: newId("step"), text: "" }] })}
              >
                <Plus className="h-4 w-4" />
                Add Step
              </Button>
            </div>
          )}

          {block.kind === "table" && <TableEditor block={block} onChange={(b) => updateBlock(i, b)} />}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...blocks, emptyBlock("text")])}>
        <Plus className="h-4 w-4" />
        Add Block
      </Button>
    </div>
  );
}
