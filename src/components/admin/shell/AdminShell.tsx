"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Bell,
  BookOpen,
  CheckCheck,
  ExternalLink,
  FileText,
  FolderTree,
  Globe,
  Inbox,
  KeyRound,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  User,
  Users,
  X,
} from "lucide-react";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_SECONDARY_BREADCRUMBS,
  getVisibleCommandShortcuts,
  getVisibleNavItems,
  isNavItemActive,
  type AdminBadgeKey,
} from "@/config/adminNav";
import {
  NEWSROOM_WORKSPACES,
  getAdaptiveSidebarItems,
  resolveActiveWorkspace,
} from "@/lib/admin/newsroomOs";
import { NewsroomWorkspaceBar } from "@/components/admin/os/NewsroomWorkspaceBar";
import { NewsroomActionInbox } from "@/components/admin/os/NewsroomActionInbox";
import { NewsroomSplitPane } from "@/components/admin/os/NewsroomSplitPane";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  formatAdminDateTime,
  formatAdminNumber,
  type AdminThemeMode,
  type AdminTranslationKey,
} from "@/lib/admin/i18n";
import {
  getAdminQuickNotifications,
  searchAdminGlobal,
  type AdminGlobalSearchResult,
  type AdminQuickNotification,
} from "@/lib/actions/adminShellActions";
import { markAllNotificationsAsRead, markNotificationAsRead } from "@/lib/actions/notificationActions";
import { supabase } from "@/lib/supabaseClient";
import Avatar from "@/components/shared/Avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function getBadgeCount(
  badgeKey: AdminBadgeKey | undefined,
  badges: { contactMessages: number; notifications: number; moderationReports: number; pendingReviews: number }
): number {
  if (!badgeKey) return 0;
  return badges[badgeKey] ?? 0;
}

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { user, t, locale, badges, toggleSidebar } = useAdmin();
  const hi = locale === "hi";
  const [showAll, setShowAll] = useState(true);
  const visibleItems = useMemo(() => getVisibleNavItems(user.role), [user.role]);
  const activeWsId = resolveActiveWorkspace(pathname);
  const activeWs = NEWSROOM_WORKSPACES.find((w) => w.id === activeWsId) || NEWSROOM_WORKSPACES[0];
  const adaptiveItems = useMemo(
    () => getAdaptiveSidebarItems(activeWsId, user.role),
    [activeWsId, user.role]
  );

  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden",
        onNavigate
          ? "os-overlay-opaque"
          : "bg-[var(--admin-sidebar,var(--admin-surface))] md:rounded-[24px] md:border md:border-[var(--admin-border)] md:shadow-sm"
      )}
    >
      {/* Official Brand Logo Header — no letter-mark, no redundant brand text */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center",
          collapsed ? "justify-center px-2" : "justify-between px-5"
        )}
      >
        <Link
          href="/admin"
          onClick={onNavigate}
          aria-label="Yuvakshar"
          className="flex min-w-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] rounded-lg"
        >
          {collapsed ? (
            <>
              <Image
                src="/yuvakshar_logo_header.webp"
                alt="युवाक्षर"
                width={38}
                height={18}
                className="h-5 w-auto object-contain dark:hidden"
                priority
              />
              <Image
                src="/yuvakshar_logo_header_dark.webp"
                alt="युवाक्षर"
                width={38}
                height={18}
                className="hidden h-5 w-auto object-contain dark:block"
                priority
              />
            </>
          ) : (
            <>
              <Image
                src="/yuvakshar_logo_header.webp"
                alt="युवाक्षर"
                width={108}
                height={42}
                className="h-9 w-auto object-contain dark:hidden"
                priority
              />
              <Image
                src="/yuvakshar_logo_header_dark.webp"
                alt="युवाक्षर"
                width={108}
                height={42}
                className="hidden h-9 w-auto object-contain dark:block"
                priority
              />
            </>
          )}
        </Link>
        {!onNavigate && !collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            title={t("shell.collapseSidebar")}
            aria-label={t("shell.collapseSidebar")}
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer transition-colors"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {!onNavigate && collapsed && (
        <div className="hidden md:flex justify-center pb-2">
          <button
            type="button"
            onClick={toggleSidebar}
            title={t("shell.expandSidebar")}
            aria-label={t("shell.expandSidebar")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav aria-label={t("brand.subtitle")} className="flex-1 overflow-y-auto px-3 py-2 space-y-4 scrollbar-none">
        {!showAll && !collapsed ? (
          <div className="space-y-1">
            {adaptiveItems.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-[14px] font-medium transition-all duration-150",
                    active
                      ? "bg-[#181818] text-white dark:bg-[#F97316] dark:text-white shadow-sm"
                      : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
                  )}
                >
                  <span className="truncate">{hi ? item.labelHi : item.labelEn}</span>
                </Link>
              );
            })}
          </div>
        ) : (
          ADMIN_NAV_GROUPS.map((group) => {
            const groupItems = visibleItems.filter((item) => item.group === group.id);
            if (groupItems.length === 0) return null;
            return (
              <div key={group.id} className="space-y-1">
                {!collapsed && (
                  <div className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
                    {t(group.labelKey)}
                  </div>
                )}
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(pathname, item);
                  const count = getBadgeCount(item.badgeKey, badges);
                  const label = t(item.labelKey);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      prefetch={true}
                      onClick={onNavigate}
                      title={collapsed ? label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-2xl text-[14px] font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]",
                        collapsed ? "justify-center px-2 py-2.5" : "px-3.5 py-2.5",
                        active
                          ? "bg-[#181818] text-white dark:bg-[#F97316] dark:text-white shadow-sm"
                          : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
                      )}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{label}</span>
                          {count > 0 && (
                            <span
                              className={cn(
                                "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                                active
                                  ? "bg-[#F97316] text-white dark:bg-[#181818]"
                                  : "bg-[#F97316] text-white"
                              )}
                            >
                              {formatAdminNumber(count, locale)}
                            </span>
                          )}
                        </>
                      )}
                      {collapsed && count > 0 && (
                        <span
                          aria-label={`${count}`}
                          className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F97316]"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })
        )}

        {/* Subtle context toggle at bottom of nav */}
        {!collapsed && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-[11px] font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer transition-colors"
          >
            <span className="truncate">
              {showAll
                ? hi
                  ? `${activeWs.labelHi} फ़ोकस दृश्य`
                  : `${activeWs.labelEn} View`
                : hi
                  ? "सभी मॉड्यूल दिखाएँ"
                  : "Show All Modules"}
            </span>
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}
      </nav>

      {/* Footer role strip + mobile language/theme controls */}
      <div className={cn("shrink-0 border-t border-[var(--admin-border)] p-3 space-y-2 pb-20 md:pb-3", collapsed && "flex justify-center")}>
        {onNavigate && <MobileDrawerPreferences />}
        {!collapsed ? (
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/70 px-3 py-2 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-border-strong)] transition-colors"
          >
            <span>{t("shell.viewSite")}</span>
            <ExternalLink className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
          </Link>
        ) : (
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            title={t("shell.viewSite")}
            aria-label={t("shell.viewSite")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}

function MobileDrawerPreferences() {
  const { locale, setLocale, themeMode, setThemeMode, t } = useAdmin();
  const cycleTheme = () => {
    const order: AdminThemeMode[] = ["light", "dark", "system"];
    setThemeMode(order[(order.indexOf(themeMode) + 1) % order.length]);
  };
  const ThemeIcon = themeMode === "light" ? Sun : themeMode === "dark" ? Moon : Monitor;
  const themeLabel =
    themeMode === "light" ? t("shell.themeLight") : themeMode === "dark" ? t("shell.themeDark") : t("shell.themeSystem");

  return (
    <div className="flex items-center gap-2 sm:hidden">
      <button
        type="button"
        onClick={() => setLocale(locale === "hi" ? "en" : "hi")}
        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-xs font-medium text-[var(--admin-text)] cursor-pointer"
      >
        <Globe className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
        <span>{locale === "hi" ? "हिंदी" : "English"}</span>
      </button>
      <button
        type="button"
        onClick={cycleTheme}
        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-xs font-medium text-[var(--admin-text)] cursor-pointer"
      >
        <ThemeIcon className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
        <span>{themeLabel}</span>
      </button>
    </div>
  );
}

function AdminCommandSearch() {
  const router = useRouter();
  const { user, t, commandOpen: open, setCommandOpen: setOpen } = useAdmin();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AdminGlobalSearchResult | null>(null);
  const reqIdRef = useRef(0);
  const visibleItems = useMemo(() => getVisibleNavItems(user.role), [user.role]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    const id = ++reqIdRef.current;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchAdminGlobal(trimmed);
        if (id === reqIdRef.current) {
          setResults(res);
        }
      } catch {
        if (id === reqIdRef.current) setResults(null);
      } finally {
        if (id === reqIdRef.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery("");
    setResults(null);
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 items-center gap-2.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 sm:px-3.5 text-sm text-[var(--admin-text-muted)] hover:border-[var(--admin-border-strong)] hover:text-[var(--admin-text)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors cursor-pointer sm:w-64 lg:w-80"
        aria-label={t("shell.searchPlaceholder")}
      >
        <Search className="h-4 w-4 shrink-0 text-[var(--admin-text)]" aria-hidden="true" />
        <span className="hidden sm:inline flex-1 truncate text-left text-[13px]">
          {t("shell.searchPlaceholder")}
        </span>
        <kbd className="hidden sm:inline rounded-lg bg-[#181818] dark:bg-[#23252A] px-2 py-0.5 text-[10px] font-semibold text-white">
          {t("shell.searchShortcut")}
        </kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        shouldFilter={false}
        label={t("shell.searchPlaceholder")}
        className="fixed inset-0 z-[130] flex items-start justify-center bg-black/55 p-4 pt-[12vh]"
      >
        <div className="os-overlay-opaque w-full max-w-xl overflow-hidden rounded-xl border border-[var(--admin-border)] shadow-2xl">
          <div className="flex items-center gap-2 border-b border-[var(--admin-border)] px-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder={t("shell.searchPlaceholder")}
              className="h-12 flex-1 bg-transparent text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
              aria-label={t("common.close")}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <Command.List className="max-h-[55vh] overflow-y-auto p-2 space-y-2">
            {loading && (
              <div className="px-3 py-6 text-center text-xs text-[var(--admin-text-muted)]">
                {t("shell.searching")}
              </div>
            )}

            {!loading && results && (
              <>
                {results.articles.length > 0 && (
                  <Command.Group heading={t("shell.searchGroupArticles")} className="text-[11px] font-semibold text-[var(--admin-text-muted)] px-2">
                    {results.articles.map((a) => (
                      <Command.Item
                        key={a.id}
                        onSelect={() => navigate(`/admin/articles/${a.id}`)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--admin-text)] cursor-pointer aria-selected:bg-[var(--admin-surface-subtle)]"
                      >
                        <FileText className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 truncate">{a.title}</span>
                        <span className="text-[11px] text-[var(--admin-text-muted)]">{a.status}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.magazines.length > 0 && (
                  <Command.Group heading={t("shell.searchGroupMagazines")} className="text-[11px] font-semibold text-[var(--admin-text-muted)] px-2">
                    {results.magazines.map((m) => (
                      <Command.Item
                        key={m.id}
                        onSelect={() => navigate(`/admin/magazine/builder/${m.id}`)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--admin-text)] cursor-pointer aria-selected:bg-[var(--admin-surface-subtle)]"
                      >
                        <BookOpen className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 truncate">{m.title}</span>
                        <span className="text-[11px] text-[var(--admin-text-muted)]">{m.status}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.users.length > 0 && (
                  <Command.Group heading={t("shell.searchGroupUsers")} className="text-[11px] font-semibold text-[var(--admin-text-muted)] px-2">
                    {results.users.map((u) => (
                      <Command.Item
                        key={u.id}
                        onSelect={() => navigate(`/admin/users?search=${encodeURIComponent(u.username || u.name)}`)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--admin-text)] cursor-pointer aria-selected:bg-[var(--admin-surface-subtle)]"
                      >
                        <Users className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 truncate">{u.name}</span>
                        <span className="text-[11px] text-[var(--admin-text-muted)]">{u.role}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.categories.length > 0 && (
                  <Command.Group heading={t("shell.searchGroupCategories")} className="text-[11px] font-semibold text-[var(--admin-text-muted)] px-2">
                    {results.categories.map((c) => (
                      <Command.Item
                        key={c.id}
                        onSelect={() => navigate("/admin/categories")}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--admin-text)] cursor-pointer aria-selected:bg-[var(--admin-surface-subtle)]"
                      >
                        <FolderTree className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 truncate">{c.name}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.messages.length > 0 && (
                  <Command.Group heading={t("shell.searchGroupMessages")} className="text-[11px] font-semibold text-[var(--admin-text-muted)] px-2">
                    {results.messages.map((m) => (
                      <Command.Item
                        key={m.id}
                        onSelect={() => navigate("/admin/contact-messages")}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--admin-text)] cursor-pointer aria-selected:bg-[var(--admin-surface-subtle)]"
                      >
                        <Mail className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 truncate">{m.subject}</span>
                        <span className="text-[11px] text-[var(--admin-text-muted)]">{m.name}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.articles.length === 0 &&
                  results.magazines.length === 0 &&
                  results.users.length === 0 &&
                  results.categories.length === 0 &&
                  results.messages.length === 0 && (
                    <div className="px-3 py-6 text-center text-xs text-[var(--admin-text-muted)]">
                      {t("shell.noSearchResults")}
                    </div>
                  )}
              </>
            )}

            {!loading && !results && (
              <Command.Group heading={t("shell.searchGroupPages")} className="text-[11px] font-semibold text-[var(--admin-text-muted)] px-2">
                {visibleItems
                  .filter((item) => {
                    if (!query.trim()) return true;
                    return t(item.labelKey).toLowerCase().includes(query.trim().toLowerCase());
                  })
                  .slice(0, 10)
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <Command.Item
                        key={item.id}
                        onSelect={() => navigate(item.href)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--admin-text)] cursor-pointer aria-selected:bg-[var(--admin-surface-subtle)]"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="flex-1 truncate">{t(item.labelKey)}</span>
                      </Command.Item>
                    );
                  })}
                {query.trim().length > 0 && query.trim().length < 2 && (
                  <p className="px-2.5 pt-2 text-[11px] font-normal text-[var(--admin-text-muted)]">
                    {t("shell.searchStartTyping")}
                  </p>
                )}
              </Command.Group>
            )}
          </Command.List>
        </div>
      </Command.Dialog>
    </>
  );
}

function useHeaderDropdownPosition(open: boolean, triggerRef: React.RefObject<HTMLElement | null>, panelWidth: number) {
  const [coords, setCoords] = useState<{ top: number; right: number }>({ top: 56, right: 12 });

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vw = window.innerWidth;
      const top = Math.min(rect.bottom + 8, window.innerHeight - 120);
      const rawRight = vw - rect.right;
      const maxRight = Math.max(12, vw - Math.min(panelWidth, vw - 24) - 12);
      setCoords({ top, right: Math.min(Math.max(12, rawRight), maxRight) });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, triggerRef, panelWidth]);

  return coords;
}

function AdminNotificationBell() {
  const { t, locale, badges, refreshBadges } = useAdmin();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminQuickNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useHeaderDropdownPosition(open, containerRef, 320);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const loadList = async () => {
    setLoading(true);
    try {
      const data = await getAdminQuickNotifications(8);
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  };

  const handleMarkAll = async () => {
    await markAllNotificationsAsRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await refreshBadges();
    toast.success(t("shell.markAllRead"));
  };

  const handleRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await markNotificationAsRead(id);
    await refreshBadges();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={t("shell.notifications")}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-[var(--admin-text-muted)] hover:border-[var(--admin-border)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {badges.notifications > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--admin-accent)] px-1 text-[10px] font-semibold text-white tabular-nums">
            {badges.notifications > 99 ? "99+" : formatAdminNumber(badges.notifications, locale)}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={t("shell.notifications")}
            style={{ top: `${coords.top}px`, right: `${coords.right}px` }}
            className="os-overlay-opaque fixed z-[125] w-80 max-w-[calc(100vw-24px)] rounded-xl border border-[var(--admin-border)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-3.5 py-2.5">
              <span className="text-xs font-semibold text-[var(--admin-text)]">{t("shell.notifications")}</span>
              {badges.notifications > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--admin-accent)] hover:underline cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("shell.markAllRead")}
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--admin-border)]">
              {loading ? (
                <div className="p-5 text-center text-xs text-[var(--admin-text-muted)]">{t("common.loading")}</div>
              ) : items.length === 0 ? (
                <div className="p-5 text-center text-xs text-[var(--admin-text-muted)]">{t("shell.noUnreadNotifications")}</div>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleRead(n.id)}
                    className={cn(
                      "w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--admin-surface-subtle)] cursor-pointer",
                      !n.is_read && "bg-[var(--admin-accent-soft)]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn("text-xs text-[var(--admin-text)] truncate", !n.is_read && "font-semibold")}>
                        {n.title}
                      </p>
                      {!n.is_read && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--admin-accent)]" />}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--admin-text-muted)]">{n.description}</p>
                    <p className="mt-1 text-[10px] text-[var(--admin-text-muted)]">{formatAdminDateTime(n.created_at, locale)}</p>
                  </button>
                ))
              )}
            </div>
            <div className="border-t border-[var(--admin-border)] p-2">
              <Link
                href="/admin/notifications"
                onClick={() => setOpen(false)}
                className="block rounded-md py-1.5 text-center text-xs font-medium text-[var(--admin-accent)] hover:bg-[var(--admin-surface-subtle)]"
              >
                {t("shell.viewAllNotifications")}
              </Link>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function AdminProfileMenu() {
  const router = useRouter();
  const { user, t } = useAdmin();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useHeaderDropdownPosition(open, ref, 256);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleSignOut = async (scope: "local" | "global") => {
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut({ scope });
      if (error) {
        toast.error(error.message);
        return;
      }
      setOpen(false);
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const roleLabel = t(`role.${user.role}` as AdminTranslationKey);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label={t("shell.profileMenu")}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-9 items-center gap-2 rounded-md border border-transparent px-1.5 hover:border-[var(--admin-border)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
      >
        <div className="h-7 w-7 overflow-hidden rounded-full border border-[var(--admin-border)] shrink-0">
          <Avatar url={user.avatarUrl} alt={user.name} name={user.name} className="h-full w-full" />
        </div>
        <div className="hidden lg:flex flex-col items-start leading-tight max-w-[120px]">
          <span className="truncate text-xs font-medium text-[var(--admin-text)] w-full text-left">{user.name}</span>
          <span className="truncate text-[10px] text-[var(--admin-text-muted)] w-full text-left">{roleLabel}</span>
        </div>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            aria-label={t("shell.profileMenu")}
            style={{ top: `${coords.top}px`, right: `${coords.right}px` }}
            className="os-overlay-opaque fixed z-[125] w-64 max-w-[calc(100vw-24px)] rounded-xl border border-[var(--admin-border)] p-1.5 shadow-2xl"
          >
            <div className="border-b border-[var(--admin-border)] px-2.5 py-2 mb-1">
              <p className="truncate text-xs font-semibold text-[var(--admin-text)]">{user.name}</p>
              <p className="truncate text-[11px] text-[var(--admin-text-muted)]">{user.email}</p>
              <span className="mt-1 inline-flex rounded bg-[var(--admin-accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--admin-accent)]">
                {roleLabel}
              </span>
            </div>
            {user.username && (
              <Link
                href={`/u/${encodeURIComponent(user.username)}`}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)]"
              >
                <User className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
                {t("shell.myProfile")}
              </Link>
            )}
            <Link
              href="/admin/sessions"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
              {t("shell.sessionSecurity")}
            </Link>
            <div className="my-1 border-t border-[var(--admin-border)]" />
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={() => handleSignOut("local")}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
              {t("shell.signOutDevice")}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={() => handleSignOut("global")}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {t("shell.signOutAll")}
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    t,
    locale,
    setLocale,
    themeMode,
    setThemeMode,
    sidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    realtimeConnected,
    focusMode,
    badges,
    setActionInboxOpen,
  } = useAdmin();

  const actionTotal =
    (badges.pendingReviews || 0) +
    (user.roleSlug === "founder" || user.roleSlug === "admin"
      ? (badges.moderationReports || 0) + (badges.contactMessages || 0)
      : 0);

  const breadcrumb = useMemo(() => {
    const items = getVisibleNavItems(user.role);
    const exact = items.find((i) => i.href === pathname);
    if (exact) return [{ label: t(exact.labelKey), href: exact.href }];
    const secondary = ADMIN_SECONDARY_BREADCRUMBS.find((s) => pathname.startsWith(s.match));
    if (secondary) {
      return [
        { label: t("nav.overview"), href: "/admin" },
        { label: t(secondary.labelKey), href: secondary.parent || pathname },
      ];
    }
    const prefix = items.find((i) => i.href !== "/admin" && pathname.startsWith(`${i.href}/`));
    if (prefix) {
      return [
        { label: t("nav.overview"), href: "/admin" },
        { label: t(prefix.labelKey), href: prefix.href },
      ];
    }
    return [{ label: t("nav.overview"), href: "/admin" }];
  }, [pathname, t, user.role]);

  const cycleTheme = () => {
    const order: AdminThemeMode[] = ["light", "dark", "system"];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    setThemeMode(next);
  };

  const ThemeIcon = themeMode === "light" ? Sun : themeMode === "dark" ? Moon : Monitor;
  const themeLabel =
    themeMode === "light"
      ? t("shell.themeLight")
      : themeMode === "dark"
        ? t("shell.themeDark")
        : t("shell.themeSystem");

  return (
    <div className="os-canvas flex h-screen w-full overflow-hidden text-[var(--admin-text)]">
      {/* Desktop Adaptive Floating Glass Sidebar (hidden in Focus Mode) */}
      {!focusMode && (
        <aside
          className={cn(
            "hidden md:flex shrink-0 flex-col p-2.5 pr-0 transition-[width] duration-[var(--os-dur-sidebar,220ms)]",
            sidebarCollapsed ? "w-[72px]" : "w-64"
          )}
        >
          <SidebarContent collapsed={sidebarCollapsed} />
        </aside>
      )}

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[115] flex md:hidden" role="dialog" aria-modal="true" aria-label={t("brand.subtitle")}>
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="os-overlay-opaque relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--admin-border)] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={t("shell.closeMenu")}
              className="absolute right-2.5 top-3 inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent collapsed={false} onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Workspace area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden md:p-3 md:gap-2.5">
        {!focusMode && (
          <header className="relative z-[60] flex h-14 shrink-0 items-center justify-between gap-3 px-3 sm:px-4 md:px-1">
            {/* Left: Mobile drawer + Official logo on mobile + Search bar on desktop */}
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t("shell.openMenu")}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)] md:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <Link
                href="/admin"
                aria-label="Yuvakshar"
                className="inline-flex md:hidden items-center shrink-0"
              >
                <Image
                  src="/yuvakshar_logo_header.webp"
                  alt="युवाक्षर"
                  width={88}
                  height={34}
                  className="h-7 w-auto object-contain dark:hidden"
                  priority
                />
                <Image
                  src="/yuvakshar_logo_header_dark.webp"
                  alt="युवाक्षर"
                  width={88}
                  height={34}
                  className="hidden h-7 w-auto object-contain dark:block"
                  priority
                />
              </Link>
              <div className="hidden md:block">
                <AdminCommandSearch />
              </div>
              {breadcrumb.length > 1 && (
                <nav aria-label="Breadcrumb" className="hidden xl:flex min-w-0 items-center gap-1.5 text-xs pl-2">
                  {breadcrumb.map((b, i) => (
                    <React.Fragment key={`${b.href}-${i}`}>
                      {i > 0 && <span className="text-[var(--admin-text-muted)]">/</span>}
                      <Link
                        href={b.href}
                        className={cn(
                          "truncate hover:underline",
                          i === breadcrumb.length - 1
                            ? "font-semibold text-[var(--admin-text)]"
                            : "text-[var(--admin-text-muted)]"
                        )}
                      >
                        {b.label}
                      </Link>
                    </React.Fragment>
                  ))}
                </nav>
              )}
              <span
                title={realtimeConnected ? t("shell.liveConnected") : t("shell.liveFallback")}
                className={cn(
                  "hidden xl:inline-flex h-2 w-2 shrink-0 rounded-full",
                  realtimeConnected ? "bg-emerald-500" : "bg-amber-400"
                )}
                aria-label={realtimeConnected ? t("shell.liveConnected") : t("shell.liveFallback")}
              />
            </div>

            {/* Right: Date pill + Controls + Notifications + Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden lg:inline-flex h-10 items-center gap-2 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-medium text-[var(--admin-text-muted)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <span className="text-[var(--admin-text)] font-semibold">
                  {locale === "hi" ? "आज:" : "Today:"}
                </span>
                <span className="tabular-nums">
                  {new Date().toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", {
                    timeZone: "Asia/Kolkata",
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              </div>

              <div className="md:hidden">
                <AdminCommandSearch />
              </div>

              {/* Action Inbox button */}
              <button
                type="button"
                onClick={() => setActionInboxOpen(true)}
                title={locale === "hi" ? "कार्य इनबॉक्स" : "Action Inbox"}
                aria-label={locale === "hi" ? "कार्य इनबॉक्स खोलें" : "Open Action Inbox"}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:border-[var(--admin-border-strong)] hover:text-[var(--admin-text)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer transition-colors"
              >
                <Inbox className="h-4 w-4" aria-hidden="true" />
                {actionTotal > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-bold text-white tabular-nums">
                    {actionTotal > 99 ? "99+" : formatAdminNumber(actionTotal, locale)}
                  </span>
                )}
              </button>

              {/* Language toggle */}
              <button
                type="button"
                onClick={() => setLocale(locale === "hi" ? "en" : "hi")}
                title={t("shell.languageLabel")}
                aria-label={t("shell.languageLabel")}
                className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-semibold text-[var(--admin-text)] hover:border-[var(--admin-border-strong)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer transition-colors"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
                <span>{locale === "hi" ? "हिं" : "EN"}</span>
              </button>

              {/* Theme switcher */}
              <button
                type="button"
                onClick={cycleTheme}
                title={`${t("shell.themeLabel")}: ${themeLabel}`}
                aria-label={`${t("shell.themeLabel")}: ${themeLabel}`}
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:border-[var(--admin-border-strong)] hover:text-[var(--admin-text)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer transition-colors"
              >
                <ThemeIcon className="h-4 w-4" aria-hidden="true" />
              </button>

              {(user.roleSlug === "founder" || user.roleSlug === "admin") && <AdminMessagesHeaderButton />}

              <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <AdminNotificationBell />
              </div>
              <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] pr-1">
                <AdminProfileMenu />
              </div>
            </div>
          </header>
        )}

        {/* Multi-Tab Workspace Bar + Focus Exit Bar */}
        <NewsroomWorkspaceBar />

        {/* Main + Optional Split-Screen Pane */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="os-enter flex-1 overflow-y-auto overflow-x-hidden px-3.5 pt-5 pb-10 sm:px-7 sm:pt-7 sm:pb-12">
            <div className="mx-auto w-full max-w-[1360px]">
              {children}
            </div>
          </main>
          <NewsroomSplitPane />
        </div>
      </div>

      {/* Slide-over Action Inbox Drawer */}
      <NewsroomActionInbox />
    </div>
  );
}

function AdminMessagesHeaderButton() {
  const { badges, locale, t } = useAdmin();
  return (
    <Link
      href="/admin/contact-messages"
      title={t("nav.contactMessages")}
      aria-label={t("nav.contactMessages")}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-[var(--admin-text-muted)] hover:border-[var(--admin-border)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
    >
      <Mail className="h-4 w-4" aria-hidden="true" />
      {badges.contactMessages > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--admin-accent)] px-1 text-[10px] font-semibold text-white tabular-nums">
          {badges.contactMessages > 99 ? "99+" : formatAdminNumber(badges.contactMessages, locale)}
        </span>
      )}
    </Link>
  );
}
