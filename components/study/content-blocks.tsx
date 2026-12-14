import type { ReactNode } from "react";
import type { ContentBlock, TextItem } from "@/types/topic-content";
import { blockItemText } from "@/types/topic-content";
import { cn } from "@/lib/utils";

/**
 * Renders imported study content, which is stored as plain text with paragraph breaks
 * (no markdown). This turns that text into properly formatted reading units: short
 * title lines become headings, "Label: ..." lead-ins are bolded, intro lines ending in
 * a colon followed by short items become bullet lists, and arrow chains become flow
 * strips. Used by the concept, framework, worked-example, exam-strategy, and scenario
 * sections so every topic reads the same way.
 */

const INLINE_RE = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  INLINE_RE.lastIndex = 0;
  while ((m = INLINE_RE.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      nodes.push(<strong key={`${keyPrefix}-b${i++}`} className="font-semibold text-foreground">{m[1]}</strong>);
    } else {
      nodes.push(<em key={`${keyPrefix}-i${i++}`}>{m[2]}</em>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function leadSplit(text: string): [string | null, string] {
  const m = text.match(/^([^:]{2,70}):\s+/);
  if (!m) return [null, text];
  const label = m[1];
  if (/[.!?]/.test(label) || label.split(/\s+/).length > 10) return [null, text];
  if (/^\d+([.,]\d+)*$/.test(label.trim())) return [null, text];
  return [`${label}:`, text.slice(m[0].length)];
}

function hasLead(text: string): boolean {
  return leadSplit(text)[0] !== null;
}

function renderLead(text: string, keyPrefix: string): ReactNode {
  const [label, rest] = leadSplit(text);
  if (!label) return renderInline(text, keyPrefix);
  return (
    <>
      <strong className="font-semibold text-foreground">{label}</strong> {renderInline(rest, keyPrefix)}
    </>
  );
}

function sentenceCount(p: string): number {
  return (p.match(/[.!?](\s+[A-Z(]|$)/g) ?? []).length;
}

function isFlowLine(p: string): boolean {
  return p.length <= 340 && (p.match(/→/g) ?? []).length >= 3;
}

function isHeadingPara(p: string): boolean {
  if (p.length > 88 || p.split(/\s+/).length > 12) return false;
  if (/[,;:]$/.test(p) || /[.!?]$/.test(p)) return false;
  if (p.includes("://")) return false;
  return /^[A-Z0-9]/.test(p);
}

function isListLike(p: string, afterIntro: boolean): boolean {
  if (p.length > 300) return false;
  if (/[,;:]$/.test(p)) return true;
  if (afterIntro) return sentenceCount(p) <= 1 || hasLead(p);
  return p.length <= 170 && sentenceCount(p) <= 1;
}

interface RichTextProps {
  text: string;
  size?: "sm" | "base";
  className?: string;
  /** Single-paragraph rendering (table cells): no heading/list detection. */
  inline?: boolean;
}

export function RichText({ text, size = "sm", className, inline = false }: RichTextProps) {
  if (inline) {
    return <span>{renderLead(text.replace(/\s*\n\s*/g, " "), "in")}</span>;
  }

  const paras = text.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  const nodes: ReactNode[] = [];
  let i = 0;
  let k = 0;

  const renderList = (items: string[]) => (
    <ul key={`ul-${k++}`} className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
      {items.map((item, j) => (
        <li key={j}>{renderLead(item, `li-${k}-${j}`)}</li>
      ))}
    </ul>
  );

  while (i < paras.length) {
    const p = paras[i];

    if (isFlowLine(p)) {
      nodes.push(
        <div key={`flow-${k++}`} className="rounded-lg bg-teal-50 px-4 py-3 text-center font-semibold text-teal-800 dark:bg-teal-950/30 dark:text-teal-300">
          {p}
        </div>,
      );
      i++;
      continue;
    }

    if (isHeadingPara(p)) {
      nodes.push(
        <h4 key={`h-${k++}`} className="pt-1 text-sm font-semibold text-foreground">
          {renderInline(p, `h-${k}`)}
        </h4>,
      );
      i++;
      continue;
    }

    if (/[:：]$/.test(p)) {
      nodes.push(<p key={`p-${k++}`}>{renderLead(p, `p-${k}`)}</p>);
      i++;
      const items: string[] = [];
      while (
        i < paras.length &&
        items.length < 14 &&
        !isFlowLine(paras[i]) &&
        !isHeadingPara(paras[i]) &&
        isListLike(paras[i], true)
      ) {
        items.push(paras[i]);
        i++;
      }
      if (items.length > 0) nodes.push(renderList(items));
      continue;
    }

    if (isListLike(p, false)) {
      const items = [p];
      let j = i + 1;
      while (
        j < paras.length &&
        items.length < 14 &&
        !isFlowLine(paras[j]) &&
        !isHeadingPara(paras[j]) &&
        isListLike(paras[j], false)
      ) {
        items.push(paras[j]);
        j++;
      }
      if (items.length >= 2) {
        nodes.push(renderList(items));
        i = j;
        continue;
      }
    }

    nodes.push(<p key={`p-${k++}`}>{renderLead(p, `p-${k}`)}</p>);
    i++;
  }

  return (
    <div className={cn("space-y-3", size === "base" ? "text-base leading-8" : "text-sm leading-7", className)}>
      {nodes}
    </div>
  );
}

export function BulletList({ items, className }: { items: TextItem[]; className?: string }) {
  return (
    <ul className={cn("space-y-1.5 pl-5 text-sm marker:text-primary", className)}>
      {items.map((item, i) => {
        const level = typeof item === "string" ? 0 : Math.max(0, item.level ?? 0);
        const marker = level === 0 ? "list-disc" : level === 1 ? "list-[circle]" : "list-[square]";
        return (
          <li
            key={i}
            className={cn(marker, "pl-1.5 leading-6")}
            style={level > 0 ? { marginLeft: `${level * 1.25}rem` } : undefined}
          >
            {renderLead(blockItemText(item), `bl-${i}`)}
          </li>
        );
      })}
    </ul>
  );
}

function BlockTable({ block }: { block: ContentBlock }) {
  const rows = block.rows ?? [];
  const columns = block.columns ?? [];
  const colCount = Math.max(columns.length, ...rows.map((r) => r.length), 1);
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse text-sm">
        {columns.length > 0 && (
          <thead>
            <tr className="bg-muted/70">
              {columns.map((c, i) => (
                <th key={i} scope="col" className="border-b px-3 py-2 text-left font-semibold text-foreground">
                  {c}
                </th>
              ))}
              {Array.from({ length: Math.max(0, colCount - columns.length) }).map((_, i) => (
                <th key={`x${i}`} className="border-b px-3 py-2" />
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className={r % 2 === 1 ? "bg-muted/30" : undefined}>
              {row.map((cellText, c) => (
                <td key={c} className="border-b px-3 py-2 align-top last:border-b-0">
                  <span className={c === 0 && cellText.length <= 70 ? "font-medium text-foreground" : undefined}>
                    <RichText text={cellText} inline />
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BlockView({ block }: { block: ContentBlock }) {
  const title = block.title ? <h4 className="mb-2 text-sm font-semibold text-foreground">{block.title}</h4> : null;

  switch (block.kind) {
    case "bulletList":
      return (
        <div>
          {title}
          <BulletList items={block.items ?? []} />
        </div>
      );
    case "steps":
      return (
        <div>
          {title}
          <ol className="space-y-2">
            {(block.steps ?? []).map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <p className="text-sm">{renderLead(blockItemText(step as TextItem), `st-${i}`)}</p>
              </li>
            ))}
          </ol>
        </div>
      );
    case "table":
      return (
        <div>
          {title}
          <BlockTable block={block} />
        </div>
      );
    case "text":
    case "notes":
    default:
      return (
        <div>
          {title}
          {block.text && <RichText text={block.text} />}
        </div>
      );
  }
}

export function ContentBlocks({ blocks, className }: { blocks: ContentBlock[]; className?: string }) {
  return (
    <div className={cn("space-y-5", className)}>
      {blocks.map((block) => (
        <BlockView key={block.id} block={block} />
      ))}
    </div>
  );
}
