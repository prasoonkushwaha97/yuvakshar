import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_OPEN_TABS,
  NEWSROOM_WORKSPACES,
  closeWorkspaceTab,
  getAdaptiveSidebarItems,
  getDefaultHomeWidgets,
  getVisibleWorkspaces,
  reorderWorkspaceTab,
  resolveActiveWorkspace,
  toggleWorkspaceTabPin,
  upsertWorkspaceTab,
} from "../src/lib/admin/newsroomOs.ts";

test("Newsroom OS 3.0 workspaces enforce RBAC for Founder, Admin, Editor, and deny Member/unknown", () => {
  const founderWs = getVisibleWorkspaces("Founder").map((w) => w.id);
  const adminWs = getVisibleWorkspaces("Admin").map((w) => w.id);
  const editorWs = getVisibleWorkspaces("Editor").map((w) => w.id);
  const memberWs = getVisibleWorkspaces("Member");

  assert.equal(founderWs.length, NEWSROOM_WORKSPACES.length);
  assert.equal(adminWs.length, NEWSROOM_WORKSPACES.length);
  assert.ok(editorWs.includes("home"));
  assert.ok(editorWs.includes("editorial"));
  assert.ok(editorWs.includes("publications"));
  assert.ok(editorWs.includes("analytics"));
  assert.ok(!editorWs.includes("advertising"), "Editor must not see Advertising workspace");
  assert.ok(!editorWs.includes("community"), "Editor must not see Community workspace");
  assert.ok(!editorWs.includes("administration"), "Editor must not see Administration workspace");
  assert.equal(memberWs.length, 0, "Member must not see any OS workspace");
});

test("resolveActiveWorkspace and getAdaptiveSidebarItems map routes contextually", () => {
  assert.equal(resolveActiveWorkspace("/admin"), "home");
  assert.equal(resolveActiveWorkspace("/admin/articles/123"), "editorial");
  assert.equal(resolveActiveWorkspace("/admin/editorial/calendar"), "editorial");
  assert.equal(resolveActiveWorkspace("/admin/publications"), "publications");
  assert.equal(resolveActiveWorkspace("/admin/magazine/builder/abc"), "publications");
  assert.equal(resolveActiveWorkspace("/admin/cms/ads"), "advertising");
  assert.equal(resolveActiveWorkspace("/admin/community"), "community");
  assert.equal(resolveActiveWorkspace("/admin/analytics"), "analytics");
  assert.equal(resolveActiveWorkspace("/admin/users/privacy-requests"), "administration");

  const editorPubItems = getAdaptiveSidebarItems("publications", "Editor");
  assert.ok(editorPubItems.every((i) => i.href !== "/admin/media/banners"), "Editor must not see admin banners");
  const adminAdItems = getAdaptiveSidebarItems("advertising", "Admin");
  assert.ok(adminAdItems.some((i) => i.href === "/admin/cms/ads"));
});

test("Multi-Tab Workspace engine handles pin, bounded eviction, close, reopen, and reorder", () => {
  let tabs = [{ href: "/admin", titleHi: "होम", titleEn: "Home", pinned: true, lastVisitedAt: 1 }];
  for (let i = 1; i <= MAX_OPEN_TABS + 2; i++) {
    tabs = upsertWorkspaceTab(tabs, { href: `/admin/tab-${i}`, titleHi: `टैब ${i}`, titleEn: `Tab ${i}` }, 100 + i);
  }
  assert.equal(tabs.length, MAX_OPEN_TABS, "must bound open tabs to MAX_OPEN_TABS");
  assert.ok(tabs.some((t) => t.href === "/admin"), "pinned Home tab must never be evicted");

  // Pinning moves tab to front
  tabs = toggleWorkspaceTabPin(tabs, "/admin/tab-12");
  assert.ok(tabs[1].pinned);

  // Closing pinned tab is a no-op
  const pinnedClose = closeWorkspaceTab(tabs, [], "/admin");
  assert.equal(pinnedClose.removed, null);

  // Closing unpinned tab records it in closedTabs
  const unpinnedClose = closeWorkspaceTab(tabs, [], "/admin/tab-11");
  assert.equal(unpinnedClose.removed?.href, "/admin/tab-11");
  assert.equal(unpinnedClose.closed[0].href, "/admin/tab-11");

  // Reorder moves item cleanly
  const reordered = reorderWorkspaceTab(unpinnedClose.tabs, 2, 3);
  assert.equal(reordered[3].href, unpinnedClose.tabs[2].href);
});

test("getDefaultHomeWidgets returns role-based defaults", () => {
  const editorWidgets = getDefaultHomeWidgets("editor");
  const founderWidgets = getDefaultHomeWidgets("founder");
  assert.equal(editorWidgets[0].id, "priorities");
  assert.equal(editorWidgets[2].id, "upcoming", "Editor defaults prioritize upcoming schedule");
  assert.equal(founderWidgets[1].id, "metrics", "Founder defaults surface org metrics early");
});

test("Futuristic Glass tokens are scoped to --admin-* / .os-* and preserve public theme tokens", () => {
  const css = fs.readFileSync(path.resolve("src/app/globals.css"), "utf8");
  assert.match(css, /--admin-bg:\s*#F0F4FA/);
  assert.match(css, /--admin-bg:\s*#080D19/);
  assert.match(css, /--admin-accent:\s*#4F46E5/);
  assert.match(css, /--admin-accent:\s*#818CF8/);
  assert.match(css, /\.os-canvas\b/);
  assert.match(css, /\.os-dock-glass\b/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  // Public site primary orange remains untouched
  assert.match(css, /--primary:\s*#EA580C/i);
});

test("AdminShell integrates Newsroom OS 3.0 Dock, Workspace Bar, Action Inbox, and Split-Screen", () => {
  const shell = fs.readFileSync(path.resolve("src/components/admin/shell/AdminShell.tsx"), "utf8");
  assert.match(shell, /NewsroomFloatingDock/);
  assert.match(shell, /NewsroomWorkspaceBar/);
  assert.match(shell, /NewsroomActionInbox/);
  assert.match(shell, /NewsroomSplitPane/);
  assert.match(shell, /getAdaptiveSidebarItems/);
  assert.match(shell, /Yuvakshar/);
  assert.doesNotMatch(shell, />\s*OS 3\.0\s*</);
});

test("All interactive CMS overlays use fully opaque backgrounds, body portals, and high stacking order", () => {
  const css = fs.readFileSync(path.resolve("src/app/globals.css"), "utf8");
  assert.match(css, /\.os-overlay-opaque\s*\{/);
  assert.match(css, /backdrop-filter:\s*none\s*!important/);

  const shell = fs.readFileSync(path.resolve("src/components/admin/shell/AdminShell.tsx"), "utf8");
  assert.match(shell, /createPortal\(/, "Header dropdowns must render through document.body portal");
  assert.match(shell, /os-overlay-opaque fixed z-\[125\]/, "Profile & Notification dropdowns must be opaque at z-[125]");
  assert.match(shell, /relative z-\[60\]/, "Header must hold explicit z-index above workspace/main");
  assert.match(shell, /z-\[130\]/, "Command palette must render above header dropdowns");
  assert.match(shell, /e\.key === "Escape"/, "Dropdowns must support Escape dismissal");

  const inbox = fs.readFileSync(path.resolve("src/components/admin/os/NewsroomActionInbox.tsx"), "utf8");
  assert.match(inbox, /os-overlay-opaque/, "Action Inbox must be fully opaque");
  assert.doesNotMatch(inbox, /os-glass-strong/, "Action Inbox must not use translucent glass");

  const primitives = fs.readFileSync(path.resolve("src/components/admin/ui/primitives.tsx"), "utf8");
  const opaqueCount = (primitives.match(/os-overlay-opaque/g) || []).length;
  assert.ok(opaqueCount >= 4, `Expected >=4 opaque overlay surfaces in primitives.tsx, got ${opaqueCount}`);
});

test("Three Core Workspaces reconstruction wires real interactive Analytics, Ad Control Room, and Editorial Inspector", () => {
  const analytics = fs.readFileSync(path.resolve("src/components/admin/analytics/AnalyticsCenterClient.tsx"), "utf8");
  assert.match(analytics, /MonthlyAreaChart/);
  assert.match(analytics, /CategoryDonutChart/);
  assert.match(analytics, /selectedCategory/, "Analytics must support live cross-filtering");
  assert.match(analytics, /viewMode/, "Analytics must support Chart/Table switching");

  const ads = fs.readFileSync(path.resolve("src/components/ads/AdManagerV2Client.tsx"), "utf8");
  assert.match(ads, /Commercial Control Room/);
  assert.match(ads, /collectedPaise/, "Ad Control Room header must surface real collected revenue");

  const inspector = fs.readFileSync(path.resolve("src/components/admin/editorial/EditorialQuickInspector.tsx"), "utf8");
  assert.match(inspector, /os-overlay-opaque/, "Editorial Inspector must use opaque surface");
  assert.match(inspector, /setSplitUrl/, "Editorial Inspector must launch Split-Screen view");

  const desk = fs.readFileSync(path.resolve("src/components/admin/editorial/EditorialDeskClient.tsx"), "utf8");
  assert.match(desk, /EditorialQuickInspector/);
  assert.match(desk, /setInspectedArticle/);
});
