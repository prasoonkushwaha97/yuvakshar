import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { validateStrongPassword } from "../src/lib/security/passwordPolicy.ts";
import {
  GENERIC_LOGIN_ERROR_HI,
  GENERIC_RECOVERY_SENT_HI,
  GENERIC_VERIFICATION_SENT_HI,
  getRemainingCooldownSeconds,
  isRecentAuthTimestamp,
} from "../src/lib/security/authGuards.ts";

test("strong password policy rejects weak, common, short, and email-derived passwords", () => {
  assert.equal(validateStrongPassword("short").valid, false);
  assert.equal(validateStrongPassword("password123").valid, false);
  assert.equal(validateStrongPassword("Yuvakshar123").valid, false);
  assert.equal(validateStrongPassword("1234567890").valid, false);
  assert.equal(validateStrongPassword("aaaaaaaaaa").valid, false);
  assert.equal(validateStrongPassword("Prasoon#2026", "prasoon@example.com").valid, false);
  const noSpecial = validateStrongPassword("Abcdefgh12", "reader@example.com");
  assert.equal(noSpecial.valid, false);
  assert.ok(noSpecial.errorsHi.some((e) => e.includes("विशेष चिह्न")));

  const strong = validateStrongPassword("Kalam#Sahitya9", "reader@example.com");
  assert.equal(strong.valid, true);
  assert.equal(strong.score, 4);
});

test("cooldown helper prevents verification/recovery email resend abuse", () => {
  const now = 1_000_000;
  assert.equal(getRemainingCooldownSeconds(null, 60_000, now), 0);
  assert.equal(getRemainingCooldownSeconds(now - 10_000, 60_000, now), 50);
  assert.equal(getRemainingCooldownSeconds(now - 60_000, 60_000, now), 0);
  assert.equal(getRemainingCooldownSeconds(now - 120_000, 60_000, now), 0);
});

test("recent authentication check enforces freshness window", () => {
  const now = Date.parse("2026-12-27T06:00:00Z");
  assert.equal(isRecentAuthTimestamp("2026-12-27T05:45:00Z", 30, now), true);
  assert.equal(isRecentAuthTimestamp("2026-12-27T05:00:00Z", 30, now), false);
  assert.equal(isRecentAuthTimestamp(null, 30, now), false);
  assert.equal(isRecentAuthTimestamp("not-a-date", 30, now), false);
});

test("generic auth messages avoid account enumeration", () => {
  assert.ok(GENERIC_LOGIN_ERROR_HI.length > 10);
  assert.match(GENERIC_RECOVERY_SENT_HI, /यदि/);
  assert.match(GENERIC_VERIFICATION_SENT_HI, /यदि/);
});

test("server-side AAL2 MFA enforcement helper is wired to sensitive actions", () => {
  const rbac = fs.readFileSync(path.resolve("src/lib/rbacService.ts"), "utf8");
  const mag = fs.readFileSync(path.resolve("src/lib/actions/magazineActions.ts"), "utf8");

  assert.match(rbac, /export async function requireStepUpMfaIfEnrolled/);
  assert.match(rbac, /nextLevel === "aal2" && currentLevel !== "aal2"/);
  assert.match(mag, /requireStepUpMfaIfEnrolled/);
});
