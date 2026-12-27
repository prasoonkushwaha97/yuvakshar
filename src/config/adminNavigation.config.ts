import {
  Award,
  Bell,
  BookOpen,
  FileText,
  FolderTree,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { RolePermissions } from "@/domains/users/permissions";

export type AdminNavigationItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  requiredPermission: keyof RolePermissions | null;
  requiresMagazineAccess?: boolean;
  badgeType?: "contacts" | "notifications";
  badgeColor?: "amber";
};

export const ADMIN_NAVIGATION: AdminNavigationItem[] = [
  { name: "डैशबोर्ड", href: "/admin", icon: LayoutDashboard, requiredPermission: null },
  { name: "लेख", href: "/admin/articles", icon: FileText, requiredPermission: "create_article" },
  { name: "संपादकीय चयन", href: "/admin/articles/editorial-picks", icon: Award, requiredPermission: "create_article" },
  { name: "श्रेणियाँ", href: "/admin/categories", icon: FolderTree, requiredPermission: "manage_settings" },
  { name: "पत्रिका", href: "/admin/magazine", icon: BookOpen, requiredPermission: null, requiresMagazineAccess: true },
  { name: "चौपाल", href: "/admin/community", icon: MessageSquare, requiredPermission: "manage_users" },
  { name: "संपर्क संदेश", href: "/admin/contact-messages", icon: Mail, requiredPermission: "manage_contact_messages", badgeType: "contacts" },
  { name: "उपयोगकर्ता", href: "/admin/users", icon: Users, requiredPermission: "manage_users" },
  { name: "बैनर गैलरी", href: "/admin/media/banners", icon: Sparkles, requiredPermission: "manage_settings" },
  { name: "सूचनाएँ", href: "/admin/notifications", icon: Bell, requiredPermission: "review_article", badgeType: "notifications", badgeColor: "amber" },
  { name: "सेटिंग्स", href: "/admin/cms/settings", icon: Settings, requiredPermission: "manage_settings" },
];
