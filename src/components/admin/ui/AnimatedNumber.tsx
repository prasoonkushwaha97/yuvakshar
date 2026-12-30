"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  WORKSPACE_MOTION_MS,
  easeOutCubic,
  formatCounterValue,
  prefersReducedMotion,
} from "@/lib/motion/workspaceMotion";

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  locale?: "hi" | "en";
  prefix?: string;
  suffix?: string;
  format?: (val: number) => string;
  className?: string;
}

/**
 * Interruptible, reduced-motion-aware KPI counter driven by requestAnimationFrame.
 * Immediately renders the exact final value when `prefers-reduced-motion: reduce`
 * is active, and exposes the final formatted string via `aria-label` so assistive
 * technologies never read transient animation frames.
 */
export function AnimatedNumber({
  value,
  durationMs = WORKSPACE_MOTION_MS.counter,
  decimals = 0,
  locale = "en",
  prefix = "",
  suffix = "",
  format,
  className,
}: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const fromRef = useRef<number>(safeTarget);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (prefersReducedMotion() || durationMs <= 0) {
      fromRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    const startValue = fromRef.current;
    if (startValue === safeTarget) {
      setDisplayValue(safeTarget);
      return;
    }

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeOutCubic(progress);
      const current = startValue + (safeTarget - startValue) * eased;
      fromRef.current = current;
      setDisplayValue(progress >= 1 ? safeTarget : current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeTarget, durationMs]);

  const renderValue = (val: number) => {
    if (format) return format(val);
    return formatCounterValue(val, { decimals, locale, prefix, suffix });
  };

  return (
    <span className={className} aria-label={renderValue(safeTarget)}>
      <span aria-hidden="true">{renderValue(displayValue)}</span>
    </span>
  );
}

export default AnimatedNumber;
