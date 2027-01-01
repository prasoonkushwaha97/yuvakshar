import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildHomepagePlan, readSectionConfig } from "../src/lib/cms/homepagePlan.ts";

const row = (id, section_type, sort_order, extra = {}) => ({ id, section_type, sort_order, is_active: true, ...extra });

test("plan follows sort_order and drops inactive, unknown and duplicate singleton sections", () => {
  const plan = buildHomepagePlan([
    row("c", "latest_articles", 3),
    row("a", "magazine_spotlight", 1),
    row("b", "hero", 2, { title: " Lead " }),
    row("d", "hero", 4),
    row("e", "editorial_picks", 5, { is_active: false }),
    row("f", "nonsense", 6),
  ]);
  assert.deepEqual(plan.map((s) => s.id), ["a", "b", "c"]);
  assert.equal(plan[1].title, "Lead");
});

test("no rows keeps the built-in layout; all hidden stays hidden", () => {
  assert.deepEqual(
    buildHomepagePlan([]).map((s) => s.type),
    ["hero", "editorial_picks", "latest_articles", "magazine_spotlight"]
  );
  assert.deepEqual(buildHomepagePlan([row("a", "hero", 1, { is_active: false })]), []);
});

test("configuration supplies a validated content source", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  assert.deepEqual(readSectionConfig({ category_id: id, article_count: 99 }), { categoryId: id, articleCount: 24 });
  assert.deepEqual(readSectionConfig({ category_id: "x", article_count: -1 }), { categoryId: null, articleCount: 8 });
  assert.deepEqual(readSectionConfig(null), { categoryId: null, articleCount: 8 });
});

test("public homepage reads CMS sections using real columns only", () => {
  const query = fs.readFileSync(path.resolve("src/lib/queries/publicContent.ts"), "utf8");
  assert.match(query, /"id, section_type, title, subtitle, configuration, sort_order, is_active"/);
  const page = fs.readFileSync(path.resolve("src/app/(public)/page.tsx"), "utf8");
  assert.match(page, /buildHomepagePlan\(sectionRows\)/);
});
