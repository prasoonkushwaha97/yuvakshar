import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  MEDIA_PROFILES,
  classifyAssetBudget,
  computeOptimizationTotals,
  selectSafeVariantWidths,
  shouldBypassRasterConversion,
} from "../src/lib/media/mediaOptimizer.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

test("MEDIA_PROFILES define safe responsive widths and never allow upscaling", () => {
  assert.deepEqual(selectSafeVariantWidths("article_cover", 1280), [480, 640, 960, 1280]);
  assert.deepEqual(selectSafeVariantWidths("article_cover", 700), [480, 640]);
  assert.deepEqual(selectSafeVariantWidths("avatar", 100), [64]);
  assert.deepEqual(selectSafeVariantWidths("avatar", 40), [40]);
  assert.equal(MEDIA_PROFILES.hero.allowUpscale, false);
});

test("SVG and animated GIF bypass raster conversion", () => {
  assert.equal(shouldBypassRasterConversion("image/svg+xml"), true);
  assert.equal(shouldBypassRasterConversion("image/gif"), true);
  assert.equal(shouldBypassRasterConversion("image/jpeg"), false);
  assert.equal(shouldBypassRasterConversion("image/webp"), false);
});

test("Asset budget classification and dry-run totals work accurately", () => {
  assert.equal(classifyAssetBudget(12 * 1024, "avatar"), "within_budget");
  assert.equal(classifyAssetBudget(500 * 1024, "avatar"), "oversized");
  assert.equal(classifyAssetBudget(1 * 1024, "avatar"), "tiny");

  const totals = computeOptimizationTotals([
    { bucketId: "articles", objectCount: 45, totalBytes: 34859806, maxBytes: 1046159, over200Kb: 36 },
    { bucketId: "avatars", objectCount: 9, totalBytes: 7614362, maxBytes: 5925535, over200Kb: 2 },
  ]);
  assert.equal(totals.totalObjects, 54);
  assert.equal(totals.totalOver200Kb, 38);
  assert.equal(totals.oversizedRatioPercent, 70);
});

test("Editorial CMS shell removes duplicate floating dock and legacy Magazine Studio copy", () => {
  const shell = fs.readFileSync(path.join(root, "src/components/admin/shell/AdminShell.tsx"), "utf8");
  assert.doesNotMatch(shell, /<NewsroomFloatingDock\s*\/>/);

  const home = fs.readFileSync(path.join(root, "src/app/(public)/page.tsx"), "utf8");
  assert.match(home, /प्रकाशन/);
  assert.doesNotMatch(home, /पत्रिका विशेष/);
  assert.match(home, /href="\/publications"/);

  const dashboard = fs.readFileSync(path.join(root, "src/components/admin/dashboard/RoleDashboardClient.tsx"), "utf8");
  assert.doesNotMatch(dashboard, /पत्रिका स्टूडियो खोलें/);
  assert.match(dashboard, /प्रकाशन खोलें/);

  const nav = fs.readFileSync(path.join(root, "src/config/adminNav.ts"), "utf8");
  assert.match(nav, /href: "\/admin\/performance"/);

  const perfPage = fs.readFileSync(path.join(root, "src/app/admin/performance/page.tsx"), "utf8");
  assert.match(perfPage, /hasAnyRole\(\["founder", "admin"\]\)/);
  assert.match(perfPage, /उपलब्ध नहीं/);
});
