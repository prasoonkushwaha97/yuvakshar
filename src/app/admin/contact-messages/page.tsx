"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Mail,
  MailOpen,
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
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminMenu,
  AdminPageHeader,
  AdminPagination,
  AdminStatusText,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type MsgStatusTab = "ALL" | "New" | "Open" | "Resolved" | "Archived";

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const handleStatusChange = async (
    id: string,
    nextStatus: "New" | "Open" | "In Progress" | "Resolved" | "Archived"
  ) => {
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
      if (selectedId === confirmDelete.id) setSelectedId(null);
      setConfirmDelete(null);
      await Promise.all([load(), refreshBadges()]);
      toast.success(locale === "hi" ? "संदेश हटाया गया।" : "Message deleted.");
    } finally {
      setBusy(false);
    }
  };

  const selected = messages.find((m) => m.id === selectedId) || null;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.contactMessages")}
        subtitle={
          locale === "hi"
            ? "पाठकों और सहयोगियों के संदेशों का सुरक्षित इनबॉक्स"
            : "Authorized inbox for reader and partner inquiries"
        }
        actions={
          <AdminButton variant="ghost" size="sm" onClick={load} disabled={loading} aria-label={t("common.refresh")}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
          </AdminButton>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <AdminTabs<MsgStatusTab>
          active={statusFilter}
          onChange={(next) => {
            setStatusFilter(next);
            setSelectedId(null);
            setPage(1);
          }}
          className="flex-1"
          tabs={[
            { id: "ALL", label: t("common.all") },
            { id: "New", label: locale === "hi" ? "नए" : "New" },
            { id: "Open", label: locale === "hi" ? "पढ़े" : "Open" },
            { id: "Resolved", label: locale === "hi" ? "हल" : "Resolved" },
            { id: "Archived", label: locale === "hi" ? "संग्रहीत" : "Archived" },
          ]}
        />
        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "hi" ? "संदेश खोजें..." : "Search inbox..."}
            className="pl-9"
          />
        </div>
      </div>

      {error ? (
        <AdminErrorState message={error} onRetry={load} />
      ) : loading ? (
        <AdminLoadingSkeleton rows={6} />
      ) : messages.length === 0 ? (
        <AdminEmptyState icon={Mail} title={t("common.emptyDefault")} />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden min-h-[440px]">
            {/* Message List */}
            <div
              className={cn(
                "lg:col-span-5 lg:border-r border-[var(--admin-border)] divide-y divide-[var(--admin-border)] max-h-[65vh] overflow-y-auto",
                selected ? "hidden lg:block" : "block"
              )}
            >
              {messages.map((msg) => {
                const isNew = String(msg.status).toUpperCase() === "NEW";
                const isSelected = msg.id === selectedId;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(msg.id);
                      if (isNew) handleStatusChange(msg.id, "Open");
                    }}
                    className={cn(
                      "w-full text-left px-4 py-3.5 transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[var(--admin-accent-soft)]"
                        : isNew
                          ? "bg-[var(--admin-accent-soft)]/30 hover:bg-[var(--admin-accent-soft)]/60"
                          : "hover:bg-[var(--admin-surface-subtle)]/60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[13px] text-[var(--admin-text)] flex items-center gap-1.5", isNew && "font-semibold")}>
                        {isNew && <span className="h-1.5 w-1.5 rounded-full bg-[var(--admin-accent)] shrink-0" />}
                        {msg.name}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminDate(msg.created_at, locale)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-[var(--admin-text)]/85">{msg.subject || "—"}</p>
                    <p className="mt-0.5 truncate text-xs text-[var(--admin-text-muted)]">{msg.content}</p>
                  </button>
                );
              })}
            </div>

            {/* Selected Message Detail Pane */}
            <div className={cn("lg:col-span-7 flex flex-col", selected ? "block" : "hidden lg:flex lg:items-center lg:justify-center")}>
              {!selected ? (
                <p className="p-8 text-xs text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "पढ़ने के लिए एक संदेश चुनें।" : "Select a message to read and manage."}
                </p>
              ) : (
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--admin-border)] px-5 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)] lg:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("common.previous")}
                    </button>
                    <AdminStatusText status={selected.status} />
                    <div className="flex items-center gap-1">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => handleStatusChange(selected.id, "Resolved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {locale === "hi" ? "हल हुआ" : "Resolve"}
                      </AdminButton>
                      <AdminMenu
                        label={t("common.actions")}
                        items={[
                          {
                            label: locale === "hi" ? "खुला चिह्नित करें" : "Mark open",
                            icon: MailOpen,
                            disabled: busy,
                            onSelect: () => handleStatusChange(selected.id, "Open"),
                          },
                          {
                            label: locale === "hi" ? "संग्रह करें" : "Archive",
                            icon: Archive,
                            disabled: busy,
                            onSelect: () => handleStatusChange(selected.id, "Archived"),
                          },
                          {
                            label: t("common.delete"),
                            icon: Trash2,
                            danger: true,
                            dividerBefore: true,
                            onSelect: () => setConfirmDelete(selected),
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                    <div>
                      <h2 className="font-serif text-lg font-semibold text-[var(--admin-text)]">
                        {selected.subject || selected.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--admin-text-muted)]">
                        <span className="font-medium text-[var(--admin-text)]">{selected.name}</span>
                        <a href={`mailto:${selected.email}`} className="text-[var(--admin-accent)] hover:underline">
                          {selected.email}
                        </a>
                        {selected.mobile && (
                          <a href={`tel:${selected.mobile}`} className="hover:underline">{selected.mobile}</a>
                        )}
                        <span className="tabular-nums">{formatAdminDateTime(selected.created_at, locale)}</span>
                      </div>
                    </div>

                    <div className="border-t border-[var(--admin-border)] pt-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--admin-text)]">
                      {selected.content}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(confirmDelete)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? "क्या आप इस संपर्क संदेश को स्थायी रूप से हटाना चाहते हैं?"
            : "Permanently delete this contact message?"
        }
        confirmLabel={t("common.delete")}
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
