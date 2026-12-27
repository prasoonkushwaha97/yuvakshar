"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  History,
  LayoutGrid,
  LifeBuoy,
  Lock,
  Mail,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Send,
  Unlock,
} from "lucide-react";
import {
  createDiscussionRoom,
  getAdminChaupalDashboard,
  resolveChaupalReport,
  respondToSupportRequest,
} from "@/lib/actions/chaupalSupportActions";
import {
  getChaupalModerationOverview,
  toggleChaupalPostModeration,
  type ChaupalModerationOverview,
} from "@/lib/actions/chaupalModerationActions";
import { broadcastPlatformAnnouncement } from "@/lib/actions/userNotificationActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminBadge,
  AdminButton,
  AdminDisclosure,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminTabs,
  AdminTextarea,
} from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminDateTime } from "@/lib/admin/i18n";
import { supabase } from "@/lib/supabaseClient";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type ModTab = "reports" | "posts" | "support" | "rooms" | "history" | "announcements";

interface SupportRow {
  id: string;
  category: string;
  name: string;
  subject: string;
  content: string;
  status: string;
  created_at: string;
}

interface RoomRow {
  id: string;
  title: string;
  description: string | null;
}

export default function AdminChaupalDashboard() {
  const { t, locale, refreshBadges } = useAdmin();
  const [tab, setTab] = useState<ModTab>("reports");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<ChaupalModerationOverview | null>(null);
  const [supportItems, setSupportItems] = useState<SupportRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);

  // Split-pane selection (progressive disclosure: controls reveal only when item selected)
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedSupportId, setSelectedSupportId] = useState<string | null>(null);

  // Decision & reply dialogs
  const [reportDecision, setReportDecision] = useState<{
    reportId: string;
    decision: "dismiss" | "hide_post" | "restore_post";
  } | null>(null);
  const [decisionNotes, setDecisionNotes] = useState("");
  const [supportReply, setSupportReply] = useState<{
    id: string;
    status: "In Progress" | "Resolved" | "Archived";
    subject: string;
  } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);

  // Room creation
  const [roomTitle, setRoomTitle] = useState("");
  const [roomDesc, setRoomDesc] = useState("");

  // Announcement broadcast
  const [annTitle, setAnnTitle] = useState("");
  const [annMsg, setAnnMsg] = useState("");
  const [annAudience, setAnnAudience] = useState<"all" | "editorial" | "admins">("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [modData, dashData] = await Promise.all([
        getChaupalModerationOverview(),
        getAdminChaupalDashboard(),
      ]);
      setOverview(modData);
      setSupportItems(dashData.supportItems);
      setRooms(dashData.rooms);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load moderation center");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const channel = supabase
      .channel("admin-chaupal-mod")
      .on("postgres_changes", { event: "*", schema: "public", table: "chaupal_posts" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "moderation_reports" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const submitReportDecision = async () => {
    if (!reportDecision) return;
    setBusy(true);
    try {
      await resolveChaupalReport({
        reportId: reportDecision.reportId,
        decision: reportDecision.decision,
        notes: decisionNotes.trim(),
      });
      toast.success(t("common.saved"));
      setReportDecision(null);
      setDecisionNotes("");
      await Promise.all([load(), refreshBadges()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePost = async (
    postId: string,
    field: "is_hidden" | "is_pinned" | "is_locked",
    value: boolean
  ) => {
    setBusy(true);
    try {
      const res = await toggleChaupalPostModeration(postId, field, value, `${field}=${value}`);
      if (!res.success) {
        toast.error(res.error || "Update failed");
        return;
      }
      toast.success(t("common.saved"));
      await load();
    } finally {
      setBusy(false);
    }
  };

  const submitSupportReply = async () => {
    if (!supportReply) return;
    setBusy(true);
    try {
      await respondToSupportRequest({
        id: supportReply.id,
        replyMessage: replyText.trim(),
        status: supportReply.status,
      });
      toast.success(t("common.saved"));
      setSupportReply(null);
      setReplyText("");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to respond");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTitle.trim()) return;
    setBusy(true);
    try {
      await createDiscussionRoom({ title: roomTitle.trim(), description: roomDesc.trim() });
      toast.success(locale === "hi" ? "नया चर्चा कक्ष बनाया गया।" : "Discussion room created.");
      setRoomTitle("");
      setRoomDesc("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMsg.trim()) return;
    setBusy(true);
    try {
      const res = await broadcastPlatformAnnouncement({
        title: annTitle.trim(),
        message: annMsg.trim(),
        audience: annAudience,
      });
      if (res.success) {
        toast.success(
          locale === "hi"
            ? `घोषणा ${res.sent ?? 0} सदस्यों को भेजी गई।`
            : `Announcement sent to ${res.sent ?? 0} members.`
        );
        setAnnTitle("");
        setAnnMsg("");
      } else {
        toast.error(res.error || "Broadcast failed");
      }
    } finally {
      setBusy(false);
    }
  };

  const reports = overview?.reports || [];
  const pendingReportsCount = reports.filter((r) => r.status === "pending").length;
  const selectedReport = reports.find((r) => r.id === selectedReportId) || null;
  const selectedSupport = supportItems.find((s) => s.id === selectedSupportId) || null;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.chaupal")}
        subtitle={
          locale === "hi"
            ? "रिपोर्ट कतार, सामग्री मॉडरेशन, अपील और समुदाय कक्ष"
            : "Moderation queue, community appeals, rooms, and decision history"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/admin/contact-messages">
              <AdminButton variant="secondary" size="sm">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {t("nav.contactMessages")}
              </AdminButton>
            </Link>
            <AdminButton variant="ghost" size="sm" onClick={load} disabled={loading} aria-label={t("common.refresh")}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
            </AdminButton>
          </div>
        }
      />

      <AdminTabs<ModTab>
        active={tab}
        onChange={(next) => {
          setTab(next);
          setSelectedReportId(null);
          setSelectedSupportId(null);
        }}
        tabs={[
          { id: "reports", label: t("nav.reports"), count: pendingReportsCount, icon: Flag },
          { id: "posts", label: t("nav.posts"), count: overview?.posts.length ?? 0, icon: MessageSquare },
          { id: "support", label: t("nav.appeals"), count: supportItems.length, icon: LifeBuoy },
          { id: "rooms", label: t("nav.groups"), count: rooms.length + (overview?.groups.length ?? 0), icon: LayoutGrid },
          { id: "history", label: t("nav.history"), icon: History },
          { id: "announcements", label: t("nav.broadcast"), icon: Megaphone },
        ]}
      />

      {error ? (
        <AdminErrorState message={error} onRetry={load} />
      ) : loading ? (
        <AdminLoadingSkeleton rows={5} />
      ) : tab === "reports" ? (
        reports.length === 0 ? (
          <AdminEmptyState
            icon={Flag}
            title={locale === "hi" ? "कोई मॉडरेशन रिपोर्ट नहीं है" : "Moderation queue is clear"}
            description={
              locale === "hi"
                ? "नई रिपोर्ट आने पर यहाँ स्वतः दिखाई देंगी।"
                : "Flagged community content appears here automatically in real time."
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden min-h-[420px]">
            {/* Queue List */}
            <div
              className={cn(
                "lg:col-span-5 lg:border-r border-[var(--admin-border)] divide-y divide-[var(--admin-border)] max-h-[65vh] overflow-y-auto",
                selectedReport ? "hidden lg:block" : "block"
              )}
            >
              {reports.map((r) => {
                const isSelected = r.id === selectedReportId;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedReportId(r.id)}
                    className={cn(
                      "w-full text-left px-4 py-3.5 transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[var(--admin-accent-soft)]"
                        : "hover:bg-[var(--admin-surface-subtle)]/60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--admin-text)] truncate">
                        {r.content_type}
                      </span>
                      <AdminBadge status={r.status} dot />
                    </div>
                    <p className="mt-1 text-[13px] text-[var(--admin-text)] line-clamp-2">{r.reason}</p>
                    <p className="mt-1 text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(r.created_at, locale)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Detail Pane (controls revealed only when selected) */}
            <div
              className={cn(
                "lg:col-span-7 flex flex-col",
                selectedReport ? "block" : "hidden lg:flex lg:items-center lg:justify-center"
              )}
            >
              {!selectedReport ? (
                <p className="p-8 text-center text-xs text-[var(--admin-text-muted)]">
                  {locale === "hi"
                    ? "विवरण और मॉडरेशन विकल्प देखने के लिए बाईं ओर से एक रिपोर्ट चुनें।"
                    : "Select a report from the queue to inspect its content and take action."}
                </p>
              ) : (
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--admin-border)] px-5 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedReportId(null)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] lg:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("common.previous")}
                    </button>
                    <span className="text-xs font-medium text-[var(--admin-text-muted)]">
                      {selectedReport.content_type} · {selectedReport.content_id.slice(0, 8)}
                    </span>
                    <AdminBadge status={selectedReport.status} dot />
                  </div>

                  <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[var(--admin-text-muted)]">
                        {locale === "hi" ? "रिपोर्ट कारण" : "Report reason"}
                      </p>
                      <p className="mt-1 text-sm font-medium text-[var(--admin-text)]">{selectedReport.reason}</p>
                    </div>

                    {selectedReport.preview && (
                      <div className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/60 p-4">
                        <p className="text-[11px] uppercase tracking-wider text-[var(--admin-text-muted)] mb-1.5">
                          {locale === "hi" ? "रिपोर्ट की गई सामग्री" : "Reported content"}
                        </p>
                        <p className="text-sm leading-relaxed text-[var(--admin-text)] whitespace-pre-wrap">
                          {selectedReport.preview}
                        </p>
                      </div>
                    )}

                    <p className="text-xs text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(selectedReport.created_at, locale)}
                    </p>
                  </div>

                  {/* Single Clean Decision Bar */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/40 px-5 py-3">
                    <AdminButton
                      size="sm"
                      variant="primary"
                      onClick={() => setReportDecision({ reportId: selectedReport.id, decision: "hide_post" })}
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      {locale === "hi" ? "सामग्री छुपाएँ" : "Hide content"}
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setReportDecision({ reportId: selectedReport.id, decision: "dismiss" })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {locale === "hi" ? "खारिज करें" : "Dismiss"}
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setReportDecision({ reportId: selectedReport.id, decision: "restore_post" })}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      {locale === "hi" ? "बहाल करें" : "Restore"}
                    </AdminButton>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      ) : tab === "posts" ? (
        (overview?.posts.length ?? 0) === 0 ? (
          <AdminEmptyState icon={MessageSquare} title={t("common.emptyDefault")} />
        ) : (
          <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
            {overview!.posts.map((p) => (
              <div key={p.id} className="flex items-start justify-between gap-4 py-3.5 px-2 hover:bg-[var(--admin-surface-subtle)]/50">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-[var(--admin-text)]">{p.author_name}</span>
                    {p.is_hidden && <AdminBadge status="Rejected" label={locale === "hi" ? "छुपी" : "Hidden"} />}
                    {p.is_pinned && <AdminBadge status="Approved" label={locale === "hi" ? "पिन" : "Pinned"} />}
                    {p.is_locked && <AdminBadge status="Submitted" label={locale === "hi" ? "लॉक" : "Locked"} />}
                    <span className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDate(p.created_at, locale)}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--admin-text)]/90 line-clamp-2">{p.content}</p>
                </div>

                <AdminMenu
                  label={t("common.actions")}
                  items={[
                    {
                      label: p.is_hidden ? (locale === "hi" ? "बहाल करें" : "Restore") : (locale === "hi" ? "छुपाएँ" : "Hide"),
                      icon: p.is_hidden ? Eye : EyeOff,
                      disabled: busy,
                      onSelect: () => handleTogglePost(p.id, "is_hidden", !p.is_hidden),
                    },
                    {
                      label: p.is_pinned ? (locale === "hi" ? "अनपिन करें" : "Unpin") : (locale === "hi" ? "पिन करें" : "Pin"),
                      icon: Pin,
                      disabled: busy,
                      onSelect: () => handleTogglePost(p.id, "is_pinned", !p.is_pinned),
                    },
                    {
                      label: p.is_locked ? (locale === "hi" ? "अनलॉक करें" : "Unlock") : (locale === "hi" ? "लॉक करें" : "Lock"),
                      icon: p.is_locked ? Unlock : Lock,
                      disabled: busy,
                      onSelect: () => handleTogglePost(p.id, "is_locked", !p.is_locked),
                    },
                  ]}
                />
              </div>
            ))}
          </div>
        )
      ) : tab === "support" ? (
        supportItems.length === 0 ? (
          <AdminEmptyState icon={LifeBuoy} title={t("common.emptyDefault")} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden min-h-[380px]">
            <div
              className={cn(
                "lg:col-span-5 lg:border-r border-[var(--admin-border)] divide-y divide-[var(--admin-border)] max-h-[60vh] overflow-y-auto",
                selectedSupport ? "hidden lg:block" : "block"
              )}
            >
              {supportItems.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSupportId(s.id)}
                  className={cn(
                    "w-full text-left px-4 py-3.5 transition-colors cursor-pointer",
                    s.id === selectedSupportId ? "bg-[var(--admin-accent-soft)]" : "hover:bg-[var(--admin-surface-subtle)]/60"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-medium text-[var(--admin-text)]">{s.subject}</span>
                    <AdminBadge status={s.status} dot />
                  </div>
                  <p className="mt-1 text-xs text-[var(--admin-text-muted)] truncate">{s.name}</p>
                </button>
              ))}
            </div>
            <div className={cn("lg:col-span-7 flex flex-col", selectedSupport ? "block" : "hidden lg:flex lg:items-center lg:justify-center")}>
              {!selectedSupport ? (
                <p className="p-8 text-xs text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "विवरण देखने के लिए एक अपील चुनें।" : "Select an appeal to review and respond."}
                </p>
              ) : (
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-5 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedSupportId(null)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)] lg:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("common.previous")}
                    </button>
                    <span className="text-xs text-[var(--admin-text-muted)]">{selectedSupport.category.replace("chaupal:", "")}</span>
                    <AdminBadge status={selectedSupport.status} dot />
                  </div>
                  <div className="flex-1 p-5 space-y-3 overflow-y-auto">
                    <h3 className="font-serif text-lg font-semibold text-[var(--admin-text)]">{selectedSupport.subject}</h3>
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      {selectedSupport.name} · {formatAdminDateTime(selectedSupport.created_at, locale)}
                    </p>
                    <p className="text-sm leading-relaxed text-[var(--admin-text)] whitespace-pre-wrap pt-2">
                      {selectedSupport.content}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-[var(--admin-border)] px-5 py-3 bg-[var(--admin-surface-subtle)]/40">
                    <AdminButton size="sm" variant="primary" onClick={() => setSupportReply({ id: selectedSupport.id, status: "Resolved", subject: selectedSupport.subject })}>
                      {locale === "hi" ? "उत्तर दें व हल करें" : "Reply & Resolve"}
                    </AdminButton>
                    <AdminButton size="sm" variant="secondary" onClick={() => setSupportReply({ id: selectedSupport.id, status: "In Progress", subject: selectedSupport.subject })}>
                      {locale === "hi" ? "प्रगति में" : "In Progress"}
                    </AdminButton>
                    <AdminButton size="sm" variant="ghost" onClick={() => setSupportReply({ id: selectedSupport.id, status: "Archived", subject: selectedSupport.subject })}>
                      {locale === "hi" ? "बंद करें" : "Archive"}
                    </AdminButton>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      ) : tab === "rooms" ? (
        <div className="space-y-6">
          <AdminDisclosure title={locale === "hi" ? "नया चर्चा कक्ष बनाएँ" : "Create discussion room"}>
            <form onSubmit={handleCreateRoom} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <AdminInput
                required
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                placeholder={locale === "hi" ? "कक्ष का शीर्षक" : "Room title"}
              />
              <AdminInput
                value={roomDesc}
                onChange={(e) => setRoomDesc(e.target.value)}
                placeholder={locale === "hi" ? "संक्षिप्त विवरण" : "Short description"}
              />
              <AdminButton type="submit" variant="primary" disabled={busy}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t("common.create")}
              </AdminButton>
            </form>
          </AdminDisclosure>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <section className="space-y-2">
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {locale === "hi" ? "चर्चा कक्ष" : "Discussion rooms"}
              </h2>
              <div className="divide-y divide-[var(--admin-border)] border-t border-[var(--admin-border)]">
                {rooms.map((rm) => (
                  <div key={rm.id} className="py-3">
                    <p className="text-sm font-medium text-[var(--admin-text)]">{rm.title}</p>
                    {rm.description && <p className="mt-0.5 text-xs text-[var(--admin-text-muted)]">{rm.description}</p>}
                  </div>
                ))}
              </div>
            </section>
            <section className="space-y-2">
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
                {locale === "hi" ? "समुदाय समूह" : "Community groups"}
              </h2>
              <div className="divide-y divide-[var(--admin-border)] border-t border-[var(--admin-border)]">
                {(overview?.groups || []).map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--admin-text)]">{g.name}</p>
                      <p className="truncate text-xs text-[var(--admin-text-muted)]">{g.description || "—"}</p>
                    </div>
                    <AdminBadge
                      status={g.is_private ? "Submitted" : "Published"}
                      label={g.is_private ? (locale === "hi" ? "निजी" : "Private") : (locale === "hi" ? "सार्वजनिक" : "Public")}
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : tab === "history" ? (
        (overview?.history.length ?? 0) === 0 ? (
          <AdminEmptyState icon={History} title={t("common.emptyDefault")} />
        ) : (
          <div className="overflow-x-auto border-t border-[var(--admin-border)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
                <tr>
                  <th className="py-2.5 pr-4">{t("common.date")}</th>
                  <th className="py-2.5 pr-4">{locale === "hi" ? "मॉडरेटर" : "Moderator"}</th>
                  <th className="py-2.5 pr-4">{locale === "hi" ? "कार्रवाई" : "Action"}</th>
                  <th className="py-2.5">{locale === "hi" ? "टिप्पणी" : "Notes"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {overview!.history.map((h) => (
                  <tr key={h.id}>
                    <td className="whitespace-nowrap py-3 pr-4 tabular-nums text-[var(--admin-text-muted)]">
                      {formatAdminDateTime(h.resolved_at, locale)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-medium text-[var(--admin-text)]">{h.moderator_name}</td>
                    <td className="whitespace-nowrap py-3 pr-4"><AdminBadge status="Draft" label={h.action_taken} /></td>
                    <td className="py-3 text-[var(--admin-text-muted)]">{h.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <form onSubmit={handleBroadcast} className="max-w-lg space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "प्राप्तकर्ता समूह" : "Audience"}
            </label>
            <AdminSelect
              value={annAudience}
              onChange={(e) => setAnnAudience(e.target.value as "all" | "editorial" | "admins")}
              className="w-full"
            >
              <option value="all">{locale === "hi" ? "सभी सदस्य" : "All Members"}</option>
              <option value="editorial">{locale === "hi" ? "संपादकीय टीम" : "Editorial Team"}</option>
              <option value="admins">{locale === "hi" ? "प्रशासक व संस्थापक" : "Admins & Founder"}</option>
            </AdminSelect>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "शीर्षक" : "Title"}
            </label>
            <AdminInput required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "संदेश" : "Message"}
            </label>
            <AdminTextarea required rows={4} value={annMsg} onChange={(e) => setAnnMsg(e.target.value)} />
          </div>
          <AdminButton type="submit" variant="primary" disabled={busy}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "प्रसारित करें" : "Send Broadcast"}
          </AdminButton>
        </form>
      )}

      <AdminModal
        open={Boolean(reportDecision)}
        title={locale === "hi" ? "मॉडरेशन निर्णय दर्ज करें" : "Record decision"}
        onClose={() => setReportDecision(null)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <AdminTextarea
            rows={3}
            value={decisionNotes}
            onChange={(e) => setDecisionNotes(e.target.value)}
            placeholder={locale === "hi" ? "कारण (वैकल्पिक)..." : "Reason (optional)..."}
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setReportDecision(null)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" onClick={submitReportDecision} disabled={busy}>{t("common.confirm")}</AdminButton>
          </div>
        </div>
      </AdminModal>

      <AdminModal
        open={Boolean(supportReply)}
        title={supportReply?.subject || ""}
        onClose={() => setSupportReply(null)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <AdminTextarea
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={locale === "hi" ? "उत्तर लिखें..." : "Write reply..."}
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setSupportReply(null)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" onClick={submitSupportReply} disabled={busy}>{t("common.save")}</AdminButton>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
