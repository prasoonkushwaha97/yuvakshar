"use client";

import React, { useState } from "react";
import { CheckCheck, Filter, RefreshCw, Trash2 } from "lucide-react";
import {
  clearReadNotifications,
  deleteNotification,
  getAdminNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type NotificationRecord,
} from "@/lib/actions/notificationActions";
import { useNotificationRealtime } from "@/hooks/useNotificationRealtime";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminMenu,
  AdminPageHeader,
  AdminPopover,
  AdminSelect,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface NotificationsManagerProps {
  initialNotifications: NotificationRecord[];
  userRole?: string;
  totalCount?: number;
}

export default function NotificationsManager({
  initialNotifications,
  userRole = "editor",
}: NotificationsManagerProps) {
  const { t, locale, refreshBadges } = useAdmin();
  const {
    notifications: items,
    setNotifications: setItems,
    markRead,
    markAllRead,
  } = useNotificationRealtime({ initialNotifications, userRole });
  const [filterTab, setFilterTab] = useState<"all" | "unread">("all");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await getAdminNotifications({ limit: 40, sort: "newest" });
      setItems(res.data || []);
      await refreshBadges();
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    markRead(id);
    await markNotificationAsRead(id);
    await refreshBadges();
  };

  const handleMarkAll = async () => {
    markAllRead();
    await markAllNotificationsAsRead();
    await refreshBadges();
    toast.success(t("shell.markAllRead"));
  };

  const handleDelete = async (id: string) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    await deleteNotification(id);
    await refreshBadges();
  };

  const handleClearRead = async () => {
    await clearReadNotifications();
    setClearConfirmOpen(false);
    await reload();
    toast.success(locale === "hi" ? "पढ़ी सूचनाएँ हटाई गईं।" : "Read notifications cleared.");
  };

  const unreadCount = items.filter((n) => !n.is_read).length;
  const filtered = items.filter((n) => {
    if (filterTab === "unread" && n.is_read) return false;
    if (category !== "all" && n.category !== category) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.notifications")}
        subtitle={
          locale === "hi"
            ? "संपादकीय, पत्रिका, चौपाल और सिस्टम अलर्ट का एकीकृत इनबॉक्स"
            : "Unified inbox for editorial, magazine, moderation, and system alerts"
        }
        actions={
          unreadCount > 0 ? (
            <AdminButton variant="secondary" size="sm" onClick={handleMarkAll}>
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t("shell.markAllRead")}
            </AdminButton>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminTabs<"all" | "unread">
          active={filterTab}
          onChange={setFilterTab}
          className="flex-1"
          tabs={[
            { id: "all", label: t("common.all"), count: items.length },
            { id: "unread", label: locale === "hi" ? "अपठित" : "Unread", count: unreadCount },
          ]}
        />
        <div className="flex items-center gap-1.5 pb-1">
          <AdminPopover triggerLabel={t("common.filter")} icon={Filter} activeCount={category !== "all" ? 1 : 0}>
            {(close) => (
              <div className="space-y-3">
                <AdminSelect value={category} onChange={(e) => setCategory(e.target.value)} className="w-full">
                  <option value="all">{t("common.all")}</option>
                  <option value="articles">{t("nav.articles")}</option>
                  <option value="magazine">{t("nav.magazineStudio")}</option>
                  <option value="community">{t("nav.chaupal")}</option>
                  <option value="contact">{t("nav.contactMessages")}</option>
                  <option value="users">{t("nav.usersAccess")}</option>
                  <option value="system">System</option>
                </AdminSelect>
                <div className="flex justify-end">
                  <AdminButton size="sm" variant="secondary" onClick={close}>
                    {locale === "hi" ? "लागू करें" : "Done"}
                  </AdminButton>
                </div>
              </div>
            )}
          </AdminPopover>
          <AdminMenu
            label={t("common.actions")}
            items={[
              { label: t("common.refresh"), icon: RefreshCw, onSelect: reload, disabled: loading },
              {
                label: locale === "hi" ? "पढ़ी सूचनाएँ साफ करें" : "Clear read",
                icon: Trash2,
                danger: true,
                dividerBefore: true,
                onSelect: () => setClearConfirmOpen(true),
              },
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <AdminEmptyState title={t("shell.noUnreadNotifications")} />
      ) : (
        <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex items-start justify-between gap-3 py-3.5 px-2 transition-colors hover:bg-[var(--admin-surface-subtle)]/50",
                !n.is_read && "bg-[var(--admin-accent-soft)]/30"
              )}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[var(--admin-accent)] shrink-0" />}
                  <p className={cn("text-[13px] text-[var(--admin-text)] truncate", !n.is_read && "font-semibold")}>
                    {n.title}
                  </p>
                </div>
                <p className="text-xs text-[var(--admin-text-muted)] line-clamp-2">{n.description}</p>
                <div className="flex items-center gap-3 pt-1 text-[11px] text-[var(--admin-text-muted)]">
                  <span className="tabular-nums">{formatAdminDateTime(n.created_at, locale)}</span>
                  {n.action_url && (
                    <Link
                      href={n.action_url}
                      onClick={() => !n.is_read && handleMarkRead(n.id)}
                      className="text-[var(--admin-accent)] hover:underline"
                    >
                      {locale === "hi" ? "खोलें →" : "Open →"}
                    </Link>
                  )}
                </div>
              </div>

              <AdminMenu
                label={t("common.actions")}
                items={[
                  ...(!n.is_read
                    ? [
                        {
                          label: locale === "hi" ? "पढ़ा चिह्नित करें" : "Mark read",
                          icon: CheckCheck,
                          onSelect: () => handleMarkRead(n.id),
                        },
                      ]
                    : []),
                  {
                    label: t("common.delete"),
                    icon: Trash2,
                    danger: true,
                    onSelect: () => handleDelete(n.id),
                  },
                ]}
              />
            </div>
          ))}
        </div>
      )}

      <AdminConfirmDialog
        open={clearConfirmOpen}
        title={locale === "hi" ? "पढ़ी सूचनाएँ हटाएँ?" : "Clear read notifications?"}
        description={
          locale === "hi"
            ? "सभी पढ़ी जा चुकी सूचनाएँ सूची से हट जाएँगी।"
            : "All read notifications will be cleared from your inbox."
        }
        danger
        onConfirm={handleClearRead}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
}
