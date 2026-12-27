"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Eye,
  Mail,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  deleteContactMessage,
  getContactMessages,
  updateContactMessageStatus,
  type ContactMessageRecord,
} from "@/lib/actions/contactActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminCard,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminStatusText,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type MsgStatusTab = "ALL" | "New" | "Open" | "In Progress" | "Resolved" | "Archived";

export default function AdminContactMessagesPage() {
  const { t, locale, refreshBadges } = useAdmin();
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [statusFilter, setStatusFilter] = useState<MsgStatusTab>("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactMessageRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ContactMessageRecord | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getContactMessages({
      status: statusFilter,
      search: debouncedSearch,
      page,
      pageSize,
    });
    if (!res.success) {
      setError(res.error || "Failed to load contact messages");
      setMessages([]);
      setTotal(0);
    } else {
      setMessages(res.data);
      setTotal(res.total);
    }
    setLoading(false);
  }, [statusFilter, debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (id: string, nextStatus: "New" | "Open" | "In Progress" | "Resolved" | "Archived") => {
    setBusy(true);
    const prev = messages;
    setMessages((curr) => curr.map((m) => (m.id === id ? { ...m, status: nextStatus } : m)));
    try {
      const res = await updateContactMessageStatus(id, nextStatus);
      if (!res.success || !res.data) {
        setMessages(prev);
        toast.error(res.error || "Update failed");
        return;
      }
      setMessages((curr) => curr.map((m) => (m.id === id ? res.data! : m)));
      if (selected?.id === id) setSelected(res.data);
      await refreshBadges();
      toast.success(t("common.saved"));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      const res = await deleteContactMessage(confirmDelete.id);
      if (!res.success) {
        toast.error(res.error || "Delete failed");
        return;
      }
      if (selected?.id === confirmDelete.id) setSelected(null);
      setConfirmDelete(null);
      await Promise.all([load(), refreshBadges()]);
      toast.success(locale === "hi" ? "संदेश हटाया गया।" : "Message deleted.");
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: MsgStatusTab; label: string }> = [
    { id: "ALL", label: t("common.all") },
    { id: "New", label: locale === "hi" ? "नए" : "New" },
    { id: "Open", label: locale === "hi" ? "खुले / पढ़े" : "Open" },
    { id: "In Progress", label: locale === "hi" ? "प्रगति में" : "In Progress" },
    { id: "Resolved", label: locale === "hi" ? "हल" : "Resolved" },
    { id: "Archived", label: locale === "hi" ? "संग्रहीत" : "Archived" },
  ];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.contactMessages")}
        subtitle={
          locale === "hi"
            ? "पाठकों और उपयोगकर्ताओं द्वारा भेजे गए सामान्य संपर्क संदेशों का सुरक्षित इनबॉक्स।"
            : "Authorized inbox for reader inquiries and editorial contact submissions."
        }
        actions={
          <AdminButton variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
            {t("common.refresh")}
          </AdminButton>
        }
      />

      <AdminTabs<MsgStatusTab>
        active={statusFilter}
        onChange={(next) => {
          setStatusFilter(next);
          setPage(1);
        }}
        tabs={tabs}
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
        <AdminInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={locale === "hi" ? "नाम, ईमेल या विषय से खोजें..." : "Search name, email, or subject..."}
          className="pl-9"
        />
      </div>

      {error ? (
        <AdminErrorState message={error} onRetry={load} />
      ) : loading ? (
        <AdminLoadingSkeleton rows={6} />
      ) : messages.length === 0 ? (
        <AdminEmptyState icon={Mail} title={t("common.emptyDefault")} />
      ) : (
        <AdminCard padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                <tr>
                  <th className="px-4 py-3">{t("common.status")}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "प्रेषक" : "Sender"}</th>
                  <th className="px-4 py-3">{t("common.category")}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "विषय / संदेश" : "Subject / Preview"}</th>
                  <th className="px-4 py-3">{t("common.date")}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {messages.map((msg) => {
                  const isNew = String(msg.status).toUpperCase() === "NEW";
                  return (
                    <tr
                      key={msg.id}
                      className={cn(
                        "hover:bg-[var(--admin-surface-subtle)]/60 transition-colors",
                        isNew && "bg-[var(--admin-accent-soft)]/30"
                      )}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <AdminStatusText status={msg.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-[var(--admin-text)]">{msg.name}</div>
                        <div className="text-[11px] font-mono text-[var(--admin-text-muted)]">{msg.email}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-[var(--admin-text-muted)]">
                        {msg.category || "—"}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-xs font-medium text-[var(--admin-text)] truncate">{msg.subject || "—"}</div>
                        <div className="text-[11px] text-[var(--admin-text-muted)] truncate">{msg.content}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminDateTime(msg.created_at, locale)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelected(msg);
                              if (isNew) handleStatusChange(msg.id, "Open");
                            }}
                            title={t("common.preview")}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(msg)}
                            title={t("common.delete")}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3">
            <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        </AdminCard>
      )}

      <AdminModal
        open={Boolean(selected)}
        title={selected?.subject || selected?.name || ""}
        description={selected ? `${selected.name} · ${selected.email} · ${formatAdminDateTime(selected.created_at, locale)}` : undefined}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[var(--admin-text-muted)]">{locale === "hi" ? "ईमेल" : "Email"}: </span>
                <a href={`mailto:${selected.email}`} className="font-medium text-[var(--admin-accent)] hover:underline">
                  {selected.email}
                </a>
              </div>
              {selected.mobile && (
                <div>
                  <span className="text-[var(--admin-text-muted)]">{locale === "hi" ? "मोबाइल" : "Mobile"}: </span>
                  <a href={`tel:${selected.mobile}`} className="font-medium text-[var(--admin-text)]">
                    {selected.mobile}
                  </a>
                </div>
              )}
              <div>
                <span className="text-[var(--admin-text-muted)]">{t("common.category")}: </span>
                <span className="font-medium text-[var(--admin-text)]">{selected.category || "—"}</span>
              </div>
              <div>
                <span className="text-[var(--admin-text-muted)]">{t("common.status")}: </span>
                <AdminStatusText status={selected.status} />
              </div>
            </div>
            <div className="whitespace-pre-wrap rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 text-sm leading-relaxed text-[var(--admin-text)]">
              {selected.content}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--admin-border)] pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <AdminButton size="sm" variant="secondary" disabled={busy} onClick={() => handleStatusChange(selected.id, "Open")}>
                  {locale === "hi" ? "खुला चिह्नित करें" : "Mark Open"}
                </AdminButton>
                <AdminButton size="sm" variant="secondary" disabled={busy} onClick={() => handleStatusChange(selected.id, "Resolved")}>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {locale === "hi" ? "हल हुआ" : "Resolve"}
                </AdminButton>
                <AdminButton size="sm" variant="secondary" disabled={busy} onClick={() => handleStatusChange(selected.id, "Archived")}>
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  {locale === "hi" ? "संग्रह करें" : "Archive"}
                </AdminButton>
              </div>
              <AdminButton size="sm" variant="danger" disabled={busy} onClick={() => setConfirmDelete(selected)}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("common.delete")}
              </AdminButton>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmDelete)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? "क्या आप इस संपर्क संदेश को स्थायी रूप से हटाना चाहते हैं?"
            : "Permanently delete this contact message?"
        }
        danger
        busy={busy}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
