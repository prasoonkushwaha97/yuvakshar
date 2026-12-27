import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  MAX_MAGAZINE_PDF_BYTES,
  buildEditionSlug,
  canDeleteMagazineRole,
  canPublishMagazineRole,
  canUploadMagazineRole,
  clampPageNumber,
  formatBytes,
  formatDurationCompact,
  formatEditionMonthYear,
  getEditionReaderUrl,
  getEditionShareUrl,
  getSafeFilename,
  getStatusLabelHi,
  neutralizeCsvCell,
  normalizeMagazineStatus,
  sanitizeExcerpt,
  validateMonthYear,
} from "../src/lib/magazine/types.ts";

test("Magazine month/year validation rejects invalid values and accepts valid range", () => {
  assert.equal(validateMonthYear(7, 2026).valid, true);
  assert.equal(validateMonthYear(0, 2026).valid, false);
  assert.equal(validateMonthYear(13, 2026).valid, false);
  assert.equal(validateMonthYear(5, 1999).valid, false);
  assert.equal(validateMonthYear(5, 2101).valid, false);
});

test("Magazine Hindi month/year formatter handles edition labels and fallbacks", () => {
  assert.equal(formatEditionMonthYear(7, 2026), "जुलाई 2026");
  assert.equal(formatEditionMonthYear(7, 2026, "July 2026", "विशेषांक"), "जुलाई 2026 · विशेषांक");
  assert.equal(formatEditionMonthYear(null, null, "July 2026"), "July 2026");
});

test("Magazine slug builder supports multiple editions in the same month without collision", () => {
  const s1 = buildEditionSlug(7, 2026);
  const s2 = buildEditionSlug(7, 2026, "Special 2");
  const s3 = buildEditionSlug(7, 2026, null, "ab12cd");
  assert.equal(s1, "july-2026");
  assert.equal(s2, "july-2026-special-2");
  assert.equal(s3, "july-2026-ab12cd");
  assert.notEqual(s1, s2);
  assert.notEqual(s1, s3);
});

test("Magazine publication states normalize strictly to draft, scheduled, published, unpublished", () => {
  assert.equal(normalizeMagazineStatus("Published"), "published");
  assert.equal(normalizeMagazineStatus("scheduled"), "scheduled");
  assert.equal(normalizeMagazineStatus("archived"), "unpublished");
  assert.equal(normalizeMagazineStatus("unpublished"), "unpublished");
  assert.equal(normalizeMagazineStatus("unknown"), "draft");
  assert.equal(getStatusLabelHi("published"), "प्रकाशित");
  assert.equal(getStatusLabelHi("draft"), "ड्राफ्ट");
  assert.equal(getStatusLabelHi("scheduled"), "निर्धारित");
  assert.equal(getStatusLabelHi("unpublished"), "अप्रकाशित");
});

test("Magazine role helpers enforce upload vs publish vs Founder-only delete", () => {
  assert.equal(canUploadMagazineRole("Editor"), true);
  assert.equal(canUploadMagazineRole("Admin"), true);
  assert.equal(canUploadMagazineRole("Founder"), true);
  assert.equal(canUploadMagazineRole("Member"), false);
  assert.equal(canUploadMagazineRole("Subscriber"), false);
  assert.equal(canUploadMagazineRole("Managing Editor"), false);
  assert.equal(canUploadMagazineRole("Editor-in-Chief"), false);

  assert.equal(canPublishMagazineRole("Editor", "e1", null), false);
  assert.equal(canPublishMagazineRole("Editor", "e1", "e2"), false);
  assert.equal(canPublishMagazineRole("Editor", "e1", "e1"), true);
  assert.equal(canPublishMagazineRole("Admin", "a1", "a1"), false);
  assert.equal(canPublishMagazineRole("Founder", "f1", null), true);

  assert.equal(canDeleteMagazineRole("Founder"), true);
  assert.equal(canDeleteMagazineRole("Admin"), false);
  assert.equal(canDeleteMagazineRole("Editor"), false);
});

test("Page clamping, excerpt sanitization, URLs, and safe filenames work cleanly", () => {
  assert.equal(clampPageNumber(-3, 20), 1);
  assert.equal(clampPageNumber(99, 20), 20);
  assert.equal(clampPageNumber("5", 20), 5);
  assert.equal(clampPageNumber("abc", 20), 1);

  assert.equal(sanitizeExcerpt("  नमस्ते   दुनिया  ", 10), "नमस्ते दुन");
  assert.equal(getEditionReaderUrl("july-2026", 4), "/magazine/read/july-2026?page=4");
  assert.equal(getEditionReaderUrl("july-2026", 1), "/magazine/read/july-2026");

  const shareUrl = getEditionShareUrl("https://www.yuvakshar.tech", "july-2026", 3, "एक सुंदर उद्धरण");
  assert.ok(shareUrl.startsWith("https://www.yuvakshar.tech/magazine/july-2026?"));
  assert.ok(shareUrl.includes("page=3"));

  assert.equal(getSafeFilename("../../evil file.pdf"), "evil-file.pdf");
  assert.equal(formatBytes(MAX_MAGAZINE_PDF_BYTES), "50 MB");
  assert.equal(formatDurationCompact(125), "2m 5s");
});

test("CSV export neutralizes spreadsheet formula injection", () => {
  assert.equal(neutralizeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(neutralizeCsvCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(neutralizeCsvCell("normal,value"), '"normal,value"');
});

test("Migration 054 is non-destructive, separates private/public buckets, and stores no PII in analytics", () => {
  const sqlPath = path.resolve("supabase/migrations/20261225000003_054_magazine_reconstruction.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  assert.ok(!/DROP TABLE\s+IF\s+EXISTS\s+public\.magazines/i.test(sql));
  assert.ok(!/DROP TABLE\s+IF\s+EXISTS\s+public\.magazine_issues/i.test(sql));
  assert.ok(sql.includes("'magazine-private', 'magazine-private', false"));
  assert.ok(sql.includes("'magazine-published', 'magazine-published', true"));
  assert.ok(sql.includes("magazine_issues_founder_delete"));

  // Ensure analytics table block does not declare user_id or ip_address
  const analyticsMatch = sql.match(/CREATE TABLE IF NOT EXISTS public\.magazine_analytics_events[\s\S]*?\);/);
  assert.ok(analyticsMatch, "analytics table definition must exist");
  assert.ok(!/\buser_id\b/i.test(analyticsMatch[0]));
  assert.ok(!/\bip_address\b/i.test(analyticsMatch[0]));
});
