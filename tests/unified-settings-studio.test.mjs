import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("SettingsLayout provides unified 6-module architecture with mobile overview and desktop sidebar", () => {
  const layout = read("src/app/(public)/settings/layout.tsx");
  for (const route of [
    "/settings/account",
    "/settings/security",
    "/settings/privacy",
    "/settings/notifications",
    "/settings/language",
    "/settings/appearance",
  ]) {
    assert.equal(layout.includes(route), true, `Missing module route ${route}`);
  }
  assert.match(layout, /isOverview/);
  assert.match(layout, /Back to Settings/);
  assert.match(layout, /सेटिंग्स पर लौटें/);
  assert.match(layout, /aria-current/);
});

test("Account Settings Studio includes compact preview, collapsible sections, localized username check, SocialLinksManager, and dirty-tracked save", () => {
  const page = read("src/app/(public)/settings/account/page.tsx");
  assert.match(page, /checkUsernameAvailability/);
  assert.match(page, /checkSeqRef/);
  assert.match(page, /SettingsSection/);
  assert.match(page, /SocialLinksManager/);
  assert.match(page, /isDirty/);
  assert.match(page, /beforeunload/);
  assert.match(page, /BIO_MAX_LENGTH/);
  assert.match(page, /यह यूज़रनेम उपलब्ध है/);
  assert.match(page, /Username is available/);
  assert.equal(page.includes("✓ Username available"), false);
});

test("SocialLinksManager preserves all 8 platforms and blocks unsafe URL protocols", () => {
  const mgr = read("src/components/settings/SocialLinksManager.tsx");
  assert.match(mgr, /javascript\|data\|vbscript\|file/);
  assert.match(mgr, /noopener noreferrer/);
  assert.match(mgr, /availableToAdd/);
});

test("checkUsernameAvailability enforces syntax, reserved usernames, and case-insensitive DB lookup", () => {
  const actions = read("src/lib/actions/settingsActions.ts");
  assert.match(actions, /export async function checkUsernameAvailability/);
  assert.match(actions, /isUsernameReservedForUser/);
  assert.match(actions, /\.ilike\("username", normalized\)/);
});

test("SettingsSection supports accessible accordion state and reduced motion", () => {
  const section = read("src/components/settings/SettingsSection.tsx");
  assert.match(section, /aria-expanded/);
  assert.match(section, /aria-controls/);
  assert.match(section, /motion-reduce:transition-none/);
});
