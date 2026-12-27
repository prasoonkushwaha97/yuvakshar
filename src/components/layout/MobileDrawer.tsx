"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useCms } from "@/store/CmsContext";
import { useAdminSidebar } from "@/context/AdminSidebarContext";
import { hasPermission } from "@/domains/users/permissions";
import { ADMIN_NAVIGATION } from "@/config/adminNavigation.config";
import { X } from "lucide-react";
import Avatar from "@/components/shared/Avatar";
import { getContactStats } from "@/lib/actions/contactActions";
import { getUnreadNotificationCount } from "@/lib/actions/notificationActions";

export default function MobileDrawer({ canManageMagazine }: { canManageMagazine: boolean }) {
  const pathname = usePathname();
  const { currentUser } = useCms();
  const { isMobileOpen, closeMobileDrawer } = useAdminSidebar();
  const drawerRef = useRef<HTMLDivElement>(null);

  const [newMessagesCount, setNewMessagesCount] = React.useState<number>(0);
  const [unreadNotifCount, setUnreadNotifCount] = React.useState<number>(0);
  const role = currentUser?.role || "Reader";
  const canViewContactMessages = hasPermission(role, "manage_contact_messages");

  React.useEffect(() => {
    if (!isMobileOpen) return;
    async function loadBadges() {
      try {
        const [contactRes, notifCount] = await Promise.all([
          canViewContactMessages ? getContactStats() : Promise.resolve(null),
          getUnreadNotificationCount(),
        ]);
        setNewMessagesCount(
          contactRes?.success ? contactRes.stats.newCount : 0
        );
        setUnreadNotifCount(notifCount);
      } catch (e) {
        console.error("Failed to load badges:", e);
      }
    }
    loadBadges();
  }, [isMobileOpen, canViewContactMessages]);

  const navItems = ADMIN_NAVIGATION.map((item) => ({
    ...item,
    badge: item.badgeType === "contacts"
      ? newMessagesCount
      : item.badgeType === "notifications"
        ? unreadNotifCount
        : undefined,
  }));
  const visibleItems = navItems.filter((item) => {
    if (item.requiresMagazineAccess && !canManageMagazine) return false;
    return !item.requiredPermission || hasPermission(role, item.requiredPermission);
  });

  return (
    <AnimatePresence>
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Dark Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeMobileDrawer}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Drawer Slide-Over Panel */}
          <motion.aside
            ref={drawerRef}
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation drawer"
            className="relative w-80 max-w-[85vw] bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full z-10 shadow-2xl select-none"
          >
            {/* Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-600 text-white font-serif font-black text-xl flex items-center justify-center shadow-md">
                  यु
                </div>
                <h2 className="text-xl font-serif font-black text-primary tracking-tight">
                  युवाक्षर <span className="text-slate-800 dark:text-white text-base font-sans font-bold">एडमिन</span>
                </h2>
              </div>

              <button
                type="button"
                onClick={closeMobileDrawer}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation List */}
            <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {visibleItems.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
                const Icon = item.icon;

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={closeMobileDrawer}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl font-medium transition-all ${
                      isActive 
                        ? "bg-primary/10 text-primary dark:bg-primary/20 shadow-sm" 
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="flex-1 truncate text-sm font-semibold">{item.name}</span>
                    {!!item.badge && item.badge > 0 && (
                      <span className={`px-2 py-0.5 text-xs font-bold rounded-full animate-pulse ${
                        item.badgeColor === "amber"
                          ? "bg-amber-500 text-white"
                          : "bg-rose-500 text-white"
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {/* User Profile Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="relative w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden shrink-0 border">
                  <Avatar url={currentUser?.avatar_url} alt={currentUser?.name} name={currentUser?.name} className="w-full h-full" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {currentUser?.name || "Loading..."}
                  </span>
                  <span className="text-xs text-slate-500 truncate uppercase">{role}</span>
                </div>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
