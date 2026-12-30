import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getThemeStorageKey,
  parseStoredThemeRecord,
  parseThemePreference,
  reconcileThemeRecords,
} from "../src/lib/preferences/userPreferences.ts";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("Theme storage keys isolate guest and authenticated user accounts", () => {
  assert.equal(getThemeStorageKey(null), "yuvakshar:theme:guest");
  assert.equal(getThemeStorageKey(""), "yuvakshar:theme:guest");
  assert.equal(getThemeStorageKey("user-abc"), "yuvakshar:theme:user:user-abc");
  assert.equal(getThemeStorageKey("user-xyz"), "yuvakshar:theme:user:user-xyz");
  assert.notEqual(getThemeStorageKey("user-abc"), getThemeStorageKey("user-xyz"));
});

test("parseThemePreference and parseStoredThemeRecord validate strictly", () => {
  assert.equal(parseThemePreference("light"), "light");
  assert.equal(parseThemePreference("dark"), "dark");
  assert.equal(parseThemePreference("system"), "system");
  assert.equal(parseThemePreference("midnight"), null);
  assert.equal(parseThemePreference(null), null);

  const rec = parseStoredThemeRecord(JSON.stringify({ v: 2, theme: "light", updatedAt: 1700000000000 }));
  assert.deepEqual(rec, { v: 2, theme: "light", updatedAt: 1700000000000 });
  assert.equal(parseStoredThemeRecord(JSON.stringify({ v: 2, theme: "invalid" })), null);
  assert.deepEqual(parseStoredThemeRecord("dark"), { v: 2, theme: "dark", updatedAt: 0 });
});

test("reconcileThemeRecords prevents stale DB responses from reversing recent local clicks", () => {
  // In-flight local mutation always wins even if remote timestamp appears newer
  const pending = reconcileThemeRecords(
    { v: 2, theme: "light", updatedAt: 200 },
    { v: 2, theme: "dark", updatedAt: 250 },
    200
  );
  assert.equal(pending.winner.theme, "light");
  assert.equal(pending.shouldPushToServer, false);

  // Newer remote wins when no pending local mutation
  const remoteWins = reconcileThemeRecords(
    { v: 2, theme: "light", updatedAt: 100 },
    { v: 2, theme: "dark", updatedAt: 500 },
    0
  );
  assert.equal(remoteWins.winner.theme, "dark");
  assert.equal(remoteWins.shouldPushToServer, false);

  // Newer local wins and pushes to server
  const localWins = reconcileThemeRecords(
    { v: 2, theme: "light", updatedAt: 900 },
    { v: 2, theme: "dark", updatedAt: 500 },
    0
  );
  assert.equal(localWins.winner.theme, "light");
  assert.equal(localWins.shouldPushToServer, true);

  // Local-only pushes to server
  const localOnly = reconcileThemeRecords({ v: 2, theme: "dark", updatedAt: 100 }, null, 0);
  assert.equal(localOnly.winner.theme, "dark");
  assert.equal(localOnly.shouldPushToServer, true);

  // Tie prefers local to avoid flicker
  const tie = reconcileThemeRecords(
    { v: 2, theme: "light", updatedAt: 300 },
    { v: 2, theme: "dark", updatedAt: 300 },
    0
  );
  assert.equal(tie.winner.theme, "light");
  assert.equal(tie.shouldPushToServer, false);
});

test("AppearanceContext guards OS listener behind hydrated and supports cross-tab/offline sync", () => {
  const ctx = read("src/store/AppearanceContext.tsx");
  assert.match(ctx, /if \(!hydrated\) return;/);
  assert.match(ctx, /if \(appearance\.theme !== "system"\) return;/);
  assert.match(ctx, /window\.addEventListener\("storage"/);
  assert.match(ctx, /window\.addEventListener\("online"/);
  assert.match(ctx, /reconcileThemeRecords/);
  assert.match(ctx, /requestSeqRef/);
});

test("Competing theme providers and duplicate local states are eliminated", () => {
  const admin = read("src/components/admin/providers/AdminProviders.tsx");
  assert.equal(admin.includes("ADMIN_THEME_STORAGE_KEY"), false);
  assert.equal(admin.includes("function applyThemeClass"), false);
  assert.match(admin, /useAppearance\(\)/);

  const header = read("src/components/layout/AppHeader.tsx");
  assert.equal(header.includes("setThemeState"), false);
  assert.match(header, /resolvedTheme/);
  assert.equal(header.includes("hidden lg:flex p-2.5 rounded-full"), false);

  const toast = read("src/components/ui/ToastProvider.tsx");
  assert.equal(toast.includes("MutationObserver"), false);
  assert.match(toast, /useAppearance\(\)/);

  const drawer = read("src/components/layout/AppDrawer.tsx");
  assert.match(drawer, /<ThemeSwitcher \/>/);
});

test("Root layout pre-paint script and server action sanitize and restore account-scoped theme", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /yuvakshar:theme:active_user/);
  assert.match(layout, /yuvakshar:theme:user:/);
  assert.match(layout, /yuvakshar:theme:guest/);
  assert.match(layout, /yuvakshar_theme/);
  assert.match(layout, /data-theme-resolved/);

  const settingsActions = read("src/lib/actions/settingsActions.ts");
  assert.match(settingsActions, /if \(category === "appearance"\)/);
  assert.match(settingsActions, /themeUpdatedAt/);

  const settingsPage = read("src/app/(public)/settings/appearance/page.tsx");
  assert.equal(settingsPage.includes("getUserSettings"), false);
  assert.match(settingsPage, /ThemePreviewSwatch/);
  assert.match(settingsPage, /theme === "system"/);
});
