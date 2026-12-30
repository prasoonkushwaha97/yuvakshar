"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpDown,
  BarChart3,
  Download,
  Filter,
  Info,
  Maximize2,
  Minimize2,
  PieChart,
  Printer,
  RotateCcw,
  Search,
  Table2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  getAnalyticsCenterData,
  type AnalyticsCenterPayload,
  type AnalyticsRange,
} from "@/lib/actions/analyticsCenterActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { AdminEmptyState } from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminNumber } from "@/lib/admin/i18n";
import { WORKSPACE_TRANSITIONS } from "@/lib/motion/workspaceMotion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function csvSafeCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

const SLICE_COLORS = [
  "#F97316",
  "#181818",
  "#FB923C",
  "#52525B",
  "#EA580C",
  "#71717A",
  "#10B981",
  "#A1A1AA",
];

function MonthlyAreaChart({
  rows,
  locale,
}: {
  rows: Array<{ label: string; count: number }>;
  locale: "hi" | "en";
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const width = 560;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = rows.map((r, i) => {
    const x = rows.length === 1 ? width / 2 : padX + (i / (rows.length - 1)) * innerW;
    const y = padY + innerH - (r.count / max) * innerH;
    return { x, y, ...r };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : "";

  const active = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="relative w-full">
      {active && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-[var(--admin-surface-subtle)]/80 px-3 py-1.5 text-xs">
          <span className="font-medium text-[var(--admin-text)]">{active.label}</span>
          <span className="font-semibold text-[var(--admin-accent)] tabular-nums">
            {formatAdminNumber(active.count, locale)} {locale === "hi" ? "लेख" : "articles"}
          </span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-48 w-full overflow-visible"
        role="img"
        aria-label={locale === "hi" ? "मासिक प्रकाशन क्षेत्र चार्ट" : "Monthly publishing area chart"}
      >
        <defs>
          <linearGradient id="osAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--admin-accent)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--admin-accent)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => {
          const y = padY + innerH * (1 - t);
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--admin-border)"
              strokeDasharray="3 4"
            />
          );
        })}
        {areaPath && (
          <motion.path
            d={areaPath}
            fill="url(#osAreaFill)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={WORKSPACE_TRANSITIONS.panel}
          />
        )}
        {linePath && (
          <motion.path
            d={linePath}
            fill="none"
            stroke="var(--admin-accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={WORKSPACE_TRANSITIONS.chartDraw}
          />
        )}
        {points.map((p, i) => (
          <g
            key={p.label}
            className="cursor-pointer"
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            onFocus={() => setHoverIdx(i)}
            onBlur={() => setHoverIdx(null)}
            tabIndex={0}
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 6 : 3.5}
              fill="var(--admin-surface)"
              stroke="var(--admin-accent)"
              strokeWidth="2"
              className="transition-all duration-150"
            />
            {(i === 0 || i === points.length - 1 || i === Math.floor(points.length / 2)) && (
              <text
                x={p.x}
                y={height - 3}
                textAnchor="middle"
                fontSize="10"
                fill="var(--admin-text-muted)"
              >
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function CategoryDonutChart({
  rows,
  locale,
  selectedCategory,
  onSelect,
}: {
  rows: Array<{ name: string; views: number }>;
  locale: "hi" | "en";
  selectedCategory: string | null;
  onSelect: (name: string | null) => void;
}) {
  const total = Math.max(1, rows.reduce((acc, r) => acc + r.views, 0));
  const top = rows.slice(0, 7);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90" role="img" aria-label={locale === "hi" ? "श्रेणी विभाजन डोनट चार्ट" : "Category share donut chart"}>
          <circle cx="75" cy="75" r={radius} fill="none" stroke="var(--admin-border)" strokeWidth="18" />
          {top.map((r, i) => {
            const frac = r.views / total;
            const dash = frac * circumference;
            const offset = -cumulative * circumference;
            cumulative += frac;
            const color = SLICE_COLORS[i % SLICE_COLORS.length];
            const isSelected = selectedCategory === r.name;
            const dimmed = selectedCategory && !isSelected;
            return (
              <motion.circle
                key={r.name}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 22 : 18}
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{
                  strokeDasharray: `${dash} ${circumference}`,
                  strokeDashoffset: offset,
                  opacity: dimmed ? 0.3 : 1,
                }}
                transition={WORKSPACE_TRANSITIONS.chartDraw}
                className="cursor-pointer"
                onClick={() => onSelect(isSelected ? null : r.name)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-serif text-xl font-semibold text-[var(--admin-text)] tabular-nums">
            {formatAdminNumber(rows.reduce((s, r) => s + r.views, 0), locale)}
          </span>
          <span className="text-[10px] text-[var(--admin-text-muted)]">
            {locale === "hi" ? "कुल दृश्य" : "total views"}
          </span>
        </div>
      </div>

      <div className="w-full min-w-0 space-y-1.5">
        {top.map((r, i) => {
          const pct = ((r.views / total) * 100).toFixed(1);
          const color = SLICE_COLORS[i % SLICE_COLORS.length];
          const isSelected = selectedCategory === r.name;
          return (
            <button
              key={r.name}
              type="button"
              onClick={() => onSelect(isSelected ? null : r.name)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer",
                isSelected
                  ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)] font-semibold"
                  : "hover:bg-[var(--admin-surface-subtle)]/70 text-[var(--admin-text)]"
              )}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="truncate">{r.name}</span>
              </span>
              <span className="shrink-0 tabular-nums text-[var(--admin-text-muted)]">
                {formatAdminNumber(r.views, locale)} ({pct}%)
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function AnalyticsCenterClient({ initialData }: { initialData: AnalyticsCenterPayload }) {
  const { t, locale } = useAdmin();
  const hi = locale === "hi";
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);

  // Interactive Data Studio controls
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [articleQuery, setArticleQuery] = useState("");
  const [articleSort, setArticleSort] = useState<"views" | "likes">("views");
  const [authorSort, setAuthorSort] = useState<"views" | "published">("views");
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");
  const [expandedPanel, setExpandedPanel] = useState<"trend" | "category" | null>(null);

  const changeRange = async (range: AnalyticsRange) => {
    setLoading(true);
    try {
      const next = await getAnalyticsCenterData(range);
      setData(next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  const avgViewsPerArticle =
    data.totals.publishedArticles > 0
      ? Math.round(data.totals.totalArticleViews / data.totals.publishedArticles)
      : 0;
  const engagementRate =
    data.totals.totalArticleViews > 0
      ? ((data.totals.totalArticleLikes / data.totals.totalArticleViews) * 100).toFixed(2)
      : null;

  const filteredTopArticles = useMemo(() => {
    const q = articleQuery.trim().toLowerCase();
    return [...data.topArticles]
      .filter((a) => {
        if (selectedCategory && a.category !== selectedCategory) return false;
        if (q && !a.title.toLowerCase().includes(q) && !a.category.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (articleSort === "views" ? b.views - a.views : b.likes - a.likes));
  }, [data.topArticles, selectedCategory, articleQuery, articleSort]);

  const sortedAuthors = useMemo(() => {
    return [...data.authorProductivity].sort((a, b) =>
      authorSort === "views" ? b.views - a.views : b.published - a.published
    );
  }, [data.authorProductivity, authorSort]);

  const maxAuthorOutput = Math.max(
    1,
    ...sortedAuthors.map((a) => a.published + a.drafts)
  );

  const exportCsv = () => {
    const header = ["Title", "Category", "Views", "Likes", "Range"];
    const lines = [header.map(csvSafeCell).join(",")];
    for (const a of filteredTopArticles) {
      lines.push([a.title, a.category, a.views, a.likes, data.range].map(csvSafeCell).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `yuvakshar-analytics-${data.range}${selectedCategory ? `-${selectedCategory}` : ""}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const ranges: Array<{ id: AnalyticsRange; label: string }> = [
    { id: "7d", label: t("analytics.range7d") },
    { id: "30d", label: t("analytics.range30d") },
    { id: "90d", label: t("analytics.range90d") },
    { id: "all", label: t("analytics.rangeAll") },
  ];

  const hasFilters = Boolean(selectedCategory || articleQuery.trim());

  return (
    <div className="space-y-5">
      {/* Studio Command Toolbar */}
      <div className="os-glass rounded-3xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--admin-text)]">
              {hi ? "विश्लेषण स्टूडियो" : "Analytics Studio"}
            </h1>
            <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
              {hi
                ? "इंटरएक्टिव डेटा अन्वेषण — क्रॉस-फ़िल्टर के लिए किसी भी श्रेणी स्लाइस पर क्लिक करें।"
                : "Interactive data studio — click any category slice to cross-filter articles live."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 p-0.5">
              {ranges.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={loading}
                  onClick={() => changeRange(r.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50 transition-all",
                    data.range === r.id
                      ? "bg-[var(--admin-accent)] text-white shadow-sm"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("chart")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium cursor-pointer",
                  viewMode === "chart" ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]" : "text-[var(--admin-text-muted)]"
                )}
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                {hi ? "चार्ट" : "Charts"}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium cursor-pointer",
                  viewMode === "table" ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]" : "text-[var(--admin-text-muted)]"
                )}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                {hi ? "तालिका" : "Tables"}
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-2.5 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{hi ? "प्रिंट" : "Print"}</span>
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filteredTopArticles.length === 0}
              className="inline-flex h-8 items-center gap-1 rounded-xl bg-[var(--admin-accent)] px-3 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
          </div>
        </div>

        {/* Active cross-filter bar */}
        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--admin-border)] pt-2.5 text-xs">
            <span className="inline-flex items-center gap-1 text-[var(--admin-text-muted)]">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              {hi ? "सक्रिय फ़िल्टर:" : "Active filters:"}
            </span>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-accent-soft)] px-2.5 py-0.5 font-medium text-[var(--admin-accent)] cursor-pointer"
              >
                {selectedCategory}
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setArticleQuery("");
              }}
              className="inline-flex items-center gap-1 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer ml-auto"
            >
              <RotateCcw className="h-3 w-3" />
              {hi ? "रीसेट" : "Reset"}
            </button>
          </div>
        )}
      </div>

      {/* Asymmetric Studio KPI Deck */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-6">
        <div className="os-glass col-span-2 rounded-2xl border p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--admin-text-muted)]">
              {hi ? "कुल लेख दृश्य" : "Total Article Views"}
            </p>
            <TrendingUp className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-4xl font-semibold tracking-tight text-[var(--admin-accent)] tabular-nums">
            {formatAdminNumber(data.totals.totalArticleViews, locale)}
          </p>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--admin-text-muted)]">
            <span>
              {hi ? "औसत/लेख:" : "Avg/article:"}{" "}
              <strong className="text-[var(--admin-text)] tabular-nums">
                {formatAdminNumber(avgViewsPerArticle, locale)}
              </strong>
            </span>
            <span>
              {hi ? "पसंद दर:" : "Like ratio:"}{" "}
              <strong className="text-[var(--admin-text)] tabular-nums">
                {engagementRate !== null ? `${engagementRate}%` : "N/A"}
              </strong>
            </span>
          </div>
        </div>

        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{t("dashboard.metric.published")}</p>
          <p className="mt-2 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.publishedArticles, locale)}
          </p>
        </div>
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "लेख पसंद" : "Likes"}</p>
          <p className="mt-2 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.totalArticleLikes, locale)}
          </p>
        </div>
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "पत्रिका सत्र" : "Magazine Sessions"}</p>
          <p className="mt-2 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.magazineUniqueSessions, locale)}
          </p>
        </div>
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "चौपाल पोस्ट" : "Chaupal Posts"}</p>
          <p className="mt-2 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.chaupalPostsCount, locale)}
          </p>
        </div>
      </div>

      {/* Primary Interactive Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section
          className={cn(
            "os-glass rounded-2xl border p-5 space-y-4",
            expandedPanel === "trend" && "lg:col-span-2"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {hi ? "मासिक प्रकाशन गति" : "Publishing Frequency (Monthly)"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setExpandedPanel((p) => (p === "trend" ? null : "trend"))}
              aria-label={hi ? "विस्तार करें" : "Expand panel"}
              className="rounded-lg p-1.5 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
            >
              {expandedPanel === "trend" ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
          {data.publishingFrequency.length === 0 ? (
            <AdminEmptyState title={t("analytics.noHistoricalData")} />
          ) : viewMode === "chart" ? (
            <MonthlyAreaChart rows={data.publishingFrequency} locale={locale} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="py-2">{hi ? "माह" : "Month"}</th>
                    <th className="py-2 text-right">{hi ? "प्रकाशित लेख" : "Articles"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {data.publishingFrequency.map((f) => (
                    <tr key={f.label}>
                      <td className="py-2 font-medium text-[var(--admin-text)]">{f.label}</td>
                      <td className="py-2 text-right tabular-nums">{formatAdminNumber(f.count, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          className={cn(
            "os-glass rounded-2xl border p-5 space-y-4",
            expandedPanel === "category" && "lg:col-span-2"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {hi ? "श्रेणी विभाजन (क्रॉस-फ़िल्टर)" : "Category Share (Click to Cross-Filter)"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setExpandedPanel((p) => (p === "category" ? null : "category"))}
              aria-label={hi ? "विस्तार करें" : "Expand panel"}
              className="rounded-lg p-1.5 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
            >
              {expandedPanel === "category" ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
          {data.categoryPerformance.length === 0 ? (
            <AdminEmptyState title={t("analytics.noHistoricalData")} />
          ) : viewMode === "chart" ? (
            <CategoryDonutChart
              rows={data.categoryPerformance}
              locale={locale}
              selectedCategory={selectedCategory}
              onSelect={setSelectedCategory}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="py-2">{hi ? "श्रेणी" : "Category"}</th>
                    <th className="py-2 text-right">{hi ? "दृश्य" : "Views"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {data.categoryPerformance.map((c) => (
                    <tr
                      key={c.name}
                      onClick={() => setSelectedCategory(selectedCategory === c.name ? null : c.name)}
                      className="cursor-pointer hover:bg-[var(--admin-surface-subtle)]/70"
                    >
                      <td className="py-2 font-medium text-[var(--admin-text)]">{c.name}</td>
                      <td className="py-2 text-right tabular-nums">{formatAdminNumber(c.views, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Top Content Explorer & Author Stacked Output */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="os-glass rounded-2xl border overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-border)] px-4 py-3">
            <h2 className="font-serif text-sm font-semibold text-[var(--admin-text)]">
              {hi ? "शीर्ष प्रकाशित लेख" : "Top Published Content"}{" "}
              <span className="text-xs font-normal text-[var(--admin-text-muted)]">
                ({formatAdminNumber(filteredTopArticles.length, locale)})
              </span>
            </h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--admin-text-muted)]" />
                <input
                  value={articleQuery}
                  onChange={(e) => setArticleQuery(e.target.value)}
                  placeholder={hi ? "खोजें..." : "Search..."}
                  className="h-7 w-32 sm:w-40 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] pl-7 pr-2 text-xs text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setArticleSort((s) => (s === "views" ? "likes" : "views"))}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 text-[11px] font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
              >
                <ArrowUpDown className="h-3 w-3" />
                {articleSort === "views" ? (hi ? "दृश्य" : "Views") : hi ? "पसंद" : "Likes"}
              </button>
            </div>
          </div>
          {filteredTopArticles.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</div>
          ) : (
            <div className="divide-y divide-[var(--admin-border)] max-h-96 overflow-y-auto">
              {filteredTopArticles.map((a, idx) => (
                <Link
                  key={a.id}
                  href={`/admin/articles/${a.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-[var(--admin-surface-subtle)]/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-center font-mono text-[10px] font-semibold text-[var(--admin-text-muted)] tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--admin-text)]">{a.title}</p>
                      <p className="text-[11px] text-[var(--admin-text-muted)]">{a.category}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-semibold text-[var(--admin-accent)]">{formatAdminNumber(a.views, locale)}</p>
                    <p className="text-[10px] text-[var(--admin-text-muted)]">
                      {formatAdminNumber(a.likes, locale)} ♥
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="os-glass rounded-2xl border overflow-hidden flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--admin-border)] px-4 py-3">
            <h2 className="font-serif text-sm font-semibold text-[var(--admin-text)]">
              {hi ? "लेखक उत्पादकता (प्रकाशित बनाम ड्राफ्ट)" : "Author Output (Published vs Drafts)"}
            </h2>
            <button
              type="button"
              onClick={() => setAuthorSort((s) => (s === "views" ? "published" : "views"))}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 text-[11px] font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
            >
              <ArrowUpDown className="h-3 w-3" />
              {authorSort === "views" ? (hi ? "दृश्य" : "Views") : hi ? "लेख" : "Published"}
            </button>
          </div>
          {sortedAuthors.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</div>
          ) : viewMode === "chart" ? (
            <div className="p-4 space-y-3 max-h-96 overflow-y-auto">
              {sortedAuthors.map((a) => {
                const pubPct = (a.published / maxAuthorOutput) * 100;
                const draftPct = (a.drafts / maxAuthorOutput) * 100;
                return (
                  <div key={a.name} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[var(--admin-text)]">{a.name}</span>
                      <span className="shrink-0 tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminNumber(a.views, locale)} {hi ? "दृश्य" : "views"} ·{" "}
                        {formatAdminNumber(a.published, locale)}/{formatAdminNumber(a.drafts, locale)}
                      </span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--admin-border)]">
                      <div style={{ width: `${pubPct}%` }} className="bg-[var(--admin-accent)] transition-all duration-300" />
                      <div style={{ width: `${draftPct}%` }} className="bg-amber-400/80 transition-all duration-300" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/50 text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="px-4 py-2">{t("common.author")}</th>
                    <th className="px-4 py-2 text-right">{t("status.Published")}</th>
                    <th className="px-4 py-2 text-right">{t("status.Draft")}</th>
                    <th className="px-4 py-2 text-right">{hi ? "दृश्य" : "Views"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {sortedAuthors.map((a) => (
                    <tr key={a.name}>
                      <td className="px-4 py-2 font-medium text-[var(--admin-text)]">{a.name}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatAdminNumber(a.published, locale)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-[var(--admin-text-muted)]">{formatAdminNumber(a.drafts, locale)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatAdminNumber(a.views, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Honest Data Availability Footer */}
      <div className="flex items-start gap-2 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/40 px-4 py-3 text-[11px] text-[var(--admin-text-muted)]">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--admin-accent)]" aria-hidden="true" />
        <span>
          {hi
            ? "डेटा स्रोत: केवल वास्तविक प्रथम-पक्ष Supabase रिकॉर्ड। वर्तमान स्कीमा में डिवाइस/ट्रैफ़िक-स्रोत आयाम संग्रहीत नहीं हैं, इसलिए वे अनुमानित रूप से नहीं दिखाए गए हैं।"
            : "Data source: live first-party Supabase records only. Device and traffic-source dimensions are not recorded in the current schema and are intentionally omitted."}
          {data.firstEventAt && (
            <>
              {" "}
              ({hi ? "पत्रिका ट्रैकिंग प्रारंभ:" : "Magazine tracking since:"}{" "}
              {formatAdminDate(data.firstEventAt, locale)})
            </>
          )}
        </span>
      </div>
    </div>
  );
}
