"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  KanbanSquare,
  Mail,
  MessageSquareWarning,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { type DashboardStats } from "@/lib/dashboardAnalyticsService";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusText,
} from "@/components/admin/ui/primitives";
import {
  formatAdminDateTime,
  formatAdminNumber,
  getAdminGreetingKey,
  type AdminTranslationKey,
} from "@/lib/admin/i18n";

export default function RoleDashboardClient({ data }: { data: DashboardStats }) {
  const { user, t, locale } = useAdmin();
  const greetingText = `${t(getAdminGreetingKey())}, ${user.name}`;
  const subtitleKey: AdminTranslationKey =
    data.roleSlug === "founder"
      ? "dashboard.subtitleFounder"
      : data.roleSlug === "admin"
        ? "dashboard.subtitleAdmin"
        : "dashboard.subtitleEditor";

  const pipeline = [
    { status: "Draft", count: data.draftArticles, href: "/admin/articles?status=Draft" },
    { status: "Submitted", count: data.submittedArticles, href: "/admin/articles?status=Submitted" },
    { status: "Under Review", count: data.underReviewArticles, href: "/admin/articles?status=Under+Review" },
    { status: "Revision Requested", count: data.needsRevision, href: "/admin/articles?status=Revision+Requested" },
    { status: "Approved", count: data.approvedArticles, href: "/admin/articles?status=Approved" },
    { status: "Scheduled", count: data.scheduledArticles, href: "/admin/editorial/calendar" },
    { status: "Published", count: data.publishedArticles, href: "/admin/articles?status=Published" },
  ];
  const pipelineTotal = Math.max(1, pipeline.reduce((sum, p) => sum + p.count, 0));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={greetingText}
        subtitle={t(subtitleKey)}
        meta={
          <AdminBadge
            status="Draft"
            label={t(`role.${user.role}` as AdminTranslationKey)}
          />
        }
        actions={
          <>
            <Link href="/admin/editorial">
              <AdminButton variant="secondary">
                <KanbanSquare className="h-4 w-4" aria-hidden="true" />
                {t("nav.editorialDesk")}
              </AdminButton>
            </Link>
            <Link href="/admin/articles/new">
              <AdminButton variant="primary">
                <PenTool className="h-4 w-4" aria-hidden="true" />
                {t("common.newArticle")}
              </AdminButton>
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid — Role-Specific */}
      {data.roleSlug === "founder" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AdminStatCard
            label={t("dashboard.metric.published")}
            value={formatAdminNumber(data.publishedArticles, locale)}
            hint={`${formatAdminNumber(data.featuredArticles, locale)} ${t("dashboard.metric.featured")}`}
            icon={CheckCircle2}
            href="/admin/articles?status=Published"
            tone="success"
          />
          <AdminStatCard
            label={t("dashboard.metric.pendingReview")}
            value={formatAdminNumber(data.pendingReview, locale)}
            hint={`${formatAdminNumber(data.needsRevision, locale)} ${t("dashboard.metric.revision")}`}
            icon={Clock}
            href="/admin/editorial"
            tone={data.pendingReview > 0 ? "warning" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.totalUsers")}
            value={formatAdminNumber(data.totalUsers, locale)}
            hint={`${formatAdminNumber(data.editorialTeamMembers, locale)} ${t("dashboard.metric.staff")}`}
            icon={Users}
            href="/admin/users"
            tone="neutral"
          />
          <AdminStatCard
            label={t("dashboard.metric.newMessages")}
            value={formatAdminNumber(data.newContactMessages, locale)}
            hint={`${formatAdminNumber(data.openReports, locale)} ${t("dashboard.metric.openReports")}`}
            icon={Mail}
            href="/admin/contact-messages"
            tone={data.newContactMessages > 0 ? "accent" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.magazines")}
            value={formatAdminNumber(data.magazineIssues, locale)}
            hint={`${formatAdminNumber(data.magazinePublishedIssues, locale)} ${t("status.Published")}`}
            icon={BookOpen}
            href="/admin/magazine"
          />
          <AdminStatCard
            label={t("dashboard.metric.openReports")}
            value={formatAdminNumber(data.openReports, locale)}
            icon={MessageSquareWarning}
            href="/admin/community"
            tone={data.openReports > 0 ? "danger" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.auditEvents")}
            value={formatAdminNumber(data.auditEvents, locale)}
            icon={ShieldCheck}
            href="/admin/audit-logs"
          />
          <AdminStatCard
            label={t("dashboard.metric.securityEvents")}
            value={formatAdminNumber(data.securityEvents, locale)}
            icon={ShieldAlert}
            href="/admin/audit-logs"
            tone={data.securityEvents > 0 ? "warning" : "neutral"}
          />
        </div>
      )}

      {data.roleSlug === "admin" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AdminStatCard
            label={t("dashboard.metric.pendingReview")}
            value={formatAdminNumber(data.pendingReview, locale)}
            icon={Clock}
            href="/admin/editorial"
            tone={data.pendingReview > 0 ? "warning" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.newMessages")}
            value={formatAdminNumber(data.newContactMessages, locale)}
            icon={Mail}
            href="/admin/contact-messages"
            tone={data.newContactMessages > 0 ? "accent" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.openReports")}
            value={formatAdminNumber(data.openReports, locale)}
            icon={MessageSquareWarning}
            href="/admin/community"
            tone={data.openReports > 0 ? "danger" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.totalUsers")}
            value={formatAdminNumber(data.totalUsers, locale)}
            hint={data.suspendedUsers > 0 ? `${formatAdminNumber(data.suspendedUsers, locale)} ${locale === "hi" ? "निलंबित" : "suspended"}` : undefined}
            icon={Users}
            href="/admin/users"
          />
          <AdminStatCard
            label={t("dashboard.metric.published")}
            value={formatAdminNumber(data.publishedArticles, locale)}
            icon={CheckCircle2}
            href="/admin/articles?status=Published"
            tone="success"
          />
          <AdminStatCard
            label={t("dashboard.metric.drafts")}
            value={formatAdminNumber(data.draftArticles, locale)}
            icon={PenTool}
            href="/admin/articles?status=Draft"
          />
          <AdminStatCard
            label={t("dashboard.metric.scheduled")}
            value={formatAdminNumber(data.scheduledArticles, locale)}
            icon={CalendarDays}
            href="/admin/editorial/calendar"
          />
          <AdminStatCard
            label={t("dashboard.metric.magazines")}
            value={formatAdminNumber(data.magazineIssues, locale)}
            icon={BookOpen}
            href="/admin/magazine"
          />
        </div>
      )}

      {data.roleSlug === "editor" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AdminStatCard
            label={t("dashboard.metric.pendingReview")}
            value={formatAdminNumber(data.pendingReview, locale)}
            icon={Clock}
            href="/admin/editorial"
            tone={data.pendingReview > 0 ? "warning" : "neutral"}
          />
          <AdminStatCard
            label={t("dashboard.metric.myDrafts")}
            value={formatAdminNumber(data.myDrafts, locale)}
            icon={PenTool}
            href="/admin/articles?status=Draft"
            tone="accent"
          />
          <AdminStatCard
            label={t("dashboard.metric.revision")}
            value={formatAdminNumber(data.needsRevision, locale)}
            icon={Edit3}
            href="/admin/articles?status=Revision+Requested"
          />
          <AdminStatCard
            label={t("dashboard.metric.scheduled")}
            value={formatAdminNumber(data.scheduledArticles, locale)}
            icon={CalendarDays}
            href="/admin/editorial/calendar"
          />
          <AdminStatCard
            label={t("dashboard.metric.published")}
            value={formatAdminNumber(data.publishedArticles, locale)}
            icon={CheckCircle2}
            href="/admin/articles?status=Published"
            tone="success"
          />
          <AdminStatCard
            label={t("dashboard.metric.assignments")}
            value={formatAdminNumber(data.priorityAssignments, locale)}
            icon={FileText}
            href="/admin/editorial"
          />
          <AdminStatCard
            label={t("dashboard.metric.featured")}
            value={formatAdminNumber(data.featuredArticles, locale)}
            icon={Star}
            href="/admin/articles/editorial-picks"
          />
          <AdminStatCard
            label={t("dashboard.metric.magazines")}
            value={formatAdminNumber(data.magazineIssues, locale)}
            hint={user.canPublishMagazine ? (locale === "hi" ? "प्रकाशन प्रत्यायोजित" : "Publish delegated") : undefined}
            icon={BookOpen}
            href="/admin/magazine"
          />
        </div>
      )}

      {/* Editorial Pipeline Breakdown */}
      <AdminCard>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
            {t("dashboard.editorialPipeline")}
          </h2>
          <Link
            href="/admin/editorial"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--admin-accent)] hover:underline"
          >
            {t("dashboard.viewAll")}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {pipeline.map((step) => {
            const pct = Math.round((step.count / pipelineTotal) * 100);
            return (
              <Link
                key={step.status}
                href={step.href}
                className="rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/60 p-3 hover:border-[var(--admin-border-strong)] transition-colors"
              >
                <div className="text-[11px] font-medium text-[var(--admin-text-muted)] truncate">
                  {t(`status.${step.status}` as AdminTranslationKey)}
                </div>
                <div className="mt-1.5 text-lg font-semibold tabular-nums text-[var(--admin-text)]">
                  {formatAdminNumber(step.count, locale)}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--admin-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--admin-accent)]"
                    style={{ width: `${step.count > 0 ? Math.max(6, pct) : 0}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </AdminCard>

      {/* Two-Column Operations Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Notifications */}
        <AdminCard padded={false}>
          <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-4 py-3">
            <h2 className="flex items-center gap-2 font-serif text-sm font-semibold text-[var(--admin-text)]">
              <Bell className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
              {t("dashboard.recentNotifications")}
            </h2>
            <Link href="/admin/notifications" className="text-xs font-medium text-[var(--admin-accent)] hover:underline">
              {t("dashboard.viewAll")}
            </Link>
          </div>
          {data.recentNotifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[var(--admin-text-muted)]">
              {t("shell.noUnreadNotifications")}
            </p>
          ) : (
            <div className="divide-y divide-[var(--admin-border)]">
              {data.recentNotifications.map((n) => (
                <Link
                  key={n.id}
                  href="/admin/notifications"
                  className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-[var(--admin-surface-subtle)]/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className={`text-xs truncate ${!n.is_read ? "font-semibold text-[var(--admin-text)]" : "text-[var(--admin-text-muted)]"}`}>
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--admin-text-muted)] truncate">{n.message}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[var(--admin-text-muted)] tabular-nums">
                    {formatAdminDateTime(n.created_at, locale)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </AdminCard>

        {/* Role-specific second column */}
        {data.roleSlug === "founder" ? (
          <AdminCard padded={false}>
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-4 py-3">
              <h2 className="flex items-center gap-2 font-serif text-sm font-semibold text-[var(--admin-text)]">
                <ShieldCheck className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
                {t("dashboard.recentActivity")}
              </h2>
              <Link href="/admin/audit-logs" className="text-xs font-medium text-[var(--admin-accent)] hover:underline">
                {t("dashboard.viewAll")}
              </Link>
            </div>
            {data.recentAudit.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[var(--admin-text-muted)] space-y-2">
                <p>{locale === "hi" ? "अभी कोई शासन ऑडिट गतिविधि दर्ज नहीं है।" : "No governance audit events recorded yet."}</p>
                <p className="text-[11px]">
                  {t("dashboard.magazineStatus")}:{" "}
                  <span className="font-medium text-[var(--admin-text)]">
                    {data.delegatedEditorName || (locale === "hi" ? "केवल संस्थापक" : "Founder only")}
                  </span>
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--admin-border)]">
                {data.recentAudit.map((a) => (
                  <Link
                    key={a.id}
                    href="/admin/audit-logs"
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--admin-surface-subtle)]/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--admin-text)] truncate">{a.action}</p>
                      <p className="text-[11px] text-[var(--admin-text-muted)] truncate">{a.entityType}</p>
                    </div>
                    <span className="shrink-0 text-[10px] text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(a.createdAt, locale)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </AdminCard>
        ) : (
          <AdminCard padded={false}>
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-4 py-3">
              <h2 className="flex items-center gap-2 font-serif text-sm font-semibold text-[var(--admin-text)]">
                <CalendarDays className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
                {data.upcomingScheduled.length > 0 ? t("nav.editorialCalendar") : t("nav.articles")}
              </h2>
              <Link href={data.upcomingScheduled.length > 0 ? "/admin/editorial/calendar" : "/admin/articles"} className="text-xs font-medium text-[var(--admin-accent)] hover:underline">
                {t("dashboard.viewAll")}
              </Link>
            </div>
            {(data.upcomingScheduled.length > 0 ? data.upcomingScheduled : data.myRecentArticles).length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-[var(--admin-text-muted)]">
                {t("common.emptyDefault")}
              </p>
            ) : (
              <div className="divide-y divide-[var(--admin-border)]">
                {data.upcomingScheduled.length > 0
                  ? data.upcomingScheduled.map((s) => (
                      <Link
                        key={s.id}
                        href={`/admin/articles/${s.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--admin-surface-subtle)]/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--admin-text)] truncate">{s.title}</p>
                          <p className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">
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
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--admin-surface-subtle)]/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--admin-text)] truncate">{a.title}</p>
                          <p className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                            {formatAdminDateTime(a.updated_at, locale)}
                          </p>
                        </div>
                        <AdminStatusText status={a.status} />
                      </Link>
                    ))}
              </div>
            )}
          </AdminCard>
        )}
      </div>

      {/* Magazine Publisher Delegation Banner for Founder */}
      {data.roleSlug === "founder" && (
        <AdminCard className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[var(--admin-text)]">{t("dashboard.magazineStatus")}</p>
              <p className="text-xs text-[var(--admin-text-muted)]">
                {data.delegatedEditorName
                  ? locale === "hi"
                    ? `सक्रिय प्रत्यायोजित संपादक: ${data.delegatedEditorName}`
                    : `Active delegated editor: ${data.delegatedEditorName}`
                  : locale === "hi"
                    ? "वर्तमान में केवल संस्थापक अंतिम पत्रिका अंक प्रकाशित कर सकते हैं।"
                    : "Currently only the Founder may publish final magazine issues."}
              </p>
            </div>
          </div>
          <Link href="/admin/magazine">
            <AdminButton variant="secondary" size="sm">
              {locale === "hi" ? "प्रत्यायोजन प्रबंधित करें" : "Manage Delegation"}
            </AdminButton>
          </Link>
        </AdminCard>
      )}
    </div>
  );
}
