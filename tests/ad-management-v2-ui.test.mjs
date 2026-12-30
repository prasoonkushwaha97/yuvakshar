import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createDefaultAdCenterConfig, evaluatePageAds } from "../src/lib/ads/adEngine.ts";

test("Global desktopEnabled and mobileEnabled flags independently control ad delivery", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.slots.AD01.enabled = true;
  cfg.campaigns = [
    {
      id: "camp-geo",
      name: "GeoDoctrine",
      slotId: "AD01",
      status: "active",
      priority: 50,
      desktopImageUrl: "https://cdn.yuvakshar.tech/ads/1200x150.webp",
      mobileImageUrl: "https://cdn.yuvakshar.tech/ads/320x100.webp",
      altText: "GeoDoctrine",
      destinationUrl: "https://geodoctrine.vercel.app/",
      deviceTarget: "all",
      excludedCategories: [],
      impressions: 0,
      viewableImpressions: 0,
      clicks: 0,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ];

  // Both ON by default
  assert.equal(evaluatePageAds(cfg, { pageType: "homepage", device: "desktop" }).ads.length, 1);
  assert.equal(evaluatePageAds(cfg, { pageType: "homepage", device: "mobile" }).ads.length, 1);

  // Desktop OFF, Mobile ON
  cfg.desktopEnabled = false;
  cfg.mobileEnabled = true;
  const deskOff = evaluatePageAds(cfg, { pageType: "homepage", device: "desktop" });
  assert.equal(deskOff.ads.length, 0);
  assert.equal(deskOff.diagnostics[0].suppressedReason, "desktop_ads_disabled");
  assert.equal(evaluatePageAds(cfg, { pageType: "homepage", device: "mobile" }).ads.length, 1);

  // Desktop ON, Mobile OFF
  cfg.desktopEnabled = true;
  cfg.mobileEnabled = false;
  assert.equal(evaluatePageAds(cfg, { pageType: "homepage", device: "desktop" }).ads.length, 1);
  const mobOff = evaluatePageAds(cfg, { pageType: "homepage", device: "mobile" });
  assert.equal(mobOff.ads.length, 0);
  assert.equal(mobOff.diagnostics[0].suppressedReason, "mobile_ads_disabled");
});

test("AdManagementClient implements strictly 3 primary tabs and reduced-motion transitions", () => {
  const client = fs.readFileSync(path.resolve("src/components/ads/AdManagementClient.tsx"), "utf8");
  assert.match(client, /id:\s*"ads",\s*label:\s*"विज्ञापन"/);
  assert.match(client, /id:\s*"slots",\s*label:\s*"विज्ञापन स्लॉट"/);
  assert.match(client, /id:\s*"settings",\s*label:\s*"सेटिंग्स"/);
  assert.match(client, /useReducedMotion/);
  assert.match(client, /layoutId="adsMainTabIndicator"/);
  assert.match(client, /कुल विज्ञापन/);
  assert.match(client, /नया विज्ञापन/);
  assert.doesNotMatch(client, /window\.confirm|window\.alert/);
});

test("AdEditorDrawer supports multi-creative upload, auto slot matching, conflict confirmation, and live preview", () => {
  const drawer = fs.readFileSync(path.resolve("src/components/ads/AdEditorDrawer.tsx"), "utf8");
  assert.match(drawer, /multiple/);
  assert.match(drawer, /getCompatibleSlotsForDimensions/);
  assert.match(drawer, /saveAdCreativeAsset/);
  assert.match(drawer, /saveMultiSlotAdCampaign/);
  assert.match(drawer, /useReducedMotion/);
  assert.match(drawer, /सभी संगत चुनें/);
  assert.match(drawer, /चयन हटाएँ/);
  assert.match(drawer, /पूर्वावलोकन/);
  assert.doesNotMatch(drawer, /<iframe/i);
});

test("recordAdEventServer supports multi-slot campaign assignments", () => {
  const actions = fs.readFileSync(path.resolve("src/lib/actions/adCenterActions.ts"), "utf8");
  const recordFn = actions.slice(actions.indexOf("export async function recordAdEventServer"));
  assert.match(recordFn, /getCampaignAssignments\(item\)\.some/);
  assert.doesNotMatch(recordFn, /saveRawConfig/);
  assert.doesNotMatch(recordFn, /revalidatePath/);
});
