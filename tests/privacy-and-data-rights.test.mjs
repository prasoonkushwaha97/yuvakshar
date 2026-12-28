import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  PRIVACY_POLICY_DATE_HI,
  PRIVACY_CONTACT_EMAIL,
  PRIVACY_REQUEST_TYPES,
  PRIVACY_REQUEST_STATUSES,
  CONSENT_PURPOSE_KEYS,
  canTransitionPrivacyStatus,
  isCancellableByUser,
  generatePrivacyReferenceCode,
  sanitizePrivacyExportPayload,
  exportPayloadToCsv,
  isValidPrivacyEmail,
} from "../src/lib/privacy/privacyCore.ts";
const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Privacy RBAC enforces least privilege (Founder & Admin only; Editor & Member denied)", () => {
  const permsSrc = read("src/domains/users/permissions.ts");
  assert.match(permsSrc, /manage_privacy_requests:\s*boolean/);

  const founderBlock = permsSrc.slice(permsSrc.indexOf("Founder: {"), permsSrc.indexOf("Admin: {"));
  const adminBlock = permsSrc.slice(permsSrc.indexOf("Admin: {"), permsSrc.indexOf("Editor: {"));
  const editorBlock = permsSrc.slice(permsSrc.indexOf("Editor: {"), permsSrc.indexOf("Member: {"));
  const memberBlock = permsSrc.slice(permsSrc.indexOf("Member: {"));

  assert.match(founderBlock, /manage_privacy_requests:\s*true/);
  assert.match(adminBlock, /manage_privacy_requests:\s*true/);
  assert.match(editorBlock, /manage_privacy_requests:\s*false/);
  assert.match(memberBlock, /manage_privacy_requests:\s*false/);
});

test("Privacy lifecycle transitions enforce valid workflow states", () => {
  assert.equal(canTransitionPrivacyStatus("submitted", "under_review"), true);
  assert.equal(canTransitionPrivacyStatus("under_review", "identity_verification_required"), true);
  assert.equal(canTransitionPrivacyStatus("under_review", "completed"), true);
  assert.equal(canTransitionPrivacyStatus("partially_completed", "completed"), true);

  // Terminal states cannot reopen illegally
  assert.equal(canTransitionPrivacyStatus("completed", "submitted"), false);
  assert.equal(canTransitionPrivacyStatus("rejected", "under_review"), false);
  assert.equal(canTransitionPrivacyStatus("cancelled", "approved"), false);

  assert.equal(isCancellableByUser("submitted"), true);
  assert.equal(isCancellableByUser("under_review"), true);
  assert.equal(isCancellableByUser("completed"), false);
  assert.equal(isCancellableByUser("in_progress"), false);
});

test("generatePrivacyReferenceCode produces unique uppercase YVX-PRV- codes", () => {
  const ref = generatePrivacyReferenceCode("ab12cd34ef56");
  assert.equal(ref, "YVX-PRV-AB12CD34");
  assert.match(generatePrivacyReferenceCode(), /^YVX-PRV-[A-F0-9]{8}$/);
});

test("sanitizePrivacyExportPayload strips secrets, tokens, hashes, and internal notes", () => {
  const dirty = {
    account: { id: "u1", email: "user@example.com", password_hash: "secret", access_token: "tok" },
    nested: {
      safe: "hello",
      mfa_secret: "TOTP",
      recovery_codes: ["abc"],
      internal_notes: "admin eyes only",
      review_notes: "confidential",
      service_role_key: "srk",
    },
    items: [{ id: "1", title: "My article", refresh_token: "rt" }],
  };
  const clean = sanitizePrivacyExportPayload(dirty);
  assert.equal(clean.account.email, "user@example.com");
  assert.equal("password_hash" in clean.account, false);
  assert.equal("access_token" in clean.account, false);
  assert.equal(clean.nested.safe, "hello");
  assert.equal("mfa_secret" in clean.nested, false);
  assert.equal("recovery_codes" in clean.nested, false);
  assert.equal("internal_notes" in clean.nested, false);
  assert.equal("review_notes" in clean.nested, false);
  assert.equal("service_role_key" in clean.nested, false);
  assert.equal("refresh_token" in clean.items[0], false);
});

test("exportPayloadToCsv neutralizes CSV formula injection and strips forbidden fields", () => {
  const csv = exportPayloadToCsv({
    profile: { name: "=SUM(A1:A2)", bio: "Safe bio", password: "nope" },
  });
  assert.match(csv, /"'=SUM\(A1:A2\)"/);
  assert.match(csv, /"Safe bio"/);
  assert.doesNotMatch(csv, /password|nope/);
});

test("isValidPrivacyEmail accepts valid emails and rejects invalid ones", () => {
  assert.equal(isValidPrivacyEmail("reader@yuvakshar.tech"), true);
  assert.equal(isValidPrivacyEmail("not-an-email"), false);
  assert.equal(isValidPrivacyEmail(""), false);
});

test("Public /privacy-policy matches /editorial-policy formal Hindi Server Component standard", () => {
  const src = read("src/app/(public)/privacy-policy/page.tsx");
  assert.doesNotMatch(src, /"use client"/);
  assert.match(src, /export function generateMetadata/);
  assert.match(src, /गोपनीयता नीति/);
  assert.match(src, /PRIVACY_CONTACT_EMAIL/);
  assert.match(src, /\/settings\/privacy/);
  assert.match(src, /\/contact/);
  assert.match(src, /\/editorial-policy/);
  assert.match(src, /\/advertising-policy/);
  // Must NOT contain outdated June 10 2026 policy date or numbered headings
  assert.doesNotMatch(src, /10 जून 2026/);
  assert.doesNotMatch(src, /<h2[^>]*>\s*\d+\./);
  assert.equal(PRIVACY_POLICY_DATE_HI, "28 दिसंबर 2026");
  assert.equal(PRIVACY_REQUEST_TYPES.length, 8);
  assert.equal(PRIVACY_REQUEST_STATUSES.length, 10);
  assert.equal(CONSENT_PURPOSE_KEYS.length, 5);
});

test("Migration 063 and rollback enable RLS, private bucket, and preserve existing tables", () => {
  const sql = read("supabase/migrations/20261228000001_063_privacy_and_data_rights.sql");
  const rollback = read("supabase/rollbacks/063_privacy_and_data_rights_rollback.sql");

  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.privacy_requests/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.privacy_request_internal_notes/);
  assert.match(sql, /ALTER TABLE public\.privacy_request_internal_notes ENABLE ROW LEVEL SECURITY/);
  assert.doesNotMatch(
    sql.slice(sql.indexOf("CREATE TABLE IF NOT EXISTS public.privacy_requests"), sql.indexOf("CREATE TABLE IF NOT EXISTS public.privacy_request_internal_notes")),
    /internal_notes\s+text/
  );
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.privacy_request_events/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.user_consent_records/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.privacy_export_jobs/);
  assert.match(sql, /ALTER TABLE public\.privacy_requests ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /'privacy-exports'/);
  assert.match(sql, /false,/); // private bucket (public = false)
  assert.doesNotMatch(sql, /DROP TABLE/i);
  assert.match(rollback, /DROP TABLE IF EXISTS public\.privacy_request_internal_notes/);
  assert.match(rollback, /DROP TABLE IF EXISTS public\.privacy_requests/);

  const cleanup = read("src/app/api/privacy/cleanup-exports/route.ts");
  assert.match(cleanup, /timingSafeEqual/);
  assert.match(cleanup, /CRON_SECRET/);
  assert.match(cleanup, /status:\s*"expired"/);
  assert.match(cleanup, /storage_path:\s*null/);
});

test("Privacy centre and CMS page reuse MfaStepUpProvider and separate internal notes", () => {
  const userPage = read("src/app/(public)/settings/privacy/page.tsx");
  const adminPage = read("src/app/admin/users/privacy-requests/page.tsx");
  const actions = read("src/lib/actions/privacyActions.ts");

  assert.match(userPage, /MfaStepUpProvider/);
  assert.match(userPage, /runWithMfaRetry/);
  assert.match(adminPage, /useMfaStepUp/);
  assert.match(adminPage, /runWithMfaRetry/);
  assert.match(actions, /requireStepUpMfaIfEnrolled/);
  assert.match(actions, /manage_privacy_requests/);
  // User-facing query in getMyPrivacyOverview must NOT select internal_notes
  const overviewSection = actions.slice(actions.indexOf("getMyPrivacyOverview"), actions.indexOf("submitPrivacyRequest"));
  assert.doesNotMatch(overviewSection, /internal_notes/);
});
