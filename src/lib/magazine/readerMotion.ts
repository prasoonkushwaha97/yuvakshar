/**
 * Centralized Motion Design System for Yuvakshar Digital Publication Reader V3.0.
 * Intentionally framework-free so unit tests can import it directly.
 *
 * Three adaptive quality tiers:
 * - "enhanced": realistic 3D page curl, dynamic paper shadows & smooth edge gestures
 * - "lightweight": faster directional transition with lower GPU overhead for constrained devices
 * - "reduced": minimal fades honoring `prefers-reduced-motion: reduce`
 */

export type ReaderMotionTier = "enhanced" | "lightweight" | "reduced";

export const READER_MOTION_DURATIONS_MS = {
  button: 120,
  hover: 150,
  toolbar: 190,
  panel: 220,
  zoomSettle: 200,
  modeSwitch: 240,
  fullscreen: 240,
  curlEnhanced: 400,
  curlLightweight: 200,
  reducedFade: 130,
} as const;

export const READER_MOTION_EASINGS = {
  pageTurn: "cubic-bezier(0.22, 1, 0.36, 1)",
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
  easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

export interface MotionCapabilityInput {
  reducedMotion: boolean;
  deviceMemory?: number | null;
  hardwareConcurrency?: number | null;
  isMobile?: boolean;
}

export function detectMotionTier(input: MotionCapabilityInput): ReaderMotionTier {
  if (input.reducedMotion) return "reduced";
  const lowMem = typeof input.deviceMemory === "number" && input.deviceMemory <= 2;
  const lowCpu =
    typeof input.hardwareConcurrency === "number" && input.hardwareConcurrency <= 2;
  if (lowMem || lowCpu) return "lightweight";
  return "enhanced";
}

export function getFlipDurationMs(tier: ReaderMotionTier): number {
  if (tier === "reduced") return READER_MOTION_DURATIONS_MS.reducedFade;
  if (tier === "lightweight") return READER_MOTION_DURATIONS_MS.curlLightweight;
  return READER_MOTION_DURATIONS_MS.curlEnhanced;
}
