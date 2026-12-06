"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Loader2 } from "lucide-react";

interface UploadQuestionProps {
  onSubmit: (content: string) => void;
  isLoading?: boolean;
}

export function UploadQuestion({ onSubmit, isLoading }: UploadQuestionProps) {
  const [content, setContent] = useState("");

  const handleSubmit = () => {
    if (content.trim()) {
      onSubmit(content.trim());
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upload a Question</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <label htmlFor="upload-question" className="sr-only">
          Question or topic
        </label>
        <Textarea
          id="upload-question"
          placeholder="Paste a question or topic you'd like help with…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="min-h-[100px]"
        />
        <Button
          onClick={handleSubmit}
          disabled={!content.trim() || isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Processing…
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
              Get Explanation
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
