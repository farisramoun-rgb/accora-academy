"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Flag } from "lucide-react";
import { cn } from "@/lib/utils";

interface FlagQuestionButtonProps {
  questionId: string;
}

export function FlagQuestionButton({ questionId }: FlagQuestionButtonProps) {
  const [canFlag, setCanFlag] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/entitlements")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCanFlag(!!data?.data?.problemReview))
      .catch(() => {});
  }, []);

  async function toggle() {
    setSaving(true);
    try {
      if (flagged) {
        await fetch("/api/questions/flag", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId }),
        });
        setFlagged(false);
        toast.success("Removed from flagged questions.");
      } else {
        const res = await fetch("/api/questions/flag", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId }),
        });
        if (res.ok) {
          setFlagged(true);
          toast.success("Flagged for review.");
        }
      }
    } finally {
      setSaving(false);
    }
  }

  if (!canFlag) return null;

  return (
    <Button variant="ghost" size="icon-sm" onClick={toggle} disabled={saving} title={flagged ? "Unflag" : "Flag for review"}>
      <Flag className={cn("h-4 w-4", flagged && "fill-amber-500 text-amber-500")} />
    </Button>
  );
}
