import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildBookSpreads,
  findSpreadIndexForPage,
  getEffectiveSpreadMode,
  clampZoom,
  getSpreadNeighborPages,
  computeFitScale,
  buildReaderDeepLink,
  formatSpreadLabel,
} from "../src/components/magazine/reader/spreadUtils.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

function readRel(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("buildBookSpreads handles 1-page, 2-page, odd 5-page, even 6-page, and single mode", () => {
  assert.deepEqual(buildBookSpreads(1, "double"), [[1]]);
  assert.deepEqual(buildBookSpreads(2, "double"), [[1], [2]]);
  assert.deepEqual(buildBookSpreads(5, "double"), [[1], [2, 3], [4, 5]]);
  assert.deepEqual(buildBookSpreads(6, "double"), [[1], [2, 3], [4, 5], [6]]);
  assert.deepEqual(buildBookSpreads(4, "single"), [[1], [2], [3], [4]]);
  assert.deepEqual(buildBookSpreads(0, "double"), [[1]]);
});

test("findSpreadIndexForPage resolves pages safely across spreads", () => {
  const spreads = buildBookSpreads(6, "double");
  assert.equal(findSpreadIndexForPage(spreads, 1), 0);
  assert.equal(findSpreadIndexForPage(spreads, 2), 1);
  assert.equal(findSpreadIndexForPage(spreads, 3), 1);
  assert.equal(findSpreadIndexForPage(spreads, 6), 3);
  assert.equal(findSpreadIndexForPage(spreads, 99), 3);
  assert.equal(findSpreadIndexForPage(spreads, -5), 0);
});

test("getEffectiveSpreadMode forces single-page on mobile (< 768px)", () => {
  assert.equal(getEffectiveSpreadMode("double", 390), "single");
  assert.equal(getEffectiveSpreadMode("auto", 767), "single");
  assert.equal(getEffectiveSpreadMode("auto", 820), "single");
  assert.equal(getEffectiveSpreadMode("auto", 1024), "double");
  assert.equal(getEffectiveSpreadMode("single", 1440), "single");
  assert.equal(getEffectiveSpreadMode("double", 900), "double");
});

test("clampZoom and computeFitScale keep sane non-distorted bounds", () => {
  assert.equal(clampZoom(0.1), 0.75);
  assert.equal(clampZoom(5.0), 3.0);
  assert.equal(clampZoom(1.5), 1.5);
  assert.equal(clampZoom(Number.NaN), 1);

  const singleFit = computeFitScale(595, 842, 1200, 800, "page", false);
  const doubleFit = computeFitScale(595, 842, 1200, 800, "page", true);
  assert.ok(singleFit > 0.3 && singleFit <= 2.6);
  assert.ok(doubleFit > 0.3 && doubleFit <= singleFit);
});

test("getSpreadNeighborPages returns unique adjacent page numbers", () => {
  const spreads = buildBookSpreads(8, "double"); // [[1], [2,3], [4,5], [6,7], [8]]
  assert.deepEqual(getSpreadNeighborPages(spreads, 1, 1), [1, 4, 5]);
  assert.deepEqual(getSpreadNeighborPages(spreads, 0, 2), [2, 3, 4, 5]);
  assert.deepEqual(getSpreadNeighborPages(spreads, 4, 1), [6, 7]);
});

test("buildReaderDeepLink and formatSpreadLabel format cleanly", () => {
  assert.equal(buildReaderDeepLink("december-2026", 1, 12), "/magazine/read/december-2026");
  assert.equal(buildReaderDeepLink("december-2026", 5, 12), "/magazine/read/december-2026?page=5");
  assert.equal(buildReaderDeepLink("december-2026", 50, 12), "/magazine/read/december-2026?page=12");
  assert.equal(formatSpreadLabel([1]), "1");
  assert.equal(formatSpreadLabel([2, 3]), "2–3");
});

test("Digital Magazine 2.0 prohibits PDF download buttons and PDF color inversion", () => {
  const files = [
    "src/components/magazine/MagazineLibraryClient.tsx",
    "src/components/magazine/MagazinePdfReader.tsx",
    "src/components/magazine/reader/PdfPageCanvas.tsx",
    "src/components/magazine/reader/MagazineFlipbook.tsx",
    "src/components/magazine/reader/MagazineScrollView.tsx",
    "src/components/magazine/reader/ReaderPanels.tsx",
  ];
  for (const f of files) {
    const src = readRel(f);
    assert.ok(!src.includes("invert("), `Color inversion found in ${f}`);
    assert.ok(!/\bdownload=/.test(src), `Download attribute found in ${f}`);
    assert.ok(!src.includes("डाउनलोड"), `Download label found in ${f}`);
  }
});

test("Digital Magazine 2.0 enforces visibility-aware analytics, bounded LRU cache, and real outline", () => {
  const reader = readRel("src/components/magazine/MagazinePdfReader.tsx");
  assert.ok(reader.includes("visibilityState"), "Must track visibility-aware engaged reading time");
  assert.ok(reader.includes("BoundedPageRenderCache"), "Must use bounded LRU page cache");
  assert.ok(reader.includes("BoundedThumbnailCache"), "Must use bounded LRU thumbnail cache");
  assert.ok(reader.includes("onProgress"), "Must wire real PDF.js download progress");
  assert.ok(reader.includes("requestFullscreen"), "Must support browser fullscreen with fallback");
  assert.ok(reader.includes("QuoteCardModal"), "Must retain QuoteCardModal sharing");
  assert.ok(reader.includes("isPreview"), "Must preserve admin preview flag");

  const panels = readRel("src/components/magazine/reader/ReaderPanels.tsx");
  assert.ok(panels.includes("getOutline"), "Must read real PDF outline instead of fake TOC");

  const flipbook = readRel("src/components/magazine/reader/MagazineFlipbook.tsx");
  assert.ok(flipbook.includes("rotateY"), "Must perform 3D CSS paper page-turn animation");
  assert.ok(flipbook.includes("prefers-reduced-motion"), "Must respect reduced-motion preference");
  assert.ok(flipbook.includes("isAnimatingRef"), "Must lock against overlapping rapid flips");
});

test("Magazine routes preserve canonical SEO, ISR library caching, and admin preview noindex", () => {
  const libPage = readRel("src/app/(public)/magazine/page.tsx");
  assert.ok(libPage.includes("revalidate = 60"), "Library page must keep ISR revalidate=60");
  assert.ok(libPage.includes("canonicalPath:") || libPage.includes("canonical:"), "Library page must declare canonical URL");

  const readPage = readRel("src/app/(public)/magazine/read/[issue]/page.tsx");
  assert.ok(readPage.includes("canonicalPath:") || readPage.includes("canonical:"), "Reader route must declare canonical URL");
  assert.ok(readPage.includes("coverImage={edition.cover_image}"), "Reader route must pass coverImage");

  const issuePage = readRel("src/app/(public)/magazine/[issue]/page.tsx");
  assert.ok(issuePage.includes("canonicalPath:") || issuePage.includes("canonical:"), "Issue route must declare canonical URL");
  assert.ok(issuePage.includes("noIndex: true") || issuePage.includes("index: false"), "Missing issue must return noindex");

  const adminPreview = readRel("src/app/admin/magazine/preview/[id]/page.tsx");
  assert.ok(adminPreview.includes("index: false"), "Admin preview must return noindex");
  assert.ok(adminPreview.includes("isPreview"), "Admin preview must pass isPreview");
});

test("Flipbook double-page spread renders seamlessly with 0px gap and zero static spine shadow", () => {
  const pageCanvas = readRel("src/components/magazine/reader/PdfPageCanvas.tsx");
  assert.ok(!pageCanvas.includes("spineSide"), "Static spineSide gradients must be removed");
  assert.ok(!pageCanvas.includes("bg-gradient-to-l from-black"), "No static left spine gradient allowed");
  assert.ok(!pageCanvas.includes("bg-gradient-to-r from-black"), "No static right spine gradient allowed");

  const flipbook = readRel("src/components/magazine/reader/MagazineFlipbook.tsx");
  assert.ok(!flipbook.includes("center spine seam"), "Static 1px spine seam overlay must be removed");
  assert.ok(!flipbook.includes("w-[1px] bg-black/15"), "No static 1px dark divider allowed between pages");
  assert.ok(flipbook.includes('gap: "0px"'), "Spread container must enforce exact 0px gap");
  assert.ok(flipbook.includes("rounded-none border-0 m-0 p-0"), "Inner page junction must have zero rounding/border/margin");
  assert.ok(flipbook.includes("{flip && ("), "Transition shadows must remain strictly gated behind active flip state");
});

test("Account Drawer gates Newsroom CMS strictly to Founder, Admin, and Editor roles", async () => {
  const { canAccessNewsroomCms } = await import("../src/lib/security/safe.ts");
  assert.equal(canAccessNewsroomCms("Founder"), true);
  assert.equal(canAccessNewsroomCms("founder"), true);
  assert.equal(canAccessNewsroomCms("Admin"), true);
  assert.equal(canAccessNewsroomCms("editor"), true);
  assert.equal(canAccessNewsroomCms("Member"), false);
  assert.equal(canAccessNewsroomCms("Subscriber"), false);
  assert.equal(canAccessNewsroomCms("superadmin"), false);
  assert.equal(canAccessNewsroomCms(null), false);
  assert.equal(canAccessNewsroomCms(undefined), false);

  const navConfig = readRel("src/config/navigation.config.ts");
  assert.ok(navConfig.includes('labelHi: "न्यूज़रूम प्रबंधन"'), "Hindi Newsroom CMS label required");
  assert.ok(navConfig.includes('labelEn: "Newsroom CMS"'), "English Newsroom CMS label required");
  assert.ok(navConfig.includes('href: "/admin", icon: LayoutDashboard, staffOnly: true'), "Newsroom CMS link must be staffOnly");

  const drawer = readRel("src/components/layout/AppDrawer.tsx");
  assert.ok(drawer.includes("canAccessNewsroomCms"), "AppDrawer must enforce canonical CMS visibility check");
  assert.ok(drawer.includes("useReducedMotion"), "AppDrawer must respect prefers-reduced-motion");
  assert.ok(drawer.includes("useGlobalNotifications"), "AppDrawer must show real unread notification count");
  assert.ok(drawer.includes('aria-modal="true"'), "AppDrawer must be accessible modal dialog");
  assert.ok(drawer.includes("Escape"), "AppDrawer must close on Escape");
  assert.ok(drawer.includes("safe-area-inset"), "AppDrawer must support mobile safe-area insets");
  assert.ok(drawer.includes("prevFocusRef"), "AppDrawer must restore focus on close");

  const adminShell = readRel("src/components/admin/shell/AdminShell.tsx");
  assert.ok(adminShell.includes('shell.viewSite'), "AdminShell must retain View Website option");
});
