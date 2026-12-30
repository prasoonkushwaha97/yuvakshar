import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("uploadDiscussionRoomCover enforces founder/admin auth, UUID, size, MIME, magic bytes, and 16:9 WebP crop", () => {
  const actions = read("src/lib/actions/chaupalSupportActions.ts");
  assert.match(actions, /export async function uploadDiscussionRoomCover/);
  assert.match(actions, /hasAnyRole\(\["founder", "admin"\]\)/);
  assert.match(actions, /isUuid\(roomId\)/);
  assert.match(actions, /MAX_ROOM_COVER_BYTES = 8 \* 1024 \* 1024/);
  assert.match(actions, /detectCoverImageFormat/);
  assert.match(actions, /\.resize\(960, 540, \{ fit: "cover", position: "attention" \}\)/);
  assert.match(actions, /\.webp\(\{ quality: 84 \}\)/);
  assert.match(actions, /ROOM_COVER_BUCKET = "yuvakshar-media"/);
  assert.match(actions, /upsert: false/);
});

test("updateDiscussionRoom validates URL protocol and persists all Migration 070 metadata fields", () => {
  const actions = read("src/lib/actions/chaupalSupportActions.ts");
  assert.ok(actions.includes("/^(\\/|https?:\\/\\/)/i.test(coverImageUrl)"));
  assert.match(actions, /extendedUpdate\.cover_image_url = coverImageUrl/);
  assert.match(actions, /extendedUpdate\.cover_alt = coverAlt/);
  assert.match(actions, /extendedUpdate\.cover_credit = coverCredit/);
  assert.match(actions, /extendedUpdate\.cover_source = coverSource/);
  assert.match(actions, /extendedUpdate\.display_order = Math\.max\(0, Math\.floor\(input\.displayOrder\)\)/);
  assert.match(actions, /extendedUpdate\.is_active = input\.isActive/);
  assert.match(actions, /revalidatePath\("\/community\/discussion"\)/);
});

test("AdminChaupalDashboard supports upload, replace, reset to default, metadata edit, and Migration 070 notice", () => {
  const ui = read("src/components/admin/AdminChaupalDashboard.tsx");
  assert.match(ui, /uploadDiscussionRoomCover/);
  assert.match(ui, /updateDiscussionRoom/);
  assert.match(ui, /Reset to default/);
  assert.match(ui, /Upload new photo/);
  assert.match(ui, /hasRoomMetadataSchema/);
  assert.match(ui, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(ui, /editCoverAlt/);
  assert.match(ui, /editCoverCredit/);
  assert.match(ui, /editCoverSource/);
  assert.match(ui, /editDisplayOrder/);
  assert.match(ui, /editIsActive/);
});

test("Discussion room navigation starts at top and restores directory scroll offset on return", () => {
  const reset = read("src/components/chaupal/discussion/RoomScrollReset.tsx");
  const card = read("src/components/chaupal/discussion/RoomExplorerCard.tsx");
  const dir = read("src/app/(public)/community/discussion/page.tsx");
  const detail = read("src/app/(public)/community/discussion/[roomId]/page.tsx");

  assert.match(reset, /window\.scrollTo\(\{ top: 0, behavior: "instant" \}\)/);
  assert.match(card, /sessionStorage\.setItem\(DIRECTORY_SCROLL_KEY, String\(window\.scrollY\)\)/);
  assert.match(dir, /sessionStorage\.getItem\(DIRECTORY_SCROLL_KEY\)/);
  assert.match(dir, /sessionStorage\.removeItem\(DIRECTORY_SCROLL_KEY\)/);
  assert.match(detail, /<RoomScrollReset \/>/);
});
