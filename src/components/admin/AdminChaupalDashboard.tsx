"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  History,
  LayoutGrid,
  LifeBuoy,
  Lock,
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
  AdminCard,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { supabase } from "@/lib/supabaseClient";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type ModTab = "reports" | "posts" | "comments" | "support" | "rooms" | "history" | "announcements";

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

  // Modal state (replaces window.prompt!)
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

  const pendingReportsCount = (overview?.reports || []).filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.chaupalModeration")}
        subtitle={
          locale === "hi"
            ? "रिपोर्ट कतार, पोस्ट और टिप्पणी मॉडरेशन, सहायता अपील, चर्चा कक्ष और ऑडिट इतिहास।"
            : "Report queue, reversible post & comment moderation, appeals, rooms, and moderation audit log."
        }
        actions={
          <AdminButton variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
            {t("common.refresh")}
          </AdminButton>
        }
      />

      <AdminTabs<ModTab>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "reports", label: locale === "hi" ? "रिपोर्ट" : "Reports", count: pendingReportsCount, icon: Flag },
          { id: "posts", label: locale === "hi" ? "पोस्ट" : "Posts", count: overview?.posts.length ?? 0, icon: MessageSquare },
          { id: "comments", label: locale === "hi" ? "टिप्पणियाँ" : "Comments", count: overview?.comments.length ?? 0, icon: MessageSquare },
          { id: "support", label: locale === "hi" ? "सहायता / अपील" : "Support / Appeals", count: supportItems.length, icon: LifeBuoy },
          { id: "rooms", label: locale === "hi" ? "कक्ष व समूह" : "Rooms & Groups", count: rooms.length + (overview?.groups.length ?? 0), icon: LayoutGrid },
          { id: "history", label: locale === "hi" ? "इतिहास" : "History", count: overview?.history.length ?? 0, icon: History },
          { id: "announcements", label: locale === "hi" ? "घोषणाएँ" : "Announcements", icon: Megaphone },
        ]}
      />

      {error ? (
        <AdminErrorState message={error} onRetry={load} />
      ) : loading ? (
        <AdminLoadingSkeleton rows={5} />
      ) : tab === "reports" ? (
        (overview?.reports.length ?? 0) === 0 ? (
          <AdminEmptyState icon={Flag} title={locale === "hi" ? "कोई मॉडरेशन रिपोर्ट नहीं है" : "No moderation reports"} />
        ) : (
          <div className="space-y-3">
            {overview!.reports.map((r) => (
              <AdminCard key={r.id} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--admin-text)]">
                    {r.content_type} · {r.content_id.slice(0, 8)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(r.created_at, locale)}
                    </span>
                    <AdminBadge status={r.status} />
                  </div>
                </div>
                <p className="text-sm text-[var(--admin-text)]">{r.reason}</p>
                {r.preview && (
                  <p className="rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-2.5 text-xs text-[var(--admin-text-muted)]">
                    {r.preview}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setReportDecision({ reportId: r.id, decision: "dismiss" })}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    {locale === "hi" ? "खारिज करें" : "Dismiss"}
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setReportDecision({ reportId: r.id, decision: "hide_post" })}
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    {locale === "hi" ? "पोस्ट छुपाएँ" : "Hide Post"}
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    onClick={() => setReportDecision({ reportId: r.id, decision: "restore_post" })}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {locale === "hi" ? "बहाल करें" : "Restore"}
                  </AdminButton>
                </div>
              </AdminCard>
            ))}
          </div>
        )
      ) : tab === "posts" ? (
        (overview?.posts.length ?? 0) === 0 ? (
          <AdminEmptyState icon={MessageSquare} title={t("common.emptyDefault")} />
        ) : (
          <div className="space-y-3">
            {overview!.posts.map((p) => (
              <AdminCard key={p.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--admin-text)]">{p.author_name}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {p.is_hidden && <AdminBadge status="Rejected" label={locale === "hi" ? "छुपी हुई" : "Hidden"} />}
                    {p.is_pinned && <AdminBadge status="Approved" label={locale === "hi" ? "पिन" : "Pinned"} />}
                    {p.is_locked && <AdminBadge status="Submitted" label={locale === "hi" ? "लॉक" : "Locked"} />}
                    <span className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(p.created_at, locale)}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-[var(--admin-text)] whitespace-pre-wrap line-clamp-4">{p.content}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleTogglePost(p.id, "is_hidden", !p.is_hidden)}
                  >
                    {p.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {p.is_hidden
                      ? locale === "hi" ? "बहाल करें" : "Restore"
                      : locale === "hi" ? "छुपाएँ" : "Hide"}
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleTogglePost(p.id, "is_pinned", !p.is_pinned)}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    {p.is_pinned
                      ? locale === "hi" ? "अनपिन करें" : "Unpin"
                      : locale === "hi" ? "पिन करें" : "Pin"}
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleTogglePost(p.id, "is_locked", !p.is_locked)}
                  >
                    {p.is_locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {p.is_locked
                      ? locale === "hi" ? "अनलॉक करें" : "Unlock"
                      : locale === "hi" ? "लॉक करें" : "Lock"}
                  </AdminButton>
                </div>
              </AdminCard>
            ))}
          </div>
        )
      ) : tab === "comments" ? (
        (overview?.comments.length ?? 0) === 0 ? (
          <AdminEmptyState icon={MessageSquare} title={t("common.emptyDefault")} />
        ) : (
          <AdminCard padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="px-4 py-3">{t("common.author")}</th>
                    <th className="px-4 py-3">{locale === "hi" ? "टिप्पणी" : "Comment"}</th>
                    <th className="px-4 py-3">{t("common.date")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {overview!.comments.map((c) => (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-[var(--admin-text)]">{c.author_name}</td>
                      <td className="px-4 py-3 text-xs text-[var(--admin-text)]">{c.content}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminDateTime(c.created_at, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>
        )
      ) : tab === "support" ? (
        supportItems.length === 0 ? (
          <AdminEmptyState icon={LifeBuoy} title={t("common.emptyDefault")} />
        ) : (
          <div className="space-y-3">
            {supportItems.map((s) => (
              <AdminCard key={s.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--admin-text)]">{s.subject}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--admin-text-muted)]">{s.category.replace("chaupal:", "")}</span>
                    <AdminBadge status={s.status} />
                  </div>
                </div>
                <p className="text-xs text-[var(--admin-text-muted)] whitespace-pre-wrap">{s.content}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--admin-text-muted)]">
                    {s.name} · {formatAdminDateTime(s.created_at, locale)}
                  </span>
                  <div className="flex gap-1.5">
                    <AdminButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setSupportReply({ id: s.id, status: "In Progress", subject: s.subject })}
                    >
                      {locale === "hi" ? "उत्तर दें" : "Reply"}
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setSupportReply({ id: s.id, status: "Resolved", subject: s.subject })}
                    >
                      {locale === "hi" ? "हल करें" : "Resolve"}
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="secondary"
                      onClick={() => setSupportReply({ id: s.id, status: "Archived", subject: s.subject })}
                    >
                      {locale === "hi" ? "बंद करें" : "Archive"}
                    </AdminButton>
                  </div>
                </div>
              </AdminCard>
            ))}
          </div>
        )
      ) : tab === "rooms" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <AdminCard>
              <form onSubmit={handleCreateRoom} className="space-y-3">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--admin-text)]">
                  <Plus className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
                  {locale === "hi" ? "नया चर्चा कक्ष बनाएँ" : "Create Discussion Room"}
                </h2>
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
                  {t("common.create")}
                </AdminButton>
              </form>
            </AdminCard>
            <div className="space-y-2">
              {rooms.map((rm) => (
                <AdminCard key={rm.id} className="py-3">
                  <p className="text-sm font-medium text-[var(--admin-text)]">{rm.title}</p>
                  {rm.description && <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">{rm.description}</p>}
                </AdminCard>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-[var(--admin-text)]">
              {locale === "hi" ? "समुदाय समूह" : "Community Groups"}
            </h2>
            {(overview?.groups.length ?? 0) === 0 ? (
              <AdminEmptyState icon={LayoutGrid} title={t("common.emptyDefault")} />
            ) : (
              overview!.groups.map((g) => (
                <AdminCard key={g.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--admin-text)] truncate">{g.name}</p>
                    <p className="text-xs text-[var(--admin-text-muted)] truncate">{g.description || "—"}</p>
                  </div>
                  <AdminBadge status={g.is_private ? "Submitted" : "Published"} label={g.is_private ? (locale === "hi" ? "निजी" : "Private") : (locale === "hi" ? "सार्वजनिक" : "Public")} />
                </AdminCard>
              ))
            )}
          </div>
        </div>
      ) : tab === "history" ? (
        (overview?.history.length ?? 0) === 0 ? (
          <AdminEmptyState icon={History} title={t("common.emptyDefault")} />
        ) : (
          <AdminCard padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="px-4 py-3">{t("common.date")}</th>
                    <th className="px-4 py-3">{locale === "hi" ? "मॉडरेटर" : "Moderator"}</th>
                    <th className="px-4 py-3">{locale === "hi" ? "कार्रवाई" : "Action"}</th>
                    <th className="px-4 py-3">{locale === "hi" ? "टिप्पणी" : "Notes"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {overview!.history.map((h) => (
                    <tr key={h.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminDateTime(h.resolved_at, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-[var(--admin-text)]">
                        {h.moderator_name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <AdminBadge status="Draft" label={h.action_taken} />
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--admin-text-muted)]">{h.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>
        )
      ) : (
        <AdminCard className="max-w-xl">
          <form onSubmit={handleBroadcast} className="space-y-3">
            <h2 className="text-sm font-semibold text-[var(--admin-text)]">
              {locale === "hi" ? "मंच-व्यापी घोषणा प्रसारण" : "Platform Announcement Broadcast"}
            </h2>
            <AdminSelect
              value={annAudience}
              onChange={(e) => setAnnAudience(e.target.value as "all" | "editorial" | "admins")}
              className="w-full"
            >
              <option value="all">{locale === "hi" ? "सभी सदस्य" : "All Members"}</option>
              <option value="editorial">{locale === "hi" ? "संपादकीय टीम" : "Editorial Team"}</option>
              <option value="admins">{locale === "hi" ? "केवल प्रशासक व संस्थापक" : "Admins & Founder only"}</option>
            </AdminSelect>
            <AdminInput
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder={locale === "hi" ? "घोषणा शीर्षक" : "Announcement title"}
            />
            <textarea
              required
              rows={4}
              value={annMsg}
              onChange={(e) => setAnnMsg(e.target.value)}
              placeholder={locale === "hi" ? "घोषणा संदेश..." : "Announcement message..."}
              className="w-full rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
            />
            <AdminButton type="submit" variant="primary" disabled={busy}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {locale === "hi" ? "प्रसारित करें" : "Send Broadcast"}
            </AdminButton>
          </form>
        </AdminCard>
      )}

      <AdminModal
        open={Boolean(reportDecision)}
        title={locale === "hi" ? "मॉडरेशन निर्णय दर्ज करें" : "Record Moderation Decision"}
        description={reportDecision?.decision}
        onClose={() => setReportDecision(null)}
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={decisionNotes}
            onChange={(e) => setDecisionNotes(e.target.value)}
            placeholder={locale === "hi" ? "निर्णय का कारण लिखें..." : "Reason for this moderation decision..."}
            className="w-full rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setReportDecision(null)}>
              {t("common.cancel")}
            </AdminButton>
            <AdminButton variant="primary" onClick={submitReportDecision} disabled={busy}>
              {t("common.confirm")}
            </AdminButton>
          </div>
        </div>
      </AdminModal>

      <AdminModal
        open={Boolean(supportReply)}
        title={supportReply?.subject || ""}
        description={supportReply?.status}
        onClose={() => setSupportReply(null)}
      >
        <div className="space-y-4">
          <textarea
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={locale === "hi" ? "प्रशासनिक उत्तर लिखें..." : "Write administrative reply..."}
            className="w-full rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setSupportReply(null)}>
              {t("common.cancel")}
            </AdminButton>
            <AdminButton variant="primary" onClick={submitSupportReply} disabled={busy}>
              {t("common.save")}
            </AdminButton>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
