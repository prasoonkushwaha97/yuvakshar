import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MFA_REQUIRED_CODE,
  ROLE_CONFLICT_CODE,
  isMfaRequiredResult,
  isRoleConflictResult,
  isValidTotpCode,
  classifySupabaseMfaError,
} from "../src/lib/security/mfaError.ts";

const ROOT = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("isMfaRequiredResult matches structured MFA_REQUIRED code only", () => {
  assert.equal(isMfaRequiredResult({ success: false, code: MFA_REQUIRED_CODE }), true);
  assert.equal(isMfaRequiredResult({ ok: false, code: "MFA_REQUIRED", error: "any" }), true);

  // Must NEVER match Hindi or English prose strings without the machine-readable code
  assert.equal(
    isMfaRequiredResult({ success: false, error: "कृपया पहले MFA सत्यापित करें।" }),
    false
  );
  assert.equal(
    isMfaRequiredResult({ success: false, error: "MFA verification required (AAL2)." }),
    false
  );
  assert.equal(isMfaRequiredResult(null), false);
  assert.equal(isMfaRequiredResult(undefined), false);
  assert.equal(isMfaRequiredResult("MFA_REQUIRED"), false);
  assert.equal(isMfaRequiredResult({ code: "ROLE_CONFLICT" }), false);
});

test("isRoleConflictResult matches structured ROLE_CONFLICT code only", () => {
  assert.equal(isRoleConflictResult({ success: false, code: ROLE_CONFLICT_CODE }), true);
  assert.equal(isRoleConflictResult({ success: false, code: "MFA_REQUIRED" }), false);
  assert.equal(isRoleConflictResult({ success: false, error: "Role changed" }), false);
  assert.equal(isRoleConflictResult(null), false);
});

test("isValidTotpCode validates strictly 6 numeric digits", () => {
  assert.equal(isValidTotpCode("123456"), true);
  assert.equal(isValidTotpCode("000000"), true);
  assert.equal(isValidTotpCode(" 482910 "), true);

  assert.equal(isValidTotpCode(""), false);
  assert.equal(isValidTotpCode("12345"), false);
  assert.equal(isValidTotpCode("1234567"), false);
  assert.equal(isValidTotpCode("12a456"), false);
  assert.equal(isValidTotpCode("123-456"), false);
});

test("classifySupabaseMfaError maps Supabase auth errors to safe categories", () => {
  assert.equal(classifySupabaseMfaError(new Error("Invalid TOTP code entered")), "invalid_code");
  assert.equal(classifySupabaseMfaError({ message: "Challenge has expired" }), "expired_challenge");
  assert.equal(classifySupabaseMfaError({ message: "JWT expired / session invalid" }), "session_expired");
  assert.equal(classifySupabaseMfaError({ message: "429 too many requests" }), "rate_limited");
  assert.equal(classifySupabaseMfaError({ message: "Network request failed (fetch)" }), "network_error");
  assert.equal(classifySupabaseMfaError({ message: "Factor not found" }), "no_factor");
  assert.equal(classifySupabaseMfaError(new Error("Something unexpected")), "unknown");
});

test("MfaStepUpProvider is centralized, portaled, real-API backed, and mounted in AdminProviders", () => {
  const providerSrc = read("src/components/admin/security/MfaStepUpProvider.tsx");
  const adminProvidersSrc = read("src/components/admin/providers/AdminProviders.tsx");

  assert.match(adminProvidersSrc, /<MfaStepUpProvider locale=\{locale\}>/);
  assert.match(providerSrc, /createPortal\(/);
  assert.match(providerSrc, /document\.body/);
  assert.match(providerSrc, /--admin-z-modal/);
  assert.match(providerSrc, /supabase\.auth\.mfa\.getAuthenticatorAssuranceLevel/);
  assert.match(providerSrc, /supabase\.auth\.mfa\.listFactors/);
  assert.match(providerSrc, /supabase\.auth\.mfa\.challengeAndVerify/);
  assert.match(providerSrc, /supabase\.auth\.getSession/);
  assert.match(providerSrc, /currentLevel === "aal2"/);
  assert.match(providerSrc, /\/settings\/security/);

  // Must not log TOTP codes or bypass MFA
  assert.doesNotMatch(providerSrc, /console\.(log|info|debug|warn|error)\s*\([^)]*code/);
  assert.doesNotMatch(providerSrc, /localStorage\.setItem\([^)]*totp|localStorage\.setItem\([^)]*mfa/i);
});

test("All server actions protected by requireStepUpMfaIfEnrolled return structured MFA_REQUIRED", () => {
  const rbacSrc = read("src/lib/rbacService.ts");
  const userActionsSrc = read("src/lib/actions/userManagementActions.ts");
  const magActionsSrc = read("src/lib/actions/magazineActions.ts");

  assert.match(rbacSrc, /code:\s*(MFA_REQUIRED_CODE|"MFA_REQUIRED")/);
  assert.match(userActionsSrc, /ROLE_CONFLICT_CODE/);
  assert.match(userActionsSrc, /expectedCurrentRole/);
  assert.match(userActionsSrc, /MFA_REQUIRED_CODE|MFA_REQUIRED/);
  assert.match(magActionsSrc, /code:\s*"MFA_REQUIRED"/);
});

test("All CMS UI callers wire runWithMfaRetry and guard cancelled/conflict states", () => {
  const usersPageSrc = read("src/app/admin/users/page.tsx");
  const magDelegationSrc = read("src/components/magazine/MagazineDelegationPanel.tsx");
  const magMgmtSrc = read("src/components/magazine/MagazineManagementClient.tsx");

  // Users page wraps all 6 MFA-protected actions
  const matches = usersPageSrc.match(/runWithMfaRetry\(/g) || [];
  assert.equal(matches.length, 6, `Expected 6 runWithMfaRetry calls in admin/users/page.tsx, found ${matches.length}`);
  assert.match(usersPageSrc, /isRoleConflictResult/);
  assert.match(usersPageSrc, /currentRoleSlug/);

  // Magazine callers
  assert.match(magDelegationSrc, /runWithMfaRetry\(/);
  assert.match(magMgmtSrc, /runWithMfaRetry\(/);
});
