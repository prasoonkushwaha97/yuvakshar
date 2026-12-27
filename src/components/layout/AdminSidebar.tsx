"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useCms } from "@/store/CmsContext";
import { useAdminSidebar } from "@/context/AdminSidebarContext";
import { hasPermission } from "@/domains/users/permissions";
import { 
  LayoutDashboard, 
  FileText, 
  Award,
  FolderTree,
  BookOpen, 
  MessageSquare,
  Mail,
  Sparkles,
  Users,
  Bell,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu
} from "lucide-react";
import Avatar from "@/components/shared/Avatar";
import { getContactStats } from "@/lib/actions/contactActions";
import { getUnreadNotificationCount } from "@/lib/actions/notificationActions";

export default function AdminSidebar() {
  const pathname = usePathname();
  const { currentUser } = useCms();
  const { isCollapsed, toggleCollapse } = useAdminSidebar();
  const [newMessagesCount, setNewMessagesCount] = React.useState<number>(0);
  const [unreadNotifCount, setUnreadNotifCount] = React.useState<number>(0);
  
  // Fetch contact badge + notification badge
  React.useEffect(() => {
    async function loadBadges() {
      try {
        const [contactRes, notifCount] = await Promise.all([
          getContactStats(),
          getUnreadNotificationCount(),
        ]);
        if (contactRes.success && contactRes.stats.newCount > 0) {
          setNewMessagesCount(contactRes.stats.newCount);
        }
        setUnreadNotifCount(notifCount);
      } catch (e) {
        console.error("Failed to load sidebar badges:", e);
      }
    }
    loadBadges();

    const interval = setInterval(loadBadges, 60_000);
    return () => clearInterval(interval);
  }, []);
  
  const role = currentUser?.role || "Reader";

  const navItems = [
    { name: "डैशबोर्ड", href: "/admin", icon: LayoutDashboard, requiredPermission: null },
    { name: "लेख", href: "/admin/articles", icon: FileText, requiredPermission: "create_article" as const },
    { name: "संपादकीय चयन", href: "/admin/articles/editorial-picks", icon: Award, requiredPermission: "create_article" as const },
    { name: "श्रेणियाँ", href: "/admin/categories", icon: FolderTree, requiredPermission: "manage_settings" as const },
    { name: "पत्रिका", href: "/admin/magazine", icon: BookOpen, requiredPermission: "publish_article" as const },
    { name: "चौपाल", href: "/admin/community", icon: MessageSquare, requiredPermission: "manage_users" as const },
    { name: "संपर्क संदेश", href: "/admin/contact-messages", icon: Mail, requiredPermission: "manage_contact_messages" as const, badge: newMessagesCount },
    { name: "उपयोगकर्ता", href: "/admin/users", icon: Users, requiredPermission: "manage_users" as const },
    { name: "बैनर गैलरी", href: "/admin/media/banners", icon: Sparkles, requiredPermission: "manage_settings" as const },
    { name: "सूचनाएँ", href: "/admin/notifications", icon: Bell, requiredPermission: "review_article" as const, badge: unreadNotifCount, badgeColor: "amber" },
    { name: "सेटिंग्स", href: "/admin/cms/settings", icon: Settings, requiredPermission: "manage_settings" as const }
  ];

  const visibleItems = navItems.filter(item => 
    !item.requiredPermission || hasPermission(role, item.requiredPermission)
  );

  return (
    <motion.aside
      initial={false}
      animate={{ width: isCollapsed ? 72 : 280 }}
      transition={{ duration: 0.22, ease: "easeInOut" }}
      className="bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 hidden md:flex flex-col h-screen sticky top-0 z-30 select-none overflow-hidden"
    >
      {/* Header & Logo */}
      <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <Link href="/admin" className="flex items-center gap-3 overflow-hidden">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-600 text-white font-serif font-black text-xl flex items-center justify-center shadow-md shrink-0">
            यु
          </div>
          <AnimatePresence>
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden whitespace-nowrap"
              >
                <h1 className="text-xl font-serif font-black text-primary tracking-tight">
                  युवाक्षर <span className="text-slate-800 dark:text-white text-base font-sans font-bold">एडमिन</span>
                </h1>
              </motion.div>
            )}
          </AnimatePresence>
        </Link>

        <button
          type="button"
          onClick={toggleCollapse}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          title={isCollapsed ? "Expand Sidebar (Ctrl+\\)" : "Collapse Sidebar (Ctrl+\\)"}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
      
      {/* Navigation Items List */}
      <div className="flex-1 overflow-y-auto py-4 px-2 space-y-1.5 scrollbar-none">
        {visibleItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
          const Icon = item.icon;
          
          return (
            <Link
              key={item.name}
              href={item.href}
              title={isCollapsed ? item.name : undefined}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all ${
                isActive 
                  ? "bg-primary/10 text-primary dark:bg-primary/20 shadow-sm" 
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60"
              } ${isCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="relative flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
                {/* Collapsed Mode Badge Dot */}
                {isCollapsed && !!item.badge && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#0F172A] animate-pulse" />
                )}
              </div>

              {/* Expanded Label */}
              <AnimatePresence>
                {!isCollapsed && (
                  <motion.div
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex-1 flex items-center justify-between min-w-0 overflow-hidden whitespace-nowrap"
                  >
                    <span className="truncate text-sm font-semibold">{item.name}</span>
                    {!!item.badge && item.badge > 0 && (
                      <span className={`ml-2 px-2 py-0.5 text-xs font-bold rounded-full animate-pulse ${
                        (item as any).badgeColor === "amber"
                          ? "bg-amber-500 text-white"
                          : "bg-rose-500 text-white"
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </Link>
          );
        })}
      </div>
      
      {/* User Profile Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <div className={`flex items-center gap-3 px-2 py-2 rounded-xl transition ${isCollapsed ? "justify-center" : ""}`}>
          <div
            className="relative w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700"
            title={isCollapsed ? `${currentUser?.name || "User"} (${role})` : undefined}
          >
            <Avatar url={currentUser?.avatar_url} alt={currentUser?.name} name={currentUser?.name} className="w-full h-full" />
          </div>
          
          <AnimatePresence>
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.18 }}
                className="flex flex-col min-w-0 overflow-hidden whitespace-nowrap"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {currentUser?.name || "Loading..."}
                </span>
                <span className="text-[11px] text-slate-400 font-semibold truncate uppercase">{role}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.aside>
  );
}
