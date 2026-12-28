import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  PUBLICATION_TYPES,
  PUBLICATION_FORMATS,
  PUBLICATION_STATUSES,
  PUBLICATION_DOWNLOAD_POLICIES,
  DOCUMENT_ROLES,
  DOCUMENT_PRIVACY_REVIEW_STATUSES,
  adaptMagazineToPublicationSummary,
  canTransitionPublicationStatus,
  validatePublicationForPublish,
  isValidPublicationSlug,
  sanitizePublicationSlug,
  isValidPdfSignature,
} from "../src/lib/publications/publicationsCore.ts";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Classification enums match Yuvakshar Publications specification", () => {
  assert.equal(PUBLICATION_TYPES.length, 8);
  assert.deepEqual([...PUBLICATION_FORMATS], ["web", "pdf", "hybrid"]);
  assert.equal(PUBLICATION_STATUSES.length, 9);
  assert.equal(PUBLICATION_DOWNLOAD_POLICIES.length, 3);
  assert.equal(DOCUMENT_ROLES.length, 4);
  assert.equal(DOCUMENT_PRIVACY_REVIEW_STATUSES.length, 4);
});

test("adaptMagazineToPublicationSummary preserves canonical /magazine URLs without duplication", () => {
  const item = adaptMagazineToPublicationSummary({
    id: "abc-123",
    slug: "dec-2026-issue",
    title: "दिसंबर 2026 अंक",
    description: "मासिक संस्करण",
    cover_image: "https://example.com/cover.jpg",
    published_at: "2026-12-01T00:00:00Z",
    is_featured: true,
  });
  assert.equal(item.source, "magazine");
  assert.equal(item.publicationType, "magazine");
  assert.equal(item.format, "pdf");
  assert.equal(item.href, "/magazine/dec-2026-issue");
  assert.equal(item.readHref, "/magazine/read/dec-2026-issue");
  assert.equal(item.isFeatured, true);
});

test("validatePublicationForPublish enforces format requirements and blocks private_editorial", () => {
  assert.equal(
    validatePublicationForPublish({
      title: "शोध प्रतिवेदन",
      slug: "research-2026",
      format: "web",
      webContent: "यह एक पर्याप्त लंबाई का शोध प्रतिवेदन है।",
      downloadPolicy: "allow_download",
    }).ok,
    true
  );
  assert.equal(
    validatePublicationForPublish({
      title: "PDF रिपोर्ट",
      slug: "pdf-report",
      format: "pdf",
      webContent: "",
      pdfUrl: null,
    }).ok,
    false
  );
  assert.equal(
    validatePublicationForPublish({
      title: "निजी दस्तावेज",
      slug: "private-doc",
      format: "pdf",
      pdfUrl: "https://example.com/doc.pdf",
      downloadPolicy: "private_editorial",
    }).ok,
    false
  );
  assert.equal(
    validatePublicationForPublish({
      title: "हाइब्रिड प्रकाशन",
      slug: "hybrid-pub",
      format: "hybrid",
      webContent: "यह एक पर्याप्त लंबाई का शोध प्रतिवेदन है।",
      pdfUrl: null,
    }).ok,
    false
  );
});

test("Status transitions enforce editorial workflow rules", () => {
  assert.equal(canTransitionPublicationStatus("draft", "submitted_for_review"), true);
  assert.equal(canTransitionPublicationStatus("approved", "published"), true);
  assert.equal(canTransitionPublicationStatus("published", "unpublished"), true);
  assert.equal(canTransitionPublicationStatus("published", "draft"), false);
  assert.equal(canTransitionPublicationStatus("archived", "published"), false);
});

test("Slug helpers handle Hindi/Devanagari and ASCII safely", () => {
  assert.equal(isValidPublicationSlug("special-report-2026"), true);
  assert.equal(isValidPublicationSlug("विशेषांक-2026"), true);
  assert.equal(isValidPublicationSlug("-invalid"), false);
  assert.equal(isValidPublicationSlug("has space"), false);
  assert.equal(sanitizePublicationSlug("  Special Report 2026! "), "special-report-2026");
});

test("isValidPdfSignature checks real %PDF- magic bytes", () => {
  assert.equal(isValidPdfSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])), true);
  assert.equal(isValidPdfSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), false);
  assert.equal(isValidPdfSignature(new Uint8Array([0x25, 0x50])), false);
});

test("Migration 064 and rollback are strictly additive and enable RLS", () => {
  const sql = read("supabase/migrations/20261228000002_064_yuvakshar_publications.sql");
  const rollback = read("supabase/rollbacks/064_yuvakshar_publications_rollback.sql");

  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.publications/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.publication_documents/);
  assert.match(sql, /ALTER TABLE public\.publications ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /privacy_review_status = 'approved_public'/);
  assert.match(sql, /'publications-private'/);
  assert.match(sql, /'publications-public'/);
  assert.doesNotMatch(sql, /DROP TABLE/i);
  assert.match(rollback, /DROP TABLE IF EXISTS public\.publications/);
});

test("Public navigation, About page, sitemap, and ad-free rules are intact", () => {
  const navCfg = read("src/config/navigation.config.ts");
  const footer = read("src/components/layout/Footer.tsx");
  const about = read("src/app/(public)/about/page.tsx");
  const sitemap = read("src/app/sitemap.ts");
  const magPage = read("src/app/(public)/magazine/page.tsx");
  const pubPage = read("src/app/(public)/publications/page.tsx");

  assert.match(navCfg, /labelHi:\s*"प्रकाशन"/);
  assert.match(navCfg, /href:\s*"\/publications"/);
  assert.match(footer, /href="\/publications"/);
  assert.match(about, /युवाक्षर प्रकाशन/);
  assert.match(sitemap, /\/publications/);
  assert.match(sitemap, /\/magazine/);
  // Existing magazine retains AD07/AD08; /publications remains advertisement-free
  assert.match(magPage, /AD07/);
  assert.match(magPage, /AD08/);
  assert.doesNotMatch(pubPage, /PublicAdSlot|AD07|AD08/);
});
