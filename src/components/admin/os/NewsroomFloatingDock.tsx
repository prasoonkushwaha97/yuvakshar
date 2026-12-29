"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Command,
  Home,
  Megaphone,
  MessageSquareWarning,
  Newspaper,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import {
  getVisibleWorkspaces,
  resolveActiveWorkspace,
  type NewsroomWorkspaceId,
} from "@/lib/admin/newsroomOs";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { formatAdminNumber } from "@/lib/admin/i18n";
import { cn } from "@/lib/utils";

const WORKSPACE_ICONS: Record<NewsroomWorkspaceId, LucideIcon> = {
  home: Home,
  editorial: Newspaper,
  publications: BookOpen,
  advertising: Megaphone,
  community: MessageSquareWarning,
  analytics: BarChart3,
  administration: ShieldCheck,
};

export function NewsroomFloatingDock() {
  const pathname = usePathname();
  const { user, locale, badges, focusMode, dockAutoHide, setCommandOpen } = useAdmin();
  const workspaces = useMemo(() => getVisibleWorkspaces(user.role), [user.role]);
  const activeId = resolveActiveWorkspace(pathname);

  if (focusMode) return null;

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-[var(--admin-z-drawer)] flex justify-center pointer-events-none px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] md:bottom-4 md:pb-0 transition-all duration-[var(--os-dur-dock,180ms)]",
        dockAutoHide && "md:opacity-25 md:translate-y-4 md:hover:opacity-100 md:hover:translate-y-0 md:focus-within:opacity-100 md:focus-within:translate-y-0"
      )}
    >
      <nav
        aria-label={locale === "hi" ? "त्वरित कार्यक्षेत्र डॉक" : "Newsroom Floating Dock"}
        className="os-dock-glass pointer-events-auto flex items-center gap-1 rounded-2xl px-2 py-1.5 max-w-full overflow-x-auto scrollbar-none"
      >
        {workspaces.map((ws) => {
          const Icon = WORKSPACE_ICONS[ws.id];
          const isActive = ws.id === activeId;
          const badgeCount = ws.badgeKey ? badges[ws.badgeKey] || 0 : 0;
          const label = locale === "hi" ? ws.labelHi : ws.labelEn;

          return (
            <Link
              key={ws.id}
              href={ws.defaultHref}
              title={label}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex shrink-0 flex-col md:flex-row items-center gap-1 md:gap-1.5 rounded-xl px-2.5 py-1.5 text-[10px] md:text-xs font-medium transition-all duration-[var(--os-dur-dock,180ms)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]",
                isActive
                  ? "bg-[var(--admin-accent)] text-white shadow-md shadow-[var(--admin-accent-glow)]"
                  : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-soft)] hover:text-[var(--admin-text)] md:hover:-translate-y-0.5"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[64px] md:max-w-none leading-none md:leading-normal">
                {label}
              </span>
              {badgeCount > 0 && (
                <span
                  className={cn(
                    "absolute -right-0.5 -top-0.5 md:static flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums",
                    isActive
                      ? "bg-white/25 text-white"
                      : "bg-[var(--admin-accent)] text-white"
                  )}
                >
                  {badgeCount > 9 ? "9+" : formatAdminNumber(badgeCount, locale)}
                </span>
              )}
            </Link>
          );
        })}

        <span className="hidden md:block mx-1 h-5 w-px bg-[var(--admin-border)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          title={locale === "hi" ? "कमांड केंद्र (⌘K)" : "Command Centre (⌘K)"}
          aria-label={locale === "hi" ? "कमांड केंद्र खोलें" : "Open Command Centre"}
          className="hidden md:inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-soft)] hover:text-[var(--admin-text)] cursor-pointer transition-colors"
        >
          <Command className="h-3.5 w-3.5" aria-hidden="true" />
          <span>⌘K</span>
        </button>
      </nav>
    </div>
  );
}
