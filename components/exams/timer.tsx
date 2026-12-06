"use client";

import { useEffect, useRef } from "react";
import { useTimer } from "@/hooks/use-timer";
import { cn } from "@/lib/utils";

interface TimerProps {
  duration: number;
  onTimeUp?: () => void;
  isRunning?: boolean;
}

export function Timer({ duration, onTimeUp, isRunning = true }: TimerProps) {
  const { formattedTime, progress, isComplete, start, pause } = useTimer(duration);

  useEffect(() => {
    if (isRunning) start();
    else pause();
  }, [isRunning, start, pause]);

  // onTimeUp is kept in a ref rather than the effect's dependency array on purpose: the parent
  // re-creates this callback on every render, and isComplete stays `true` forever once time runs
  // out, so including it directly would re-fire onTimeUp (and re-submit the exam) on every
  // subsequent parent re-render instead of exactly once.
  const onTimeUpRef = useRef(onTimeUp);
  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
  }, [onTimeUp]);

  useEffect(() => {
    if (isComplete) onTimeUpRef.current?.();
  }, [isComplete]);

  const minutes = parseInt(formattedTime.split(":")[0]);
  const isLow = minutes < 5;
  const isCritical = minutes < 1;

  return (
    <div className="flex items-center gap-3">
      <div className="relative h-12 w-12">
        <svg className="h-12 w-12 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
          <path
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-muted"
          />
          <path
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={`${progress}, 100`}
            className={cn(
              "transition-[stroke-dasharray] duration-1000 motion-reduce:transition-none",
              isCritical ? "text-destructive" : isLow ? "text-yellow-500" : "text-primary"
            )}
          />
        </svg>
      </div>
      <div>
        <span
          role="timer"
          aria-live={isLow ? "assertive" : "off"}
          aria-atomic="true"
          className={cn(
            "font-mono text-2xl font-bold tabular-nums",
            isCritical ? "text-destructive" : isLow ? "text-yellow-500" : ""
          )}
        >
          {formattedTime}
        </span>
      </div>
    </div>
  );
}
