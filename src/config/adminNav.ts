import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  FileText,
  FolderTree,
  Globe,
  Image as ImageIcon,
  KanbanSquare,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  Mail,
  MessageSquareWarning,
  Settings,
  ShieldCheck,
  Sparkles,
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
 * Single authoritative, permission-aware navigation configuration shared by
 * the Desktop Sidebar, Mobile Navigation Drawer, Breadcrumbs, and Command Palette.
 * Every route below corresponds to a real, authorized, implemented page.
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  // WORKSPACE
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
    icon: KanbanSquare,
    group: "workspace",
    requiredPermission: "manage_workflow",
    allowedRoles: ["founder", "admin", "editor"],
    badgeKey: "pendingReviews",
    exact: true,
  },
  {
    id: "editorial-calendar",
    labelKey: "nav.editorialCalendar",
    href: "/admin/editorial/calendar",
    icon: CalendarDays,
    group: "workspace",
    requiredPermission: "manage_workflow",
    allowedRoles: ["founder", "admin", "editor"],
  },

  // PUBLICATIONS
  {
    id: "articles",
    labelKey: "nav.articles",
    href: "/admin/articles",
    icon: FileText,
    group: "publications",
    requiredPermission: "create_article",
    allowedRoles: ["founder", "admin", "editor"],
    exact: true,
  },
  {
    id: "editorial-picks",
    labelKey: "nav.editorialPicks",
    href: "/admin/articles/editorial-picks",
    icon: Award,
    group: "publications",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "magazine-studio",
    labelKey: "nav.magazineStudio",
    href: "/admin/magazine",
    icon: BookOpen,
    group: "publications",
    requiredPermission: "prepare_magazine",
    allowedRoles: ["founder", "admin", "editor"],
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

  // COMMUNITY
  {
    id: "chaupal-moderation",
    labelKey: "nav.chaupalModeration",
    href: "/admin/community",
    icon: MessageSquareWarning,
    group: "community",
    requiredPermission: "manage_users",
    allowedRoles: ["founder", "admin"],
    badgeKey: "moderationReports",
  },
  {
    id: "contact-messages",
    labelKey: "nav.contactMessages",
    href: "/admin/contact-messages",
    icon: Mail,
    group: "community",
    requiredPermission: "manage_contact_messages",
    allowedRoles: ["founder", "admin"],
    badgeKey: "contactMessages",
  },
  {
    id: "notifications",
    labelKey: "nav.notifications",
    href: "/admin/notifications",
    icon: Bell,
    group: "community",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
    badgeKey: "notifications",
  },

  // WEBSITE MANAGEMENT
  {
    id: "homepage",
    labelKey: "nav.homepage",
    href: "/admin/cms/homepage",
    icon: LayoutTemplate,
    group: "website",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "categories",
    labelKey: "nav.categories",
    href: "/admin/categories",
    icon: FolderTree,
    group: "website",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "navigation",
    labelKey: "nav.navigation",
    href: "/admin/cms/navigation",
    icon: Link2,
    group: "website",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "banners",
    labelKey: "nav.banners",
    href: "/admin/media/banners",
    icon: Sparkles,
    group: "website",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "seo",
    labelKey: "nav.seo",
    href: "/admin/cms/seo",
    icon: Globe,
    group: "website",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },

  // ADMINISTRATION
  {
    id: "users",
    labelKey: "nav.users",
    href: "/admin/users",
    icon: Users,
    group: "administration",
    requiredPermission: "manage_users",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "analytics",
    labelKey: "nav.analytics",
    href: "/admin/analytics",
    icon: BarChart3,
    group: "administration",
    requiredPermission: "review_article",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "audit-logs",
    labelKey: "nav.auditLogs",
    href: "/admin/audit-logs",
    icon: ShieldCheck,
    group: "administration",
    requiredPermission: "manage_users",
    allowedRoles: ["founder", "admin"],
  },
  {
    id: "sessions",
    labelKey: "nav.sessions",
    href: "/admin/sessions",
    icon: KeyRound,
    group: "administration",
    allowedRoles: ["founder", "admin", "editor"],
  },
  {
    id: "settings",
    labelKey: "nav.settings",
    href: "/admin/cms/settings",
    icon: Settings,
    group: "administration",
    requiredPermission: "manage_settings",
    allowedRoles: ["founder", "admin"],
  },
];

export const ADMIN_SECONDARY_BREADCRUMBS: Array<{ match: string; labelKey: AdminTranslationKey; parent?: string }> = [
  { match: "/admin/articles/", labelKey: "nav.articles", parent: "/admin/articles" },
  { match: "/admin/magazine/builder/", labelKey: "nav.magazineStudio", parent: "/admin/magazine" },
  { match: "/admin/magazine/preview/", labelKey: "nav.magazineStudio", parent: "/admin/magazine" },
  { match: "/admin/magazine/analytics", labelKey: "nav.analytics", parent: "/admin/magazine" },
  { match: "/admin/cms/ads", labelKey: "nav.banners", parent: "/admin/media/banners" },
];

export function canAccessNavItem(role: string | null | undefined, item: AdminNavItem): boolean {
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

export function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export { Activity };
