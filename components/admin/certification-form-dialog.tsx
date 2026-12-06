"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface EditableCertification {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  studyHours: number | null;
  difficulty: string | null;
  passRate: number | null;
  eligibility: string | null;
  examSections: string[];
}

export interface CertificationFormData {
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  studyHours: number | null;
  difficulty: string | null;
  passRate: number | null;
  eligibility: string | null;
  examSections: string[];
}

interface CertificationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: EditableCertification | null;
  onSubmit: (data: CertificationFormData) => Promise<void>;
}

const DIFFICULTIES = ["Medium", "Hard", "Very Hard"];

export function CertificationFormDialog({ open, onOpenChange, initial, onSubmit }: CertificationFormDialogProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "");
  const [color, setColor] = useState(initial?.color ?? "#6366f1");
  const [studyHours, setStudyHours] = useState(initial?.studyHours?.toString() ?? "");
  const [difficulty, setDifficulty] = useState(initial?.difficulty ?? "");
  const [passRate, setPassRate] = useState(initial?.passRate?.toString() ?? "");
  const [eligibility, setEligibility] = useState(initial?.eligibility ?? "");
  const [examSections, setExamSections] = useState(initial?.examSections.join(", ") ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    if (!name.trim()) return;
    setSaving(true);
    await onSubmit({
      name: name.trim(),
      description: description || null,
      icon: icon || null,
      color: color || null,
      studyHours: studyHours.trim() ? Number(studyHours) : null,
      difficulty: difficulty || null,
      passRate: passRate.trim() ? Number(passRate) : null,
      eligibility: eligibility || null,
      examSections: examSections
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit Certification" : "Add Certification"}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CPA" />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Icon (lucide name)</Label>
              <Input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="Award" />
            </div>
            <div className="space-y-1.5">
              <Label>Color</Label>
              <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 p-1" />
            </div>
          </div>

          <div className="border-t pt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Shown on the public certifications page &mdash; keep these current, they&apos;re real published figures.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Study hours (approx.)</Label>
                <Input type="number" min={0} value={studyHours} onChange={(e) => setStudyHours(e.target.value)} placeholder="400" />
              </div>
              <div className="space-y-1.5">
                <Label>Pass rate % (approx.)</Label>
                <Input type="number" min={0} max={100} value={passRate} onChange={(e) => setPassRate(e.target.value)} placeholder="50" />
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <Label>Difficulty</Label>
              <Select value={difficulty} onValueChange={(v) => v && setDifficulty(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {DIFFICULTIES.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="mt-3 space-y-1.5">
              <Label>Eligibility</Label>
              <Textarea
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
                rows={2}
                placeholder="Bachelor's degree + 150 credit hours"
              />
            </div>
            <div className="mt-3 space-y-1.5">
              <Label>Exam sections (comma-separated)</Label>
              <Input
                value={examSections}
                onChange={(e) => setExamSections(e.target.value)}
                placeholder="AUD, FAR, REG, + Discipline"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={saving || !name.trim()}>
            {saving ? "Saving..." : initial ? "Save Changes" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
