import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAdReportCsv,
  createDefaultAdCenterConfig,
  evaluatePageAds,
  findSafeInArticleParagraphIndex,
  isAllowedAdCreativeMime,
  neutralizeCsvCell,
  normalizeAdCenterConfig,
  sanitizeAdDestinationUrl,
} from "../src/lib/ads/adEngine.ts";

function sampleCampaign(overrides = {}) {
  return {
    id: "camp-1",
    name: "Test Direct Campaign",
    slotId: "AD01",
    status: "active",
    priority: 100,
    desktopImageUrl: "https://cdn.yuvakshar.tech/ads/d.webp",
    mobileImageUrl: "https://cdn.yuvakshar.tech/ads/m.webp",
    altText: "स्पॉन्सर्ड विज्ञापन",
    destinationUrl: "https://example.org/landing",
    label: "विज्ञापन",
    deviceTarget: "all",
    excludedCategories: [],
    startAt: "2026-01-01T00:00:00Z",
    endAt: "2028-01-01T00:00:00Z",
    impressions: 120,
    viewableImpressions: 80,
    clicks: 6,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

test("Ad Center defaults strictly OFF with zero campaigns", () => {
  const cfg = createDefaultAdCenterConfig();
  assert.equal(cfg.globalEnabled, false);
  assert.equal(cfg.campaigns.length, 0);
  for (const id of ["AD01", "AD02", "AD03", "AD04", "AD05", "AD06", "AD07", "AD08"]) {
    assert.equal(cfg.slots[id].enabled, false);
  }
  const res = evaluatePageAds(cfg, { pageType: "homepage" });
  assert.deepEqual(res.ads, []);
  assert.ok(res.diagnostics.every((d) => d.suppressedReason === "global_ads_disabled"));
});

test("Excluded areas permanently return zero ads even when global & slots are ON", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  for (const slot of Object.values(cfg.slots)) slot.enabled = true;
  cfg.campaigns = [sampleCampaign()];
  for (const pageType of ["magazine_reader", "chaupal", "auth", "admin", "error", "preview"]) {
    const res = evaluatePageAds(cfg, { pageType });
    assert.deepEqual(res.ads, []);
  }
});

test("Single slot ON with active campaign renders only that slot", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.slots.AD01.enabled = true;
  cfg.campaigns = [sampleCampaign({ id: "c1", slotId: "AD01" }), sampleCampaign({ id: "c2", slotId: "AD02" })];
  const res = evaluatePageAds(cfg, { pageType: "homepage", now: new Date("2026-12-27T00:00:00Z") });
  assert.equal(res.ads.length, 1);
  assert.equal(res.ads[0].slotId, "AD01");
  assert.equal(res.ads[0].campaignId, "c1");
});

test("Page caps strictly limit simultaneously rendered ads", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.pageCaps.homepage = 2;
  cfg.slots.AD01.enabled = true;
  cfg.slots.AD02.enabled = true;
  cfg.slots.AD03.enabled = true;
  cfg.campaigns = [
    sampleCampaign({ id: "c1", slotId: "AD01" }),
    sampleCampaign({ id: "c2", slotId: "AD02" }),
    sampleCampaign({ id: "c3", slotId: "AD03" }),
  ];
  const res = evaluatePageAds(cfg, { pageType: "homepage", now: new Date("2026-12-27T00:00:00Z") });
  assert.equal(res.ads.length, 2);
  const capped = res.diagnostics.find((d) => d.suppressedReason === "page_cap_reached");
  assert.ok(capped);
});

test("Expired, future, draft, and paused campaigns are suppressed", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.slots.AD01.enabled = true;
  const now = new Date("2026-12-27T00:00:00Z");

  for (const [label, overrides, expected] of [
    ["expired", { endAt: "2026-06-01T00:00:00Z" }, "expired"],
    ["future", { startAt: "2027-06-01T00:00:00Z" }, "not_started"],
    ["draft", { status: "draft" }, "status_draft"],
    ["paused", { status: "paused" }, "status_paused"],
  ]) {
    cfg.campaigns = [sampleCampaign(overrides)];
    const res = evaluatePageAds(cfg, { pageType: "homepage", now });
    assert.equal(res.ads.length, 0, label);
    assert.equal(res.diagnostics.find((d) => d.slotId === "AD01").suppressedReason, expected);
  }
});

test("Priority selection and category exclusions work deterministically", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.slots.AD06.enabled = true;
  cfg.campaigns = [
    sampleCampaign({ id: "low", slotId: "AD06", priority: 10 }),
    sampleCampaign({ id: "high", slotId: "AD06", priority: 90, excludedCategories: ["sensitive"] }),
  ];
  const now = new Date("2026-12-27T00:00:00Z");
  assert.equal(evaluatePageAds(cfg, { pageType: "article", now }).ads[0].campaignId, "high");
  assert.equal(
    evaluatePageAds(cfg, { pageType: "article", categorySlug: "sensitive", now }).ads[0].campaignId,
    "low"
  );
});

test("Device targeting filters desktop vs mobile correctly", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.slots.AD01.enabled = true;
  cfg.campaigns = [sampleCampaign({ deviceTarget: "mobile" })];
  const now = new Date("2026-12-27T00:00:00Z");
  assert.equal(evaluatePageAds(cfg, { pageType: "homepage", device: "desktop", now }).ads.length, 0);
  assert.equal(evaluatePageAds(cfg, { pageType: "homepage", device: "mobile", now }).ads.length, 1);
});

test("Unsafe URLs and invalid MIME types are rejected", () => {
  assert.equal(sanitizeAdDestinationUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeAdDestinationUrl("data:text/html,xss"), null);
  assert.equal(sanitizeAdDestinationUrl("vbscript:msgbox(1)"), null);
  assert.equal(sanitizeAdDestinationUrl("//evil.com/path"), null);
  assert.equal(sanitizeAdDestinationUrl("/about"), "/about");
  assert.equal(sanitizeAdDestinationUrl("https://yuvakshar.tech"), "https://yuvakshar.tech/");

  assert.equal(isAllowedAdCreativeMime("image/webp"), true);
  assert.equal(isAllowedAdCreativeMime("image/jpeg"), true);
  assert.equal(isAllowedAdCreativeMime("image/png"), true);
  assert.equal(isAllowedAdCreativeMime("image/svg+xml"), false);
  assert.equal(isAllowedAdCreativeMime("text/html"), false);
});

test("In-article safe paragraph insertion avoids lead, headings, quotes, and short posts", () => {
  assert.equal(findSafeInArticleParagraphIndex(["p1", "p2"]), -1);
  assert.equal(findSafeInArticleParagraphIndex(["lead", "p2", "<h2>H</h2>", "<blockquote>q</blockquote>", "body", "end"]), 4);
});

test("CSV export neutralizes spreadsheet formula injection", () => {
  assert.equal(neutralizeCsvCell("=cmd|' /C calc'!A0"), "\"'=cmd|' /C calc'!A0\"");
  const csv = buildAdReportCsv([sampleCampaign({ name: "+HYPERLINK('http://evil')" })]);
  assert.ok(csv.includes("\"\'+HYPERLINK("));
});

import fs from "node:fs";
import path from "node:path";
import {
  evaluatePageAdVariants,
  splitArticleMarkdownForInlineAd,
  validateAdCampaignSchedule,
  verifyAdCreativeMagicBytes,
} from "../src/lib/ads/adEngine.ts";

test("evaluatePageAdVariants enforces independent desktop/mobile fallback and page caps", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.pageCaps.homepage = 1;
  cfg.slots.AD01.enabled = true;
  cfg.slots.AD02.enabled = true;
  const now = new Date("2026-12-27T00:00:00Z");

  // AD01 has mobile-only high priority; AD02 has desktop-only lower priority.
  // With pageCap = 1, mobile MUST get AD01 and desktop MUST get AD02 (NOT blocked by AD01!).
  cfg.campaigns = [
    sampleCampaign({ id: "mob-top", slotId: "AD01", priority: 100, deviceTarget: "mobile" }),
    sampleCampaign({ id: "desk-mid", slotId: "AD02", priority: 80, deviceTarget: "desktop" }),
  ];

  const variants = evaluatePageAdVariants(cfg, { pageType: "homepage", now });
  const ad01 = variants.find((v) => v.slotId === "AD01");
  const ad02 = variants.find((v) => v.slotId === "AD02");
  assert.equal(ad01?.mobile?.campaignId, "mob-top");
  assert.equal(ad01?.desktop ?? null, null);
  assert.equal(ad02?.desktop?.campaignId, "desk-mid");
  assert.equal(ad02?.mobile ?? null, null);

  // Fallback inside same slot: high priority mobile-only falls back to desktop/all campaign on desktop
  cfg.campaigns = [
    sampleCampaign({ id: "mob-only", slotId: "AD01", priority: 100, deviceTarget: "mobile" }),
    sampleCampaign({ id: "all-fallback", slotId: "AD01", priority: 50, deviceTarget: "all" }),
  ];
  const fallback = evaluatePageAdVariants(cfg, { pageType: "homepage", now }).find((v) => v.slotId === "AD01");
  assert.equal(fallback?.mobile?.campaignId, "mob-only");
  assert.equal(fallback?.desktop?.campaignId, "all-fallback");
});

test("PublicAdSlot uses matchMedia before rendering or tracking device-targeted variants", () => {
  const src = fs.readFileSync(path.resolve("src/components/ads/PublicAdSlot.tsx"), "utf8");
  assert.match(src, /matchMedia\("\(max-width: 767px\)"\)/);
  assert.match(src, /data-ad-device=/);
  assert.match(src, /if \(!resolvedAd \|\| !viewport\) return;/);
});

test("normalizeAdCenterConfig fails closed on malformed data", () => {
  const cfg = normalizeAdCenterConfig(null);
  assert.equal(cfg.globalEnabled, false);
  assert.deepEqual(cfg.campaigns, []);
});

test("verifyAdCreativeMagicBytes checks actual file signatures and blocks spoofed files", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const fakeSvg = new Uint8Array(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"));

  assert.equal(verifyAdCreativeMagicBytes(jpeg), "image/jpeg");
  assert.equal(verifyAdCreativeMagicBytes(png), "image/png");
  assert.equal(verifyAdCreativeMagicBytes(webp), "image/webp");
  assert.equal(verifyAdCreativeMagicBytes(fakeSvg), null);
  assert.equal(verifyAdCreativeMagicBytes(new Uint8Array([1, 2, 3])), null);
});

test("validateAdCampaignSchedule enforces valid ISO bounds and startAt for scheduled campaigns", () => {
  assert.equal(validateAdCampaignSchedule({ status: "scheduled" }).ok, false);
  assert.equal(
    validateAdCampaignSchedule({
      status: "active",
      startAt: "2027-02-01T00:00:00Z",
      endAt: "2027-01-01T00:00:00Z",
    }).ok,
    false
  );
  assert.equal(
    validateAdCampaignSchedule({ status: "active", startAt: "not-a-date" }).ok,
    false
  );
  assert.equal(
    validateAdCampaignSchedule({
      status: "scheduled",
      startAt: "2027-01-01T00:00:00+05:30",
      endAt: "2027-01-31T23:59:59+05:30",
    }).ok,
    true
  );
});

test("splitArticleMarkdownForInlineAd splits long articles safely and skips short articles", () => {
  assert.equal(splitArticleMarkdownForInlineAd("para 1\n\npara 2"), null);
  const longDoc = [
    "Lead paragraph introducing the story.",
    "Second paragraph with context.",
    "## Subheading",
    "Third paragraph with details.",
    "Fourth paragraph concluding the piece.",
    "Fifth closing paragraph.",
  ].join("\n\n");
  const split = splitArticleMarkdownForInlineAd(longDoc, 4);
  assert.ok(split);
  assert.ok(split[0].includes("Third paragraph"));
  assert.ok(split[1].includes("Fourth paragraph"));
});

test("AD03 is wired on homepage; AD05/AD06 are strictly separated without substitution; analytics uses atomic RPC", () => {
  const home = fs.readFileSync(path.resolve("src/app/(public)/page.tsx"), "utf8");
  assert.match(home, /adBySlot\.get\("AD01"\)/);
  assert.match(home, /adBySlot\.get\("AD02"\)/);
  assert.match(home, /adBySlot\.get\("AD03"\)/);
  assert.match(home, /adBySlot\.get\("AD04"\)/);

  const articlePage = fs.readFileSync(path.resolve("src/app/(public)/articles/[slug]/page.tsx"), "utf8");
  assert.match(articlePage, /const inlineAd = articleAds\.find\(\(a\) => a\.slotId === "AD05"\) \|\| null;/);
  assert.match(articlePage, /const endAd = articleAds\.find\(\(a\) => a\.slotId === "AD06"\) \|\| null;/);
  assert.doesNotMatch(articlePage, /articleAds\[0\]/);

  const actions = fs.readFileSync(path.resolve("src/lib/actions/adCenterActions.ts"), "utf8");
  const recordFn = actions.slice(actions.indexOf("export async function recordAdEventServer"));
  assert.match(recordFn, /record_ad_event_atomic/);
  assert.doesNotMatch(recordFn, /saveRawConfig/);
  assert.doesNotMatch(recordFn, /revalidatePath/);
});
