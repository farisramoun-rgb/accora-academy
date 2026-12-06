"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, Pause, RotateCcw } from "lucide-react";

interface AIVideoProps {
  title?: string;
  script?: string;
  isGenerating?: boolean;
  onGenerate?: () => void;
}

export function AIVideo({ title, script, isGenerating, onGenerate }: AIVideoProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title || "AI Video Explanation"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="aspect-video rounded-lg bg-muted flex items-center justify-center">
          {isGenerating ? (
            <div className="text-center" aria-live="polite">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto motion-reduce:animate-none" />
              <p className="mt-2 text-sm text-muted-foreground">
                Generating video…
              </p>
            </div>
          ) : script ? (
            <div className="p-4 text-sm text-muted-foreground text-center">
              Video preview would appear here
            </div>
          ) : (
            <div className="text-center">
              <Play className="h-12 w-12 text-muted-foreground mx-auto" aria-hidden="true" />
              <p className="mt-2 text-sm text-muted-foreground">
                No video generated yet
              </p>
            </div>
          )}
        </div>

        {onGenerate && (
          <Button
            onClick={onGenerate}
            disabled={isGenerating}
            className="w-full"
          >
            {isGenerating ? "Generating…" : "Generate Video"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
