import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  FileText,
  FolderTree,
  Globe,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  Mail,
  Megaphone,
  MessageSquareWarning,
  Newspaper,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";
import { type AdminTranslationKey } from "@/lib/admin/i18n";
import { hasPermission, type RolePermissions } from "@/domains/users/permissions";
import { normalizeRoleSlug } from "@/lib/security/safe";

export type AdminNavGroupId =
  | "workspace"
  | "publications"
  | "community"
  | "website"
  | "administration";

export type AdminBadgeKey = "contactMessages" | "notifications" | "moderationReports" | "pendingReviews";

export interface AdminNavItem {
  id: string;
  labelKey: AdminTranslationKey;
  href: string;
  icon: LucideIcon;
  group: AdminNavGroupId;
  requiredPermission?: keyof RolePermissions;
  allowedRoles?: Array<"founder" | "admin" | "editor">;
  badgeKey?: AdminBadgeKey;
  exact?: boolean;
  /** Additional route prefixes that keep this primary sidebar destination highlighted */
  matchPrefixes?: string[];
}

export interface AdminNavGroup {
  id: AdminNavGroupId;
  labelKey: AdminTranslationKey;
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  { id: "workspace", labelKey: "nav.group.workspace" },
  { id: "publications", labelKey: "nav.group.publications" },
  { id: "community", labelKey: "nav.group.community" },
  { id: "website", labelKey: "nav.group.website" },
  { id: "administration", labelKey: "nav.group.administration" },
];

/**
 * Simplified 9-item primary sidebar mandated by Newsroom CMS 2.1.
 * Notifications, search, contact inbox, and account/session controls live in the global header;
 * secondary screens are unified inside workspace tabs and indexed by ⌘K command search.
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: "overview",
    labelKey: "nav.overview",
    href: "/admin",
    icon: LayoutDashboard,
    group: "workspace",
    exact: true,
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "editorial-desk",
    labelKey: "nav.editorialDesk",
    href: "/admin/editorial",
    icon: Newspaper,
    group: "workspace",
    requiredPermission: "manage_workflow",
    allowedRoles: ["founder", "admin", "editor"],
    badgeKey: "pendingReviews",
    matchPrefixes: ["/admin/editorial", "/admin/articles"],
  },
  {
    id: "magazine-studio",
    labelKey: "nav.magazineStudio",
    href: "/admin/publications",
    icon: BookOpen,
    group: "publications",
    requiredPermission: "prepare_magazine",
    allowedRoles: ["founder", "admin", "editor"],
    matchPrefixes: ["/admin/publications", "/admin/magazine"],
  },
  {
    id: "media-library",
    labelKey: "nav.mediaLibrary",
    href: "/admin/media",
    icon: ImageIcon,
    group: "publications",
    requiredPermission: "create_article",
    allowedRoles: ["founder", "admin", "editor"],
    exact: true,
  },
  {
    id: "chaupal",
    labelKey: "nav.chaupal",
    href: "/admin/community",
    icon: MessageSquareWarning,
    group: "community",
    requiredPermission: "manage_users",
    allowedRoles: ["founder", "admin"],
    badgeKey: "moderationReports",
    matchPrefixes: ["/admin/community", "/admin/contact-messages"],
  },
  {
    id: "website",
    labelKey: "nav.website",
    href: "/admin/cms/homepage",
    icon: LayoutTemplate,
    group: "website",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: [
      "/admin/cms/homepage",
      "/admin/cms/navigation",
      "/admin/cms/seo",
      "/admin/cms/partners",
      "/admin/categories",
      "/admin/media/banners",
    ],
  },
  {
    id: "ad-center",
    labelKey: "nav.ads",
    href: "/admin/cms/ads",
    icon: Megaphone,
    group: "website",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: ["/admin/cms/ads"],
  },
  {
    id: "users-access",
    labelKey: "nav.usersAccess",
    href: "/admin/users",
    icon: Users,
    group: "administration",
    requiredPermission: "manage_users",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: ["/admin/users", "/admin/audit-logs", "/admin/sessions"],
  },
  {
    id: "analytics",
    labelKey: "nav.analytics",
    href: "/admin/analytics",
    icon: BarChart3,
    group: "administration",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
    matchPrefixes: ["/admin/analytics"],
  },
  {
    id: "performance",
    labelKey: "nav.performance",
    href: "/admin/performance",
    icon: Sparkles,
    group: "administration",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: ["/admin/performance"],
  },
  {
    id: "settings",
    labelKey: "nav.settings",
    href: "/admin/cms/settings",
    icon: Settings,
    group: "administration",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: ["/admin/cms/settings"],
  },
];

/**
 * Secondary workspace destinations indexed in ⌘K quick search and breadcrumbs
 * so every existing URL remains directly discoverable without cluttering the sidebar.
 */
export interface AdminQuickLink {
  id: string;
  labelKey: AdminTranslationKey;
  href: string;
  icon: LucideIcon;
  parentHref: string;
  requiredPermission?: keyof RolePermissions;
  allowedRoles?: Array<"founder" | "admin" | "editor">;
}

export const ADMIN_COMMAND_SHORTCUTS: AdminQuickLink[] = [
  {
    id: "shortcut-articles",
    labelKey: "nav.articles",
    href: "/admin/articles",
    icon: FileText,
    parentHref: "/admin/editorial",
    requiredPermission: "create_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "shortcut-calendar",
    labelKey: "nav.editorialCalendar",
    href: "/admin/editorial/calendar",
    icon: CalendarDays,
    parentHref: "/admin/editorial",
    requiredPermission: "manage_workflow",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "shortcut-picks",
    labelKey: "nav.editorialPicks",
    href: "/admin/articles/editorial-picks",
    icon: Star,
    parentHref: "/admin/editorial",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "shortcut-messages",
    labelKey: "nav.contactMessages",
    href: "/admin/contact-messages",
    icon: Mail,
    parentHref: "/admin/community",
    requiredPermission: "manage_contact_messages",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-notifications",
    labelKey: "nav.notifications",
    href: "/admin/notifications",
    icon: Bell,
    parentHref: "/admin",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "shortcut-categories",
    labelKey: "nav.categories",
    href: "/admin/categories",
    icon: FolderTree,
    parentHref: "/admin/cms/homepage",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "shortcut-navigation",
    labelKey: "nav.navigation",
    href: "/admin/cms/navigation",
    icon: Link2,
    parentHref: "/admin/cms/homepage",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-banners",
    labelKey: "nav.banners",
    href: "/admin/media/banners",
    icon: Sparkles,
    parentHref: "/admin/cms/homepage",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-ads",
    labelKey: "nav.ads",
    href: "/admin/cms/ads",
    icon: Megaphone,
    parentHref: "/admin/cms/homepage",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-seo",
    labelKey: "nav.seo",
    href: "/admin/cms/seo",
    icon: Globe,
    parentHref: "/admin/cms/homepage",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-partners",
    labelKey: "nav.partners",
    href: "/admin/cms/partners",
    icon: Users,
    parentHref: "/admin/cms/homepage",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-audit",
    labelKey: "nav.auditLogs",
    href: "/admin/audit-logs",
    icon: ShieldCheck,
    parentHref: "/admin/users",
    requiredPermission: "manage_users",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "shortcut-sessions",
    labelKey: "nav.sessions",
    href: "/admin/sessions",
    icon: KeyRound,
    parentHref: "/admin/users",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "shortcut-privacy-requests",
    labelKey: "nav.privacyRequests",
    href: "/admin/users/privacy-requests",
    icon: ShieldCheck,
    parentHref: "/admin/users",
    requiredPermission: "manage_privacy_requests",
    allowedRoles: ["founder", "admin"],
  },
];

export const ADMIN_SECONDARY_BREADCRUMBS: Array<{ match: string; labelKey: AdminTranslationKey; parent?: string }> = [
  { match: "/admin/articles/editorial-picks", labelKey: "nav.editorialPicks", parent: "/admin/editorial" },
  { match: "/admin/articles/", labelKey: "nav.articles", parent: "/admin/editorial" },
  { match: "/admin/editorial/calendar", labelKey: "nav.editorialCalendar", parent: "/admin/editorial" },
  { match: "/admin/magazine/builder/", labelKey: "nav.magazineStudio", parent: "/admin/magazine" },
  { match: "/admin/magazine/preview/", labelKey: "nav.magazineStudio", parent: "/admin/magazine" },
  { match: "/admin/magazine/analytics", labelKey: "mag.tabAnalytics", parent: "/admin/magazine" },
  { match: "/admin/contact-messages", labelKey: "nav.contactMessages", parent: "/admin/community" },
  { match: "/admin/notifications", labelKey: "nav.notifications", parent: "/admin" },
  { match: "/admin/categories", labelKey: "nav.categories", parent: "/admin/cms/homepage" },
  { match: "/admin/cms/navigation", labelKey: "nav.navigation", parent: "/admin/cms/homepage" },
  { match: "/admin/media/banners", labelKey: "nav.banners", parent: "/admin/cms/homepage" },
  { match: "/admin/cms/ads", labelKey: "nav.ads", parent: "/admin/cms/homepage" },
  { match: "/admin/cms/seo", labelKey: "nav.seo", parent: "/admin/cms/homepage" },
  { match: "/admin/cms/partners", labelKey: "nav.partners", parent: "/admin/cms/homepage" },
  { match: "/admin/audit-logs", labelKey: "nav.auditLogs", parent: "/admin/users" },
  { match: "/admin/sessions", labelKey: "nav.sessions", parent: "/admin/users" },
  { match: "/admin/users/privacy-requests", labelKey: "nav.privacyRequests", parent: "/admin/users" },
];

export interface AdminWorkspaceTab {
  href: string;
  labelKey: AdminTranslationKey;
  exact?: boolean;
  allowedRoles?: Array<"founder" | "admin" | "editor">;
}

export const EDITORIAL_WORKSPACE_TABS: AdminWorkspaceTab[] = [
  { href: "/admin/articles", labelKey: "editorial.viewList", exact: true },
  { href: "/admin/editorial", labelKey: "editorial.viewKanban", exact: true },
  { href: "/admin/editorial/calendar", labelKey: "editorial.viewCalendar" },
  { href: "/admin/articles/editorial-picks", labelKey: "editorial.viewPicks" },
];

export const WEBSITE_WORKSPACE_TABS: AdminWorkspaceTab[] = [
  { href: "/admin/cms/homepage", labelKey: "nav.homepage", allowedRoles: ["founder", "admin"] },
  { href: "/admin/cms/navigation", labelKey: "nav.navigation", allowedRoles: ["founder", "admin"] },
  { href: "/admin/categories", labelKey: "nav.categories", allowedRoles: ["founder", "admin", "editor"] },
  { href: "/admin/media/banners", labelKey: "nav.banners", allowedRoles: ["founder", "admin"] },
  { href: "/admin/cms/ads", labelKey: "nav.ads", allowedRoles: ["founder", "admin"] },
  { href: "/admin/cms/partners", labelKey: "nav.partners", allowedRoles: ["founder", "admin"] },
  { href: "/admin/cms/seo", labelKey: "nav.seo", allowedRoles: ["founder", "admin"] },
];

export const ACCESS_WORKSPACE_TABS: AdminWorkspaceTab[] = [
  { href: "/admin/users", labelKey: "nav.usersAccess", exact: true, allowedRoles: ["founder", "admin"] },
  { href: "/admin/users/privacy-requests", labelKey: "nav.privacyRequests", allowedRoles: ["founder", "admin"] },
  { href: "/admin/audit-logs", labelKey: "nav.auditLogs", allowedRoles: ["founder", "admin"] },
  { href: "/admin/sessions", labelKey: "nav.sessions", allowedRoles: ["founder", "admin", "editor"] },
];

export function canAccessNavItem(
  role: string | null | undefined,
  item: { requiredPermission?: keyof RolePermissions; allowedRoles?: Array<"founder" | "admin" | "editor"> }
): boolean {
  const slug = normalizeRoleSlug(role);
  if (!slug || (slug !== "founder" && slug !== "admin" && slug !== "editor")) {
    return false;
  }
  if (item.allowedRoles && !item.allowedRoles.includes(slug)) {
    return false;
  }
  if (item.requiredPermission && !hasPermission(role, item.requiredPermission)) {
    return false;
  }
  return true;
}

export function getVisibleNavItems(role: string | null | undefined): AdminNavItem[] {
  return ADMIN_NAV_ITEMS.filter((item) => canAccessNavItem(role, item));
}

export function getVisibleCommandShortcuts(role: string | null | undefined): AdminQuickLink[] {
  return ADMIN_COMMAND_SHORTCUTS.filter((item) => canAccessNavItem(role, item));
}

export function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  if (item.matchPrefixes && item.matchPrefixes.length > 0) {
    return item.matchPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
