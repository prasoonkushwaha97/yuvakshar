"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Mail, Shield } from "lucide-react";
import type { AdminUserRecord } from "@/lib/actions/userManagementActions";
import { getAuditLogsForUser } from "@/lib/actions/auditActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { AdminBadge, AdminSlideOver } from "@/components/admin/ui/primitives";
import { formatAdminDate } from "@/lib/admin/i18n";
import Avatar from "@/components/shared/Avatar";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AdminUserRecord | null;
}

export function UserDetailDrawer({ open, onOpenChange, user }: Props) {
  const { locale } = useAdmin();
  const [logs, setLogs] = useState<Array<{ id: string; action: string; performed_at: string; notes?: string | null; roles?: Array<{ name?: string }> | { name?: string } | null }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && user?.id) {
      setLoading(true);
      getAuditLogsForUser(user.id)
        .then((res) => setLogs((res || []) as typeof logs))
        .catch(() => setLogs([]))
        .finally(() => setLoading(false));
    }
  }, [open, user?.id]);

  return (
    <AdminSlideOver
      open={open && Boolean(user)}
      title={user?.name || ""}
      description={user ? `@${user.username}` : undefined}
      onClose={() => onOpenChange(false)}
    >
      {user && (
        <div className="space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="h-14 w-14 overflow-hidden rounded-full border border-[var(--admin-border)] shrink-0">
              <Avatar url={user.avatar_url} alt={user.name} name={user.name} className="h-full w-full" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="truncate font-serif text-lg font-semibold text-[var(--admin-text)]">{user.name}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {user.roles.length > 0 ? (
                  user.roles.map((r) => <AdminBadge key={r.id} status={r.name} dot label={r.name} />)
                ) : (
                  <AdminBadge status="Member" dot label={locale === "hi" ? "सदस्य" : "Member"} />
                )}
                <AdminBadge status={user.status === "suspended" ? "suspended" : "active"} />
              </div>
            </div>
          </div>

          <dl className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)] text-xs">
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="inline-flex items-center gap-1.5 text-[var(--admin-text-muted)]">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {locale === "hi" ? "ईमेल" : "Email"}
              </dt>
              <dd className="truncate font-medium text-[var(--admin-text)]">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="inline-flex items-center gap-1.5 text-[var(--admin-text-muted)]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {locale === "hi" ? "शामिल तिथि" : "Joined"}
              </dt>
              <dd className="tabular-nums text-[var(--admin-text)]">{formatAdminDate(user.created_at, locale)}</dd>
            </div>
          </dl>

          <section className="space-y-2.5">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--admin-text)]">
              <Shield className="h-3.5 w-3.5 text-[var(--admin-accent)]" aria-hidden="true" />
              {locale === "hi" ? "भूमिका परिवर्तन इतिहास" : "Role history"}
            </h3>
            {loading ? (
              <p className="text-xs text-[var(--admin-text-muted)]">…</p>
            ) : logs.length === 0 ? (
              <p className="text-xs text-[var(--admin-text-muted)]">
                {locale === "hi" ? "कोई भूमिका परिवर्तन दर्ज नहीं।" : "No role changes recorded."}
              </p>
            ) : (
              <div className="divide-y divide-[var(--admin-border)] border-t border-[var(--admin-border)]">
                {logs.map((log) => {
                  const roleName = Array.isArray(log.roles) ? log.roles[0]?.name : log.roles?.name;
                  return (
                    <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--admin-text)] capitalize">
                          {log.action} · {roleName || "—"}
                        </span>
                        <span className="tabular-nums text-[var(--admin-text-muted)]">
                          {formatAdminDate(log.performed_at, locale)}
                        </span>
                      </div>
                      {log.notes && <p className="text-[var(--admin-text-muted)]">{log.notes}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </AdminSlideOver>
  );
}
