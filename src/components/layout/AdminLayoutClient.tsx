"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { AdminSidebarProvider } from "@/context/AdminSidebarContext";
import AdminSidebar from "./AdminSidebar";
import AdminTopHeader from "./AdminTopHeader";
import MobileHeader from "./MobileHeader";
import MobileDrawer from "./MobileDrawer";

export default function AdminLayoutClient({
  children,
  canManageMagazine,
}: {
  children: React.ReactNode;
  canManageMagazine: boolean;
}) {
  const pathname = usePathname();

  // Magazine Composer Builder: render bare (no sidebar, no header, no padding)
  const isComposer = pathname?.includes("/admin/magazine/builder/");

  if (isComposer) {
    return (
      <AdminSidebarProvider>
        <div className="h-screen w-screen overflow-hidden bg-[#1a1a1a]">
          {children}
        </div>
      </AdminSidebarProvider>
    );
  }

  return (
    <AdminSidebarProvider>
      <div className="flex h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 selection:bg-primary/20 selection:text-primary overflow-hidden">
        {/* Collapsible Desktop / Tablet Sidebar */}
        <AdminSidebar canManageMagazine={canManageMagazine} />

        {/* Mobile Overlay Drawer */}
        <MobileDrawer canManageMagazine={canManageMagazine} />

        {/* Main Content Area (Automatically expands when sidebar collapses) */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          {/* Mobile Header (with Hamburger Menu ☰) */}
          <MobileHeader />

          {/* Desktop Header (with Hamburger Menu ☰ + Page Title) */}
          <AdminTopHeader />

          {/* Main Page Workspace Container */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl">
              {children}
            </div>
          </div>
        </main>
      </div>
    </AdminSidebarProvider>
  );
}
