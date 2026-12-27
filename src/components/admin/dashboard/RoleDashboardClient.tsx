"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  PenTool,
} from "lucide-react";
import { type DashboardStats } from "@/lib/dashboardAnalyticsService";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminDisclosure,
  AdminPageHeader,
  AdminStatusText,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import {
  formatAdminDateTime,
  formatAdminNumber,
  getAdminGreetingKey,
  type AdminTranslationKey,
} from "@/lib/admin/i18n";

interface PriorityItem {
  id: string;
  title: string;
  description: string;
  count: number;
  href: string;
  urgent?: boolean;
}

export default function RoleDashboardClient({ data }: { data: DashboardStats }) {
  const { user, t, locale } = useAdmin();
  const [activityTab, setActivityTab] = useState<"notifications" | "audit">("notifications");

  const greetingText = `${t(getAdminGreetingKey())}, ${user.name}`;
  const subtitleKey: AdminTranslationKey =
    data.roleSlug === "founder"
      ? "dashboard.subtitleFounder"
      : data.roleSlug === "admin"
        ? "dashboard.subtitleAdmin"
        : "dashboard.subtitleEditor";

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
    return items;
  }, [data, t]);

  const summaryItems =
    data.roleSlug === "editor"
      ? [
          {
            label: t("overview.summaryPublished"),
            value: data.publishedArticles,
            href: "/admin/articles?status=Published",
          },
          {
            label: t("dashboard.metric.myDrafts"),
            value: data.myDrafts,
            href: "/admin/articles?status=Draft",
          },
          {
            label: t("overview.summaryScheduled"),
            value: data.scheduledArticles,
            href: "/admin/editorial/calendar",
          },
          {
            label: t("overview.summaryMagazines"),
            value: data.magazinePublishedIssues,
            href: "/admin/magazine",
          },
        ]
      : [
          {
            label: t("overview.summaryPublished"),
            value: data.publishedArticles,
            href: "/admin/articles?status=Published",
          },
          {
            label: t("overview.summaryScheduled"),
            value: data.scheduledArticles,
            href: "/admin/editorial/calendar",
          },
          {
            label: t("overview.summaryMagazines"),
            value: data.magazinePublishedIssues,
            href: "/admin/magazine",
          },
          {
            label: t("overview.summaryTeam"),
            value: data.editorialTeamMembers,
            href: "/admin/users",
          },
        ];

  const feedTabs =
    data.roleSlug === "founder"
      ? [
          { id: "notifications" as const, label: t("shell.notifications") },
          { id: "audit" as const, label: t("dashboard.recentActivity") },
        ]
      : [{ id: "notifications" as const, label: t("shell.notifications") }];

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={greetingText}
        subtitle={t(subtitleKey)}
        actions={
          <Link href="/admin/articles/new">
            <AdminButton variant="primary">
              <PenTool className="h-4 w-4" aria-hidden="true" />
              {t("common.newArticle")}
            </AdminButton>
          </Link>
        }
      />

      {/* Quiet 4-number hairline summary (detailed analytics live in Analytics) */}
      <div className="grid grid-cols-2 divide-y divide-[var(--admin-border)] border-b border-[var(--admin-border)] pb-6 sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        {summaryItems.map((item, idx) => (
          <Link
            key={item.label}
            href={item.href}
            className={`group block py-2 sm:py-0 ${idx === 0 ? "sm:pr-6" : "sm:px-6"} focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] rounded-md`}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--admin-text-muted)]">
              <span className="truncate">{item.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
            </div>
            <div className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[var(--admin-text)] tabular-nums">
              {formatAdminNumber(item.value, locale)}
            </div>
          </Link>
        ))}
      </div>

      {/* Primary Briefing: What needs attention today */}
      <section aria-labelledby="attention-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="attention-heading" className="font-serif text-lg font-semibold text-[var(--admin-text)]">
            {t("overview.needsAttention")}
          </h2>
          <Link
            href="/admin/analytics"
            className="text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
          >
            {t("nav.analytics")} →
          </Link>
        </div>

        {priorities.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-5 text-sm text-[var(--admin-text-muted)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{t("overview.allClear")}</span>
          </div>
        ) : (
          <div className="divide-y divide-[var(--admin-border)] rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]">
            {priorities.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--admin-surface-subtle)]/60 first:rounded-t-xl last:rounded-b-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${item.urgent ? "bg-[var(--admin-accent)]" : "bg-stone-400"}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--admin-text)] truncate">{item.title}</p>
                    <p className="text-xs text-[var(--admin-text-muted)] truncate">{item.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-serif text-lg font-semibold text-[var(--admin-text)] tabular-nums">
                    {formatAdminNumber(item.count, locale)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--admin-text-muted)] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Calm Briefing: Schedule & Activity */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Upcoming Schedule (or recent work if none scheduled) */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-[var(--admin-border)] pb-2.5">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {data.upcomingScheduled.length > 0 ? t("overview.upcomingTitle") : t("nav.articles")}
              </h2>
              {data.upcomingScheduled.length > 0 && (
                <p className="text-[11px] text-[var(--admin-text-muted)] mt-0.5">
                  {t("overview.autoPublishHint")}
                </p>
              )}
            </div>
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
                      className="flex items-center justify-between gap-3 py-3 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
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
                      className="flex items-center justify-between gap-3 py-3 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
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

        {/* Tabbed Activity / Notifications */}
        <section className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            {feedTabs.length > 1 ? (
              <AdminTabs
                tabs={feedTabs}
                active={activityTab}
                onChange={setActivityTab}
                className="flex-1"
              />
            ) : (
              <div className="flex-1 border-b border-[var(--admin-border)] pb-2.5">
                <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                  {t("shell.notifications")}
                </h2>
              </div>
            )}
            <Link
              href={activityTab === "audit" && data.roleSlug === "founder" ? "/admin/audit-logs" : "/admin/notifications"}
              className="text-xs font-medium text-[var(--admin-accent)] hover:underline shrink-0 pb-2"
            >
              {t("dashboard.viewAll")}
            </Link>
          </div>

          {activityTab === "notifications" || data.roleSlug !== "founder" ? (
            data.recentNotifications.length === 0 ? (
              <p className="py-8 text-xs text-[var(--admin-text-muted)]">
                {t("shell.noUnreadNotifications")}
              </p>
            ) : (
              <div className="divide-y divide-[var(--admin-border)]">
                {data.recentNotifications.map((n) => (
                  <Link
                    key={n.id}
                    href="/admin/notifications"
                    className="flex items-start justify-between gap-3 py-3 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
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
              {locale === "hi" ? "अभी कोई शासन ऑडिट गतिविधि दर्ज नहीं है।" : "No audit events recorded yet."}
            </p>
          ) : (
            <div className="divide-y divide-[var(--admin-border)]">
              {data.recentAudit.map((a) => (
                <Link
                  key={a.id}
                  href="/admin/audit-logs"
                  className="flex items-center justify-between gap-3 py-3 hover:bg-[var(--admin-surface-subtle)]/50 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[var(--admin-text)] truncate">{a.action}</p>
                    <p className="text-xs text-[var(--admin-text-muted)] truncate">{a.entityType}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                    {formatAdminDateTime(a.createdAt, locale)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Collapsible Founder Magazine Delegation Note (progressive disclosure) */}
      {data.roleSlug === "founder" && (
        <AdminDisclosure
          title={t("dashboard.magazineStatus")}
          summary={
            data.delegatedEditorName
              ? locale === "hi"
                ? `सक्रिय प्रत्यायोजित संपादक: ${data.delegatedEditorName}`
                : `Delegated editor: ${data.delegatedEditorName}`
              : locale === "hi"
                ? "केवल संस्थापक अंतिम पत्रिका अंक प्रकाशित कर सकते हैं"
                : "Founder only for final magazine publishing"
          }
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
              {data.delegatedEditorName
                ? locale === "hi"
                  ? `वर्तमान में ${data.delegatedEditorName} को अंतिम पत्रिका अंक प्रकाशित करने की अनुमति है।`
                  : `${data.delegatedEditorName} currently holds delegated permission to publish magazine issues.`
                : locale === "hi"
                  ? "पत्रिका स्टूडियो से किसी एक संपादक को अंतिम प्रकाशन की अनुमति दी जा सकती है।"
                  : "You may delegate final magazine issue publishing to one Editor inside Magazine Studio."}
            </p>
            <Link href="/admin/magazine" className="shrink-0">
              <AdminButton variant="secondary" size="sm">
                {locale === "hi" ? "पत्रिका स्टूडियो खोलें" : "Open Magazine Studio"}
              </AdminButton>
            </Link>
          </div>
        </AdminDisclosure>
      )}
    </div>
  );
}
