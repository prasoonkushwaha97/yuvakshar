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
  normalizePublicationCategoryParam,
  canTransitionPublicationStatus,
  validatePublicationForPublish,
  isValidPublicationSlug,
  sanitizePublicationSlug,
  isValidPdfSignature,
  getAdaptiveShelfMode,
  normalizePublicationSortParam,
  isValidImageMagicBytes,
  isSafePublicationStoragePath,
  validatePublicationUploadFile,
  getCategoryFieldGroup,
  PUBLICATION_TYPE_LABELS,
  MAX_PUBLICATION_PDF_BYTES,
  MAX_PUBLICATION_COVER_BYTES,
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

test("adaptMagazineToPublicationSummary maps real magazine_issues columns safely", () => {
  const item = adaptMagazineToPublicationSummary({
    id: "abc-123",
    slug: "dec-2026-issue",
    title: "दिसंबर 2026 अंक",
    editorial_note: "मासिक संस्करण संपादकीय टिप्पणी",
    edition_label: "विशेष मासिक अंक",
    month: 12,
    year: 2026,
    cover_image: "https://example.com/cover.jpg",
    published_at: "2026-12-01T00:00:00Z",
    is_featured: true,
  });
  assert.equal(item.source, "magazine");
  assert.equal(item.publicationType, "magazine");
  assert.equal(item.format, "pdf");
  assert.equal(item.subtitle, "विशेष मासिक अंक");
  assert.equal(item.summary, "मासिक संस्करण संपादकीय टिप्पणी");
  assert.equal(item.href, "/magazine/dec-2026-issue");
  assert.equal(item.readHref, "/magazine/read/dec-2026-issue");
  assert.equal(item.isFeatured, true);

  // Fallback subtitle built from month/year when edition_label is null
  const fallback = adaptMagazineToPublicationSummary({
    id: "def-456",
    slug: "nov-2026",
    title: "November 2026",
    month: 11,
    year: 2026,
  });
  assert.equal(fallback.subtitle, "नवंबर 2026");
});

test("normalizePublicationCategoryParam supports category values and friendly aliases", () => {
  assert.equal(normalizePublicationCategoryParam(undefined), "all");
  assert.equal(normalizePublicationCategoryParam("all"), "all");
  assert.equal(normalizePublicationCategoryParam("magazine"), "magazine");
  assert.equal(normalizePublicationCategoryParam("पत्रिका"), "magazine");
  assert.equal(normalizePublicationCategoryParam("special_issue"), "special_issue");
  assert.equal(normalizePublicationCategoryParam("books"), "booklet");
  assert.equal(normalizePublicationCategoryParam("unknown"), "all");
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

test("Unified /publications query selects valid magazine_issues columns only", () => {
  const actions = read("src/lib/actions/publicationActions.ts");
  const magBlockStart = actions.indexOf('.from("magazine_issues")');
  assert.ok(magBlockStart > -1);
  const magBlock = actions.slice(magBlockStart, magBlockStart + 320);
  assert.match(magBlock, /editorial_note/);
  assert.match(magBlock, /edition_label/);
  assert.doesNotMatch(magBlock, /issue_label/);
  assert.doesNotMatch(magBlock, /\bdescription\b/);
  assert.match(actions, /sourceErrors/);
  assert.match(actions, /totalAllPublished/);
});

test("Public navigation, About page, sitemap, /magazine redirect, and ad-free rules are intact", () => {
  const navCfg = read("src/config/navigation.config.ts");
  const footer = read("src/components/layout/Footer.tsx");
  const about = read("src/app/(public)/about/page.tsx");
  const sitemap = read("src/app/sitemap.ts");
  const magPage = read("src/app/(public)/magazine/page.tsx");
  const pubPage = read("src/app/(public)/publications/page.tsx");

  assert.match(navCfg, /labelHi:\s*"प्रकाशन"/);
  assert.match(navCfg, /href:\s*"\/publications"/);
  assert.match(navCfg, /href:\s*"\/publications\?category=magazine"/);
  assert.match(footer, /href="\/publications"/);
  assert.match(about, /युवाक्षर प्रकाशन/);
  assert.match(sitemap, /\/publications/);
  assert.match(magPage, /redirect\("\/publications\?category=magazine"\)/);
  assert.doesNotMatch(pubPage, /PublicAdSlot|AD07|AD08/);
  const client = read("src/components/publications/PublicationsLibraryClient.tsx");
  assert.match(client, /फ़िल्टर हटाएँ/);
  assert.match(client, /कोई प्रकाशित सामग्री उपलब्ध नहीं है/);
});

test("Migration 065 and unified admin publication management preserve records and remove duplicate studio button", () => {
  const mig065 = read("supabase/migrations/20261228000003_065_unified_publication_categories.sql");
  const rb065 = read("supabase/rollbacks/065_unified_publication_categories_rollback.sql");
  const adminPub = read("src/app/admin/publications/page.tsx");
  const adminMag = read("src/app/admin/magazine/page.tsx");

  assert.match(mig065, /ADD COLUMN IF NOT EXISTS publication_type text NOT NULL DEFAULT 'magazine'/);
  assert.match(mig065, /magazine_issues_publication_type_check/);
  assert.doesNotMatch(mig065, /DROP TABLE|DELETE FROM/i);
  assert.match(rb065, /DROP COLUMN IF EXISTS publication_type/);

  // Single create button, no separate पत्रिका स्टूडियो button in /admin/publications
  assert.doesNotMatch(adminPub, /पत्रिका स्टूडियो/);
  assert.match(adminPub, /नया प्रकाशन/);
  assert.match(adminMag, /redirect\("\/admin\/publications"\)/);

  // Category override is honored in the shared adapter without breaking /magazine/read links
  const special = adaptMagazineToPublicationSummary({
    id: "mag-special-1",
    slug: "annual-special",
    title: "वार्षिक विशेषांक",
    publication_type: "special_issue",
    page_count: 29,
  });
  assert.equal(special.publicationType, "special_issue");
  assert.equal(special.pageCount, 29);
  assert.equal(special.readHref, "/magazine/read/annual-special");
});

test("Editorial Publication Gallery supports adaptive layouts, horizontal nav, and contextual explorer", () => {
  assert.equal(getAdaptiveShelfMode(0), "empty");
  assert.equal(getAdaptiveShelfMode(1), "single");
  assert.equal(getAdaptiveShelfMode(2), "single-shelf");
  assert.equal(getAdaptiveShelfMode(4), "single-shelf");
  assert.equal(getAdaptiveShelfMode(12), "multi-shelf");
  assert.equal(getAdaptiveShelfMode(13), "paginated");

  assert.equal(normalizePublicationSortParam(undefined), "latest");
  assert.equal(normalizePublicationSortParam("oldest"), "oldest");
  assert.equal(normalizePublicationSortParam("title"), "title");
  assert.equal(normalizePublicationSortParam("invalid"), "latest");

  const client = read("src/components/publications/PublicationsLibraryClient.tsx");
  // No introductory header, tagline, description, dynamic count, or permanent sidebars
  assert.doesNotMatch(client, /विचारों की दुनिया।/);
  assert.doesNotMatch(client, /पत्रिकाएँ, शोध, साहित्य और ज्ञान का संग्रह।/);
  assert.doesNotMatch(client, /कुल \$\{total\} प्रकाशन/);
  assert.doesNotMatch(client, /<header/);
  assert.doesNotMatch(client, /<aside/);
  assert.match(client, /प्रकाशन पढ़ें/);
  assert.match(client, /साझा करें/);
  assert.match(client, /motion-reduce:transition-none/);
  assert.match(client, /bg-\[#FAF8F4\] dark:bg-\[#191714\]/);
  assert.match(client, /aria-modal="true"/);
  assert.match(client, /loadRecentReadingPositions/);
  assert.match(client, /popstate/);
});

test("Upload validators enforce allowlist, size limits, magic bytes, and path safety", () => {
  // Valid cover & PDF
  assert.equal(
    validatePublicationUploadFile({
      kind: "cover",
      mimeType: "image/webp",
      fileSize: 1024 * 500,
      fileName: "cover.webp",
    }).ok,
    true
  );
  assert.equal(
    validatePublicationUploadFile({
      kind: "pdf",
      mimeType: "application/pdf",
      fileSize: 1024 * 1024 * 2,
      fileName: "report.pdf",
    }).ok,
    true
  );

  // Oversize cover (>5MB) and oversize PDF (>50MB)
  assert.equal(
    validatePublicationUploadFile({
      kind: "cover",
      mimeType: "image/jpeg",
      fileSize: MAX_PUBLICATION_COVER_BYTES + 1,
      fileName: "big.jpg",
    }).ok,
    false
  );
  assert.equal(
    validatePublicationUploadFile({
      kind: "pdf",
      mimeType: "application/pdf",
      fileSize: MAX_PUBLICATION_PDF_BYTES + 1,
      fileName: "huge.pdf",
    }).ok,
    false
  );

  // Unsupported MIME types
  assert.equal(
    validatePublicationUploadFile({
      kind: "cover",
      mimeType: "image/svg+xml",
      fileSize: 1000,
      fileName: "evil.svg",
    }).ok,
    false
  );
  assert.equal(
    validatePublicationUploadFile({
      kind: "pdf",
      mimeType: "application/x-msdownload",
      fileSize: 1000,
      fileName: "bad.exe",
    }).ok,
    false
  );

  // Magic bytes verification (JPEG, PNG, WebP)
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const fake = new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(isValidImageMagicBytes(jpeg, "image/jpeg"), true);
  assert.equal(isValidImageMagicBytes(png, "image/png"), true);
  assert.equal(isValidImageMagicBytes(webp, "image/webp"), true);
  assert.equal(isValidImageMagicBytes(fake, "image/jpeg"), false);

  // Storage path traversal & cross-prefix protection
  assert.equal(isSafePublicationStoragePath("drafts/user-1/cover-1.webp", "drafts/user-1/"), true);
  assert.equal(isSafePublicationStoragePath("drafts/user-2/cover-1.webp", "drafts/user-1/"), false);
  assert.equal(isSafePublicationStoragePath("drafts/user-1/../user-2/a.pdf", "drafts/user-1/"), false);
  assert.equal(isSafePublicationStoragePath("/drafts/user-1/a.pdf", "drafts/user-1/"), false);
});

test("Category field groups and composer drawer match unified upload spec", () => {
  assert.equal(getCategoryFieldGroup("magazine"), "issue");
  assert.equal(getCategoryFieldGroup("special_issue"), "issue");
  assert.equal(getCategoryFieldGroup("report"), "document");
  assert.equal(getCategoryFieldGroup("document"), "document");
  assert.equal(getCategoryFieldGroup("research_publication"), "document");
  assert.equal(getCategoryFieldGroup("booklet"), "book");
  assert.equal(getCategoryFieldGroup("literary_collection"), "book");
  assert.equal(getCategoryFieldGroup("special_story"), "general");
  assert.equal(getCategoryFieldGroup(""), "general");

  assert.equal(PUBLICATION_TYPE_LABELS.booklet.hi, "पुस्तक / पुस्तिका");
  assert.equal(PUBLICATION_TYPE_LABELS.document.hi, "दस्तावेज़");

  const drawer = read("src/components/admin/publications/PublicationComposerDrawer.tsx");
  assert.match(drawer, /श्रेणी चुनें/);
  assert.match(drawer, /कवर अपलोड करें/);
  assert.match(drawer, /PDF अपलोड करें/);
  assert.match(drawer, /URL से जोड़ें/);
  assert.match(drawer, /pb-\[max\(0\.75rem,env\(safe-area-inset-bottom\)\)\]/);
  assert.match(drawer, /createPublicationUploadSignedUrl/);
  assert.match(drawer, /finalizePublicationUpload/);
});
