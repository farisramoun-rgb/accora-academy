"use client";

import { useEffect, useState } from "react";
import { GraduationCap, Globe } from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentOption {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
}

/** Certification sub-agent picker. `certificationId` decides which agent's curriculum the tutor
 *  is loaded with; null = the general agent (no certification grounding). */
export function AgentPicker({
  value,
  onChange,
  disabled,
  compact,
}: {
  value?: string | null;
  onChange: (certificationId: string | null) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const [agents, setAgents] = useState<AgentOption[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/ai/agents")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.data) setAgents(data.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (agents.length === 0) return null;

  return (
    <div className={cn("w-full", compact ? "" : "space-y-1.5")}>
      {!compact && (
        <p className="text-xs font-medium text-muted-foreground">Tutor agent</p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {!compact && (
          <AgentChip
            active={!value}
            disabled={disabled}
            icon={<Globe className="h-3.5 w-3.5" aria-hidden="true" />}
            label="General"
            onSelect={() => onChange(null)}
          />
        )}
        {agents.map((agent) => (
          <AgentChip
            key={agent.id}
            active={value === agent.id}
            disabled={disabled}
            icon={<GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />}
            label={agent.name}
            onSelect={() => onChange(agent.id)}
          />
        ))}
      </div>
      {!compact && (
        <p className="text-[11px] text-muted-foreground">
          {value
            ? `Grounded in the academy's ${agents.find((a) => a.id === value)?.name ?? ""} curriculum; searches the web when a question goes beyond it.`
            : "General tutoring agent — pick a certification to load your course content."}
        </p>
      )}
    </div>
  );
}

function AgentChip({
  active,
  disabled,
  icon,
  label,
  onSelect,
}: {
  active: boolean;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {icon}
      {label}
    </button>
  );
}
