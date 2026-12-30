import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { CREATIVE_SIZE_REGISTRY } from "../src/lib/ads/creativeRegistry.ts";

test("All 8 supported creative specifications exist natively in the registry", () => {
  const keys = new Set(CREATIVE_SIZE_REGISTRY.map((p) => p.key));
  for (const required of [
    "1200x150",
    "970x90",
    "728x90",
    "970x150",
    "300x600",
    "160x600",
    "300x250",
    "320x100",
  ]) {
    assert.ok(keys.has(required), `Missing required creative spec: ${required}`);
  }
});

test("PublicAdSlot scales images proportionally without inline maxWidth/maxHeight clipping", () => {
  const src = fs.readFileSync(path.resolve("src/components/ads/PublicAdSlot.tsx"), "utf8");

  // Must not put inline maxWidth/maxHeight on <img> (which overrides max-w-full and crops creatives)
  const imgMatch = src.match(/<img[\s\S]*?\/>/);
  assert.ok(imgMatch, "PublicAdSlot must render an <img>");
  const imgTag = imgMatch[0];
  assert.doesNotMatch(imgTag, /style=/, "<img> must not have inline style overriding max-w-full");
  assert.match(imgTag, /\bw-full\b/);
  assert.match(imgTag, /\bh-auto\b/);
  assert.match(imgTag, /\bmax-w-full\b/);
  assert.match(imgTag, /\bobject-contain\b/);
  assert.match(imgTag, /width=\{specWidth\}/);
  assert.match(imgTag, /height=\{specHeight\}/);

  // Must validate destination and image URLs before rendering
  assert.match(src, /sanitizeAdDestinationUrl/);
  assert.match(src, /sanitizeAdImageUrl/);

  // Must use localized disclosure via LanguageContext
  assert.match(src, /t\("ad\.disclosure"\)/);

  // Must support priority loading
  assert.match(src, /loading=\{priority \? "eager" : "lazy"\}/);
  assert.match(src, /rel="sponsored noopener noreferrer"/);
});

test("ArticleRailLayout uses bounded sticky CSS Grid rails and never uses position: fixed", () => {
  const railSrc = fs.readFileSync(path.resolve("src/components/articles/ArticleRailLayout.tsx"), "utf8");
  const railCodeOnly = railSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  assert.doesNotMatch(railCodeOnly, /\bfixed\b/);
  assert.match(railSrc, /sticky top-24/);
  assert.match(railSrc, /max-h-\[calc\(100vh-7rem\)\]/);
  assert.match(railSrc, /overflow-y-auto/);
  assert.match(railSrc, /2xl:grid-cols-\[minmax\(0,1fr\)_minmax\(0,760px\)_minmax\(0,1fr\)\]/);
  assert.match(railSrc, /if \(!hasLeft && !hasRight\)/);
  assert.match(railSrc, /if \(hasRight\)/);

  const pageSrc = fs.readFileSync(path.resolve("src/app/(public)/articles/[slug]/page.tsx"), "utf8");
  assert.match(pageSrc, /ArticleRailLayout/);
  assert.doesNotMatch(pageSrc, /<aside[^>]*fixed/);
  assert.match(pageSrc, /max-w-\[1002px\]/);
});

test("LanguageContext defines localized Hindi and English advertisement disclosures", () => {
  const langSrc = fs.readFileSync(path.resolve("src/store/LanguageContext.tsx"), "utf8");
  assert.match(langSrc, /"ad\.disclosure":\s*"विज्ञापन"/);
  assert.match(langSrc, /"ad\.disclosure":\s*"Advertisement"/);
});

test("globals.css uses overflow-x: clip so sticky advertisement rails stay bounded", () => {
  const css = fs.readFileSync(path.resolve("src/app/globals.css"), "utf8");
  assert.match(css, /overflow-x-clip/);
  assert.match(css, /overflow-x:\s*clip;/);
});
