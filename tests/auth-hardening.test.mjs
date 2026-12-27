import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(rel), "utf8");

test("default logout uses current-device scope (local) and exposes global logout separately", () => {
  const cms = read("src/store/CmsContext.tsx");
  const dash = read("src/components/layout/DashboardLayout.tsx");

  assert.match(cms, /const logoutUser = async[\s\S]*?signOut\(\{\s*scope:\s*"local"\s*\}\)/);
  assert.match(cms, /const logoutAllDevices = async[\s\S]*?signOut\(\{\s*scope:\s*"global"\s*\}\)/);
  assert.match(dash, /signOut\(\{\s*scope:\s*"local"\s*\}\)/);
});

test("article submission requires verified email while private drafts stay allowed immediately", () => {
  const src = read("src/lib/actions/userSubmissionActions.ts");
  assert.match(src, /if\s*\(!isDraft\s*&&\s*!user\.email_confirmed_at\)/);
  assert.match(src, /ईमेल पता सत्यापित करें/);
});

test("settingsActions allows future_2fa_enabled and logs only allowlisted non-secret security events", () => {
  const src = read("src/lib/actions/settingsActions.ts");
  assert.match(src, /ALLOWED_SETTINGS_CATEGORIES\s*=\s*new Set\([\s\S]*?"future_2fa_enabled"/);
  assert.match(src, /export async function logSecurityEvent/);
  assert.match(src, /PASSWORD_CHANGED/);
  assert.match(src, /MFA_ENROLLED/);
  assert.match(src, /LOGOUT_ALL_DEVICES/);
  assert.doesNotMatch(src, /password\s*:/i);
});

test("account security dashboard wires real Supabase TOTP MFA, 3 logout scopes, and canonical Hindi role label", () => {
  const src = read("src/app/(public)/settings/security/page.tsx");
  assert.match(src, /supabase\.auth\.mfa\.listFactors/);
  assert.match(src, /supabase\.auth\.mfa\.enroll/);
  assert.match(src, /supabase\.auth\.mfa\.challengeAndVerify/);
  assert.match(src, /supabase\.auth\.mfa\.unenroll/);
  assert.match(src, /getRoleLabelHi/);
  assert.match(src, /इस डिवाइस से लॉग आउट करें/);
  assert.match(src, /अन्य सभी डिवाइस से लॉग आउट करें/);
  assert.match(src, /सभी डिवाइस से लॉग आउट करें/);
});

test("auth callback continues to block external OAuth providers", () => {
  const src = read("src/app/auth/callback/route.ts");
  assert.match(src, /provider === "google"/);
  assert.match(src, /oauth_disabled/);
});
