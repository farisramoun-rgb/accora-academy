"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Sparkles } from "lucide-react";
import type { AIExplanation } from "@/types/ai";

export function ExplainPanel() {
  const [concept, setConcept] = useState("");
  const [result, setResult] = useState<AIExplanation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!concept.trim() || loading) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ concept: concept.trim() }),
      });
      if (!res.ok) throw new Error();
      const { data } = await res.json();
      setResult(data);
    } catch {
      setError("Couldn't generate an explanation. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col p-4">
      <div className="flex gap-2">
        <Input
          placeholder="Enter a concept, e.g. 'deferred tax liabilities'"
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        <Button onClick={handleSubmit} disabled={loading || !concept.trim()}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Explain
        </Button>
      </div>

      <div className="mt-4 flex-1 overflow-y-auto">
        {error && <p className="text-sm text-destructive">{error}</p>}

        {!result && !loading && !error && (
          <p className="text-sm text-muted-foreground">
            Enter any accounting concept above and get a definition, key principles, examples, common
            mistakes, and exam tips.
          </p>
        )}

        {result && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-4">
                <h3 className="font-semibold">{result.concept}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{result.definition}</p>
              </CardContent>
            </Card>

            {result.principles?.length > 0 && (
              <div>
                <p className="mb-1 text-sm font-semibold">Key Principles</p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {result.principles.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.examples?.length > 0 && (
              <div>
                <p className="mb-1 text-sm font-semibold">Examples</p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {result.examples.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.commonMistakes?.length > 0 && (
              <div>
                <p className="mb-1 text-sm font-semibold text-orange-600">Common Mistakes</p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {result.commonMistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.examTips?.length > 0 && (
              <div>
                <p className="mb-1 text-sm font-semibold text-primary">Exam Tips</p>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {result.examTips.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
