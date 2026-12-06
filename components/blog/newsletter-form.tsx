"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { subscribeToNewsletterAction } from "@/actions/newsletter";

/** Inline success/error states per the spec — no toasts. */
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("loading");
    const result = await subscribeToNewsletterAction(email);
    if (result.error) {
      setError(result.error);
      setStatus("idle");
      return;
    }
    setStatus("success");
  }

  if (status === "success") {
    return (
      <div className="flex items-center justify-center gap-2 text-sm font-medium">
        <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
        You&apos;re subscribed. Check your inbox for a confirmation.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-md">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Email address"
          className="bg-background"
        />
        <Button type="submit" disabled={status === "loading"} className="shrink-0">
          {status === "loading" ? "Subscribing…" : "Subscribe"}
        </Button>
      </div>
      <p role="alert" aria-live="polite" className="mt-2 text-sm text-destructive empty:hidden">
        {error}
      </p>
    </form>
  );
}
