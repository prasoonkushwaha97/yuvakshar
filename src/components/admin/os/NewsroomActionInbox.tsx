"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  ChevronRight,
  Inbox,
  Mail,
  MessageSquareWarning,
  Newspaper,
  X,
} from "lucide-react";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  getAdminQuickNotifications,
  type AdminQuickNotification,
} from "@/lib/actions/adminShellActions";
import { formatAdminDateTime, formatAdminNumber } from "@/lib/admin/i18n";

export function NewsroomActionInbox() {
  const { user, locale, badges, actionInboxOpen, setActionInboxOpen } = useAdmin();
  const hi = locale === "hi";
  const [recentNotifs, setRecentNotifs] = useState<AdminQuickNotification[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!actionInboxOpen) return;
    let active = true;
    setLoading(true);
    getAdminQuickNotifications()
      .then((rows) => {
        if (active) setRecentNotifs(rows.slice(0, 12));
      })
      .catch(() => {
        if (active) setRecentNotifs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actionInboxOpen]);

  if (!actionInboxOpen) return null;

  const isPrivileged = user.roleSlug === "founder" || user.roleSlug === "admin";
  const actionItems = [
    {
      id: "reviews",
      show: badges.pendingReviews > 0,
      label: hi ? "समीक्षा हेतु लंबित लेख" : "Articles awaiting review",
      count: badges.pendingReviews,
      href: "/admin/articles?status=Submitted",
      icon: Newspaper,
    },
    {
      id: "reports",
      show: isPrivileged && badges.moderationReports > 0,
      label: hi ? "मॉडरेशन रिपोर्ट" : "Open moderation reports",
      count: badges.moderationReports,
      href: "/admin/community",
      icon: MessageSquareWarning,
    },
    {
      id: "messages",
      show: isPrivileged && badges.contactMessages > 0,
      label: hi ? "नए संपर्क संदेश" : "New contact messages",
      count: badges.contactMessages,
      href: "/admin/contact-messages",
      icon: Mail,
    },
  ].filter((x) => x.show);

  return (
    <div
      className="fixed inset-0 z-[var(--admin-z-modal)] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={hi ? "कार्य इनबॉक्स" : "Action Inbox"}
    >
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
        onClick={() => setActionInboxOpen(false)}
      />
      <aside className="os-glass-strong relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--admin-border)] px-4">
          <div className="flex items-center gap-2">
            <Inbox className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--admin-text)]">
              {hi ? "कार्य इनबॉक्स (Action Inbox)" : "Action Inbox"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActionInboxOpen(false)}
            aria-label={hi ? "बंद करें" : "Close"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Actionable Tasks */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
              <AlertCircle className="h-3.5 w-3.5 text-[var(--admin-accent)]" aria-hidden="true" />
              <span>{hi ? "तत्काल कार्रवाई आवश्यक" : "Requires Action"}</span>
            </div>

            {actionItems.length === 0 ? (
              <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/50 p-3.5 text-xs text-[var(--admin-text-muted)]">
                {hi ? "कोई लंबित कार्य नहीं है।" : "All caught up — no pending tasks."}
              </div>
            ) : (
              <div className="space-y-2">
                {actionItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setActionInboxOpen(false)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-3.5 py-2.5 text-sm hover:border-[var(--admin-accent)] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 text-[var(--admin-accent)]" aria-hidden="true" />
                        <span className="truncate font-medium text-[var(--admin-text)]">
                          {item.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-full bg-[var(--admin-accent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--admin-accent)] tabular-nums">
                          {formatAdminNumber(item.count, locale)}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Informational Notifications */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{hi ? "हाल की सूचनाएँ" : "Recent Notifications"}</span>
              </div>
              <Link
                href="/admin/notifications"
                onClick={() => setActionInboxOpen(false)}
                className="text-xs font-medium text-[var(--admin-accent)] hover:underline"
              >
                {hi ? "सभी देखें" : "View all"}
              </Link>
            </div>

            {loading ? (
              <div className="rounded-xl border border-[var(--admin-border)] p-4 text-xs text-[var(--admin-text-muted)]">
                {hi ? "लोड हो रहा है..." : "Loading..."}
              </div>
            ) : recentNotifs.length === 0 ? (
              <div className="rounded-xl border border-[var(--admin-border)] p-4 text-xs text-[var(--admin-text-muted)]">
                {hi ? "कोई हालिया सूचना नहीं है।" : "No recent notifications."}
              </div>
            ) : (
              <div className="divide-y divide-[var(--admin-border)] rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/70">
                {recentNotifs.map((n) => (
                  <div key={n.id} className="p-3 text-xs space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-[var(--admin-text)] line-clamp-1">
                        {n.title}
                      </span>
                      {!n.is_read && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--admin-accent)]" />
                      )}
                    </div>
                    {n.description && (
                      <p className="text-[var(--admin-text-muted)] line-clamp-2">{n.description}</p>
                    )}
                    <div className="text-[10px] text-[var(--admin-text-muted)]">
                      {formatAdminDateTime(n.created_at, locale)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
