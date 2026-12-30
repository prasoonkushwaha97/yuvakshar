import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  PrioritizedRenderScheduler,
  RenderPriority,
} from "../src/lib/magazine/renderScheduler.ts";
import {
  READER_MOTION_DURATIONS_MS,
  detectMotionTier,
  getFlipDurationMs,
} from "../src/lib/magazine/readerMotion.ts";

test("PrioritizedRenderScheduler runs higher-priority tasks first and enforces concurrency cap", async () => {
  const scheduler = new PrioritizedRenderScheduler(1);
  const order = [];

  let releaseFirst;
  const firstGate = new Promise((r) => {
    releaseFirst = r;
  });

  const p0 = scheduler.schedule("gate", RenderPriority.CURRENT, async () => {
    order.push("gate");
    await firstGate;
    return "gate";
  });

  const pThumb = scheduler.schedule("thumb", RenderPriority.THUMBNAIL, async () => {
    order.push("thumb");
    return "thumb";
  });
  const pPrev = scheduler.schedule("prev", RenderPriority.PREV, async () => {
    order.push("prev");
    return "prev";
  });
  const pCurrent = scheduler.schedule("current", RenderPriority.CURRENT, async () => {
    order.push("current");
    return "current";
  });
  const pNext = scheduler.schedule("next", RenderPriority.NEXT, async () => {
    order.push("next");
    return "next";
  });

  // Promote thumb -> TARGET before gate finishes
  scheduler.schedule("thumb", RenderPriority.TARGET, async () => {
    order.push("thumb-dup");
    return "thumb-dup";
  });

  assert.equal(scheduler.getStats().active, 1);
  releaseFirst();
  await Promise.all([p0, pThumb, pPrev, pCurrent, pNext]);

  assert.deepEqual(order, ["gate", "current", "thumb", "next", "prev"]);
  assert.equal(scheduler.getStats().active, 0);
  assert.equal(scheduler.getStats().queued, 0);
});

test("PrioritizedRenderScheduler.cancelBelow drops stale background tasks only", async () => {
  const scheduler = new PrioritizedRenderScheduler(1);
  let releaseGate;
  const gate = new Promise((r) => {
    releaseGate = r;
  });

  const pGate = scheduler.schedule("g", RenderPriority.CURRENT, async () => {
    await gate;
    return "g";
  });
  const pNext = scheduler.schedule("n", RenderPriority.NEXT, async () => "n");
  const pNearby = scheduler.schedule("b", RenderPriority.NEARBY, async () => "b");
  const pThumb = scheduler.schedule("t", RenderPriority.THUMBNAIL, async () => "t");

  const cancelled = scheduler.cancelBelow(RenderPriority.NEXT);
  assert.equal(cancelled, 2);

  releaseGate();
  const [g, n, b, t] = await Promise.all([pGate, pNext, pNearby, pThumb]);
  assert.equal(g, "g");
  assert.equal(n, "n");
  assert.equal(b, null);
  assert.equal(t, null);
});

test("readerMotion selects correct adaptive quality tier and durations", () => {
  assert.equal(
    detectMotionTier({ reducedMotion: true, deviceMemory: 16, hardwareConcurrency: 12 }),
    "reduced"
  );
  assert.equal(
    detectMotionTier({ reducedMotion: false, deviceMemory: 2, hardwareConcurrency: 4 }),
    "lightweight"
  );
  assert.equal(
    detectMotionTier({ reducedMotion: false, deviceMemory: 8, hardwareConcurrency: 2 }),
    "lightweight"
  );
  assert.equal(
    detectMotionTier({ reducedMotion: false, deviceMemory: 8, hardwareConcurrency: 8 }),
    "enhanced"
  );

  assert.equal(getFlipDurationMs("reduced"), READER_MOTION_DURATIONS_MS.reducedFade);
  assert.equal(getFlipDurationMs("lightweight"), READER_MOTION_DURATIONS_MS.curlLightweight);
  assert.equal(getFlipDurationMs("enhanced"), READER_MOTION_DURATIONS_MS.curlEnhanced);
});

test("Reader V3.0 components wire scheduler, motion, scrubber, and quick toolbar actions without download/invert", () => {
  const canvas = fs.readFileSync(
    path.resolve("src/components/magazine/reader/PdfPageCanvas.tsx"),
    "utf8"
  );
  assert.match(canvas, /PrioritizedRenderScheduler/);
  assert.match(canvas, /paintedPageRef/);
  assert.match(canvas, /पुनः प्रयास करें/);

  const flipbook = fs.readFileSync(
    path.resolve("src/components/magazine/reader/MagazineFlipbook.tsx"),
    "utf8"
  );
  assert.match(flipbook, /cancelStalePrefetches/);
  assert.match(flipbook, /RenderPriority\.NEXT/);
  assert.match(flipbook, /detectMotionTier/);
  assert.match(flipbook, /getFlipDurationMs/);

  const reader = fs.readFileSync(
    path.resolve("src/components/magazine/MagazinePdfReader.tsx"),
    "utf8"
  );
  assert.match(reader, /ProgressScrubber/);
  assert.match(reader, /layoutId="readerModeIndicator"/);
  assert.match(reader, /safe-area-inset-bottom/);

  const scrubber = fs.readFileSync(
    path.resolve("src/components/magazine/reader/ProgressScrubber.tsx"),
    "utf8"
  );
  assert.match(scrubber, /role="slider"/);
  assert.doesNotMatch(scrubber, /invert\(/);
  assert.doesNotMatch(scrubber, /\bdownload=/);
});
