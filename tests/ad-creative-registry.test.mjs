import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  CREATIVE_SIZE_REGISTRY,
  extractImageDimensions,
  findCreativeUsage,
  getCompatibleSlotsForDimensions,
  getSlotRequiredDimensions,
  isCreativeCompatibleWithSlot,
} from "../src/lib/ads/creativeRegistry.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

test("CREATIVE_SIZE_REGISTRY deduplicates exact AD01-AD11 desktop and mobile dimensions", () => {
  const keys = CREATIVE_SIZE_REGISTRY.map((p) => p.key);
  assert.equal(new Set(keys).size, keys.length, "All dimension presets must be unique");
  assert.ok(keys.includes("1200x150"));
  assert.ok(keys.includes("970x90"));
  assert.ok(keys.includes("970x150"));
  assert.ok(keys.includes("728x90"));
  assert.ok(keys.includes("300x600"));
  assert.ok(keys.includes("160x600"));
  assert.ok(keys.includes("300x250"));
  assert.ok(keys.includes("320x100"));

  assert.equal(getSlotRequiredDimensions("AD09", "mobile"), null);
  assert.equal(getSlotRequiredDimensions("AD10", "mobile"), null);
  assert.equal(getSlotRequiredDimensions("AD11", "mobile"), null);
});

test("Strict exact pixel matching allows reuse on matching slots and rejects all mismatches including same ratio", () => {
  const c970x90 = { width: 970, height: 90 };

  // Matching slots allowed
  for (const slot of ["AD02", "AD03", "AD04", "AD07", "AD08"]) {
    assert.equal(isCreativeCompatibleWithSlot(c970x90, slot, "desktop").compatible, true);
  }

  // Incompatible slots rejected with exact Hindi explanation
  for (const slot of ["AD01", "AD05", "AD06", "AD09", "AD10", "AD11"]) {
    const res = isCreativeCompatibleWithSlot(c970x90, slot, "desktop");
    assert.equal(res.compatible, false);
    assert.match(res.reasonHi || "", /970 × 90/);
  }

  // Same aspect ratio (600x500 vs 300x250) MUST be rejected
  const sameRatioWrongSize = { width: 600, height: 500 };
  assert.equal(isCreativeCompatibleWithSlot(sameRatioWrongSize, "AD11", "desktop").compatible, false);

  // Mobile 320x100 works only on mobile-supported slots
  const mob = { width: 320, height: 100 };
  assert.equal(isCreativeCompatibleWithSlot(mob, "AD01", "mobile").compatible, true);
  assert.equal(isCreativeCompatibleWithSlot(mob, "AD09", "mobile").compatible, false);

  const compat = getCompatibleSlotsForDimensions(970, 90, "desktop").map((s) => s.slotId);
  assert.deepEqual(compat, ["AD02", "AD03", "AD04", "AD07", "AD08"]);
});

test("extractImageDimensions parses real PNG, JPEG, and WebP VP8X binary headers", () => {
  // Synthetic PNG header: 970 x 90
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const pv = new DataView(png.buffer);
  pv.setUint32(16, 970, false);
  pv.setUint32(20, 90, false);
  assert.deepEqual(extractImageDimensions(png), {
    width: 970,
    height: 90,
    format: "png",
    mimeType: "image/png",
  });

  // Synthetic WebP VP8X header: 320 x 100
  const webp = new Uint8Array(30);
  webp.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  webp.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  webp.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
  const w1 = 319;
  const h1 = 99;
  webp[24] = w1 & 0xff;
  webp[25] = (w1 >> 8) & 0xff;
  webp[26] = (w1 >> 16) & 0xff;
  webp[27] = h1 & 0xff;
  webp[28] = (h1 >> 8) & 0xff;
  webp[29] = (h1 >> 16) & 0xff;
  assert.deepEqual(extractImageDimensions(webp), {
    width: 320,
    height: 100,
    format: "webp",
    mimeType: "image/webp",
  });

  // Synthetic JPEG SOF0 header: 728 x 90
  const jpg = new Uint8Array(28);
  jpg.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08], 0);
  const jv = new DataView(jpg.buffer);
  jv.setUint16(7, 90, false);
  jv.setUint16(9, 728, false);
  assert.deepEqual(extractImageDimensions(jpg), {
    width: 728,
    height: 90,
    format: "jpeg",
    mimeType: "image/jpeg",
  });

  // Corrupt / non-image bytes return null
  assert.equal(extractImageDimensions(new Uint8Array([1, 2, 3, 4])), null);
});

test("findCreativeUsage tracks multi-slot campaign references accurately", () => {
  const creative = { id: "cr-1", publicUrl: "https://example.com/ad-970x90.webp" };
  const campaigns = [
    {
      id: "camp-1",
      name: "GeoDoctrine",
      slotId: "AD02",
      status: "active",
      priority: 10,
      desktopImageUrl: creative.publicUrl,
      altText: "ad",
      destinationUrl: "https://geodoctrine.vercel.app/",
      deviceTarget: "all",
      excludedCategories: [],
      impressions: 0,
      viewableImpressions: 0,
      clicks: 0,
      createdAt: "",
      updatedAt: "",
      assignments: [
        { slotId: "AD02", enabled: true, deviceTarget: "all", desktopCreativeId: "cr-1", desktopImageUrl: creative.publicUrl },
        { slotId: "AD04", enabled: true, deviceTarget: "desktop", desktopCreativeId: "cr-1", desktopImageUrl: creative.publicUrl },
      ],
    },
  ];
  const usage = findCreativeUsage(creative, campaigns);
  assert.equal(usage.length, 2);
  assert.deepEqual(
    usage.map((u) => u.slotId),
    ["AD02", "AD04"]
  );
});

test("Server actions and UI enforce direct uploads, binary checks, and strict slot validation", () => {
  const creativeActions = fs.readFileSync(path.join(root, "src/lib/actions/adCreativeActions.ts"), "utf8");
  assert.match(creativeActions, /requireAdAdmin\(\)/);
  assert.match(creativeActions, /verifyAdCreativeMagicBytes/);
  assert.match(creativeActions, /extractImageDimensions/);
  assert.match(creativeActions, /publications-private/);
  assert.match(creativeActions, /yuvakshar-media/);

  const managerActions = fs.readFileSync(path.join(root, "src/lib/actions/adManagerActions.ts"), "utf8");
  assert.match(managerActions, /isCreativeCompatibleWithSlot/);

  const client = fs.readFileSync(path.join(root, "src/components/ads/AdManagerV2Client.tsx"), "utf8");
  assert.doesNotMatch(client, /placeholder=\{hi \? "डेस्कटॉप क्रिएटिव URL"/);
  assert.doesNotMatch(client, /placeholder=\{hi \? "मोबाइल क्रिएटिव URL/);
  assert.match(client, /AdCreativeLibraryPanel/);
  assert.match(client, /dynamic\(\(\) => import\("\.\/AdCreativeEditorModal"\)/);
});
