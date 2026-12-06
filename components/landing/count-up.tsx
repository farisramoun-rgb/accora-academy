"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";

/**
 * Counts up to `value` when scrolled into view. Renders the final value immediately when
 * the viewer prefers reduced motion. Server-renders 0 and animates on the client, so it
 * never blocks or fabricates — the number shown is always the real passed-in value.
 */
export function CountUp({
  value,
  suffix = "",
  duration = 1.2,
}: {
  value: number;
  suffix?: string;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    if (reduce || !inView) return;

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimated(Math.round(eased * value)); // inside rAF callback — not a synchronous effect write
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce, value, duration]);

  // Reduced-motion viewers see the final value immediately, derived without a state write.
  const display = reduce ? value : animated;

  return (
    <span ref={ref}>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}
