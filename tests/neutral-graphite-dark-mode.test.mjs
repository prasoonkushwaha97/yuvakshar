import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("globals.css defines exact Neutral Graphite Dark Mode tokens", () => {
  const css = fs.readFileSync(path.resolve("src/app/globals.css"), "utf8");
  assert.match(css, /--background:\s*#101114;/);
  assert.match(css, /--header-bg:\s*#151619;/);
  assert.match(css, /--card:\s*#1C1E22;/);
  assert.match(css, /--surface-elevated:\s*#23252A;/);
  assert.match(css, /--nav-capsule:\s*#23252A;/);
  assert.match(css, /--nav-active:\s*#34363B;/);
  assert.match(css, /--border:\s*#303238;/);
  assert.match(css, /--foreground:\s*#F5F5F5;/);
  assert.match(css, /--muted-foreground:\s*#A1A1AA;/);
  assert.match(css, /--primary:\s*#F97316;/);
});

test("Dark-mode official logo variant exists and is wired in Header and Footer without glow or inversion", () => {
  assert.equal(fs.existsSync(path.resolve("public/yuvakshar_logo_header_dark.webp")), true);

  for (const file of ["src/components/layout/AppHeader.tsx", "src/components/layout/Footer.tsx"]) {
    const src = fs.readFileSync(path.resolve(file), "utf8");
    assert.match(src, /yuvakshar_logo_header_dark\.webp/);
    assert.doesNotMatch(src, /dark:invert/, "Must not blindly invert official logo");
    assert.doesNotMatch(src, /dark:drop-shadow-\[0_2px_8px_rgba\(255,255,255/, "Must remove glow from logo");
  }
});

test("Zero-flash theme init script and HeroSlider safe-area arrow placement are active", () => {
  const layout = fs.readFileSync(path.resolve("src/app/layout.tsx"), "utf8");
  assert.match(layout, /localStorage\.getItem\('theme_preference'\)/);
  assert.match(layout, /dark:bg-\[#101114\]/);

  const hero = fs.readFileSync(path.resolve("src/components/homepage/blocks/HeroSliderClient.tsx"), "utf8");
  assert.match(hero, /top-5 right-5 md:top-6 md:right-6 lg:top-8 lg:right-8/);
  assert.match(hero, /pb-(?:0|4 lg:pb-6)/);
  assert.match(hero, /dark:bg-\[#1C1E22\]/);
});

test("FloatingCapsuleNav uses exact Neutral Graphite tokens", () => {
  const nav = fs.readFileSync(path.resolve("src/components/layout/FloatingCapsuleNav.tsx"), "utf8");
  assert.match(nav, /dark:bg-\[#23252A\]/);
  assert.match(nav, /dark:bg-\[#34363B\]/);
  assert.match(nav, /dark:text-\[#F97316\]/);
  assert.match(nav, /dark:border-\[#303238\]/);
});
