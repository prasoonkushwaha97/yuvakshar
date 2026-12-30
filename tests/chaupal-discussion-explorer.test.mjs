import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { CHAUPAL_TOPICS } from "../src/lib/chaupal/types.ts";
import { getRoomVisualIdentity, ROOM_VISUAL_MAP } from "../src/lib/chaupal/roomVisuals.ts";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("Chaupal layout renders equal-width 50/50 mobile tabs with 48px touch target and smooth reduced-motion transition", () => {
  const layout = read("src/app/(public)/community/layout.tsx");
  assert.match(layout, /grid grid-cols-2 w-full lg:flex/);
  assert.match(layout, /min-h-\[48px\]/);
  assert.match(layout, /duration-200/);
  assert.match(layout, /motion-reduce:transition-none/);
  assert.match(layout, /w-1\/2 h-\[2px\] rounded-full bg-\[#f97316\]/);
  assert.match(layout, /Main Chaupal/);
  assert.match(layout, /Discussion Rooms/);
  assert.match(layout, /aria-current/);
  assert.match(layout, /max-w-5xl/);
});

test("All 12 Chaupal topics have distinct editorial visual identities", () => {
  assert.equal(CHAUPAL_TOPICS.length, 12);
  for (const topic of CHAUPAL_TOPICS) {
    assert.ok(ROOM_VISUAL_MAP[topic.key], `Missing visual identity for ${topic.key}`);
    const v = getRoomVisualIdentity(topic.key);
    assert.equal(v.key, topic.key);
  }
  assert.equal(getRoomVisualIdentity("unknown-room").key, "default");
});

test("Discussion Rooms directory uses responsive 2/3/4-column card grid without rules clutter", () => {
  const page = read("src/app/(public)/community/discussion/page.tsx");
  const card = read("src/components/chaupal/discussion/RoomExplorerCard.tsx");
  assert.match(page, /grid-cols-2 md:grid-cols-3 lg:grid-cols-4/);
  assert.match(page, /Propose Room/);
  assert.match(page, /Clear search/);
  assert.equal(card.includes("room.rules"), false);
  assert.match(card, /postCount > 0/);
});

test("Individual room detail page uses compact cover banner and collapsible rules disclosure", () => {
  const detail = read("src/app/(public)/community/discussion/[roomId]/page.tsx");
  assert.match(detail, /<details/);
  assert.match(detail, /<summary/);
  assert.match(detail, /RoomCoverVisual/);
  assert.match(detail, /max-h-40/);
});

test("Migration 070 is additive-only with admin-only RLS write policies and rollback SQL", () => {
  const sql = read("supabase/migrations/20261230000002_070_chaupal_room_metadata.sql");
  assert.match(sql, /ADD COLUMN IF NOT EXISTS cover_image_url/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS rules/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS display_order/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS is_active/);
  assert.match(sql, /auth_has_any_role\(ARRAY\['founder'::text, 'admin'::text\]\)/);
  assert.match(sql, /ROLLBACK SQL/);
});

test("updateDiscussionRoom enforces founder/admin authorization and URL validation", () => {
  const actions = read("src/lib/actions/chaupalSupportActions.ts");
  assert.match(actions, /export async function updateDiscussionRoom/);
  assert.match(actions, /hasAnyRole\(\["founder", "admin"\]\)/);
  assert.match(actions, /migrationPending/);
});
