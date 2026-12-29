"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  Megaphone,
  Newspaper,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { type DashboardStats } from "@/lib/dashboardAnalyticsService";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminDisclosure,
  AdminStatusText,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import {
  HOME_WIDGET_LABELS,
  getDefaultHomeWidgets,
  type HomeWidgetId,
  type HomeWidgetPreference,
} from "@/lib/admin/newsroomOs";
import {
  formatAdminDateTime,
  formatAdminNumber,
  getAdminGreetingKey,
} from "@/lib/admin/i18n";
import { cn } from "@/lib/utils";

const WIDGET_PREFS_KEY = "yuvakshar_home_widgets_v2";

interface ExtendedWidgetPref extends HomeWidgetPreference {
  span?: 1 | 2;
}

interface PriorityItem {
  id: string;
  title: string;
  description: string;
  count: number;
  href: string;
  urgent?: boolean;
}

const AUDIT_LABELS: Record<string, { hi: string; en: string }> = {
  PUBLISH_MAGAZINE_EDITION: { hi: "पत्रिका का अंक प्रकाशित हुआ", en: "Magazine edition published" },
  UNPUBLISH_MAGAZINE_EDITION: { hi: "पत्रिका का अंक अप्रकाशित किया गया", en: "Magazine edition unpublished" },
  CHAUPAL_MODERATION: { hi: "चौपाल सामग्री पर मॉडरेशन कार्रवाई हुई", en: "Chaupal moderation action taken" },
  AD_GLOBAL_ENABLED: { hi: "वैश्विक विज्ञापन चालू किया गया", en: "Global advertising enabled" },
  AD_GLOBAL_DISABLED: { hi: "वैश्विक विज्ञापन बंद किया गया", en: "Global advertising paused" },
  AD_SLOT_UPDATED: { hi: "विज्ञापन स्लॉट अद्यतन हुआ", en: "Ad slot updated" },
  AD_CAMPAIGN_CREATED: { hi: "नया विज्ञापन अभियान बना", en: "Ad campaign created" },
  AD_CAMPAIGN_UPDATED: { hi: "विज्ञापन अभियान अद्यतन हुआ", en: "Ad campaign updated" },
  UPDATE_USER_ROLE: { hi: "उपयोगकर्ता भूमिका बदली गई", en: "User role updated" },
  SUSPEND_USER: { hi: "खाता निलंबित किया गया", en: "User account suspended" },
  DELETE_MEDIA_ASSET: { hi: "मीडिया फ़ाइल हटाई गई", en: "Media asset removed" },
};

function buildInitialWidgets(role: "founder" | "admin" | "editor"): ExtendedWidgetPref[] {
  return getDefaultHomeWidgets(role).map((w) => ({
    ...w,
    span: w.id === "priorities" || w.id === "publication_pulse" ? 2 : 1,
  }));
}

export default function RoleDashboardClient({ data }: { data: DashboardStats }) {
  const { user, t, locale, toggleFocusMode } = useAdmin();
  const hi = locale === "hi";
  const [activityTab, setActivityTab] = useState<"notifications" | "audit">("notifications");
  const [pulseRange, setPulseRange] = useState<7 | 30 | 90>(30);
  const [customizing, setCustomizing] = useState(false);
  const [widgets, setWidgets] = useState<ExtendedWidgetPref[]>(() =>
    buildInitialWidgets(data.roleSlug)
  );

  // Hydrate persisted widget layout preferences (UI-only, zero sensitive data)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${WIDGET_PREFS_KEY}_${data.roleSlug}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const defaults = buildInitialWidgets(data.roleSlug);
        const validIds = new Set(defaults.map((d) => d.id));
        const seen = new Set<string>();
        const merged: ExtendedWidgetPref[] = [];
        for (const item of parsed) {
          if (item && validIds.has(item.id) && !seen.has(item.id)) {
            seen.add(item.id);
            merged.push({
              id: item.id,
              visible: item.visible !== false,
              pinned: Boolean(item.pinned),
              span: item.span === 2 ? 2 : 1,
            });
          }
        }
        for (const d of defaults) {
          if (!seen.has(d.id)) merged.push(d);
        }
        setWidgets(merged);
      }
    } catch {
      // keep defaults safely
    }
  }, [data.roleSlug]);

  const persistWidgets = (next: ExtendedWidgetPref[]) => {
    setWidgets(next);
    try {
      localStorage.setItem(`${WIDGET_PREFS_KEY}_${data.roleSlug}`, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    persistWidgets(next);
  };

  const toggleWidgetVisibility = (id: HomeWidgetId) => {
    persistWidgets(widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const toggleWidgetSpan = (id: HomeWidgetId) => {
    persistWidgets(
      widgets.map((w) => (w.id === id ? { ...w, span: w.span === 2 ? 1 : 2 } : w))
    );
  };

  const resetWidgets = () => {
    persistWidgets(buildInitialWidgets(data.roleSlug));
  };

  const greetingText = `${t(getAdminGreetingKey())}, ${user.name}`;
  const todayIst = useMemo(() => {
    try {
      return new Date().toLocaleDateString(hi ? "hi-IN" : "en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return "";
    }
  }, [hi]);

  const publicationTrend = useMemo(() => {
    const now = Date.now();
    const bucketCount = pulseRange === 7 ? 7 : pulseRange === 30 ? 10 : 12;
    const windowMs = pulseRange * 24 * 60 * 60 * 1000;
    const bucketMs = windowMs / bucketCount;
    const startMs = now - windowMs;
    const counts = new Array<number>(bucketCount).fill(0);
    let totalInWindow = 0;

    for (const raw of data.publicationDates || []) {
      const ts = Date.parse(raw);
      if (Number.isNaN(ts) || ts < startMs || ts > now) continue;
      const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor((ts - startMs) / bucketMs)));
      counts[idx] += 1;
      totalInWindow += 1;
    }

    const max = Math.max(1, ...counts);
    return {
      buckets: counts.map((count, i) => {
        const d = new Date(startMs + (i + 0.5) * bucketMs);
        const label = d.toLocaleDateString(hi ? "hi-IN" : "en-IN", {
          day: "numeric",
          month: "short",
        });
        return { label, count, heightPct: Math.round((count / max) * 100) };
      }),
      totalInWindow,
    };
  }, [data.publicationDates, pulseRange, hi]);

  const priorities = useMemo<PriorityItem[]>(() => {
    const items: PriorityItem[] = [];
    if (data.pendingReview > 0) {
      items.push({
        id: "review",
        title: t("overview.reviewQueueTitle"),
        description: t("overview.reviewQueueDesc"),
        count: data.pendingReview,
        href: "/admin/articles?status=Submitted",
        urgent: true,
      });
    }
    if ((data.roleSlug === "founder" || data.roleSlug === "admin") && data.openReports > 0) {
      items.push({
        id: "reports",
        title: t("overview.reportsQueueTitle"),
        description: t("overview.reportsQueueDesc"),
        count: data.openReports,
        href: "/admin/community",
        urgent: true,
      });
    }
    if ((data.roleSlug === "founder" || data.roleSlug === "admin") && data.newContactMessages > 0) {
      items.push({
        id: "messages",
        title: t("overview.messagesQueueTitle"),
        description: t("overview.messagesQueueDesc"),
        count: data.newContactMessages,
        href: "/admin/contact-messages",
      });
    }
    if (data.priorityAssignments > 0) {
      items.push({
        id: "assignments",
        title: t("overview.assignmentsTitle"),
        description: t("overview.assignmentsDesc"),
        count: data.priorityAssignments,
        href: "/admin/editorial",
      });
    }
    if (data.missingImageArticles > 0) {
      items.push({
        id: "missing-images",
        title: hi ? "बिना मुख्य छवि वाले प्रकाशित लेख" : "Published articles missing cover image",
        description: hi
          ? "सोशल शेयरिंग और होमपेज गुणवत्ता के लिए छवि जोड़ें।"
          : "Add a featured image for optimal homepage and social previews.",
        count: data.missingImageArticles,
        href: "/admin/articles?status=Published",
      });
    }
    return items;
  }, [data, t, hi]);

  const summaryItems =
    data.roleSlug === "editor"
      ? [
          { label: t("overview.summaryPublished"), value: data.publishedArticles, href: "/admin/articles?status=Published" },
          { label: t("dashboard.metric.myDrafts"), value: data.myDrafts, href: "/admin/articles?status=Draft" },
          { label: t("overview.summaryScheduled"), value: data.scheduledArticles, href: "/admin/editorial/calendar" },
          { label: t("overview.summaryMagazines"), value: data.magazinePublishedIssues, href: "/admin/magazine" },
        ]
      : [
          { label: t("overview.summaryPublished"), value: data.publishedArticles, href: "/admin/articles?status=Published" },
          { label: t("overview.summaryScheduled"), value: data.scheduledArticles, href: "/admin/editorial/calendar" },
          { label: t("overview.summaryMagazines"), value: data.magazinePublishedIssues, href: "/admin/magazine" },
          { label: t("dashboard.metric.totalUsers"), value: data.totalUsers, href: "/admin/users" },
        ];

  const feedTabs =
    data.roleSlug === "founder"
      ? [
          { id: "notifications" as const, label: t("shell.notifications") },
          { id: "audit" as const, label: hi ? "हाल की गतिविधि" : "Recent Activity" },
        ]
      : [{ id: "notifications" as const, label: t("shell.notifications") }];

  const quickActions = useMemo(() => {
    const base = [
      { href: "/admin/articles/new", icon: PenTool, hi: "नया लेख लिखें", en: "Write Article" },
      { href: "/admin/editorial", icon: Newspaper, hi: "संपादन डेस्क", en: "Editorial Desk" },
      { href: "/admin/publications", icon: BookOpen, hi: "प्रकाशन स्टूडियो", en: "Publications" },
      { href: "/admin/media", icon: ImageIcon, hi: "मीडिया लाइब्रेरी", en: "Media Library" },
      { href: "/admin/analytics", icon: BarChart3, hi: "विश्लेषण स्टूडियो", en: "Analytics" },
    ];
    if (data.roleSlug === "founder" || data.roleSlug === "admin") {
      base.splice(3, 0, { href: "/admin/cms/ads", icon: Megaphone, hi: "विज्ञापन केंद्र", en: "Ad Manager" });
    }
    return base;
  }, [data.roleSlug]);

  const roleLabel =
    data.roleSlug === "founder"
      ? hi ? "संस्थापक" : "Founder"
      : data.roleSlug === "admin"
        ? hi ? "प्रशासक" : "Admin"
        : hi ? "संपादक" : "Editor";

  const renderWidget = (w: ExtendedWidgetPref) => {
    switch (w.id) {
      case "priorities":
        return (
          <section className="os-glass rounded-2xl border p-4 sm:p-5 h-full flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--admin-accent)] shadow-[0_0_8px_var(--admin-accent)]" />
                <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                  {t("overview.needsAttention")}
                </h2>
              </div>
              <span className="rounded-full bg-[var(--admin-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-accent)] tabular-nums">
                {formatAdminNumber(priorities.reduce((acc, p) => acc + p.count, 0), locale)}
              </span>
            </div>
            {priorities.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl bg-[var(--admin-surface-subtle)]/50 px-4 py-4 text-sm text-[var(--admin-text-muted)]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>{t("overview.allClear")}</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {priorities.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/75 px-3.5 py-3 hover:border-[var(--admin-accent)] transition-all"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--admin-text)] truncate">{item.title}</p>
                      <p className="text-xs text-[var(--admin-text-muted)] truncate">{item.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-serif text-xl font-semibold text-[var(--admin-accent)] tabular-nums">
                        {formatAdminNumber(item.count, locale)}
                      </span>
                      <ChevronRight className="h-4 w-4 text-[var(--admin-text-muted)] group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );

      case "metrics":
        return (
          <section className="os-glass rounded-2xl border p-4 sm:p-5 h-full flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {hi ? "मुख्य आँकड़े" : "Key Metrics"}
              </h2>
              <Link href="/admin/analytics" className="text-xs font-medium text-[var(--admin-accent)] hover:underline">
                {t("nav.analytics")} →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 flex-1">
              {summaryItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/70 p-3.5 hover:border-[var(--admin-accent)] transition-all"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[var(--admin-text-muted)]">
                    <span className="truncate">{item.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-[var(--admin-accent)] transition-opacity" />
                  </div>
                  <div className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[var(--admin-text)] tabular-nums">
                    {formatAdminNumber(item.value, locale)}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case "quick_actions":
        return (
          <section className="os-glass rounded-2xl border p-4 sm:p-5 h-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {hi ? "त्वरित कार्य लॉन्चपैड" : "Quick Launchpad"}
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 flex-1">
              {quickActions.map((qa) => {
                const Icon = qa.icon;
                return (
                  <Link
                    key={qa.href}
                    href={qa.href}
                    className="group flex flex-col items-start justify-center gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/70 p-3 hover:border-[var(--admin-accent)] hover:bg-[var(--admin-accent-soft)] transition-all"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--admin-accent-soft)] text-[var(--admin-accent)] group-hover:bg-[var(--admin-accent)] group-hover:text-white transition-colors">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-medium text-[var(--admin-text)] leading-snug">
                      {hi ? qa.hi : qa.en}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        );

      case "publication_pulse":
        return (
          <section className="os-glass rounded-2xl border p-4 sm:p-5 h-full flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                  {hi ? "प्रकाशन गति" : "Publishing Pulse"}
                </h2>
                <span className="text-xs text-[var(--admin-text-muted)] tabular-nums">
                  {formatAdminNumber(publicationTrend.totalInWindow, locale)}{" "}
                  {hi ? `लेख (${pulseRange} दिन)` : `published (${pulseRange}d)`}
                </span>
              </div>
              <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 p-0.5 text-xs">
                {([7, 30, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setPulseRange(days)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 font-medium transition-all cursor-pointer",
                      pulseRange === days
                        ? "bg-[var(--admin-accent)] text-white shadow-sm"
                        : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                    )}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>
            {publicationTrend.totalInWindow === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--admin-text-muted)]">
                {hi
                  ? `पिछले ${pulseRange} दिनों में कोई लेख प्रकाशित नहीं हुआ।`
                  : `No articles published in the last ${pulseRange} days.`}
              </p>
            ) : (
              <div className="flex items-end gap-1.5 sm:gap-2.5 h-32 pt-2" role="img" aria-label={hi ? "प्रकाशन गति चार्ट" : "Publishing trend chart"}>
                {publicationTrend.buckets.map((b, i) => (
                  <div key={`${b.label}-${i}`} className="flex-1 flex flex-col items-center gap-1 min-w-0 h-full justify-end group">
                    <div
                      title={`${b.label}: ${b.count}`}
                      style={{ height: `${b.count > 0 ? Math.max(12, b.heightPct) : 4}%` }}
                      className={cn(
                        "w-full rounded-t-lg transition-all duration-300",
                        b.count > 0
                          ? "bg-[var(--admin-accent)]/85 group-hover:bg-[var(--admin-accent)] group-hover:shadow-[0_0_12px_var(--admin-accent-glow)]"
                          : "bg-[var(--admin-border)]"
                      )}
                    />
                    <span className="hidden sm:block text-[10px] text-[var(--admin-text-muted)] truncate w-full text-center tabular-nums">
                      {i === 0 || i === publicationTrend.buckets.length - 1 || i === Math.floor(publicationTrend.buckets.length / 2)
                        ? b.label
                        : "\u00A0"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case "upcoming":
        return (
          <section className="os-glass rounded-2xl border p-4 sm:p-5 h-full flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {data.upcomingScheduled.length > 0 ? t("overview.upcomingTitle") : t("nav.articles")}
              </h2>
              <Link
                href={data.upcomingScheduled.length > 0 ? "/admin/editorial/calendar" : "/admin/articles"}
                className="text-xs font-medium text-[var(--admin-accent)] hover:underline shrink-0"
              >
                {t("dashboard.viewAll")}
              </Link>
            </div>
            {(data.upcomingScheduled.length > 0 ? data.upcomingScheduled : data.myRecentArticles).length === 0 ? (
              <div className="flex items-center gap-2 py-8 text-xs text-[var(--admin-text-muted)]">
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("editorial.noScheduled")}</span>
              </div>
            ) : (
              <div className="divide-y divide-[var(--admin-border)]">
                {data.upcomingScheduled.length > 0
                  ? data.upcomingScheduled.map((s) => (
                      <Link
                        key={s.id}
                        href={`/admin/articles/${s.id}`}
                        className="flex items-center justify-between gap-3 py-2.5 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--admin-text)] truncate">{s.title}</p>
                          <p className="mt-0.5 text-xs text-[var(--admin-text-muted)] tabular-nums">
                            {formatAdminDateTime(s.scheduled_for, locale)}
                          </p>
                        </div>
                        <AdminStatusText status={s.status} />
                      </Link>
                    ))
                  : data.myRecentArticles.map((a) => (
                      <Link
                        key={a.id}
                        href={`/admin/articles/${a.id}`}
                        className="flex items-center justify-between gap-3 py-2.5 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--admin-text)] truncate">{a.title}</p>
                          <p className="mt-0.5 text-xs text-[var(--admin-text-muted)] tabular-nums">
                            {formatAdminDateTime(a.updated_at, locale)}
                          </p>
                        </div>
                        <AdminStatusText status={a.status} />
                      </Link>
                    ))}
              </div>
            )}
          </section>
        );

      case "activity":
        return (
          <section className="os-glass rounded-2xl border p-4 sm:p-5 h-full flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              {feedTabs.length > 1 ? (
                <AdminTabs tabs={feedTabs} active={activityTab} onChange={setActivityTab} className="flex-1" />
              ) : (
                <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                  {t("shell.notifications")}
                </h2>
              )}
              <Link
                href={activityTab === "audit" && data.roleSlug === "founder" ? "/admin/audit-logs" : "/admin/notifications"}
                className="text-xs font-medium text-[var(--admin-accent)] hover:underline shrink-0"
              >
                {t("dashboard.viewAll")}
              </Link>
            </div>
            {activityTab === "notifications" || data.roleSlug !== "founder" ? (
              data.recentNotifications.length === 0 ? (
                <p className="py-8 text-xs text-[var(--admin-text-muted)]">{t("shell.noUnreadNotifications")}</p>
              ) : (
                <div className="divide-y divide-[var(--admin-border)]">
                  {data.recentNotifications.map((n) => (
                    <Link
                      key={n.id}
                      href="/admin/notifications"
                      className="flex items-start justify-between gap-3 py-2.5 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <p className={`text-[13px] truncate ${!n.is_read ? "font-semibold text-[var(--admin-text)]" : "text-[var(--admin-text)]/80"}`}>
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--admin-text-muted)] truncate">{n.message}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                        {formatAdminDateTime(n.created_at, locale)}
                      </span>
                    </Link>
                  ))}
                </div>
              )
            ) : data.recentAudit.length === 0 ? (
              <p className="py-8 text-xs text-[var(--admin-text-muted)]">
                {hi ? "अभी कोई शासन ऑडिट गतिविधि दर्ज नहीं है।" : "No audit events recorded yet."}
              </p>
            ) : (
              <div className="divide-y divide-[var(--admin-border)]">
                {data.recentAudit.map((a) => {
                  const friendly = AUDIT_LABELS[a.action]?.[hi ? "hi" : "en"] || a.action.replace(/_/g, " ");
                  return (
                    <Link
                      key={a.id}
                      href="/admin/audit-logs"
                      title={a.action}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--admin-text)] truncate">{friendly}</p>
                        <p className="text-xs text-[var(--admin-text-muted)] truncate">{a.entityType}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                        {formatAdminDateTime(a.createdAt, locale)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Command Hero Strip */}
      <div className="os-glass relative overflow-hidden rounded-3xl border px-5 py-5 sm:px-7 sm:py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[var(--admin-accent)]/15 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--admin-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-accent)]">
                {roleLabel}
              </span>
              {todayIst && (
                <span className="text-xs text-[var(--admin-text-muted)]">{todayIst}</span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--admin-text)]">
              {greetingText}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--admin-text-muted)]">
              {hi
                ? "गतिविधि-आधारित कार्यक्षेत्र — अपनी प्राथमिकताएँ, प्रकाशन गति और त्वरित कार्य एक ही दृश्य में।"
                : "Activity-based workspace — your priorities, publishing pulse, and quick actions in one view."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium cursor-pointer transition-all",
                customizing
                  ? "border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]"
                  : "border-[var(--admin-border)] bg-[var(--admin-surface)]/80 text-[var(--admin-text)] hover:border-[var(--admin-accent)]"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hi ? "कार्यक्षेत्र कस्टमाइज़ करें" : "Customize"}</span>
            </button>
            <button
              type="button"
              onClick={toggleFocusMode}
              className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-3 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] cursor-pointer transition-all"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hi ? "फ़ोकस" : "Focus"}</span>
            </button>
            <Link
              href="/admin/articles/new"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 text-xs font-semibold text-white shadow-md shadow-[var(--admin-accent-glow)] hover:opacity-95 transition-opacity"
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hi ? "नया लेख" : "New Article"}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Live Widget Customizer Panel */}
      {customizing && (
        <div className="os-glass rounded-2xl border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--admin-text)]">
                {hi ? "मॉड्यूलर विजेट लेआउट" : "Modular Widget Layout"}
              </h2>
              <p className="text-xs text-[var(--admin-text-muted)]">
                {hi
                  ? "विजेट का क्रम, चौड़ाई (1/2 कॉलम) और दृश्यता बदलें। परिवर्तन स्वतः सहेजे जाते हैं।"
                  : "Reorder, resize (1 or 2 columns), or hide widgets. Changes save automatically."}
              </p>
            </div>
            <button
              type="button"
              onClick={resetWidgets}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-1.5 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hi ? "डिफ़ॉल्ट रीसेट करें" : "Reset Default"}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {widgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-3 py-2 text-xs"
              >
                <span className={cn("font-medium truncate", w.visible ? "text-[var(--admin-text)]" : "text-[var(--admin-text-muted)] line-through")}>
                  {hi ? HOME_WIDGET_LABELS[w.id].hi : HOME_WIDGET_LABELS[w.id].en}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleWidgetSpan(w.id)}
                    title={hi ? "आकार बदलें" : "Resize span"}
                    className="rounded-md bg-[var(--admin-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--admin-text)] cursor-pointer"
                  >
                    {w.span === 2 ? "2×" : "1×"}
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move up"
                    className="rounded-md p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, 1)}
                    disabled={idx === widgets.length - 1}
                    aria-label="Move down"
                    className="rounded-md p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidgetVisibility(w.id)}
                    aria-label={w.visible ? "Hide widget" : "Show widget"}
                    className="rounded-md p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
                  >
                    {w.visible ? <Eye className="h-3.5 w-3.5 text-[var(--admin-accent)]" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Customizable Bento Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {widgets
          .filter((w) => w.visible)
          .map((w) => (
            <div
              key={w.id}
              className={cn(w.span === 2 && "lg:col-span-2")}
            >
              {renderWidget(w)}
            </div>
          ))}
      </div>

      {/* Collapsible Founder Magazine Delegation Note */}
      {data.roleSlug === "founder" && (
        <AdminDisclosure
          title={t("dashboard.magazineStatus")}
          summary={
            data.delegatedEditorName
              ? hi
                ? `सक्रिय प्रत्यायोजित संपादक: ${data.delegatedEditorName}`
                : `Delegated editor: ${data.delegatedEditorName}`
              : hi
                ? "केवल संस्थापक अंतिम पत्रिका अंक प्रकाशित कर सकते हैं"
                : "Founder only for final magazine publishing"
          }
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
              {data.delegatedEditorName
                ? hi
                  ? `वर्तमान में ${data.delegatedEditorName} को अंतिम पत्रिका अंक प्रकाशित करने की अनुमति है।`
                  : `${data.delegatedEditorName} currently holds delegated permission to publish magazine issues.`
                : hi
                  ? "पत्रिका स्टूडियो से किसी एक संपादक को अंतिम प्रकाशन की अनुमति दी जा सकती है।"
                  : "You may delegate final magazine issue publishing to one Editor inside Magazine Studio."}
            </p>
            <Link href="/admin/magazine" className="shrink-0">
              <AdminButton variant="secondary" size="sm">
                {hi ? "पत्रिका स्टूडियो खोलें" : "Open Magazine Studio"}
              </AdminButton>
            </Link>
          </div>
        </AdminDisclosure>
      )}
    </div>
  );
}
