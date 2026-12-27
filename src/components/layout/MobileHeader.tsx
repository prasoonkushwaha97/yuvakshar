"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Menu } from "lucide-react";
import { useAdminSidebar } from "@/context/AdminSidebarContext";
import GlobalSearch from "./GlobalSearch";

export default function MobileHeader() {
  const pathname = usePathname();
  const { isMobileOpen, toggleMobileOpen } = useAdminSidebar();

  let title = "Dashboard";
  if (pathname.includes("/admin/magazine/builder")) title = "Composer";
  else if (pathname.includes("/admin/articles")) title = "Articles";
  else if (pathname.includes("/admin/users")) title = "Users";
  else if (pathname.includes("/admin/categories")) title = "Categories";
  else if (pathname.includes("/admin/magazine")) title = "Magazine";
  else if (pathname.includes("/admin/community")) title = "Chaupal";
  else if (pathname.includes("/admin/contact-messages")) title = "Contact messages";
  else if (pathname.includes("/admin/media/banners")) title = "Banner gallery";
  else if (pathname.includes("/admin/notifications")) title = "Notifications";
  else if (pathname.includes("/admin/cms/settings")) title = "Settings";

  return (
    <header className="md:hidden flex items-center justify-between h-14 px-4 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 shrink-0">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleMobileOpen}
          className="p-2 -ml-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          aria-label="Toggle navigation menu"
          aria-expanded={isMobileOpen}
        >
          <Menu className="w-5 h-5" />
        </button>

        {pathname !== "/admin" && (
          <Link
            href="/admin"
            className="p-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        )}

        <h1 className="text-base font-bold text-slate-900 dark:text-white truncate">{title}</h1>
      </div>
      
      <div className="flex items-center">
        <GlobalSearch minimal={true} />
      </div>
    </header>
  );
}
