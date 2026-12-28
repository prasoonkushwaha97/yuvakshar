import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("dashboardAnalyticsService queries real articles columns (no nonexistent published_at or featured_image)", () => {
  const src = fs.readFileSync(path.resolve("src/lib/dashboardAnalyticsService.ts"), "utf8");
  assert.doesNotMatch(src, /featured_image/);
  assert.doesNotMatch(src, /published_at/);
  assert.match(src, /cover_image/);
  assert.match(src, /scheduled_for, created_at/);
});

test("Footer.tsx contains zero placeholder href='#' social links", () => {
  const src = fs.readFileSync(path.resolve("src/components/layout/Footer.tsx"), "utf8");
  assert.doesNotMatch(src, /href="#"/);
  assert.match(src, /\/advertising-policy/);
});

test("Ad Center is promoted to its own sidebar nav item and AD03 is labeled In-Feed (not Sidebar)", () => {
  const nav = fs.readFileSync(path.resolve("src/config/adminNav.ts"), "utf8");
  assert.match(nav, /id:\s*"ad-center"/);
  const engine = fs.readFileSync(path.resolve("src/lib/ads/adEngine.ts"), "utf8");
  assert.match(engine, /Homepage In-Feed/);
  assert.doesNotMatch(engine, /Homepage Sidebar/);
});

test("Login history endpoint verifies authenticated user and never stores passwords or tokens", () => {
  const route = fs.readFileSync(path.resolve("src/app/api/auth/record-login/route.ts"), "utf8");
  assert.match(route, /supabase\.auth\.getUser\(\)/);
  assert.match(route, /user_login_history/);
  const codeOnly = route.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  assert.doesNotMatch(codeOnly, /access_token|refresh_token|password/i);

  const repo = fs.readFileSync(path.resolve("src/lib/repositoryService.ts"), "utf8");
  assert.match(repo, /\/api\/auth\/record-login/);
});

test("Dashboard Recent Activity maps raw audit codes to readable Hindi/English labels", () => {
  const src = fs.readFileSync(path.resolve("src/components/admin/dashboard/RoleDashboardClient.tsx"), "utf8");
  assert.match(src, /PUBLISH_MAGAZINE_EDITION/);
  assert.match(src, /पत्रिका का अंक प्रकाशित हुआ/);
  assert.match(src, /CHAUPAL_MODERATION/);
});
