import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("/current-affairs uses compact editorial architecture without legacy GlassCard, gold theme, or fake bookmarks", () => {
  const page = read("src/app/(public)/current-affairs/page.tsx");
  const layout = read("src/app/(public)/current-affairs/layout.tsx");

  // Removed legacy artifacts
  assert.equal(page.includes("GlassCard"), false);
  assert.equal(page.includes("yuvakshar-gold"), false);
  assert.equal(page.includes("const saved = null"), false);
  assert.equal(page.includes("ArrowRight"), false);
  assert.equal(page.includes("No analytical papers found"), false);

  // Required editorial structure & localization
  assert.match(page, /समसामयिकी/);
  assert.match(page, /Current Affairs/);
  assert.match(page, /सभी/);
  assert.match(page, /toggleBookmark/);
  assert.match(page, /openAuthModal/);
  assert.match(page, /FeaturedEditorialCard/);
  assert.match(page, /EditorialArticleCard/);
  assert.match(page, /grid-cols-1 md:grid-cols-2 lg:grid-cols-3/);
  assert.match(page, /aspect-\[16\/9\]/);
  assert.match(page, /UserIdentity/);
  assert.match(page, /motion-reduce:transition-none/);
  assert.match(page, /और लेख लोड करें/);
  assert.match(page, /String\(art\.status\)\.toLowerCase\(\) !== "published"/);

  // SEO canonical metadata
  assert.match(layout, /canonical: "https:\/\/www\.yuvakshar\.tech\/current-affairs"/);
});
