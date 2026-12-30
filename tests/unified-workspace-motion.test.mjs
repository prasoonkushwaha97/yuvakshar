import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("workspaceMotion centralizes durations, easings, transitions, and helpers without framework imports", () => {
  const src = read("src/lib/motion/workspaceMotion.ts");
  assert.equal(src.includes('from "react"'), false);
  assert.equal(src.includes('from "framer-motion"'), false);

  for (const token of [
    "WORKSPACE_MOTION_MS",
    "WORKSPACE_EASINGS",
    "WORKSPACE_TRANSITIONS",
    "clampProgress",
    "easeOutCubic",
    "prefersReducedMotion",
    "formatCounterValue",
  ]) {
    assert.ok(src.includes(token), `Missing export/token: ${token}`);
  }
});

test("AnimatedNumber is interruptible, accessible, and respects prefers-reduced-motion", () => {
  const src = read("src/components/admin/ui/AnimatedNumber.tsx");
  assert.match(src, /requestAnimationFrame/);
  assert.match(src, /cancelAnimationFrame/);
  assert.match(src, /prefersReducedMotion/);
  assert.match(src, /aria-label=/);
});

test("AdminProviders enforces global reducedMotion='user' via MotionConfig", () => {
  const src = read("src/components/admin/providers/AdminProviders.tsx");
  assert.match(src, /MotionConfig reducedMotion="user"/);
});

test("primitives, dashboards, and analytics charts reuse centralized WORKSPACE_TRANSITIONS", () => {
  const primitives = read("src/components/admin/ui/primitives.tsx");
  const analytics = read("src/components/admin/analytics/AnalyticsCenterClient.tsx");
  const dashboard = read("src/components/admin/dashboard/RoleDashboardClient.tsx");
  const adCharts = read("src/components/ads/AdAnalyticsCharts.tsx");

  assert.match(primitives, /WORKSPACE_TRANSITIONS\.tabIndicator/);
  assert.match(primitives, /AnimatedNumber/);
  assert.match(analytics, /WORKSPACE_TRANSITIONS\.chartDraw/);
  assert.match(analytics, /motion\.path/);
  assert.match(analytics, /motion\.circle/);
  assert.match(dashboard, /WORKSPACE_TRANSITIONS\.chartDraw/);
  assert.match(dashboard, /motion\.circle/);
  assert.match(adCharts, /WORKSPACE_TRANSITIONS\.chartDraw/);
  assert.match(adCharts, /WORKSPACE_TRANSITIONS\.barGrow/);
  assert.match(adCharts, /motion\.path/);
  assert.match(adCharts, /motion\.div/);
});
