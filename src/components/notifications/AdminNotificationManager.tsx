"use client";

import React, { useState } from "react";
import { Loader2, Play, Send } from "lucide-react";
import {
  cancelNotificationCampaign,
  createNotificationCampaign,
  getNotificationAdminOverview,
  runNotificationQueueNow,
  updateNotificationRule,
  type NotificationAdminOverview,
} from "@/lib/actions/notificationCampaignActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminBadge,
  AdminButton,
  AdminDisclosure,
  AdminInput,
  AdminSelect,
  AdminTabs,
  AdminTextarea,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";

export default function AdminNotificationManager({
  initialOverview,
}: {
  initialOverview: NotificationAdminOverview;
}) {
  const { locale, t } = useAdmin();
  const [overview, setOverview] = useState(initialOverview);
  const [tab, setTab] = useState<"history" | "create" | "rules">("history");
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [actionUrl, setActionUrl] = useState("/");
  const [targetAudience, setTargetAudience] = useState<
    "all_eligible" | "registered" | "anonymous" | "category" | "editorial" | "specific_users"
  >("all_eligible");
  const [inApp, setInApp] = useState(true);
  const [push, setPush] = useState(true);
  const [scheduledAt, setScheduledAt] = useState("");

  const refresh = async () => {
    const fresh = await getNotificationAdminOverview();
    setOverview(fresh);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await createNotificationCampaign({
        title,
        body,
        category: "announcements",
        actionUrl,
        targetAudience,
        channels: { in_app: inApp, push },
        priority: "normal",
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        sendImmediately: !scheduledAt,
      });
      toast.success(res.message || t("common.saved"));
      setTitle("");
      setBody("");
      setScheduledAt("");
      await refresh();
      setTab("history");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setBusy(false);
    }
  };

  const handleRunQueue = async () => {
    setBusy(true);
    try {
      const res = await runNotificationQueueNow();
      toast.success(
        locale === "hi"
          ? `कतार संसाधित हुई (${res.jobsProcessed ?? 0})`
          : `Queue processed (${res.jobsProcessed ?? 0})`
      );
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Queue failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (id: string) => {
    setBusy(true);
    try {
      await cancelNotificationCampaign(id);
      toast.success(t("common.saved"));
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRule = async (
    rule: NotificationAdminOverview["rules"][number],
    enabled: boolean
  ) => {
    try {
      await updateNotificationRule({
        ruleKey: rule.rule_key,
        enabled,
        pushEnabled: rule.push_enabled,
        inAppEnabled: rule.in_app_enabled,
        minIntervalMinutes: rule.min_interval_minutes,
      });
      setOverview((prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.rule_key === rule.rule_key ? { ...r, enabled } : r)),
      }));
      toast.success(t("common.saved"));
    } catch {
      toast.error("Failed to update rule");
    }
  };

  return (
    <AdminDisclosure
      title={locale === "hi" ? "पुश अभियान एवं स्वचालन नियम" : "Push campaigns & automation rules"}
      summary={`${overview.campaigns?.length ?? 0} ${locale === "hi" ? "अभियान" : "campaigns"} · ${overview.rules?.length ?? 0} ${locale === "hi" ? "नियम" : "rules"}`}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <AdminTabs<"history" | "create" | "rules">
            active={tab}
            onChange={setTab}
            className="flex-1"
            tabs={[
              { id: "history", label: locale === "hi" ? "इतिहास" : "History", count: overview.campaigns?.length ?? 0 },
              { id: "create", label: locale === "hi" ? "नया अभियान" : "Send Campaign" },
              { id: "rules", label: locale === "hi" ? "नियम" : "Rules", count: overview.rules?.length ?? 0 },
            ]}
          />
          <AdminButton size="sm" variant="secondary" disabled={busy} onClick={handleRunQueue}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {locale === "hi" ? "कतार चलाएँ" : "Run Queue"}
          </AdminButton>
        </div>

        {tab === "create" ? (
          <form onSubmit={handleSubmit} className="max-w-lg space-y-3">
            <AdminInput
              required
              placeholder={locale === "hi" ? "सूचना शीर्षक" : "Title"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <AdminTextarea
              required
              rows={3}
              placeholder={locale === "hi" ? "संदेश" : "Message"}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <AdminSelect
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value as typeof targetAudience)}
              >
                <option value="all_eligible">{locale === "hi" ? "सभी पाठक" : "All eligible"}</option>
                <option value="registered">{locale === "hi" ? "पंजीकृत सदस्य" : "Registered"}</option>
                <option value="editorial">{locale === "hi" ? "संपादकीय टीम" : "Editorial"}</option>
              </AdminSelect>
              <AdminInput
                placeholder="/articles/..."
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--admin-text)]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="accent-[var(--admin-accent)]" />
                In-App
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="accent-[var(--admin-accent)]" />
                Web Push
              </label>
              <AdminInput
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-auto text-xs"
              />
            </div>
            <AdminButton type="submit" variant="primary" disabled={busy}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {scheduledAt ? (locale === "hi" ? "निर्धारित करें" : "Schedule") : (locale === "hi" ? "भेजें" : "Send now")}
            </AdminButton>
          </form>
        ) : tab === "rules" ? (
          <div className="divide-y divide-[var(--admin-border)]">
            {(overview.rules || []).map((rule) => (
              <div key={rule.rule_key} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[var(--admin-text)]">{rule.label_hi || rule.rule_key}</p>
                  <p className="text-[var(--admin-text-muted)] font-mono">{rule.rule_key}</p>
                </div>
                <AdminButton
                  size="sm"
                  variant={rule.enabled ? "secondary" : "ghost"}
                  onClick={() => handleToggleRule(rule, !rule.enabled)}
                >
                  {rule.enabled ? (locale === "hi" ? "सक्रिय" : "Enabled") : (locale === "hi" ? "बंद" : "Disabled")}
                </AdminButton>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-[var(--admin-border)]">
            {(overview.campaigns || []).length === 0 ? (
              <p className="py-4 text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</p>
            ) : (
              overview.campaigns.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--admin-text)]">{c.title}</p>
                    <p className="text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(c.created_at, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <AdminBadge status={c.status} dot />
                    {c.status === "scheduled" && (
                      <AdminButton size="sm" variant="ghost" onClick={() => handleCancel(c.id)}>
                        {t("common.cancel")}
                      </AdminButton>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AdminDisclosure>
  );
}
