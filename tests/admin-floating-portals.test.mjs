import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { computeFloatingPosition } from "../src/lib/admin/floatingPosition.ts";

test("opens downward when sufficient viewport space exists (e.g. 1-row / 2-row table)", () => {
  const res = computeFloatingPosition({
    anchor: { top: 220, left: 1100, right: 1132, bottom: 252, width: 32, height: 32 },
    floating: { width: 200, height: 180 },
    viewport: { width: 1280, height: 720 },
    align: "right",
  });
  assert.equal(res.placement, "bottom");
  assert.equal(res.top, 258); // 252 + 6 offset
  assert.equal(res.left, 932); // 1132 - 200
  assert.ok(res.maxHeight >= 180, "menu should NOT trigger internal scroll when space is ample");
});

test("flips upward when near bottom viewport edge (last row of long table)", () => {
  const res = computeFloatingPosition({
    anchor: { top: 640, left: 1100, right: 1132, bottom: 672, width: 32, height: 32 },
    floating: { width: 200, height: 180 },
    viewport: { width: 1280, height: 720 },
    align: "right",
  });
  assert.equal(res.placement, "top");
  assert.equal(res.top, 454); // 640 - 6 - 180
  assert.ok(res.maxHeight >= 180);
});

test("shifts horizontally to avoid left and right viewport clipping on narrow mobile", () => {
  const leftClip = computeFloatingPosition({
    anchor: { top: 100, left: 10, right: 42, bottom: 132, width: 32, height: 32 },
    floating: { width: 220, height: 150 },
    viewport: { width: 320, height: 640 },
    align: "right",
    padding: 12,
  });
  assert.equal(leftClip.left, 12);

  const rightClip = computeFloatingPosition({
    anchor: { top: 100, left: 280, right: 312, bottom: 132, width: 32, height: 32 },
    floating: { width: 220, height: 150 },
    viewport: { width: 320, height: 640 },
    align: "left",
    padding: 12,
  });
  assert.equal(rightClip.left, 88); // 320 - 12 - 220
});

test("clamps maxHeight dynamically only when menu exceeds available viewport height", () => {
  const res = computeFloatingPosition({
    anchor: { top: 160, left: 200, right: 232, bottom: 192, width: 32, height: 32 },
    floating: { width: 200, height: 600 },
    viewport: { width: 1024, height: 400 },
    align: "left",
    offset: 6,
    padding: 12,
  });
  assert.equal(res.placement, "bottom");
  assert.equal(res.maxHeight, 190); // 400 - 192 - 6 - 12
});

test("AdminMenu and AdminPopover render via document.body portal with z-index tokens and keyboard support", () => {
  const src = fs.readFileSync(path.resolve("src/components/admin/ui/primitives.tsx"), "utf8");
  assert.match(src, /createPortal\(/);
  assert.match(src, /document\.body/);
  assert.match(src, /var\(--admin-z-dropdown/);
  assert.match(src, /var\(--admin-z-popover/);
  assert.match(src, /ArrowDown/);
  assert.match(src, /ArrowUp/);
  assert.match(src, /ResizeObserver/);
  assert.match(src, /addEventListener\("scroll", onScrollOrResize, true\)/);
  assert.match(src, /closeMenu\(true\)/);
});
