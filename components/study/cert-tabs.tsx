"use client";

import { Plus, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export interface CertTabItem {
  id: string;
  slug: string;
  name: string;
}

interface CertTabsProps {
  certifications: CertTabItem[];
  allCertifications: CertTabItem[];
  selectedSlug: string;
  /** Which certs actually render as tabs is entirely fixed by entitlement grants for every
   * plan except Unlimited (see app/api/study/overview/route.ts) — Free/Starter/Pro/Elite users
   * simply see whatever certifications they're entitled to, full stop. The "track a
   * certification" picker only has any real effect for Unlimited (which is entitled to
   * everything and uses tracking to choose a personal subset to show as tabs), so it's only
   * rendered for that plan — showing it to everyone else was a real bug: the control did
   * nothing visible when used, because the tracked list it wrote to was silently ignored by
   * the endpoint that decides which tabs to render for those plans. */
  plan?: string;
  onSelect: (slug: string) => void;
  onToggleTracked: (certificationId: string, tracked: boolean) => void;
}

export function CertTabs({
  certifications,
  allCertifications,
  selectedSlug,
  plan,
  onSelect,
  onToggleTracked,
}: CertTabsProps) {
  const trackedIds = new Set(certifications.map((c) => c.id));
  const canCustomizeTracking = plan === "UNLIMITED";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {certifications.map((cert) => (
        <div
          key={cert.slug}
          className={cn(
            "group flex items-center gap-1 rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
            cert.slug === selectedSlug
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <button onClick={() => onSelect(cert.slug)}>{cert.name}</button>
          {canCustomizeTracking && certifications.length > 1 && (
            <button
              onClick={() => onToggleTracked(cert.id, false)}
              className="-mr-2 rounded-full p-0.5 opacity-0 transition-opacity group-hover:opacity-70 hover:!opacity-100"
              title={`Stop tracking ${cert.name}`}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ))}

      {canCustomizeTracking && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon-sm" title="Add certification">
              <Plus className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Track a certification</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {allCertifications.map((cert) => {
              const tracked = trackedIds.has(cert.id);
              return (
                <DropdownMenuItem key={cert.id} onClick={() => onToggleTracked(cert.id, !tracked)}>
                  <span className="flex w-4 items-center justify-center">
                    {tracked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  {cert.name}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
