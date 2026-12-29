import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  MAX_EDITORIAL_PICKS,
  EDITORIAL_PICK_LIMIT_MESSAGE_HI,
  EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI,
  EDITORIAL_PICK_DUPLICATE_MESSAGE_HI,
  isArticleEligibleForEditorialPick,
  normalizeEditorialPickList,
  validateEditorialPickAddition,
  buildSequentialPickOrders,
} from "../src/lib/editorial/editorialPicks.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const makeArticle = (i, overrides = {}) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  status: "Published",
  is_editor_pick: true,
  editor_pick_order: i,
  created_at: `2026-12-${String(Math.min(28, i + 1)).padStart(2, "0")}T10:00:00.000Z`,
  ...overrides,
});

test("Max editorial picks constant and Hindi messages match specification", () => {
  assert.equal(MAX_EDITORIAL_PICKS, 8);
  assert.equal(
    EDITORIAL_PICK_LIMIT_MESSAGE_HI,
    "संपादकीय चयन में अधिकतम 8 लेख रखे जा सकते हैं। नया लेख जोड़ने के लिए पहले किसी मौजूदा लेख को हटाएँ।"
  );
});

test("Supports 0, 1, 5, adding 6th/7th/8th, and rejects 9th article", () => {
  assert.equal(normalizeEditorialPickList([]).length, 0);
  assert.equal(normalizeEditorialPickList([makeArticle(0)]).length, 1);

  const picks = [0, 1, 2, 3, 4].map((i) => makeArticle(i));
  assert.equal(normalizeEditorialPickList(picks).length, 5);

  // Add 6th, 7th, 8th
  for (const idx of [5, 6, 7]) {
    const candidate = makeArticle(idx, { is_editor_pick: false });
    const res = validateEditorialPickAddition({ currentPicks: picks, candidate });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.nextOrder, idx);
      picks.push({ ...candidate, is_editor_pick: true, editor_pick_order: res.nextOrder });
    }
  }
  assert.equal(picks.length, 8);

  // Reject 9th with exact Hindi message
  const ninth = makeArticle(8, { is_editor_pick: false });
  const rejected = validateEditorialPickAddition({ currentPicks: picks, candidate: ninth });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.error, EDITORIAL_PICK_LIMIT_MESSAGE_HI);
  }
});

test("Prevents duplicates, allows remove then re-add, and excludes unpublished articles", () => {
  const picks = [0, 1, 2, 3, 4].map((i) => makeArticle(i));

  // Duplicate rejected
  const dup = validateEditorialPickAddition({ currentPicks: picks, candidate: picks[2] });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.error, EDITORIAL_PICK_DUPLICATE_MESSAGE_HI);

  // Draft / Archived / Unpublished excluded
  for (const status of ["Draft", "Submitted", "Under Review", "Revision Requested", "Archived", "Rejected"]) {
    const bad = makeArticle(99, { status, is_editor_pick: false });
    assert.equal(isArticleEligibleForEditorialPick(bad), false);
    const res = validateEditorialPickAddition({ currentPicks: picks, candidate: bad });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI);
  }

  // Unpublished items in currentPicks do NOT consume capacity
  const withStale = [
    ...picks,
    makeArticle(50, { status: "Draft" }),
    makeArticle(51, { status: "Archived" }),
    makeArticle(52, { status: "Draft" }),
  ];
  const sixth = makeArticle(5, { is_editor_pick: false });
  const allowed = validateEditorialPickAddition({ currentPicks: withStale, candidate: sixth });
  assert.equal(allowed.ok, true);

  // Remove 1 from full 8, then add replacement succeeds
  const full = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => makeArticle(i));
  const afterRemove = full.filter((p) => p.id !== full[3].id);
  const replacement = validateEditorialPickAddition({
    currentPicks: afterRemove,
    candidate: makeArticle(8, { is_editor_pick: false }),
  });
  assert.equal(replacement.ok, true);
});

test("buildSequentialPickOrders deduplicates and emits 0..n-1 unique positions", () => {
  const ordered = buildSequentialPickOrders(["c", "a", "b", "a", "d"]);
  assert.deepEqual(ordered, [
    { id: "c", editor_pick_order: 0 },
    { id: "a", editor_pick_order: 1 },
    { id: "b", editor_pick_order: 2 },
    { id: "d", editor_pick_order: 3 },
  ]);
});

test("normalizeEditorialPickList deduplicates, preserves order, and caps at 8", () => {
  const input = [
    makeArticle(3, { editor_pick_order: 3 }),
    makeArticle(0, { editor_pick_order: 0 }),
    makeArticle(0, { editor_pick_order: 0 }), // duplicate
    makeArticle(1, { editor_pick_order: 1 }),
    makeArticle(2, { editor_pick_order: 2 }),
    makeArticle(4, { editor_pick_order: 4 }),
    makeArticle(5, { editor_pick_order: 5 }),
    makeArticle(6, { editor_pick_order: 6 }),
    makeArticle(7, { editor_pick_order: 7 }),
    makeArticle(8, { editor_pick_order: 8 }), // 9th capped
    makeArticle(9, { status: "Draft", editor_pick_order: 0 }), // unpublished excluded
  ];
  const out = normalizeEditorialPickList(input);
  assert.equal(out.length, 8);
  assert.deepEqual(
    out.map((a) => a.editor_pick_order),
    [0, 1, 2, 3, 4, 5, 6, 7]
  );
});

test("Cache invalidation uses immediate updateTag and server actions avoid non-existent columns", () => {
  const cacheFile = fs.readFileSync(path.join(root, "src/lib/cache/revalidatePublic.ts"), "utf8");
  assert.match(cacheFile, /updateTag\(tag\)/);
  assert.match(cacheFile, /revalidatePath\(p\)/);

  const actionsFile = fs.readFileSync(path.join(root, "src/lib/actions/articleActions.ts"), "utf8");
  assert.doesNotMatch(actionsFile, /editor_pick_at:\s*is_editor_pick/);
  assert.doesNotMatch(actionsFile, /editor_pick_by:\s*is_editor_pick/);
  assert.match(actionsFile, /validateEditorialPickAddition/);
  assert.match(actionsFile, /updatePayload\.is_editor_pick = false/);
  assert.match(actionsFile, /invalidateArticleCaches\(\)/);

  const managerFile = fs.readFileSync(path.join(root, "src/components/admin/EditorialPicksManager.tsx"), "utf8");
  assert.match(managerFile, /status: ArticleStatus\.Published/);
  assert.match(managerFile, /limit: 500/);
  assert.match(managerFile, /संपादकीय चयन — \$\{eligibleCount\}\/\$\{MAX_EDITORIAL_PICKS\}/);
  assert.match(managerFile, /useEffect\(\(\) => \{\s*setPicks\(initialPicks\);/);
  assert.match(managerFile, /handleMove/);

  const homeFile = fs.readFileSync(path.join(root, "src/app/(public)/page.tsx"), "utf8");
  assert.match(homeFile, /getCachedEditorialPicks\(8\)/);
  assert.match(homeFile, /lg:grid-cols-4/);
});
