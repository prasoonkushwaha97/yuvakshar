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

test("active members can submit articles immediately without email verification block; suspended remain blocked", () => {
  const src = read("src/lib/actions/userSubmissionActions.ts");
  const modal = read("src/components/yuvakshar/AuthModal.tsx");
  assert.doesNotMatch(src, /!isDraft\s*&&\s*!user\.email_confirmed_at/);
  assert.match(src, /profileRow\.status\.toLowerCase\(\)\s*!==\s*"active"/);
  assert.match(modal, /PASSWORD_POLICY_LABEL_HI/);
  assert.match(modal, /minLength=\{MIN_PASSWORD_LENGTH\}/);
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
