"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  ADMIN_LOCALE_STORAGE_KEY,
  ADMIN_SIDEBAR_STORAGE_KEY,
  ADMIN_THEME_STORAGE_KEY,
  adminT,
  type AdminLocale,
  type AdminThemeMode,
  type AdminTranslationKey,
} from "@/lib/admin/i18n";
import { getAdminShellBadges, type AdminShellBadges } from "@/lib/actions/adminShellActions";
import { supabase } from "@/lib/supabaseClient";
import { MfaStepUpProvider } from "@/components/admin/security/MfaStepUpProvider";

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
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  badges: AdminShellBadges;
  refreshBadges: () => Promise<void>;
  realtimeConnected: boolean;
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
  const [locale, setLocaleState] = useState<AdminLocale>("hi");
  const [themeMode, setThemeModeState] = useState<AdminThemeMode>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [badges, setBadges] = useState<AdminShellBadges>(initialBadges);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate persisted user preferences (locale, theme, sidebar collapse)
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
    } catch {
      setResolvedTheme(applyThemeClass("system"));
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

    // Gentle 90s fallback refresh when tab is visible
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
      mobileMenuOpen,
      setMobileMenuOpen,
      badges,
      refreshBadges,
      realtimeConnected,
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
      mobileMenuOpen,
      badges,
      refreshBadges,
      realtimeConnected,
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
