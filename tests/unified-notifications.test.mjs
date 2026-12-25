import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  computeBackoffMinutes,
  renderNotificationTemplate,
  sanitizeNotificationText,
  sanitizeNotificationUrl,
} from "../src/lib/notifications/webPush.ts";

test("Notification sanitization strips HTML tags and blocks unsafe URLs", () => {
  assert.equal(sanitizeNotificationText("<b>Hello</b> <script>alert(1)</script> world"), "Hello alert(1) world");
  assert.equal(sanitizeNotificationUrl("/magazine/july-2026"), "/magazine/july-2026");
  assert.equal(sanitizeNotificationUrl("https://www.yuvakshar.tech/community"), "/community");
  assert.equal(sanitizeNotificationUrl("javascript:alert(1)"), "/");
  assert.equal(sanitizeNotificationUrl("https://evil.example.com/phish"), "/");
  assert.equal(sanitizeNotificationUrl("//evil.example.com"), "/");
});

test("Notification templates safely interpolate variables and neutralize HTML", () => {
  const out = renderNotificationTemplate("युवाक्षर | नया अंक: {{issue_label}}", {
    issue_label: "<b>जुलाई 2026</b>",
  });
  assert.equal(out, "युवाक्षर | नया अंक: जुलाई 2026");
});

test("Exponential backoff grows and caps safely at 60 minutes", () => {
  assert.equal(computeBackoffMinutes(1), 5);
  assert.equal(computeBackoffMinutes(2), 10);
  assert.equal(computeBackoffMinutes(3), 20);
  assert.equal(computeBackoffMinutes(4), 40);
  assert.equal(computeBackoffMinutes(10), 60);
});

test("Service Worker implements push, notificationclick, and pushsubscriptionchange with safe URLs", () => {
  const sw = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
  assert.ok(sw.includes('addEventListener("push"'));
  assert.ok(sw.includes('addEventListener("notificationclick"'));
  assert.ok(sw.includes('addEventListener("pushsubscriptionchange"'));
  assert.ok(sw.includes("resolveSafeUrl"));
  assert.ok(sw.includes("/api/notifications/click"));
});

test("Permission prompt never auto-triggers native Notification.requestPermission on mount", () => {
  const src = fs.readFileSync(path.resolve("src/components/notifications/PushPermissionPrompt.tsx"), "utf8");
  assert.ok(src.includes("सूचनाएँ चालू करें"));
  assert.ok(src.includes("अभी नहीं"));
  assert.ok(src.includes("प्राथमिकताएँ चुनें"));
  assert.ok(!src.includes("Notification.requestPermission"));
});

test("Migration 055 is non-destructive and enables RLS on all new tables", () => {
  const sql = fs.readFileSync(
    path.resolve("supabase/migrations/20261225000004_055_unified_notifications_push.sql"),
    "utf8"
  );
  assert.ok(!/DROP TABLE\s+IF\s+EXISTS\s+public\.notifications\b/i.test(sql));
  for (const tbl of [
    "push_subscriptions",
    "notification_campaigns",
    "notification_delivery_jobs",
    "notification_delivery_logs",
    "notification_rules",
    "notification_audit_logs",
  ]) {
    assert.ok(sql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`), `RLS missing for ${tbl}`);
  }
});
