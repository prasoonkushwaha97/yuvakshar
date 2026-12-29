"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import {
  getAnalyticsCenterData,
  type AnalyticsCenterPayload,
  type AnalyticsRange,
} from "@/lib/actions/analyticsCenterActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminCard,
  AdminEmptyState,
  AdminPageHeader,
} from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminNumber } from "@/lib/admin/i18n";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function csvSafeCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function SvgBarList({
  rows,
  locale,
  unitLabel,
}: {
  rows: Array<{ label: string; value: number }>;
  locale: "hi" | "en";
  unitLabel: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-2.5">
      {rows.map((r) => {
        const pct = Math.max(2, Math.round((r.value / max) * 100));
        return (
          <div key={r.label} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-[var(--admin-text)]">{r.label}</span>
              <span className="shrink-0 tabular-nums text-[var(--admin-text-muted)]">
                {formatAdminNumber(r.value, locale)} {unitLabel}
              </span>
            </div>
            <svg viewBox="0 0 100 3" className="h-2 w-full overflow-hidden rounded-full" role="img" aria-label={`${r.label}: ${r.value}`}>
              <rect x="0" y="0" width="100" height="3" rx="1.5" className="fill-[var(--admin-border)]" />
              <rect x="0" y="0" width={pct} height="3" rx="1.5" className="fill-[var(--admin-accent)]" />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

export default function AnalyticsCenterClient({ initialData }: { initialData: AnalyticsCenterPayload }) {
  const { t, locale } = useAdmin();
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);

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

  const exportCsv = () => {
    const header = ["Title", "Category", "Views", "Likes"];
    const lines = [header.map(csvSafeCell).join(",")];
    for (const a of data.topArticles) {
      lines.push([a.title, a.category, a.views, a.likes].map(csvSafeCell).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `yuvakshar-analytics-${data.range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const ranges: Array<{ id: AnalyticsRange; label: string }> = [
    { id: "7d", label: t("analytics.range7d") },
    { id: "30d", label: t("analytics.range30d") },
    { id: "90d", label: t("analytics.range90d") },
    { id: "all", label: t("analytics.rangeAll") },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t("analytics.title")}
        subtitle={t("analytics.subtitle")}
        actions={
          <>
            <div className="flex items-center gap-0.5 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
              {ranges.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={loading}
                  onClick={() => changeRange(r.id)}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50",
                    data.range === r.id
                      ? "bg-[var(--admin-accent)] text-white"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <AdminButton variant="secondary" size="sm" onClick={exportCsv} disabled={data.topArticles.length === 0}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t("common.exportCsv")}
            </AdminButton>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{t("dashboard.metric.published")}</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.publishedArticles, locale)}
          </p>
        </div>
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{locale === "hi" ? "लेख दृश्य" : "Article Views"}</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-accent)]">
            {formatAdminNumber(data.totals.totalArticleViews, locale)}
          </p>
        </div>
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{locale === "hi" ? "पत्रिका सत्र" : "Magazine Sessions"}</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.magazineUniqueSessions, locale)}
          </p>
        </div>
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{locale === "hi" ? "लेख पसंद" : "Likes"}</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.totalArticleLikes, locale)}
          </p>
        </div>
        {data.totals.registeredUsers !== null && (
          <div className="os-glass rounded-2xl border p-4">
            <p className="text-xs text-[var(--admin-text-muted)]">{t("dashboard.metric.totalUsers")}</p>
            <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
              {formatAdminNumber(data.totals.registeredUsers, locale)}
            </p>
          </div>
        )}
        <div className="os-glass rounded-2xl border p-4">
          <p className="text-xs text-[var(--admin-text-muted)]">{locale === "hi" ? "चौपाल पोस्ट" : "Chaupal Posts"}</p>
          <p className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">
            {formatAdminNumber(data.totals.chaupalPostsCount, locale)}
          </p>
        </div>
      </div>

      {data.firstEventAt && (
        <p className="text-xs text-[var(--admin-text-muted)]">
          {locale === "hi" ? "पत्रिका विश्लेषण प्रारंभ तिथि:" : "Magazine event tracking starts:"}{" "}
          {formatAdminDate(data.firstEventAt, locale)}
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AdminCard>
          <h2 className="mb-4 font-serif text-base font-semibold text-[var(--admin-text)]">
            {locale === "hi" ? "श्रेणी प्रदर्शन" : "Category Performance"}
          </h2>
          {data.categoryPerformance.length === 0 ? (
            <AdminEmptyState title={t("analytics.noHistoricalData")} />
          ) : (
            <SvgBarList
              locale={locale}
              unitLabel={locale === "hi" ? "दृश्य" : "views"}
              rows={data.categoryPerformance.map((c) => ({ label: c.name, value: c.views }))}
            />
          )}
        </AdminCard>

        <AdminCard>
          <h2 className="mb-4 font-serif text-base font-semibold text-[var(--admin-text)]">
            {locale === "hi" ? "प्रकाशन आवृत्ति (माहवार)" : "Publishing Frequency (Monthly)"}
          </h2>
          {data.publishingFrequency.length === 0 ? (
            <AdminEmptyState title={t("analytics.noHistoricalData")} />
          ) : (
            <SvgBarList
              locale={locale}
              unitLabel={locale === "hi" ? "लेख" : "articles"}
              rows={data.publishingFrequency.map((f) => ({ label: f.label, value: f.count }))}
            />
          )}
        </AdminCard>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AdminCard padded={false}>
          <div className="border-b border-[var(--admin-border)] px-4 py-3">
            <h2 className="font-serif text-sm font-semibold text-[var(--admin-text)]">
              {locale === "hi" ? "शीर्ष लेख" : "Top Published Articles"}
            </h2>
          </div>
          {data.topArticles.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</div>
          ) : (
            <div className="divide-y divide-[var(--admin-border)]">
              {data.topArticles.map((a) => (
                <Link
                  key={a.id}
                  href={`/admin/articles/${a.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-[var(--admin-surface-subtle)]/70"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--admin-text)]">{a.title}</p>
                    <p className="text-[11px] text-[var(--admin-text-muted)]">{a.category}</p>
                  </div>
                  <span className="shrink-0 tabular-nums text-[var(--admin-text-muted)]">
                    {formatAdminNumber(a.views, locale)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </AdminCard>

        <AdminCard padded={false}>
          <div className="border-b border-[var(--admin-border)] px-4 py-3">
            <h2 className="font-serif text-sm font-semibold text-[var(--admin-text)]">
              {locale === "hi" ? "लेखक उत्पादकता" : "Author Productivity"}
            </h2>
          </div>
          {data.authorProductivity.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="px-4 py-2">{t("common.author")}</th>
                    <th className="px-4 py-2 text-right">{t("status.Published")}</th>
                    <th className="px-4 py-2 text-right">{t("status.Draft")}</th>
                    <th className="px-4 py-2 text-right">{locale === "hi" ? "दृश्य" : "Views"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {data.authorProductivity.map((a) => (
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
        </AdminCard>
      </div>
    </div>
  );
}
