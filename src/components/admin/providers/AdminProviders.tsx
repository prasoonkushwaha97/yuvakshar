"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ADMIN_LOCALE_STORAGE_KEY,
  ADMIN_SIDEBAR_STORAGE_KEY,
  ADMIN_THEME_STORAGE_KEY,
  adminT,
  type AdminLocale,
  type AdminThemeMode,
  type AdminTranslationKey,
} from "@/lib/admin/i18n";
import {
  closeWorkspaceTab,
  reorderWorkspaceTab,
  resolveRouteLabel,
  toggleWorkspaceTabPin,
  upsertWorkspaceTab,
  type WorkspaceTab,
} from "@/lib/admin/newsroomOs";
import { getAdminShellBadges, type AdminShellBadges } from "@/lib/actions/adminShellActions";
import { supabase } from "@/lib/supabaseClient";
import { MfaStepUpProvider } from "@/components/admin/security/MfaStepUpProvider";

const OS_TABS_SESSION_KEY = "yuvakshar_os3_tabs_v1";
const OS_DOCK_AUTOHIDE_KEY = "yuvakshar_os3_dock_autohide";

export interface AdminSessionUser {
  id: string;
  name: string;
  email: string;
  username: string;
  role: "Founder" | "Admin" | "Editor" | "Member";
  roleSlug: "founder" | "admin" | "editor" | "member";
  avatarUrl: string | null;
  canPublishMagazine: boolean;
}

interface AdminContextValue {
  user: AdminSessionUser;
  locale: AdminLocale;
  setLocale: (locale: AdminLocale) => void;
  t: (key: AdminTranslationKey) => string;
  themeMode: AdminThemeMode;
  resolvedTheme: "light" | "dark";
  setThemeMode: (mode: AdminThemeMode) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  sidebarHidden: boolean;
  setSidebarHidden: (hidden: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  badges: AdminShellBadges;
  refreshBadges: () => Promise<void>;
  realtimeConnected: boolean;
  // Newsroom OS 3.0 shell state
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;
  toggleFocusMode: () => void;
  splitUrl: string | null;
  setSplitUrl: (url: string | null) => void;
  actionInboxOpen: boolean;
  setActionInboxOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  dockAutoHide: boolean;
  toggleDockAutoHide: () => void;
  // Multi-Tab Workspace Engine (bounded, route/title metadata only)
  openTabs: WorkspaceTab[];
  closedTabs: WorkspaceTab[];
  closeTab: (href: string) => void;
  pinTab: (href: string) => void;
  reopenLastClosedTab: () => void;
  moveTab: (fromIndex: number, toIndex: number) => void;
  setTabDirty: (href: string, dirty: boolean) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

function applyThemeClass(mode: AdminThemeMode): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = mode === "system" ? (prefersDark ? "dark" : "light") : mode;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.setAttribute("data-theme-mode", mode);
  return resolved;
}

export function AdminProviders({
  user,
  initialBadges,
  children,
}: {
  user: AdminSessionUser;
  initialBadges: AdminShellBadges;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [locale, setLocaleState] = useState<AdminLocale>("hi");
  const [themeMode, setThemeModeState] = useState<AdminThemeMode>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [badges, setBadges] = useState<AdminShellBadges>(initialBadges);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  // Newsroom OS 3.0 state
  const [focusMode, setFocusMode] = useState(false);
  const [splitUrl, setSplitUrl] = useState<string | null>(null);
  const [actionInboxOpen, setActionInboxOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [dockAutoHide, setDockAutoHide] = useState(false);
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>([
    { href: "/admin", titleHi: "कार्यक्षेत्र अवलोकन", titleEn: "Workspace Home", pinned: true, lastVisitedAt: 0 },
  ]);
  const [closedTabs, setClosedTabs] = useState<WorkspaceTab[]>([]);
  const tabsHydratedRef = useRef(false);

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate persisted UI preferences (non-sensitive metadata only)
  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(ADMIN_LOCALE_STORAGE_KEY);
      if (savedLocale === "hi" || savedLocale === "en") {
        setLocaleState(savedLocale);
        document.documentElement.lang = savedLocale;
      }
      const savedTheme = localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
      const initialTheme: AdminThemeMode =
        savedTheme === "light" || savedTheme === "dark" || savedTheme === "system"
          ? savedTheme
          : "system";
      setThemeModeState(initialTheme);
      setResolvedTheme(applyThemeClass(initialTheme));

      const savedCollapse = localStorage.getItem(ADMIN_SIDEBAR_STORAGE_KEY);
      if (savedCollapse === "1") {
        setSidebarCollapsed(true);
      }
      const savedAutoHide = localStorage.getItem(OS_DOCK_AUTOHIDE_KEY);
      if (savedAutoHide === "1") {
        setDockAutoHide(true);
      }

      const rawTabs = sessionStorage.getItem(OS_TABS_SESSION_KEY);
      if (rawTabs) {
        const parsed = JSON.parse(rawTabs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(
            (x) => x && typeof x.href === "string" && x.href.startsWith("/admin")
          );
          if (valid.length > 0) {
            setOpenTabs(valid.slice(0, 10));
          }
        }
      }
    } catch {
      setResolvedTheme(applyThemeClass("system"));
    } finally {
      tabsHydratedRef.current = true;
    }
  }, []);

  // Track OS color scheme when theme mode is "system"
  useEffect(() => {
    if (themeMode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => setResolvedTheme(applyThemeClass("system"));
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [themeMode]);

  // Register visited /admin route into Multi-Tab Workspace Engine
  useEffect(() => {
    if (!pathname || !pathname.startsWith("/admin")) return;
    const { titleHi, titleEn } = resolveRouteLabel(pathname);
    setOpenTabs((prev) =>
      upsertWorkspaceTab(prev, {
        href: pathname,
        titleHi,
        titleEn,
        pinned: pathname === "/admin",
      })
    );
  }, [pathname]);

  // Persist tab metadata (route + label only; never content/secrets) in sessionStorage
  useEffect(() => {
    if (!tabsHydratedRef.current) return;
    try {
      const sanitized = openTabs.map(({ href, titleHi, titleEn, pinned, lastVisitedAt }) => ({
        href,
        titleHi,
        titleEn,
        pinned: Boolean(pinned),
        lastVisitedAt,
      }));
      sessionStorage.setItem(OS_TABS_SESSION_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore storage quota errors
    }
  }, [openTabs]);

  // Global keyboard shortcuts (Ctrl/Cmd+K for Command Centre, Escape exits Focus Mode/Inbox)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        if (actionInboxOpen) setActionInboxOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actionInboxOpen]);

  const setLocale = useCallback((next: AdminLocale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(ADMIN_LOCALE_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const setThemeMode = useCallback((mode: AdminThemeMode) => {
    setThemeModeState(mode);
    setResolvedTheme(applyThemeClass(mode));
    try {
      localStorage.setItem(ADMIN_THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADMIN_SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleFocusMode = useCallback(() => setFocusMode((prev) => !prev), []);

  const toggleDockAutoHide = useCallback(() => {
    setDockAutoHide((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(OS_DOCK_AUTOHIDE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const closeTab = useCallback(
    (href: string) => {
      setOpenTabs((prev) => {
        const res = closeWorkspaceTab(prev, closedTabs, href);
        if (res.removed) {
          setClosedTabs(res.closed);
          if (pathname === href) {
            const fallback = res.tabs[res.tabs.length - 1]?.href || "/admin";
            router.push(fallback);
          }
        }
        return res.tabs;
      });
    },
    [closedTabs, pathname, router]
  );

  const pinTab = useCallback((href: string) => {
    setOpenTabs((prev) => toggleWorkspaceTabPin(prev, href));
  }, []);

  const reopenLastClosedTab = useCallback(() => {
    setClosedTabs((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      setOpenTabs((tabs) => upsertWorkspaceTab(tabs, latest));
      router.push(latest.href);
      return rest;
    });
  }, [router]);

  const moveTab = useCallback((fromIndex: number, toIndex: number) => {
    setOpenTabs((prev) => reorderWorkspaceTab(prev, fromIndex, toIndex));
  }, []);

  const setTabDirty = useCallback((href: string, dirty: boolean) => {
    setOpenTabs((prev) =>
      prev.map((t) => (t.href === href ? { ...t, dirty } : t))
    );
  }, []);

  const refreshBadges = useCallback(async () => {
    try {
      const next = await getAdminShellBadges();
      setBadges(next);
    } catch {
      // Keep prior valid counts silently without showing broken 0s
    }
  }, []);

  const scheduleRefreshBadges = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      refreshBadges();
    }, 400);
  }, [refreshBadges]);

  // Selective Supabase Realtime channel for shell counters + visibility-aware fallback refresh
  useEffect(() => {
    const channel = supabase
      .channel(`admin-shell-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `recipient_id=eq.${user.id}` },
        () => scheduleRefreshBadges()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "articles" },
        () => scheduleRefreshBadges()
      );

    if (user.roleSlug === "founder" || user.roleSlug === "admin") {
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "moderation_reports" }, () =>
          scheduleRefreshBadges()
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "contact_messages" }, () =>
          scheduleRefreshBadges()
        );
    }

    channel.subscribe((status) => {
      setRealtimeConnected(status === "SUBSCRIBED");
    });

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refreshBadges();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    const fallbackTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshBadges();
      }
    }, 90_000);

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      clearInterval(fallbackTimer);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [user.id, user.roleSlug, refreshBadges, scheduleRefreshBadges]);

  const t = useCallback((key: AdminTranslationKey) => adminT(locale, key), [locale]);

  const value = useMemo<AdminContextValue>(
    () => ({
      user,
      locale,
      setLocale,
      t,
      themeMode,
      resolvedTheme,
      setThemeMode,
      sidebarCollapsed,
      toggleSidebar,
      sidebarHidden,
      setSidebarHidden,
      mobileMenuOpen,
      setMobileMenuOpen,
      badges,
      refreshBadges,
      realtimeConnected,
      focusMode,
      setFocusMode,
      toggleFocusMode,
      splitUrl,
      setSplitUrl,
      actionInboxOpen,
      setActionInboxOpen,
      commandOpen,
      setCommandOpen,
      dockAutoHide,
      toggleDockAutoHide,
      openTabs,
      closedTabs,
      closeTab,
      pinTab,
      reopenLastClosedTab,
      moveTab,
      setTabDirty,
    }),
    [
      user,
      locale,
      setLocale,
      t,
      themeMode,
      resolvedTheme,
      setThemeMode,
      sidebarCollapsed,
      toggleSidebar,
      sidebarHidden,
      mobileMenuOpen,
      badges,
      refreshBadges,
      realtimeConnected,
      focusMode,
      toggleFocusMode,
      splitUrl,
      actionInboxOpen,
      commandOpen,
      dockAutoHide,
      toggleDockAutoHide,
      openTabs,
      closedTabs,
      closeTab,
      pinTab,
      reopenLastClosedTab,
      moveTab,
      setTabDirty,
    ]
  );

  return (
    <AdminContext.Provider value={value}>
      <MfaStepUpProvider locale={locale}>{children}</MfaStepUpProvider>
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdmin must be used within AdminProviders");
  }
  return ctx;
}
