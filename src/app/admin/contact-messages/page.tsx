"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Mail,
  MailOpen,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  addContactInternalNote,
  deleteContactMessage,
  getContactMessages,
  getContactStats,
  updateContactMessageStatus,
  type ContactInternalNoteEntry,
  type ContactMessageRecord,
  type ContactMessageStats,
} from "@/lib/actions/contactActions";
import {
  CONTACT_CATEGORIES,
  formatContactReference,
} from "@/lib/contact/categories";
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

type MsgStatusTab = "ALL" | "New" | "Open" | "In Progress" | "Resolved" | "Archived";

export default function AdminContactMessagesPage() {
  const { t, locale, refreshBadges } = useAdmin();
  const isHi = locale === "hi";
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [stats, setStats] = useState<ContactMessageStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [statusFilter, setStatusFilter] = useState<MsgStatusTab>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ContactMessageRecord | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const loadStats = useCallback(async () => {
    const res = await getContactStats();
    if (res.success) setStats(res.stats);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getContactMessages({
      status: statusFilter,
      category: categoryFilter,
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
  }, [statusFilter, categoryFilter, debouncedSearch, page]);

  useEffect(() => {
    load();
    loadStats();
  }, [load, loadStats]);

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
      await Promise.all([refreshBadges(), loadStats()]);
      toast.success(t("common.saved"));
    } finally {
      setBusy(false);
    }
  };

  const handleAddInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteDraft.trim()) return;
    setBusy(true);
    try {
      const res = await addContactInternalNote(selected.id, noteDraft);
      if (!res.success || !res.data) {
        toast.error(res.error || "Failed to save internal note");
        return;
      }
      setMessages((curr) => curr.map((m) => (m.id === selected.id ? res.data! : m)));
      setNoteDraft("");
      toast.success(isHi ? "आंतरिक नोट सहेजा गया।" : "Internal note saved.");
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
      await Promise.all([load(), loadStats(), refreshBadges()]);
      toast.success(isHi ? "संदेश हटाया गया।" : "Message deleted.");
    } finally {
      setBusy(false);
    }
  };

  const selected = messages.find((m) => m.id === selectedId) || null;
  const internalNotes = Array.isArray(selected?.replies)
    ? (selected!.replies as ContactInternalNoteEntry[]).filter((r) => r && typeof r.body === "string")
    : [];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={isHi ? "संवाद केंद्र" : "Communication Centre"}
        subtitle={
          isHi
            ? "पाठकों, सहयोगियों और शिकायतों के संदेशों का सुरक्षित प्रबंधन"
            : "Authorized inbox for reader, editorial and partner communications"
        }
        actions={
          <AdminButton
            variant="ghost"
            size="sm"
            onClick={() => {
              load();
              loadStats();
            }}
            disabled={loading}
            aria-label={t("common.refresh")}
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
          </AdminButton>
        }
      />

      {/* Real DB-backed KPI strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">
              {isHi ? "नए संदेश" : "New"}
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--admin-accent)]">
              {stats.newCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">
              {isHi ? "प्रगति में" : "In Progress"}
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--admin-text)]">
              {stats.inProgressCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">
              {isHi ? "निस्तारित" : "Resolved"}
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--admin-text)]">
              {stats.resolvedCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">
              {isHi ? "कुल संदेश" : "Total"}
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--admin-text)]">
              {stats.total}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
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
            { id: "New", label: isHi ? "नए" : "New" },
            { id: "Open", label: isHi ? "खुले" : "Open" },
            { id: "In Progress", label: isHi ? "प्रगति में" : "In Progress" },
            { id: "Resolved", label: isHi ? "हल" : "Resolved" },
            { id: "Archived", label: isHi ? "संग्रहीत" : "Archived" },
          ]}
        />
        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setSelectedId(null);
              setPage(1);
            }}
            aria-label={isHi ? "श्रेणी फ़िल्टर" : "Category filter"}
            className="h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-xs text-[var(--admin-text)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]"
          >
            <option value="ALL">{isHi ? "सभी श्रेणियाँ" : "All categories"}</option>
            {CONTACT_CATEGORIES.filter((c) => !c.redirectTo).map((c) => (
              <option key={c.id} value={c.dbLabel}>
                {isHi ? c.labelHi : c.labelEn}
              </option>
            ))}
          </select>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <AdminInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isHi ? "संदेश खोजें..." : "Search inbox..."}
              className="pl-9"
            />
          </div>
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
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden min-h-[460px]">
            {/* Message List */}
            <div
              className={cn(
                "lg:col-span-5 lg:border-r border-[var(--admin-border)] divide-y divide-[var(--admin-border)] max-h-[68vh] overflow-y-auto",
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
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--admin-text-muted)]">
                      <span className="truncate">{msg.category || "—"}</span>
                      <span className="font-mono shrink-0">{formatContactReference(msg.id, msg.created_at)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Message Detail Pane */}
            <div className={cn("lg:col-span-7 flex flex-col", selected ? "block" : "hidden lg:flex lg:items-center lg:justify-center")}>
              {!selected ? (
                <p className="p-8 text-xs text-[var(--admin-text-muted)]">
                  {isHi ? "पढ़ने के लिए एक संदेश चुनें।" : "Select a message to read and manage."}
                </p>
              ) : (
                <div className="flex h-full flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-border)] px-5 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)] lg:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("common.previous")}
                    </button>
                    <div className="flex items-center gap-2">
                      <AdminStatusText status={selected.status} />
                      <span className="font-mono text-[11px] text-[var(--admin-text-muted)]">
                        {formatContactReference(selected.id, selected.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => handleStatusChange(selected.id, "Resolved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {isHi ? "हल हुआ" : "Resolve"}
                      </AdminButton>
                      <AdminMenu
                        label={t("common.actions")}
                        items={[
                          {
                            label: isHi ? "प्रगति में चिह्नित करें" : "Mark in progress",
                            icon: Clock,
                            disabled: busy,
                            onSelect: () => handleStatusChange(selected.id, "In Progress"),
                          },
                          {
                            label: isHi ? "खुला चिह्नित करें" : "Mark open",
                            icon: MailOpen,
                            disabled: busy,
                            onSelect: () => handleStatusChange(selected.id, "Open"),
                          },
                          {
                            label: isHi ? "संग्रह करें" : "Archive",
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

                  <div className="flex-1 p-5 space-y-5 overflow-y-auto">
                    <div>
                      <h2 className="font-serif text-lg font-semibold text-[var(--admin-text)]">
                        {selected.subject || selected.name}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--admin-text-muted)]">
                        <span className="font-medium text-[var(--admin-text)]">{selected.name}</span>
                        <a
                          href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject || "Yuvakshar"} (${formatContactReference(selected.id, selected.created_at)})`)}`}
                          className="text-[var(--admin-accent)] hover:underline"
                        >
                          {selected.email}
                        </a>
                        {selected.mobile && (
                          <a href={`tel:${selected.mobile}`} className="hover:underline">
                            {selected.mobile}
                          </a>
                        )}
                        <span className="tabular-nums">{formatAdminDateTime(selected.created_at, locale)}</span>
                      </div>
                    </div>

                    <div className="border-t border-[var(--admin-border)] pt-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--admin-text)]">
                      {selected.content}
                    </div>

                    {/* Honest Manual Email Reply Action */}
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject || "Yuvakshar"} (${formatContactReference(selected.id, selected.created_at)})`)}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)]"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isHi ? "ईमेल ऐप से उत्तर दें" : "Reply via email client"}</span>
                      </a>
                    </div>

                    {/* Internal Notes (strictly admin-only, never sent publicly) */}
                    <div className="border-t border-[var(--admin-border)] pt-4 space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
                        {isHi ? "आंतरिक नोट्स (केवल प्रबंधन)" : "Internal notes (admin only)"}
                      </h3>
                      {internalNotes.length > 0 && (
                        <ul className="space-y-2">
                          {internalNotes.map((n, idx) => (
                            <li
                              key={idx}
                              className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/60 p-3 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--admin-text-muted)]">
                                <span className="font-semibold text-[var(--admin-text)]">{n.author_name || "Admin"}</span>
                                <span className="tabular-nums">{formatAdminDateTime(n.created_at, locale)}</span>
                              </div>
                              <p className="whitespace-pre-wrap text-[var(--admin-text)]">{n.body}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                      <form onSubmit={handleAddInternalNote} className="space-y-2">
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder={isHi ? "आंतरिक टिप्पणी लिखें..." : "Add an internal note..."}
                          className="w-full rounded-lg border border-[var(--admin-border)] bg-transparent p-2.5 text-xs text-[var(--admin-text)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]"
                        />
                        <AdminButton type="submit" size="sm" variant="secondary" disabled={busy || !noteDraft.trim()}>
                          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                          {isHi ? "नोट सहेजें" : "Save note"}
                        </AdminButton>
                      </form>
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
          isHi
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
