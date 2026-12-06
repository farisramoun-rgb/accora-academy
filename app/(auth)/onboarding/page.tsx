"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/shared/loading";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface CertOption {
  id: string;
  name: string;
  slug: string;
  books: { id: string; title: string }[];
}

export default function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSlug = searchParams.get("cert");
  const [certifications, setCertifications] = useState<CertOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCertId, setSelectedCertId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(1);

  useEffect(() => {
    // Load once on mount; state is only set after the awaited fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetch("/api/entitlements")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const certs: CertOption[] = json?.data?.certifications ?? [];
        setCertifications(certs);
        const matched = requestedSlug && certs.find((c) => c.slug === requestedSlug);
        if (matched) setSelectedCertId(matched.id);
      })
      .finally(() => setLoading(false));
  }, [requestedSlug]);

  const handleComplete = async () => {
    const cert = certifications.find((c) => c.id === selectedCertId);
    if (!cert || cert.books.length === 0) {
      router.push("/home");
      return;
    }
    setSaving(true);
    try {
      // New signups default to the Free plan (1 section, first 5 topics) — grant the first
      // book in the chosen certification, same as the real Settings > Billing picker does.
      await fetch("/api/entitlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selections: [{ certificationId: cert.id, bookId: cert.books[0].id }] }),
      });
    } catch {
    } finally {
      setSaving(false);
      router.push("/home");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle>Welcome to Accora Academy!</CardTitle>
          <CardDescription>
            Let&apos;s set up your profile. Step {step} of 2.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {loading ? (
            <Loading className="min-h-[120px]" />
          ) : (
            <>
              {step === 1 && (
                <>
                  <p className="text-center text-muted-foreground">
                    Which certification are you preparing for?
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {certifications.map((cert) => (
                      <button
                        key={cert.id}
                        onClick={() => setSelectedCertId(cert.id)}
                        className={cn(
                          "flex items-center gap-3 rounded-lg border p-4 text-left transition-all",
                          selectedCertId === cert.id ? "border-primary bg-primary/5" : "hover:bg-muted"
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                            selectedCertId === cert.id
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground"
                          )}
                        >
                          {selectedCertId === cert.id && <Check className="h-3 w-3" />}
                        </div>
                        <p className="font-medium">{cert.name}</p>
                      </button>
                    ))}
                  </div>
                  <Button className="w-full" onClick={() => setStep(2)} disabled={!selectedCertId}>
                    Continue
                  </Button>
                </>
              )}

              {step === 2 && (
                <>
                  <p className="text-center text-muted-foreground">
                    You&apos;re all set! We&apos;ll get you started with{" "}
                    {certifications.find((c) => c.id === selectedCertId)?.name}.
                  </p>
                  <div className="rounded-lg bg-muted p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      You can always change your certification later in Settings.
                    </p>
                  </div>
                  <Button className="w-full" onClick={handleComplete} disabled={saving}>
                    {saving ? "Saving..." : "Start Learning"}
                  </Button>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
