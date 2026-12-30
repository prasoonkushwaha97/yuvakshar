/**
 * Centralized Unified Workspace Motion Design System V1.0.
 * Intentionally framework-free so unit tests can import it directly.
 *
 * Aligns with Yuvakshar's existing Reader V3.0 motion conventions:
 * fast, purposeful, interruptible transitions that respect
 * `prefers-reduced-motion: reduce`.
 */

export const WORKSPACE_MOTION_MS = {
  micro: 120,
  hover: 150,
  tab: 200,
  panel: 220,
  modal: 200,
  drawer: 240,
  barGrow: 380,
  counter: 420,
  chartDraw: 520,
  reducedFade: 120,
} as const;

export const WORKSPACE_EASINGS = {
  easeOut: [0.16, 1, 0.3, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,
  chart: [0.22, 1, 0.36, 1] as const,
} as const;

export const WORKSPACE_CSS_EASINGS = {
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
  easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  chart: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

export const WORKSPACE_TRANSITIONS = {
  tabIndicator: {
    type: "spring" as const,
    stiffness: 460,
    damping: 36,
    mass: 0.7,
  },
  panel: {
    duration: WORKSPACE_MOTION_MS.panel / 1000,
    ease: WORKSPACE_EASINGS.easeOut,
  },
  modal: {
    duration: WORKSPACE_MOTION_MS.modal / 1000,
    ease: WORKSPACE_EASINGS.easeOut,
  },
  drawer: {
    duration: WORKSPACE_MOTION_MS.drawer / 1000,
    ease: WORKSPACE_EASINGS.easeOut,
  },
  chartDraw: {
    duration: WORKSPACE_MOTION_MS.chartDraw / 1000,
    ease: WORKSPACE_EASINGS.chart,
  },
  barGrow: {
    duration: WORKSPACE_MOTION_MS.barGrow / 1000,
    ease: WORKSPACE_EASINGS.easeOut,
  },
} as const;

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const x = clampProgress(t);
  return 1 - Math.pow(1 - x, 3);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function formatCounterValue(
  value: number,
  options: {
    decimals?: number;
    locale?: "hi" | "en";
    prefix?: string;
    suffix?: string;
  } = {}
): string {
  const { decimals = 0, locale = "en", prefix = "", suffix = "" } = options;
  const safe = Number.isFinite(value) ? value : 0;
  const intlLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const formatted = safe.toLocaleString(intlLocale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${prefix}${formatted}${suffix}`;
}
