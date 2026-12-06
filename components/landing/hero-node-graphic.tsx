"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { animate, cubicBezier } from "animejs";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Bot, BarChart3, FileText, BookOpen } from "lucide-react";
import { useThemeToggle } from "@/hooks/use-theme";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { AITutorScreen } from "@/components/landing/showcase/ai-tutor-screen";
import { ProgressPanel } from "@/components/landing/showcase/progress-panel";
import { ExamScreen } from "@/components/landing/showcase/exam-screen";
import { StudyPanel } from "@/components/landing/showcase/study-panel";

const EASE_IN = cubicBezier(0.16, 1, 0.3, 1);
const EASE_OUT = cubicBezier(0.4, 0, 1, 1);

const NODES: {
  key: string;
  label: string;
  icon: typeof Bot;
  pos: string;
  Panel: ComponentType;
}[] = [
  { key: "ai", label: "AI Tutor", icon: Bot, pos: "left-[4%] top-[10%]", Panel: AITutorScreen },
  { key: "progress", label: "Progress Analytics", icon: BarChart3, pos: "right-[2%] top-[10%]", Panel: ProgressPanel },
  { key: "exams", label: "Mock Exams", icon: FileText, pos: "right-[2%] bottom-[6%]", Panel: ExamScreen },
  { key: "study", label: "Study", icon: BookOpen, pos: "left-[4%] bottom-[6%]", Panel: StudyPanel },
];

/**
 * The central-node + satellite-card graphic from the Neural Noir spec, made functional: every
 * satellite is a real button. Clicking one crossfades the central card to that feature's actual
 * screen recreation, so a visitor can preview AI Tutor / Progress / Mock Exams / Study without
 * leaving the hero. Uses theme tokens (border/card/primary) rather than hardcoded dark-backdrop
 * colors, so it renders correctly across all 6 site themes, not just the dark family.
 *
 * The connecting lines are measured from the real rendered DOM (getBoundingClientRect), not
 * hand-computed coordinates — button widths vary with label text/font, so any fixed-coordinate
 * approach drifts out of alignment. Re-measured on mount and on resize via ResizeObserver.
 */
export function HeroNodeGraphic() {
  const { mounted } = useThemeToggle();
  const reduced = useReducedMotion();
  const [active, setActive] = useState("ai");
  const [displayed, setDisplayed] = useState("ai");
  const contentRef = useRef<HTMLDivElement>(null);
  const hasEntered = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [paths, setPaths] = useState<string[]>([]);

  useEffect(() => {
    hasEntered.current = true;
  }, []);

  useEffect(() => {
    if (active === displayed) return;
    if (reduced || !contentRef.current) {
      setDisplayed(active);
      return;
    }
    animate(contentRef.current, {
      opacity: [1, 0],
      scale: [1, 0.98],
      duration: 150,
      ease: EASE_OUT,
      onComplete: () => setDisplayed(active),
    });
  }, [active, displayed, reduced]);

  useLayoutEffect(() => {
    if (reduced || !hasEntered.current || !contentRef.current) return;
    animate(contentRef.current, { opacity: [0, 1], scale: [0.98, 1], duration: 350, ease: EASE_IN });
  }, [displayed, reduced]);

  useEffect(() => {
    if (!mounted) return;

    function measure() {
      const container = containerRef.current;
      const card = cardRef.current;
      if (!container || !card) return;

      const containerRect = container.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const cardCenterX = cardRect.left + cardRect.width / 2;
      const cardCenterY = cardRect.top + cardRect.height / 2;

      const next = NODES.map((_, i) => {
        const btn = buttonRefs.current[i];
        if (!btn) return "";
        const btnRect = btn.getBoundingClientRect();
        const btnCenterX = btnRect.left + btnRect.width / 2;
        const btnCenterY = btnRect.top + btnRect.height / 2;

        const isLeftSide = btnCenterX < cardCenterX;
        const isTopSide = btnCenterY < cardCenterY;

        // Start at the button's edge facing the card (not its center), end at the card's
        // nearest edge, roughly a quarter of the way down from whichever corner is closer.
        const startX = (isLeftSide ? btnRect.right : btnRect.left) - containerRect.left;
        const startY = btnCenterY - containerRect.top;
        const endX = (isLeftSide ? cardRect.left : cardRect.right) - containerRect.left;
        const endY = (isTopSide ? cardRect.top + cardRect.height * 0.25 : cardRect.bottom - cardRect.height * 0.25) - containerRect.top;
        const midX = (startX + endX) / 2;

        return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
      });

      setPaths(next);
    }

    measure();
    const observer = new ResizeObserver(measure);
    if (containerRef.current) observer.observe(containerRef.current);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [mounted]);

  if (!mounted) return null;

  const ActivePanel = NODES.find((n) => n.key === displayed)?.Panel ?? AITutorScreen;

  return (
    <RevealOnScroll delay={0.15} className="relative mx-auto mt-24 hidden h-[520px] max-w-4xl xl:max-w-5xl lg:block">
      <div ref={containerRef} className="relative h-full w-full">
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="nodeLineGradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="10%" stopColor="var(--primary)" />
              <stop offset="90%" stopColor="var(--primary)" stopOpacity="30%" />
            </linearGradient>
          </defs>
          {paths.map((d, i) =>
            d ? (
              <path
                key={NODES[i].key}
                className="node-line"
                d={d}
                stroke="url(#nodeLineGradient)"
                strokeWidth="2.5"
                strokeLinecap="round"
                style={{ animationDelay: `${i * 0.6}s` }}
              />
            ) : null
          )}
        </svg>

        {/* Central node: whichever feature is currently selected */}
        <div
          ref={cardRef}
          className="absolute left-1/2 top-1/2 w-[440px] xl:w-[520px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[2rem] border border-border bg-card/60 shadow-2xl backdrop-blur-md"
          style={{ boxShadow: "0 0 100px color-mix(in oklch, var(--primary) 20%, transparent)" }}
        >
          <div className="h-[360px] p-5">
            <div ref={contentRef} className="h-full">
              <ActivePanel />
            </div>
          </div>
        </div>

        {/* Satellite nodes — click to preview */}
        {NODES.map((node, i) => {
          const isActive = node.key === active;
          return (
            <button
              key={node.key}
              ref={(el) => {
                buttonRefs.current[i] = el;
              }}
              type="button"
              onClick={() => setActive(node.key)}
              aria-pressed={isActive}
              className={cn(
                "absolute flex items-center gap-2.5 rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-md transition-all hover:scale-105",
                node.pos,
                isActive ? "border-primary/60 bg-primary/10 ring-1 ring-primary/40" : "border-border bg-card/60"
              )}
            >
              <div className={cn("rounded-lg p-2 transition-colors", isActive ? "bg-primary/25" : "bg-primary/15")}>
                <node.icon className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-foreground/90">{node.label}</span>
            </button>
          );
        })}
      </div>
    </RevealOnScroll>
  );
}
