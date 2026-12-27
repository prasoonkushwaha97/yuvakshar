"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { useAdminSidebar } from "@/context/AdminSidebarContext";
import GlobalSearch from "./GlobalSearch";
import { Menu, PanelLeft, ExternalLink } from "lucide-react";

export default function AdminTopHeader() {
  const pathname = usePathname();
  const { isCollapsed, toggleCollapse } = useAdminSidebar();

  // Dynamic Page Title
  let title = "युवाक्षर Dashboard";
  if (pathname.includes("/admin/magazine/builder")) title = "पत्रिका Composer Studio";
  else if (pathname.includes("/admin/magazine/create")) title = "Create Magazine Issue";
  else if (pathname.includes("/admin/magazine/edit")) title = "Edit Magazine Issue";
  else if (pathname.includes("/admin/magazine")) title = "Magazine Management";
  else if (pathname.includes("/admin/articles/editorial-picks")) title = "Editorial Picks";
  else if (pathname.includes("/admin/articles")) title = "Article Management";
  else if (pathname.includes("/admin/categories")) title = "Categories";
  else if (pathname.includes("/admin/community")) title = "Chaupal Community";
  else if (pathname.includes("/admin/contact-messages")) title = "Contact Messages";
  else if (pathname.includes("/admin/users")) title = "User Management";
  else if (pathname.includes("/admin/media/banners")) title = "Banner Gallery";
  else if (pathname.includes("/admin/notifications")) title = "Notifications";
  else if (pathname.includes("/admin/cms/settings")) title = "CMS Settings";

  return (
    <header className="hidden md:flex h-16 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F172A]/80 backdrop-blur-md items-center px-6 justify-between shrink-0 sticky top-0 z-20">
      {/* Left: Hamburger Button (☰) + Page Title */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggleCollapse}
          className="p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center justify-center"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!isCollapsed}
        >
          <Menu className="w-5 h-5" />
        </button>

        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span>{title}</span>
        </h2>
      </div>

      {/* Right: Search & View Site */}
      <div className="flex items-center gap-4">
        <GlobalSearch />
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary font-bold text-xs rounded-lg transition flex items-center gap-1"
        >
          <span>View Site</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </header>
  );
}
