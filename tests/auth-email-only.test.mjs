import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const FORBIDDEN_PATTERNS = [
  /signInWithOAuth/i,
  /\bloginWithGoogle\b/,
  /google\.reader@gmail\.com/i,
  /Google से जारी रखें/,
  /Continue with Google/i,
  /या ईमेल का उपयोग करें/,
  /Or use email/i,
];

test("No Google OAuth initiation code or UI labels remain anywhere in src/", () => {
  const files = walkFiles(SRC_DIR);
  assert.ok(files.length > 0, "Expected source files under src/");

  const violations = [];
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.test(content)) {
        violations.push(`${path.relative(ROOT, file)} matched ${pattern}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found forbidden Google OAuth references:\n${violations.join("\n")}`
  );
});

test("Password reset route exists and supports recovery verification + password update", () => {
  const resetPage = path.join(ROOT, "src/app/(public)/reset-password/page.tsx");
  assert.ok(fs.existsSync(resetPage), "Expected /reset-password page to exist");

  const content = fs.readFileSync(resetPage, "utf8");
  assert.match(content, /updateUser\s*\(\s*\{\s*password/);
  assert.match(content, /verifyOtp/);
  assert.match(content, /exchangeCodeForSession/);
  assert.match(content, /PASSWORD_RECOVERY/);
  assert.match(content, /minLength=\{?8\}?|length\s*<\s*8/);
});

test("proxy.ts blocks direct Google and OAuth initiation URLs", () => {
  const proxyFile = path.join(ROOT, "src/proxy.ts");
  const content = fs.readFileSync(proxyFile, "utf8");

  assert.match(content, /\/auth\/google/);
  assert.match(content, /\/api\/auth\/google/);
  assert.match(content, /\/login\/google/);
  assert.match(content, /oauth_disabled/);
  assert.match(content, /provider.*google|google.*provider/i);
});

test("auth/callback route restricts callback handling strictly to email verification and recovery", () => {
  const callbackFile = path.join(ROOT, "src/app/auth/callback/route.ts");
  const content = fs.readFileSync(callbackFile, "utf8");

  assert.match(content, /oauth_disabled/);
  assert.match(content, /ALLOWED_EMAIL_OTP_TYPES/);
  assert.match(content, /verifyOtp/);
  assert.match(content, /exchangeCodeForSession/);
  assert.doesNotMatch(content, /signInWithOAuth/i);
});

test("package.json contains no Google OAuth dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
  const oauthDeps = Object.keys(allDeps).filter((name) =>
    /google-auth|passport-google|oauth|next-auth/i.test(name)
  );
  assert.deepEqual(oauthDeps, [], `Unexpected OAuth deps: ${oauthDeps.join(", ")}`);
});

test("AuthModal preserves email/password features without Google button or separator", () => {
  const modalFile = path.join(ROOT, "src/components/yuvakshar/AuthModal.tsx");
  const content = fs.readFileSync(modalFile, "utf8");

  assert.match(content, /loginUser/);
  assert.match(content, /registerUser/);
  assert.match(content, /sendPasswordReset/);
  assert.match(content, /resendVerificationEmail/);
  assert.match(content, /rememberMe/);
  assert.match(content, /EyeOff/);
  assert.doesNotMatch(content, /handleGoogleLogin|GoogleAuth|accounts\.google\.com/i);
});

test("Migration 053 fixes handle_new_user() NOT NULL username crash with least-privilege Subscriber role", () => {
  const mig053 = path.join(ROOT, "supabase/migrations/20261225000002_053_fix_handle_new_user_signup.sql");
  assert.ok(fs.existsSync(mig053), "Expected migration 053 to exist");

  const sql = fs.readFileSync(mig053, "utf8");
  assert.match(sql, /INSERT INTO public\.profiles \(id, name, username, role, status, created_at\)/i);
  assert.match(sql, /'Subscriber'/);
  assert.match(sql, /SET search_path = public/i);
  assert.match(sql, /ON CONFLICT \(id\) DO NOTHING/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.handle_new_user\(\) FROM PUBLIC, anon, authenticated/i);
  assert.doesNotMatch(sql, /assigned_role\s*:=\s*'Super Admin'/i);
});

test("registerUser returns structured safe Hindi errors and settingsActions matches user_login_history schema", () => {
  const cms = fs.readFileSync(path.join(ROOT, "src/store/CmsContext.tsx"), "utf8");
  assert.match(cms, /needsEmailVerification/);
  assert.match(cms, /database error saving new user/);
  assert.match(cms, /data\.user\.identities\.length === 0/);
  assert.match(cms, /\.ilike\("username", escapedUsername\)/);

  const settingsActions = fs.readFileSync(path.join(ROOT, "src/lib/actions/settingsActions.ts"), "utf8");
  assert.match(settingsActions, /device_info,\s*success/);
  assert.doesNotMatch(settingsActions, /device_type,\s*status/);
});
