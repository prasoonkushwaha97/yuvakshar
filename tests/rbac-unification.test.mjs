import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  ROLE_RANKS,
  VALID_ROLES,
  ROLE_LABELS_HI,
  getRoleLabelHi,
  normalizeRoleSlug,
  getCanonicalRoleName,
  canManageRole,
} from "../src/lib/security/safe.ts";

import {
  canUploadMagazineRole,
  canPublishMagazineRole,
  canAssignMagazinePublisherRole,
  canDeleteMagazineRole,
} from "../src/lib/magazine/types.ts";

const PERMISSIONS_PATH = path.resolve("src/domains/users/permissions.ts");
const MIGRATION_056_PATH = path.resolve(
  "supabase/migrations/20261226000001_056_rbac_unification_and_magazine_delegation.sql"
);
const ROLLBACK_056_PATH = path.resolve(
  "supabase/rollbacks/20261226000001_056_rollback.sql"
);

test("canonical 4-role model excludes legacy platform roles", () => {
  assert.deepEqual([...VALID_ROLES].sort(), ["Admin", "Editor", "Founder", "Member"]);
  assert.equal(ROLE_RANKS.founder, 0);
  assert.equal(ROLE_RANKS.admin, 1);
  assert.equal(ROLE_RANKS.editor, 2);
  assert.equal(ROLE_RANKS.member, 3);
  assert.equal("subscriber" in ROLE_RANKS, false);
  assert.equal("editor-in-chief" in ROLE_RANKS, false);
  assert.equal("managing editor" in ROLE_RANKS, false);
  assert.equal("author" in ROLE_RANKS, false);
  assert.equal("magazine publisher" in ROLE_RANKS, false);
});

test("Hindi role labels match approved specification", () => {
  assert.equal(ROLE_LABELS_HI.Founder, "संस्थापक");
  assert.equal(ROLE_LABELS_HI.Admin, "प्रशासक");
  assert.equal(ROLE_LABELS_HI.Editor, "संपादक");
  assert.equal(ROLE_LABELS_HI.Member, "सदस्य");
  assert.equal(getRoleLabelHi("Founder"), "संस्थापक");
  assert.equal(getRoleLabelHi("Admin"), "प्रशासक");
  assert.equal(getRoleLabelHi("Editor"), "संपादक");
  assert.equal(getRoleLabelHi("Member"), "सदस्य");
  assert.equal(getRoleLabelHi("Subscriber"), "सदस्य");
});

test("legacy Subscriber maps temporarily to Member and unknown roles fail closed", () => {
  assert.equal(normalizeRoleSlug("Subscriber"), "member");
  assert.equal(getCanonicalRoleName("Subscriber"), "Member");
  assert.equal(normalizeRoleSlug("Editor-in-Chief"), null);
  assert.equal(normalizeRoleSlug("Managing Editor"), null);
  assert.equal(normalizeRoleSlug("Super Admin"), null);
  assert.equal(canManageRole("Admin", "Editor"), true);
  assert.equal(canManageRole("Admin", "Member"), true);
  assert.equal(canManageRole("Admin", "Admin"), false);
  assert.equal(canManageRole("Admin", "Founder"), false);
  assert.equal(canManageRole("Founder", "Admin"), true);
  assert.equal(canManageRole("Editor", "Member"), false);
});

test("domain permissions matrix enables Editor article publish and isolates magazine delegation", () => {
  const src = fs.readFileSync(PERMISSIONS_PATH, "utf8");
  assert.doesNotMatch(src, /Editor-in-Chief/);
  assert.doesNotMatch(src, /Managing Editor/);
  assert.doesNotMatch(src, /Normal User/);
  assert.match(src, /Editor:\s*\{[\s\S]*?publish_article:\s*true/);
  assert.match(src, /Member:\s*\{[\s\S]*?publish_article:\s*false/);
  assert.match(src, /Founder:\s*\{[\s\S]*?assign_magazine_publisher:\s*true/);
  assert.match(src, /Admin:\s*\{[\s\S]*?assign_magazine_publisher:\s*false/);
  assert.match(src, /Editor:\s*\{[\s\S]*?assign_magazine_publisher:\s*false/);
  assert.match(src, /Founder:\s*\{[\s\S]*?delete_magazine_issue:\s*true/);
  assert.match(src, /Admin:\s*\{[\s\S]*?delete_magazine_issue:\s*false/);
  assert.match(src, /prepare_magazine:\s*true/);
});

test("magazine publishing denies Admin and undelegated Editor; allows Founder or single delegated Editor", () => {
  const delegatedEditorId = "11111111-1111-4111-8111-111111111111";
  const otherEditorId = "22222222-2222-4222-8222-222222222222";

  // Draft prep / upload
  assert.equal(canUploadMagazineRole("Founder"), true);
  assert.equal(canUploadMagazineRole("Admin"), true);
  assert.equal(canUploadMagazineRole("Editor"), true);
  assert.equal(canUploadMagazineRole("Member"), false);

  // Final release
  assert.equal(canPublishMagazineRole("Founder", "founder-id", null), true);
  assert.equal(canPublishMagazineRole("Admin", "admin-id", delegatedEditorId), false);
  assert.equal(canPublishMagazineRole("Admin", delegatedEditorId, delegatedEditorId), false);
  assert.equal(canPublishMagazineRole("Editor", otherEditorId, delegatedEditorId), false);
  assert.equal(canPublishMagazineRole("Editor", otherEditorId, null), false);
  assert.equal(canPublishMagazineRole("Editor", delegatedEditorId, delegatedEditorId), true);
  assert.equal(canPublishMagazineRole("Member", delegatedEditorId, delegatedEditorId), false);

  // Delegation & permanent delete are Founder-only
  assert.equal(canAssignMagazinePublisherRole("Founder"), true);
  assert.equal(canAssignMagazinePublisherRole("Admin"), false);
  assert.equal(canAssignMagazinePublisherRole("Editor"), false);
  assert.equal(canDeleteMagazineRole("Founder"), true);
  assert.equal(canDeleteMagazineRole("Admin"), false);
  assert.equal(canDeleteMagazineRole("Editor"), false);
});

test("migration 056 and rollback preserve safety invariants", () => {
  const sql = fs.readFileSync(MIGRATION_056_PATH, "utf8");
  const rollback = fs.readFileSync(ROLLBACK_056_PATH, "utf8");

  assert.match(sql, /legacy_subscriber_role_backup/);
  assert.match(sql, /magazine_publisher_delegation/);
  assert.match(sql, /magazine_publisher_delegation_audit/);
  assert.match(sql, /can_publish_magazine/);
  assert.match(sql, /set_magazine_publisher_delegation/);
  assert.match(sql, /FOR UPDATE/);
  assert.match(sql, /trg_revoke_magazine_delegation_on_profile_change/);
  assert.match(sql, /trg_prevent_last_active_founder/);
  assert.match(sql, /magazine-published/);

  // Rollback must restore only backed-up legacy Subscriber rows
  assert.match(rollback, /legacy_subscriber_role_backup/);
  assert.doesNotMatch(rollback, /DROP TABLE.*profiles/i);
});
