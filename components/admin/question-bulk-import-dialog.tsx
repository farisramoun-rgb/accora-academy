"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Upload } from "lucide-react";

interface QuestionBulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

const SAMPLE_CSV = `topicSlug,difficulty,question,option1,option2,option3,option4,correctAnswer,explanation
revenue-recognition,MEDIUM,"Under ASC 606, revenue is recognized when:","Cash is received","Contract is signed","Control transfers to the customer","Invoice is issued","Control transfers to the customer","ASC 606 recognizes revenue upon transfer of control."`;

export function QuestionBulkImportDialog({ open, onOpenChange, onImported }: QuestionBulkImportDialogProps) {
  const [csv, setCsv] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ created: number; failed: number; errors: { row: number; message: string }[] } | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsv(await file.text());
    e.target.value = "";
  }

  async function handleImport() {
    if (!csv.trim()) return;
    setImporting(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/questions/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      setResult(data);
      if (data.created > 0) onImported();
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            Bulk Import Questions (CSV)
          </DialogTitle>
          <DialogDescription>
            MCQ only. Expected columns: topicSlug, difficulty, question, option1-4, correctAnswer, explanation.
            correctAnswer must exactly match one of the options.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <input type="file" accept=".csv,text/csv" onChange={handleFile} className="text-sm" />
          <Textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={8}
            placeholder={SAMPLE_CSV}
            className="font-mono text-xs"
          />

          {result && (
            <div className="rounded-lg border p-3 text-sm">
              <p>
                <span className="font-medium text-emerald-600">{result.created} created</span>
                {result.failed > 0 && <span className="text-destructive"> · {result.failed} failed</span>}
              </p>
              {result.errors.length > 0 && (
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                  {result.errors.map((e, i) => (
                    <li key={i}>
                      Row {e.row}: {e.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button onClick={handleImport} disabled={importing || !csv.trim()}>
            {importing ? "Importing..." : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
