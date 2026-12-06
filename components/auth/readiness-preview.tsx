"use client";

import { useEffect, useRef } from "react";
import { animate, cubicBezier } from "animejs";
import { useReducedMotion } from "framer-motion";
import { Flame, Target, BookOpen, Percent } from "lucide-react";

const EASE = cubicBezier(0.16, 1, 0.3, 1);
const READINESS_PERCENT = 78;
const RING_SIZE = 140;
const STROKE_WIDTH = 10;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const STATS: { icon: typeof Flame; label: string; value: number; of?: number; suffix?: string }[] = [
  { icon: Flame, label: "Streak", value: 12, suffix: "d" },
  { icon: Target, label: "Daily Goal", value: 80, suffix: "%" },
  { icon: BookOpen, label: "Topics", value: 84, of: 120 },
  { icon: Percent, label: "Accuracy", value: 81, suffix: "%" },
];

function statPercent(s: (typeof STATS)[number]) {
  if (s.of) return (s.value / s.of) * 100;
  return s.value;
}

/**
 * Real, illustrative readiness preview for the auth hero — same "realistic numbers, not the
 * account's actual empty-demo state" convention already used by the marketing showcase panels
 * (ADR 0001: never a claim about any specific or aggregate real user). Built to match the glass
 * card language already used elsewhere in AuthHero, animated with anime.js (ring fill + count-up
 * + stat bars), and fully inert when the viewer prefers reduced motion.
 */
export function ReadinessPreview() {
  const reduced = useReducedMotion();
  const ringRef = useRef<SVGCircleElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;

    const targetOffset = CIRCUMFERENCE * (1 - READINESS_PERCENT / 100);

    if (reduced) {
      if (ringRef.current) ringRef.current.style.strokeDashoffset = String(targetOffset);
      if (numberRef.current) numberRef.current.textContent = `${READINESS_PERCENT}%`;
      barRefs.current.forEach((el, i) => {
        if (el) el.style.width = `${statPercent(STATS[i])}%`;
      });
      return;
    }

    if (ringRef.current) {
      ringRef.current.style.strokeDashoffset = String(CIRCUMFERENCE);
      animate(ringRef.current, {
        strokeDashoffset: [CIRCUMFERENCE, targetOffset],
        duration: 1400,
        ease: EASE,
      });
    }

    const counter = { value: 0 };
    animate(counter, {
      value: READINESS_PERCENT,
      duration: 1400,
      ease: EASE,
      onUpdate: () => {
        if (numberRef.current) numberRef.current.textContent = `${Math.round(counter.value)}%`;
      },
    });

    barRefs.current.forEach((el, i) => {
      if (!el) return;
      animate(el, {
        width: ["0%", `${statPercent(STATS[i])}%`],
        duration: 900,
        delay: 400 + i * 120,
        ease: EASE,
      });
    });
  }, [reduced]);

  return (
    <div className="rounded-3xl border border-white/10 bg-white/10 p-6 backdrop-blur-xl sm:p-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-white/80">Your exam readiness</p>
          <p className="text-xs text-white/50">FAR section</p>
        </div>
        <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-medium text-emerald-300">
          On track
        </span>
      </div>

      <div className="mt-6 flex justify-center">
        <div className="relative" style={{ width: RING_SIZE, height: RING_SIZE }}>
          <svg width={RING_SIZE} height={RING_SIZE} className="-rotate-90" aria-hidden="true">
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE_WIDTH}
              className="stroke-white/15"
            />
            <circle
              ref={ringRef}
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE}
              className="stroke-white"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span ref={numberRef} className="text-4xl font-bold text-white">
              {reduced ? `${READINESS_PERCENT}%` : "0%"}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        {STATS.map((s, i) => (
          <div key={s.label} className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center gap-1.5 text-white/70">
              <s.icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-[11px]">{s.label}</span>
            </div>
            <p className="mt-1 text-lg font-bold text-white">
              {s.of ? `${s.value}/${s.of}` : `${s.value}${s.suffix ?? ""}`}
            </p>
            <div className="mt-1.5 h-1 w-full rounded-full bg-white/10">
              <div
                ref={(el) => {
                  barRefs.current[i] = el;
                }}
                className="h-1 rounded-full bg-white"
                style={{ width: reduced ? `${statPercent(s)}%` : 0 }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 text-center text-xs text-white/60">24 days to target date</p>
    </div>
  );
}
