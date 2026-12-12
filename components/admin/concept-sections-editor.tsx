"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronUp, Plus, Trash2, Languages } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConceptPart, ConceptSection } from "@/types/topic-content";

const PART_KIND_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "definition", label: "Definition" },
  { value: "plainLanguage", label: "Plain Language" },
  { value: "body", label: "Body" },
  { value: "example", label: "Example" },
  { value: "examInsight", label: "Exam Insight" },
  { value: "analogy", label: "Analogy" },
  { value: "rule", label: "Key Rule" },
  { value: "memoryAid", label: "Memory Aid" },
];

interface ConceptSectionsEditorProps {
  sections: ConceptSection[];
  onChange: (sections: ConceptSection[]) => void;
}

function emptySection(): ConceptSection {
  return { id: `concept-${Date.now()}` };
}

export function ConceptSectionsEditor({ sections, onChange }: ConceptSectionsEditorProps) {
  // Collapsed-by-id set — new/loaded sections default to expanded (not in this set).
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [arabicOpen, setArabicOpen] = useState<Set<string>>(new Set());

  function toggleCollapsed(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleArabic(id: string) {
    setArabicOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addSection() {
    onChange([...sections, emptySection()]);
  }
  function updateSection(id: string, patch: Partial<ConceptSection>) {
    onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }
  function removeSection(id: string) {
    onChange(sections.filter((s) => s.id !== id));
  }

  return (
    <div className="space-y-3">
      {sections.map((section, index) => {
        const isCollapsed = collapsed.has(section.id);
        const isArabicOpen = arabicOpen.has(section.id);
        return (
          <div key={section.id} className="rounded-lg border">
            <Collapsible open={!isCollapsed} onOpenChange={() => toggleCollapsed(section.id)}>
              <div className="flex items-center gap-2 p-3">
                <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left text-sm font-medium">
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", !isCollapsed && "rotate-180")} />
                  {sections.length > 1 ? `Concept ${index + 1}` : "Concept"}
                  {section.title && <span className="font-normal text-muted-foreground">— {section.title}</span>}
                </CollapsibleTrigger>
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => removeSection(section.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <CollapsibleContent className="space-y-3 border-t p-3">
                <div className="space-y-1.5">
                  <Label>Section Title</Label>
                  <Input
                    value={section.title ?? ""}
                    onChange={(e) => updateSection(section.id, { title: e.target.value })}
                    placeholder="Only needed if this topic covers more than one concept"
                  />
                </div>
                <div className="space-y-2 rounded-lg border border-dashed p-3">
                  <Label>Document Parts (in order)</Label>
                  <p className="text-xs text-muted-foreground">
                    The ordered Definition / Body / Example / Exam Insight parts of this section, as in the document.
                    When parts are present they are what students see; the legacy fields below are ignored.
                  </p>
                  {(section.parts ?? []).map((part, pi) => (
                    <div key={part.id} className="space-y-1.5 rounded-md border p-2.5">
                      <div className="flex items-center gap-2">
                        <Select
                          value={part.kind}
                          onValueChange={(v) =>
                            updateSection(section.id, {
                              parts: (section.parts ?? []).map((p, j) => (j === pi ? { ...p, kind: v ?? p.kind } : p)),
                            })
                          }
                        >
                          <SelectTrigger className="w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PART_KIND_OPTIONS.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="ml-auto flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={pi === 0}
                            onClick={() => {
                              const parts = [...(section.parts ?? [])];
                              [parts[pi - 1], parts[pi]] = [parts[pi], parts[pi - 1]];
                              updateSection(section.id, { parts });
                            }}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={pi === (section.parts?.length ?? 0) - 1}
                            onClick={() => {
                              const parts = [...(section.parts ?? [])];
                              [parts[pi + 1], parts[pi]] = [parts[pi], parts[pi + 1]];
                              updateSection(section.id, { parts });
                            }}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() =>
                              updateSection(section.id, { parts: (section.parts ?? []).filter((_, j) => j !== pi) })
                            }
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </span>
                      </div>
                      <Textarea
                        rows={3}
                        value={part.text}
                        onChange={(e) =>
                          updateSection(section.id, {
                            parts: (section.parts ?? []).map((p, j) => (j === pi ? { ...p, text: e.target.value } : p)),
                          })
                        }
                        placeholder="Part text — blank lines separate paragraphs."
                      />
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const part: ConceptPart = { id: `part-${Date.now()}`, kind: "body", text: "" };
                      updateSection(section.id, { parts: [...(section.parts ?? []), part] });
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Part
                  </Button>
                </div>
                <div className="space-y-1.5">
                  <Label>Definition</Label>
                  <Textarea
                    value={section.definition ?? ""}
                    onChange={(e) => updateSection(section.id, { definition: e.target.value })}
                    placeholder="The formal/textbook definition..."
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Plain Language</Label>
                  <Textarea
                    value={section.plainLanguage ?? ""}
                    onChange={(e) => updateSection(section.id, { plainLanguage: e.target.value })}
                    placeholder="The same idea, translated into everyday language..."
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Real-World Analogy</Label>
                  <Textarea
                    value={section.analogy ?? ""}
                    onChange={(e) => updateSection(section.id, { analogy: e.target.value })}
                    placeholder="An everyday comparison that makes the concept click..."
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Body</Label>
                  <MarkdownEditor
                    value={section.body ?? ""}
                    onChange={(v) => updateSection(section.id, { body: v })}
                    rows={6}
                    placeholder="Supports markdown: ## headings, **bold**, - bullets, ![alt](url) images"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Exam Insight</Label>
                  <Textarea
                    value={section.examInsight ?? ""}
                    onChange={(e) => updateSection(section.id, { examInsight: e.target.value })}
                    placeholder="Exactly how the exam tests this concept..."
                    rows={2}
                  />
                </div>

                <Collapsible open={isArabicOpen} onOpenChange={() => toggleArabic(section.id)} className="rounded-lg border p-3">
                  <CollapsibleTrigger className="flex w-full items-center justify-between text-sm font-medium">
                    <span className="flex items-center gap-2">
                      <Languages className="h-4 w-4" />
                      Arabic Translation
                    </span>
                    <ChevronDown className={cn("h-4 w-4 transition-transform", isArabicOpen && "rotate-180")} />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-3 space-y-3">
                    <div className="space-y-1.5">
                      <Label>Section Title (Arabic)</Label>
                      <Input dir="rtl" value={section.titleAr ?? ""} onChange={(e) => updateSection(section.id, { titleAr: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Definition (Arabic)</Label>
                      <Textarea dir="rtl" value={section.definitionAr ?? ""} onChange={(e) => updateSection(section.id, { definitionAr: e.target.value })} rows={2} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Plain Language (Arabic)</Label>
                      <Textarea dir="rtl" value={section.plainLanguageAr ?? ""} onChange={(e) => updateSection(section.id, { plainLanguageAr: e.target.value })} rows={2} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Real-World Analogy (Arabic)</Label>
                      <Textarea dir="rtl" value={section.analogyAr ?? ""} onChange={(e) => updateSection(section.id, { analogyAr: e.target.value })} rows={2} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Body (Arabic)</Label>
                      <Textarea dir="rtl" value={section.bodyAr ?? ""} onChange={(e) => updateSection(section.id, { bodyAr: e.target.value })} rows={6} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Exam Insight (Arabic)</Label>
                      <Textarea dir="rtl" value={section.examInsightAr ?? ""} onChange={(e) => updateSection(section.id, { examInsightAr: e.target.value })} rows={2} />
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </CollapsibleContent>
            </Collapsible>
          </div>
        );
      })}

      <Button type="button" variant="outline" size="sm" onClick={addSection}>
        <Plus className="h-4 w-4" />
        Add Concept Section
      </Button>
    </div>
  );
}
