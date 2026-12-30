"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  Megaphone,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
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
} from "@/lib/admin/i18n";
import { WORKSPACE_TRANSITIONS } from "@/lib/motion/workspaceMotion";
import { cn } from "@/lib/utils";

const WIDGET_PREFS_KEY = "yuvakshar_home_widgets_v3";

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
  MEDIA_UPLOADED: { hi: "मीडिया फ़ाइल अपलोड की गई", en: "Media asset uploaded" },
};

function buildInitialWidgets(role: "founder" | "admin" | "editor"): ExtendedWidgetPref[] {
  return getDefaultHomeWidgets(role).map((w) => ({
    ...w,
    span: w.id === "publication_pulse" ? 2 : 1,
  }));
}

/**
 * Lightweight, NOLA-inspired SVG donut chart driven strictly by real database counts.
 */
function NolaDonutChart({
  primaryValue,
  secondaryValue,
  centerLabel,
  centerValue,
}: {
  primaryValue: number;
  secondaryValue: number;
  centerLabel: string;
  centerValue: string;
}) {
  const total = Math.max(0, primaryValue) + Math.max(0, secondaryValue);
  const radius = 58;
  const stroke = 20;
  const circumference = 2 * Math.PI * radius;
  const primaryRatio = total > 0 ? Math.min(1, Math.max(0, primaryValue / total)) : 0;
  const primaryDash = primaryRatio * circumference;

  return (
    <div className="relative flex h-[168px] w-[168px] shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 160 160"
        className="h-full w-full -rotate-90"
        role="img"
        aria-label={`${centerLabel}: ${centerValue}`}
      >
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="var(--admin-text)"
          strokeWidth={stroke}
          strokeOpacity={total > 0 ? 0.92 : 0.14}
        />
        {total > 0 && primaryRatio > 0 && (
          <motion.circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#F97316"
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ strokeDasharray: `0 ${circumference}` }}
            animate={{ strokeDasharray: `${primaryDash} ${circumference}` }}
            transition={WORKSPACE_TRANSITIONS.chartDraw}
          />
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="nola-num text-[26px] font-bold leading-none text-[var(--admin-text)]">
          {centerValue}
        </span>
        <span className="mt-1 text-[11px] font-medium text-[var(--admin-text-muted)] max-w-[84px] truncate">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

export default function RoleDashboardClient({ data }: { data: DashboardStats }) {
  const { t, locale, toggleFocusMode } = useAdmin();
  const hi = locale === "hi";
  const [activityTab, setActivityTab] = useState<"notifications" | "audit">("notifications");
  const [pulseRange, setPulseRange] = useState<7 | 30 | 90>(30);
  const [customizing, setCustomizing] = useState(false);
  const [widgets, setWidgets] = useState<ExtendedWidgetPref[]>(() =>
    buildInitialWidgets(data.roleSlug)
  );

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

  const resetWidgets = () => {
    persistWidgets(buildInitialWidgets(data.roleSlug));
  };

  const publicationTrend = useMemo(() => {
    const now = Date.now();
    const bucketCount = pulseRange === 7 ? 7 : pulseRange === 30 ? 6 : 9;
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
        title: hi ? "बिना कवर छवि वाले प्रकाशित लेख" : "Published articles missing cover image",
        description: hi
          ? "होमपेज और सोशल शेयरिंग गुणवत्ता के लिए कवर जोड़ें।"
          : "Add a cover image for homepage and social previews.",
        count: data.missingImageArticles,
        href: "/admin/articles?status=Published",
      });
    }
    return items;
  }, [data, t, hi]);

  // Real counts for NOLA Row 1 Hero Bento Cards (zero invented deltas)
  const topCards = [
    {
      id: "published",
      label: hi ? "प्रकाशित लेख" : "Published Articles",
      value: data.publishedArticles,
      sub: hi ? `${data.pendingReview} समीक्षा में लंबित` : `${data.pendingReview} pending review`,
      href: "/admin/articles?status=Published",
      featured: true,
    },
    {
      id: "publications",
      label: hi ? "प्रकाशन" : "Publications",
      value: data.magazinePublishedIssues,
      sub: hi ? "प्रकाशित अंक एवं दस्तावेज़" : "Published issues & documents",
      href: "/admin/publications",
      featured: false,
    },
    {
      id: "members",
      label: data.roleSlug === "editor" ? (hi ? "मेरे ड्राफ्ट" : "My Drafts") : (hi ? "पंजीकृत सदस्य" : "Registered Members"),
      value: data.roleSlug === "editor" ? data.myDrafts : data.totalUsers,
      sub: data.roleSlug === "editor"
        ? (hi ? "संपादन के लिए तैयार" : "In progress drafts")
        : (hi ? "कुल सक्रिय एवं पंजीकृत खाते" : "Total registered accounts"),
      href: data.roleSlug === "editor" ? "/admin/articles?status=Draft" : "/admin/users",
      featured: false,
    },
    {
      id: "scheduled",
      label: hi ? "निर्धारित लेख" : "Scheduled Articles",
      value: data.scheduledArticles,
      sub: hi ? "संपादकीय कैलेंडर में अनुसूचित" : "Queued in editorial calendar",
      href: "/admin/editorial/calendar",
      featured: false,
    },
  ];

  // Donut breakdown: Published vs. Active Pipeline (Pending Review + Scheduled)
  const pipelineCount = (data.pendingReview || 0) + (data.scheduledArticles || 0);
  const totalTracked = (data.publishedArticles || 0) + pipelineCount;
  const publishedSharePct = totalTracked > 0 ? Math.round((data.publishedArticles / totalTracked) * 100) : 0;

  const recentRows = data.upcomingScheduled.length > 0 ? data.upcomingScheduled : data.myRecentArticles;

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
      { href: "/admin/publications", icon: BookOpen, hi: "प्रकाशन जोड़ें", en: "Add Publication" },
      { href: "/admin/media", icon: ImageIcon, hi: "मीडिया अपलोड करें", en: "Upload Media" },
    ];
    if (data.roleSlug === "founder" || data.roleSlug === "admin") {
      base.splice(2, 0, { href: "/admin/cms/ads", icon: Megaphone, hi: "विज्ञापन बनाएँ", en: "Create Ad" });
    }
    return base;
  }, [data.roleSlug]);

  const showPriorities = widgets.find((w) => w.id === "priorities")?.visible !== false;
  const showActivity = widgets.find((w) => w.id === "activity")?.visible !== false;
  const showPulse = widgets.find((w) => w.id === "publication_pulse")?.visible !== false;
  const showUpcoming = widgets.find((w) => w.id === "upcoming")?.visible !== false;
  const showQuick = widgets.find((w) => w.id === "quick_actions")?.visible !== false;

  return (
    <div className="space-y-5">
      {/* Compact Workspace Action Strip (replaces oversized greeting banner) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[var(--admin-text)] leading-tight">
            {hi ? "अवलोकन" : "Overview"}
          </h1>
          <p className="text-[13px] text-[var(--admin-text-muted)]">
            {hi ? "युवाक्षर संपादकीय, प्रकाशन एवं प्रबंधन कार्यक्षेत्र" : "Yuvakshar editorial, publishing, and operations workspace"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCustomizing((v) => !v)}
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-semibold cursor-pointer transition-colors",
              customizing
                ? "border-[#181818] bg-[#181818] text-white dark:border-[#F97316] dark:bg-[#F97316]"
                : "border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] hover:border-[var(--admin-border-strong)]"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hi ? "लेआउट" : "Customize"}</span>
          </button>
          <button
            type="button"
            onClick={toggleFocusMode}
            className="hidden lg:inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-semibold text-[var(--admin-text)] hover:border-[var(--admin-border-strong)] cursor-pointer transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hi ? "फ़ोकस" : "Focus"}</span>
          </button>
          <Link
            href="/admin/articles/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-[#F97316] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#EA580C] transition-colors"
          >
            <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hi ? "नया लेख" : "New Article"}</span>
          </Link>
        </div>
      </div>

      {/* Live Widget Customizer Panel */}
      {customizing && (
        <div className="nola-card rounded-[20px] border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--admin-text)]">
              {hi ? "डैशबोर्ड विजेट नियंत्रण" : "Dashboard Widget Controls"}
            </h2>
            <button
              type="button"
              onClick={resetWidgets}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-border-strong)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hi ? "डिफ़ॉल्ट रीसेट करें" : "Reset"}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {widgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3 py-2 text-xs"
              >
                <span className={cn("font-medium truncate", w.visible ? "text-[var(--admin-text)]" : "text-[var(--admin-text-muted)] line-through")}>
                  {hi ? HOME_WIDGET_LABELS[w.id].hi : HOME_WIDGET_LABELS[w.id].en}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move up"
                    className="rounded-md p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, 1)}
                    disabled={idx === widgets.length - 1}
                    aria-label="Move down"
                    className="rounded-md p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidgetVisibility(w.id)}
                    aria-label={w.visible ? "Hide widget" : "Show widget"}
                    className="rounded-md p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface)] cursor-pointer"
                  >
                    {w.visible ? <Eye className="h-3.5 w-3.5 text-[#F97316]" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ROW 1 — 4 NOLA Bento KPI Cards (1 dark halftone feature card + 3 clean neutral cards) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {topCards.map((card) => (
          <Link
            key={card.id}
            href={card.href}
            className={cn(
              "group flex min-h-[146px] flex-col justify-between rounded-[22px] border p-5 transition-transform duration-150 hover:-translate-y-0.5",
              card.featured
                ? "nola-feature-card"
                : "nola-card hover:border-[var(--admin-border-strong)]"
            )}
          >
            <div className="relative z-10 flex items-start justify-between gap-3">
              <span
                className={cn(
                  "text-[15px] font-semibold leading-snug",
                  card.featured ? "text-white" : "text-[var(--admin-text)]"
                )}
              >
                {card.label}
              </span>
              <span
                className={cn(
                  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                  card.featured
                    ? "bg-white text-[#181818] group-hover:bg-[#F97316] group-hover:text-white"
                    : "border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] group-hover:border-[#181818] group-hover:bg-[#181818] group-hover:text-white dark:group-hover:border-[#F97316] dark:group-hover:bg-[#F97316]"
                )}
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="relative z-10 mt-5">
              <div
                className={cn(
                  "nola-num text-[38px] font-bold leading-none",
                  card.featured ? "text-white" : "text-[var(--admin-text)]"
                )}
              >
                {formatAdminNumber(card.value, locale)}
              </div>
              <p
                className={cn(
                  "mt-2 text-[12px] font-medium truncate",
                  card.featured ? "text-white/80" : "text-[var(--admin-text-muted)]"
                )}
              >
                {card.sub}
              </p>
            </div>
          </Link>
        ))}
      </section>

      {/* ROW 2 — Asymmetrical 12-Col Bento Grid (Publishing Statistic + Recent Editorial Activity) */}
      {(showPulse || showUpcoming) && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {showPulse && (
            <div className={cn("nola-card rounded-[22px] border p-5 sm:p-6 flex flex-col justify-between gap-5", showUpcoming ? "lg:col-span-7" : "lg:col-span-12")}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[18px] font-bold text-[var(--admin-text)]">
                  {hi ? "प्रकाशन गतिविधि आँकड़े" : "Publishing Activity"}
                </h2>
                <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-0.5 text-xs">
                  {([7, 30, 90] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setPulseRange(days)}
                      className={cn(
                        "rounded-lg px-3 py-1 font-semibold transition-all cursor-pointer",
                        pulseRange === days
                          ? "bg-[#181818] text-white dark:bg-[#F97316]"
                          : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                      )}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                {/* Left summary + Rounded Orange Bar Chart */}
                <div className="flex-1 min-w-0 space-y-4">
                  <div>
                    <p className="text-xs font-medium text-[var(--admin-text-muted)]">
                      {hi ? `कुल प्रकाशित (${pulseRange} दिन)` : `Published in last ${pulseRange} days`}
                    </p>
                    <p className="nola-num mt-1 text-[34px] font-bold leading-none text-[var(--admin-text)]">
                      {formatAdminNumber(publicationTrend.totalInWindow, locale)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--admin-text-muted)]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
                      <span>{hi ? "प्रकाशित:" : "Published:"}</span>
                      <strong className="nola-num text-[var(--admin-text)]">{formatAdminNumber(data.publishedArticles, locale)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-2 text-[var(--admin-text-muted)]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--admin-text)]" />
                      <span>{hi ? "प्रक्रियाधीन:" : "In pipeline:"}</span>
                      <strong className="nola-num text-[var(--admin-text)]">{formatAdminNumber(pipelineCount, locale)}</strong>
                    </span>
                  </div>

                  {publicationTrend.totalInWindow === 0 ? (
                    <div className="rounded-xl bg-[var(--admin-surface-subtle)] px-4 py-6 text-center text-xs text-[var(--admin-text-muted)]">
                      {hi
                        ? `पिछले ${pulseRange} दिनों में कोई लेख प्रकाशित नहीं हुआ।`
                        : `No articles published in the last ${pulseRange} days.`}
                    </div>
                  ) : (
                    <div
                      className="flex items-end gap-3 h-[112px] pt-2 border-b border-dashed border-[var(--admin-border)]"
                      role="img"
                      aria-label={hi ? "प्रकाशन गतिविधि बार चार्ट" : "Publishing activity bar chart"}
                    >
                      {publicationTrend.buckets.map((b, i) => (
                        <div key={`${b.label}-${i}`} className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full group min-w-0">
                          <div
                            title={`${b.label}: ${b.count}`}
                            style={{ height: `${b.count > 0 ? Math.max(16, b.heightPct) : 6}%` }}
                            className={cn(
                              "w-full max-w-[44px] rounded-t-xl rounded-b-sm transition-all duration-200",
                              b.count > 0
                                ? "bg-gradient-to-t from-[#EA580C] to-[#FB923C] group-hover:opacity-90"
                                : "bg-[var(--admin-border)]"
                            )}
                          />
                          <span className="text-[11px] font-medium text-[var(--admin-text-muted)] truncate w-full text-center tabular-nums pb-1">
                            {b.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right NOLA Thick Donut Chart */}
                <div className="flex justify-center sm:justify-end">
                  <NolaDonutChart
                    primaryValue={data.publishedArticles}
                    secondaryValue={pipelineCount}
                    centerValue={`${publishedSharePct}%`}
                    centerLabel={hi ? "प्रकाशित दर" : "Published"}
                  />
                </div>
              </div>
            </div>
          )}

          {showUpcoming && (
            <div className={cn("nola-card rounded-[22px] border p-5 sm:p-6 flex flex-col gap-4", showPulse ? "lg:col-span-5" : "lg:col-span-12")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[18px] font-bold text-[var(--admin-text)]">
                  {data.upcomingScheduled.length > 0 ? t("overview.upcomingTitle") : (hi ? "हाल की संपादकीय गतिविधि" : "Recent Editorial Activity")}
                </h2>
                <Link
                  href={data.upcomingScheduled.length > 0 ? "/admin/editorial/calendar" : "/admin/articles"}
                  aria-label={t("dashboard.viewAll")}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] hover:border-[#181818] hover:bg-[#181818] hover:text-white dark:hover:border-[#F97316] dark:hover:bg-[#F97316] transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {recentRows.length === 0 ? (
                <div className="flex items-center gap-2 py-8 text-xs text-[var(--admin-text-muted)]">
                  <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("editorial.noScheduled")}</span>
                </div>
              ) : (
                <div className="divide-y divide-[var(--admin-border)]">
                  <div className="grid grid-cols-[1fr_auto_auto] gap-3 pb-2 text-[11px] font-semibold text-[var(--admin-text-muted)]">
                    <span>{hi ? "शीर्षक" : "Title"}</span>
                    <span>{hi ? "स्थिति" : "Status"}</span>
                    <span className="text-right">{hi ? "तिथि" : "Date"}</span>
                  </div>
                  {data.upcomingScheduled.length > 0
                    ? data.upcomingScheduled.slice(0, 5).map((s) => (
                        <Link
                          key={s.id}
                          href={`/admin/articles/${s.id}`}
                          className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-3 hover:bg-[var(--admin-surface-subtle)] -mx-2 px-2 rounded-xl transition-colors"
                        >
                          <span className="truncate text-[13px] font-semibold text-[var(--admin-text)]">{s.title}</span>
                          <AdminStatusText status={s.status} />
                          <span className="text-[11px] font-medium text-[var(--admin-text-muted)] tabular-nums whitespace-nowrap">
                            {formatAdminDateTime(s.scheduled_for, locale)}
                          </span>
                        </Link>
                      ))
                    : data.myRecentArticles.slice(0, 5).map((a) => (
                        <Link
                          key={a.id}
                          href={`/admin/articles/${a.id}`}
                          className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-3 hover:bg-[var(--admin-surface-subtle)] -mx-2 px-2 rounded-xl transition-colors"
                        >
                          <span className="truncate text-[13px] font-semibold text-[var(--admin-text)]">{a.title}</span>
                          <AdminStatusText status={a.status} />
                          <span className="text-[11px] font-medium text-[var(--admin-text-muted)] tabular-nums whitespace-nowrap">
                            {formatAdminDateTime(a.updated_at, locale)}
                          </span>
                        </Link>
                      ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ROW 3 — Adaptive Quick Actions + Priorities + Notifications/Activity */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Quick Actions + Priorities */}
        <div className="lg:col-span-7 space-y-4">
          {showQuick && (
            <div className="nola-card rounded-[22px] border p-5 space-y-3">
              <h2 className="text-[16px] font-bold text-[var(--admin-text)]">
                {hi ? "त्वरित कार्य" : "Quick Actions"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {quickActions.map((qa) => {
                  const Icon = qa.icon;
                  return (
                    <Link
                      key={qa.href}
                      href={qa.href}
                      className="flex items-center gap-2 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3.5 py-3 text-xs font-semibold text-[var(--admin-text)] hover:border-[#181818] hover:bg-[#181818] hover:text-white dark:hover:border-[#F97316] dark:hover:bg-[#F97316] transition-colors"
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{hi ? qa.hi : qa.en}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {showPriorities && (
            <div className="nola-card rounded-[22px] border p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold text-[var(--admin-text)]">
                  {t("overview.needsAttention")}
                </h2>
                <span className="nola-num inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#F97316] px-2 text-[11px] font-bold text-white">
                  {formatAdminNumber(priorities.reduce((acc, p) => acc + p.count, 0), locale)}
                </span>
              </div>
              {priorities.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--admin-surface-subtle)] px-4 py-4 text-sm text-[var(--admin-text-muted)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>{t("overview.allClear")}</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {priorities.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-4 py-3 hover:border-[#F97316] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[var(--admin-text)] truncate">{item.title}</p>
                        <p className="text-[11px] text-[var(--admin-text-muted)] truncate">{item.description}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="nola-num text-xl font-bold text-[#C2410C] dark:text-[#FB923C]">
                          {formatAdminNumber(item.count, locale)}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[var(--admin-text-muted)] group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Notifications & Governance Feed */}
        {showActivity && (
          <div className="nola-card rounded-[22px] border p-5 lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              {feedTabs.length > 1 ? (
                <AdminTabs tabs={feedTabs} active={activityTab} onChange={setActivityTab} className="flex-1" />
              ) : (
                <h2 className="text-[16px] font-bold text-[var(--admin-text)]">
                  {t("shell.notifications")}
                </h2>
              )}
              <Link
                href={activityTab === "audit" && data.roleSlug === "founder" ? "/admin/audit-logs" : "/admin/notifications"}
                className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline shrink-0"
              >
                {t("dashboard.viewAll")}
              </Link>
            </div>
            {activityTab === "notifications" || data.roleSlug !== "founder" ? (
              data.recentNotifications.length === 0 ? (
                <p className="py-8 text-xs text-[var(--admin-text-muted)]">{t("shell.noUnreadNotifications")}</p>
              ) : (
                <div className="divide-y divide-[var(--admin-border)]">
                  {data.recentNotifications.slice(0, 6).map((n) => (
                    <Link
                      key={n.id}
                      href="/admin/notifications"
                      className="flex items-start justify-between gap-3 py-2.5 hover:bg-[var(--admin-surface-subtle)] px-2 -mx-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <p className={cn("text-[13px] truncate", !n.is_read ? "font-bold text-[var(--admin-text)]" : "font-medium text-[var(--admin-text)]/80")}>
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--admin-text-muted)] truncate">{n.message}</p>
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
                {data.recentAudit.slice(0, 6).map((a) => {
                  const friendly = AUDIT_LABELS[a.action]?.[hi ? "hi" : "en"] || a.action.replace(/_/g, " ");
                  return (
                    <Link
                      key={a.id}
                      href="/admin/audit-logs"
                      title={a.action}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-[var(--admin-surface-subtle)] px-2 -mx-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[var(--admin-text)] truncate">{friendly}</p>
                        <p className="text-[11px] text-[var(--admin-text-muted)] truncate">{a.entityType}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                        {formatAdminDateTime(a.createdAt, locale)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Collapsible Founder Publication Delegation Note */}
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
                  ? "प्रकाशन अनुभाग से किसी एक संपादक को अंतिम प्रकाशन की अनुमति दी जा सकती है।"
                  : "You may delegate final publication publishing to one Editor inside Publications."}
            </p>
            <Link href="/admin/publications" className="shrink-0">
              <AdminButton variant="secondary" size="sm">
                {hi ? "प्रकाशन खोलें" : "Open Publications"}
              </AdminButton>
            </Link>
          </div>
        </AdminDisclosure>
      )}
    </div>
  );
}
