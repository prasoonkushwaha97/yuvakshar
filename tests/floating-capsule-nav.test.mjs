import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("navigation.config.ts defines exact six Hindi labels in exact order with preserved routes", () => {
  const src = fs.readFileSync(path.resolve("src/config/navigation.config.ts"), "utf8");
  const expected = [
    { label: "मुख्य पृष्ठ", href: "/" },
    { label: "समाचार", href: "/current-affairs" },
    { label: "प्रकाशन", href: "/publications" },
    { label: "चौपाल", href: "/community" },
    { label: "परिचय", href: "/about" },
    { label: "सहयोगी", href: "/partners" },
  ];

  let prevIdx = -1;
  for (const item of expected) {
    const labelMatch = src.indexOf(`labelHi: "${item.label}"`);
    assert.ok(labelMatch > prevIdx, `Expected "${item.label}" in exact order after index ${prevIdx}`);
    prevIdx = labelMatch;
    assert.ok(src.includes(`href: "${item.href}"`), `Expected preserved route "${item.href}"`);
  }

  assert.equal(src.includes("हमारे बारे में"), false, "Legacy label हमारे बारे में must be replaced with परिचय");
  assert.equal(src.includes("हमारे सहयोगी"), false, "Legacy label हमारे सहयोगी must be replaced with सहयोगी");
});

test("FloatingCapsuleNav uses lightweight CSS sliding capsule, opaque dropdowns, zero framer-motion, and full a11y", () => {
  const src = fs.readFileSync(path.resolve("src/components/layout/FloatingCapsuleNav.tsx"), "utf8");

  assert.doesNotMatch(src, /framer-motion/, "Must not import heavyweight framer-motion");
  assert.doesNotMatch(src, /drop-shadow-\[0_0_8px_rgba\(249,115,22/, "Must remove glowing orange effect");
  assert.match(src, /translateX\(/, "Sliding active capsule indicator must use compositor-friendly translateX");
  assert.match(src, /duration-\[190ms\]/, "Transition duration should be in 150-220ms range");
  assert.match(src, /motion-reduce:transition-none/, "Must respect prefers-reduced-motion");
  assert.match(src, /bg-white dark:bg-\[#1C1E22\]/, "Dropdowns must use fully opaque Neutral Graphite backgrounds");
  assert.match(src, /grid-cols-2/, "Multi-column editorial layout for dropdowns with many categories");
  assert.match(src, /aria-current=/);
  assert.match(src, /aria-haspopup=/);
  assert.match(src, /aria-expanded=/);
  assert.match(src, /e\.key === "Escape"/);
  assert.match(src, /e\.key === "ArrowDown"/);
  assert.match(src, /ResizeObserver/);
  assert.match(src, /document\.fonts/);
});

test("resolveActiveNavIndex resolves parent items for exact and nested routes", () => {
  const src = fs.readFileSync(path.resolve("src/components/layout/FloatingCapsuleNav.tsx"), "utf8");
  assert.match(src, /cleanPath\.startsWith\("\/articles\/"\)/);
  assert.match(src, /cleanPath\.startsWith\("\/category\/"\)/);
  assert.match(src, /cleanPath\.startsWith\("\/magazine"\)/);
});

test("AppHeader integrates FloatingCapsuleNav, removes framer-motion, deduplicates categories, and preserves header controls", () => {
  const src = fs.readFileSync(path.resolve("src/components/layout/AppHeader.tsx"), "utf8");

  assert.doesNotMatch(src, /framer-motion/, "AppHeader must no longer import framer-motion");
  assert.match(src, /<FloatingCapsuleNav/);
  assert.match(src, /new Set\(/, "Should deduplicate injected categories");
  assert.match(src, /yuvakshar_logo_header\.webp/, "Official logo preserved");
  assert.match(src, /t\("header\.write"\)/, "Localized Write button preserved");
  assert.match(src, /<NotificationBell \/>/, "Notification bell preserved");
  assert.match(src, /toggleTheme/, "Theme switcher preserved");
  assert.match(src, /<SearchModal/, "Search modal preserved");
  assert.match(src, /<AppDrawer/, "Mobile navigation drawer preserved");
});
