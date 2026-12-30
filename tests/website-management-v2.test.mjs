import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  HOMEPAGE_SECTION_REGISTRY,
  getSectionDefinition,
  isSingletonSectionBlocked,
  reorderListByIds,
} from "../src/lib/cms/homepageRegistry.ts";

test("HOMEPAGE_SECTION_REGISTRY defines supported sections with singleton and protection guards", () => {
  assert.ok(HOMEPAGE_SECTION_REGISTRY.length >= 6);
  const hero = getSectionDefinition("hero");
  assert.equal(hero?.singleton, true);
  assert.equal(hero?.protected, true);

  assert.equal(isSingletonSectionBlocked("hero", ["hero"]), true);
  assert.equal(isSingletonSectionBlocked("hero", ["hero"], "hero"), false);
  assert.equal(isSingletonSectionBlocked("latest_articles", ["latest_articles"]), false);
  assert.equal(isSingletonSectionBlocked("category_strip", ["category_strip"]), false);
});

test("reorderListByIds moves items cleanly without duplication or mutation", () => {
  const input = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const moved = reorderListByIds(input, "c", "a");
  assert.deepEqual(moved.map((x) => x.id), ["c", "a", "b"]);
  assert.deepEqual(input.map((x) => x.id), ["a", "b", "c"]);
  assert.equal(reorderListByIds(input, "x", "a"), input);
  assert.equal(reorderListByIds(input, "a", "a"), input);
});

test("WEBSITE_WORKSPACE_TABS is streamlined to exactly 4 focused tabs without duplicate Ads tab", () => {
  const navSrc = fs.readFileSync(path.resolve("src/config/adminNav.ts"), "utf8");
  const blockMatch = navSrc.match(/export const WEBSITE_WORKSPACE_TABS[\s\S]*?\];/);
  assert.ok(blockMatch, "WEBSITE_WORKSPACE_TABS must exist");
  const block = blockMatch[0];
  const hrefs = [...block.matchAll(/href:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, [
    "/admin/cms/homepage",
    "/admin/cms/navigation",
    "/admin/media/banners",
    "/admin/cms/seo",
  ]);
  assert.ok(!hrefs.includes("/admin/cms/ads"), "Ads tab must not be duplicated in Website tabs");
  assert.ok(!hrefs.includes("/admin/categories"), "Categories tab must not be duplicated in Website tabs");
});

test("HomepageCmsClient uses @dnd-kit, unsaved order bar, responsive preview, and contextual links", () => {
  const src = fs.readFileSync(path.resolve("src/components/admin/cms/HomepageCmsClient.tsx"), "utf8");
  assert.match(src, /DndContext/);
  assert.match(src, /SortableContext/);
  assert.match(src, /handleSaveOrder/);
  assert.match(src, /handleUndoOrder/);
  assert.match(src, /deleteHomepageSection/);
  assert.match(src, /useReducedMotion/);
  assert.match(src, /href="\/admin\/cms\/ads"/);
  assert.match(src, /href="\/admin\/cms\/partners"/);
  assert.match(src, /href="\/admin\/categories"/);
  assert.doesNotMatch(src, /window\.confirm|window\.alert/);
});

test("AdManagementClient is decoupled from WEBSITE_WORKSPACE_TABS", () => {
  const src = fs.readFileSync(path.resolve("src/components/ads/AdManagementClient.tsx"), "utf8");
  assert.doesNotMatch(src, /WEBSITE_WORKSPACE_TABS/);
});
