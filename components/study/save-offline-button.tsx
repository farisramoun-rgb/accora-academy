"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Download, CloudCheck } from "lucide-react";

interface SaveOfflineButtonProps {
  chapterSlug: string;
  topicSlugs: string[];
}

export function SaveOfflineButton({ chapterSlug, topicSlugs }: SaveOfflineButtonProps) {
  const [canUseOffline, setCanUseOffline] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/entitlements")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCanUseOffline(!!data?.data?.offlineAccess))
      .catch(() => {});

    if (typeof window !== "undefined") {
      setSaved(localStorage.getItem(`offline-chapter-${chapterSlug}`) === "true");
    }
  }, [chapterSlug]);

  async function handleSave() {
    if (!("serviceWorker" in navigator)) {
      toast.error("Offline access isn't supported in this browser.");
      return;
    }
    setSaving(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const urls = [
        `/api/study/chapter/${chapterSlug}`,
        `/study/${chapterSlug}`,
        ...topicSlugs.flatMap((slug) => [
          `/api/study/topic/${chapterSlug}/${slug}`,
          `/study/${chapterSlug}/${slug}`,
        ]),
      ];

      await new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        const timeout = setTimeout(resolve, 15000);
        navigator.serviceWorker.addEventListener("message", function handler(event) {
          if (event.data?.type === "CACHE_URLS_DONE") {
            clearTimeout(timeout);
            navigator.serviceWorker.removeEventListener("message", handler);
            resolve();
          }
        });
        registration.active?.postMessage({ type: "CACHE_URLS", urls }, [channel.port2]);
      });

      localStorage.setItem(`offline-chapter-${chapterSlug}`, "true");
      setSaved(true);
      toast.success("Chapter saved for offline access.");
    } catch {
      toast.error("Couldn't save this chapter for offline access.");
    } finally {
      setSaving(false);
    }
  }

  if (!canUseOffline) return null;

  return (
    <Button variant={saved ? "secondary" : "outline"} size="sm" onClick={handleSave} disabled={saving}>
      {saved ? <CloudCheck className="h-4 w-4" /> : <Download className="h-4 w-4" />}
      {saving ? "Saving..." : saved ? "Available Offline" : "Save for Offline"}
    </Button>
  );
}
