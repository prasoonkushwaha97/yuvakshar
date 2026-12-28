"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Megaphone,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteAdCampaign,
  exportAdReportCsvAction,
  getAdCenterAdminState,
  saveAdCampaign,
  savePrivateAdvertiser,
  setAdGlobalEnabled,
  updateAdPageCaps,
  updateAdSlot,
  uploadAdCreative,
} from "@/lib/actions/adCenterActions";
import type {
  AdCampaign,
  AdCampaignStatus,
  AdCenterConfig,
  AdDeviceTarget,
  AdEligibilityDiagnostics,
  AdPrivateAdvertiser,
  AdSlotId,
} from "@/lib/ads/adEngine";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminPageHeader,
  AdminSelect,
  AdminSlideOver,
  AdminTabs,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";

type TabId = "overview" | "slots" | "campaigns" | "advertisers" | "reports";

const SUPPRESSION_LABELS: Record<string, { hi: string; en: string }> = {
  global_ads_disabled: { hi: "वैश्विक विज्ञापन बंद है", en: "Global switch is OFF" },
  slot_disabled: { hi: "स्लॉट बंद है", en: "Slot is OFF" },
  page_cap_reached: { hi: "पृष्ठ सीमा पूर्ण", en: "Page cap reached" },
  page_cap_zero: { hi: "पृष्ठ सीमा शून्य", en: "Page cap is 0" },
  no_campaigns: { hi: "कोई अभियान नहीं", en: "No campaigns assigned" },
  no_eligible_campaign: { hi: "कोई पात्र अभियान नहीं", en: "No eligible campaign" },
  not_started: { hi: "अभी शुरू नहीं हुआ", en: "Scheduled for future" },
  expired: { hi: "अवधि समाप्त", en: "Expired" },
};

const EMPTY_CAMPAIGN: Omit<AdCampaign, "id" | "impressions" | "viewableImpressions" | "clicks" | "createdAt" | "updatedAt"> = {
  advertiserId: null,
  name: "",
  slotId: "AD01",
  status: "draft",
  priority: 10,
  desktopImageUrl: "",
  mobileImageUrl: "",
  altText: "विज्ञापन",
  destinationUrl: "",
  label: "विज्ञापन",
  deviceTarget: "all",
  excludedCategories: [],
  startAt: "",
  endAt: "",
};

export default function YuvaksharAdCenterPage() {
  const { locale } = useAdmin();
  const hi = locale === "hi";
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [config, setConfig] = useState<AdCenterConfig | null>(null);
  const [advertisers, setAdvertisers] = useState<AdPrivateAdvertiser[]>([]);
  const [diagnostics, setDiagnostics] = useState<Record<"homepage" | "article" | "magazine_listing", AdEligibilityDiagnostics[]> | null>(null);

  const [campaignDrawerOpen, setCampaignDrawerOpen] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ ...EMPTY_CAMPAIGN });

  const [advDrawerOpen, setAdvDrawerOpen] = useState(false);
  const [advDraft, setAdvDraft] = useState<{
    id?: string;
    name: string;
    company: string;
    contactEmail: string;
    contactPhone: string;
    notes: string;
  }>({ name: "", company: "", contactEmail: "", contactPhone: "", notes: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const state = await getAdCenterAdminState();
      setConfig(state.config);
      setAdvertisers(state.advertisers);
      setDiagnostics(state.diagnostics);
    } catch {
      toast.error(hi ? "विज्ञापन केंद्र लोड नहीं हो सका।" : "Failed to load Ad Center.");
    } finally {
      setLoading(false);
    }
  }, [hi]);

  useEffect(() => {
    load();
  }, [load]);

  const handleGlobalToggle = async () => {
    if (!config) return;
    setBusy(true);
    const next = !config.globalEnabled;
    const res = await setAdGlobalEnabled(next);
    setBusy(false);
    if (!res.success) {
      toast.error(res.error || "Failed");
      return;
    }
    toast.success(
      next
        ? hi ? "विज्ञापन वैश्विक रूप से चालू।" : "Global advertising enabled."
        : hi ? "सभी विज्ञापन तुरंत बंद किए गए।" : "All advertising immediately paused."
    );
    await load();
  };

  const handleSlotToggle = async (slotId: AdSlotId, enabled: boolean) => {
    const res = await updateAdSlot(slotId, { enabled });
    if (!res.success) {
      toast.error(res.error || "Failed");
      return;
    }
    toast.success(hi ? "स्लॉट अद्यतन हुआ।" : "Slot updated.");
    await load();
  };

  const handleCapsSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    const res = await updateAdPageCaps(config.pageCaps);
    setBusy(false);
    if (!res.success) {
      toast.error(res.error || "Failed");
      return;
    }
    toast.success(hi ? "पृष्ठ सीमाएँ सहेजी गईं।" : "Page caps saved.");
    await load();
  };

  const handleUpload = async (field: "desktopImageUrl" | "mobileImageUrl", file: File | null) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    const res = await uploadAdCreative(fd);
    setBusy(false);
    if (!res.success || !res.url) {
      toast.error(res.error || "Upload failed");
      return;
    }
    setDraft((prev) => ({ ...prev, [field]: res.url }));
    toast.success(hi ? "क्रिएटिव अपलोड हुआ।" : "Creative uploaded.");
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await saveAdCampaign({
      id: editingCampaignId || undefined,
      ...draft,
      startAt: draft.startAt || null,
      endAt: draft.endAt || null,
    });
    setBusy(false);
    if (!res.success) {
      toast.error(res.error || "Failed to save campaign");
      return;
    }
    setCampaignDrawerOpen(false);
    setEditingCampaignId(null);
    setDraft({ ...EMPTY_CAMPAIGN });
    toast.success(hi ? "अभियान सहेजा गया।" : "Campaign saved.");
    await load();
  };

  const handleDeleteCampaign = async (id: string) => {
    const res = await deleteAdCampaign(id);
    if (!res.success) {
      toast.error(res.error || "Failed");
      return;
    }
    toast.success(hi ? "अभियान हटाया गया।" : "Campaign deleted.");
    await load();
  };

  const handleSaveAdvertiser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await savePrivateAdvertiser(advDraft);
    setBusy(false);
    if (!res.success) {
      toast.error(res.error || "Failed");
      return;
    }
    setAdvDrawerOpen(false);
    setAdvDraft({ name: "", company: "", contactEmail: "", contactPhone: "", notes: "" });
    toast.success(hi ? "विज्ञापनदाता सहेजा गया।" : "Advertiser saved.");
    await load();
  };

  const handleExportCsv = async () => {
    const res = await exportAdReportCsvAction();
    if (!res.success || !res.csv) {
      toast.error(res.error || "Export failed");
      return;
    }
    const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yuvakshar-ad-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openNewCampaign = () => {
    setEditingCampaignId(null);
    setDraft({ ...EMPTY_CAMPAIGN });
    setCampaignDrawerOpen(true);
  };

  const openEditCampaign = (c: AdCampaign) => {
    setEditingCampaignId(c.id);
    setDraft({
      advertiserId: c.advertiserId || null,
      name: c.name,
      slotId: c.slotId,
      status: c.status,
      priority: c.priority,
      desktopImageUrl: c.desktopImageUrl,
      mobileImageUrl: c.mobileImageUrl || "",
      altText: c.altText,
      destinationUrl: c.destinationUrl,
      label: c.label || "विज्ञापन",
      deviceTarget: c.deviceTarget,
      excludedCategories: c.excludedCategories || [],
      startAt: c.startAt || "",
      endAt: c.endAt || "",
    });
    setCampaignDrawerOpen(true);
  };

  const diagMap = new Map<string, AdEligibilityDiagnostics>();
  if (diagnostics) {
    for (const list of Object.values(diagnostics)) {
      for (const d of list) diagMap.set(d.slotId, d);
    }
  }

  const tabs = [
    { id: "overview" as const, label: hi ? "अवलोकन" : "Overview" },
    { id: "slots" as const, label: hi ? "स्लॉट (AD01–AD08)" : "Slots (AD01–AD08)" },
    { id: "campaigns" as const, label: hi ? "अभियान" : "Campaigns" },
    { id: "advertisers" as const, label: hi ? "विज्ञापनदाता" : "Advertisers" },
    { id: "reports" as const, label: hi ? "रिपोर्ट" : "Reports" },
  ];

  const totalImpressions = config?.campaigns.reduce((s, c) => s + (c.impressions || 0), 0) || 0;
  const totalViewable = config?.campaigns.reduce((s, c) => s + (c.viewableImpressions || 0), 0) || 0;
  const totalClicks = config?.campaigns.reduce((s, c) => s + (c.clicks || 0), 0) || 0;
  const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : "0.00";

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={hi ? "युवाक्षर विज्ञापन केंद्र" : "Yuvakshar Ad Center"}
        subtitle={
          hi
            ? "प्रथम-पक्ष स्वतंत्र विज्ञापन नियंत्रण — डिफ़ॉल्ट रूप से बंद, शून्य खाली स्थान।"
            : "First-party independent advertising controls — defaults OFF with zero empty footprint."
        }
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/advertising-policy"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] px-3 py-2 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
            >
              <span>{hi ? "नीति" : "Policy"}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <AdminButton variant="primary" size="sm" onClick={openNewCampaign}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {hi ? "नया अभियान" : "New Campaign"}
            </AdminButton>
          </div>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />
      <AdminTabs tabs={tabs} active={tab} onChange={setTab} />

      {loading || !config ? (
        <AdminLoadingSkeleton rows={4} />
      ) : (
        <>
          {tab === "overview" && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className={`h-4 w-4 ${config.globalEnabled ? "text-amber-600" : "text-emerald-600"}`} />
                    <span className="text-sm font-semibold text-[var(--admin-text)]">
                      {config.globalEnabled
                        ? hi ? "वैश्विक विज्ञापन चालू है" : "Global advertising is ON"
                        : hi ? "वैश्विक विज्ञापन बंद है (सुरक्षित मोड)" : "Global advertising is OFF (safe default)"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--admin-text-muted)]">
                    {hi
                      ? "पत्रिका रीडर, चौपाल, लॉगिन/साइनअप और एडमिन पैनल हमेशा विज्ञापन-मुक्त रहते हैं।"
                      : "Magazine reader, Chaupal, auth pages, and admin CMS are permanently ad-free."}
                  </p>
                </div>
                <AdminButton
                  variant={config.globalEnabled ? "danger" : "primary"}
                  size="sm"
                  disabled={busy}
                  onClick={handleGlobalToggle}
                >
                  {config.globalEnabled
                    ? hi ? "आपातकालीन बंद (OFF)" : "Emergency Pause (OFF)"
                    : hi ? "विज्ञापन चालू करें (ON)" : "Enable Globally (ON)"}
                </AdminButton>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: hi ? "सक्रिय स्लॉट" : "Enabled Slots", value: Object.values(config.slots).filter((s) => s.enabled).length },
                  { label: hi ? "कुल अभियान" : "Total Campaigns", value: config.campaigns.length },
                  { label: hi ? "इंप्रेशन" : "Impressions", value: totalImpressions },
                  { label: hi ? "क्लिक / CTR" : "Clicks / CTR", value: `${totalClicks} (${ctr}%)` },
                ].map((k) => (
                  <div key={k.label} className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                    <p className="text-xs text-[var(--admin-text-muted)]">{k.label}</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-[var(--admin-text)] tabular-nums">{k.value}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCapsSave} className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--admin-text)]">
                  {hi ? "प्रति पृष्ठ अधिकतम विज्ञापन सीमा (Page Caps)" : "Maximum ads per page (Page Caps)"}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-[var(--admin-text-muted)]">{hi ? "होमपेज" : "Homepage"}</label>
                    <AdminInput
                      type="number"
                      min={0}
                      max={4}
                      value={config.pageCaps.homepage}
                      onChange={(e) => setConfig({ ...config, pageCaps: { ...config.pageCaps, homepage: Number(e.target.value) } })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--admin-text-muted)]">{hi ? "लेख (सामान्य)" : "Article (Standard)"}</label>
                    <AdminInput
                      type="number"
                      min={0}
                      max={3}
                      value={config.pageCaps.article}
                      onChange={(e) => setConfig({ ...config, pageCaps: { ...config.pageCaps, article: Number(e.target.value) } })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--admin-text-muted)]">{hi ? "लेख (लंबा)" : "Article (Long)"}</label>
                    <AdminInput
                      type="number"
                      min={0}
                      max={3}
                      value={config.pageCaps.articleLong}
                      onChange={(e) => setConfig({ ...config, pageCaps: { ...config.pageCaps, articleLong: Number(e.target.value) } })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--admin-text-muted)]">{hi ? "पत्रिका सूची" : "Magazine Listing"}</label>
                    <AdminInput
                      type="number"
                      min={0}
                      max={2}
                      value={config.pageCaps.magazineListing}
                      onChange={(e) => setConfig({ ...config, pageCaps: { ...config.pageCaps, magazineListing: Number(e.target.value) } })}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <AdminButton type="submit" size="sm" variant="secondary" disabled={busy}>
                    {hi ? "सीमाएँ सहेजें" : "Save caps"}
                  </AdminButton>
                </div>
              </form>
            </div>
          )}

          {tab === "slots" && (
            <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
              {(Object.keys(config.slots) as AdSlotId[]).map((slotId) => {
                const slot = config.slots[slotId];
                const diag = diagMap.get(slotId);
                const reasonKey = diag?.suppressedReason || "";
                const reasonText = SUPPRESSION_LABELS[reasonKey]?.[hi ? "hi" : "en"] || reasonKey;
                return (
                  <div key={slotId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-1">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-[var(--admin-surface-subtle)] text-[var(--admin-text)]">
                          {slot.id}
                        </span>
                        <span className="text-sm font-medium text-[var(--admin-text)]">
                          {hi ? slot.labelHi : slot.labelEn}
                        </span>
                        <AdminBadge
                          status={slot.enabled ? "Published" : "Archived"}
                          dot
                          label={slot.enabled ? (hi ? "चालू" : "ON") : (hi ? "बंद" : "OFF")}
                        />
                      </div>
                      <p className="text-xs text-[var(--admin-text-muted)]">
                        Desktop {slot.recommendedDesktop} · Mobile {slot.recommendedMobile}
                        {diag && !diag.eligible && reasonText ? ` · ${hi ? "कारण" : "Suppressed"}: ${reasonText}` : ""}
                      </p>
                    </div>
                    <AdminButton
                      size="sm"
                      variant={slot.enabled ? "secondary" : "primary"}
                      onClick={() => handleSlotToggle(slotId, !slot.enabled)}
                    >
                      {slot.enabled ? (hi ? "बंद करें" : "Turn OFF") : (hi ? "चालू करें" : "Turn ON")}
                    </AdminButton>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "campaigns" && (
            config.campaigns.length === 0 ? (
              <AdminEmptyState
                icon={Megaphone}
                title={hi ? "कोई अभियान नहीं है" : "No campaigns configured"}
                description={
                  hi
                    ? "शून्य डमी विज्ञापन नीति के अनुसार अभी कोई अभियान नहीं बनाया गया है।"
                    : "Per zero-dummy-ads policy, no placeholder campaigns exist."
                }
                action={
                  <AdminButton variant="primary" size="sm" onClick={openNewCampaign}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {hi ? "पहला अभियान बनाएँ" : "Create first campaign"}
                  </AdminButton>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
                {config.campaigns.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-4 py-3.5 px-1">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[var(--admin-text-muted)]">{c.slotId}</span>
                        <span className="text-sm font-medium text-[var(--admin-text)] truncate">{c.name}</span>
                        <AdminBadge status={c.status === "active" ? "Published" : "Draft"} dot label={c.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--admin-text-muted)] truncate">
                        {c.deviceTarget} · {hi ? "इंप्रेशन" : "Impr"} {c.impressions} · {hi ? "क्लिक" : "Clicks"} {c.clicks}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCampaign(c)}
                        aria-label="Edit campaign"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(c.id)}
                        aria-label="Delete campaign"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-red-500/10 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === "advertisers" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {hi
                    ? "विज्ञापनदाता संपर्क विवरण केवल Founder/Admin के लिए निजी रहते हैं।"
                    : "Advertiser contact details are stored server-side for Founder/Admin only."}
                </span>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setAdvDraft({ name: "", company: "", contactEmail: "", contactPhone: "", notes: "" });
                    setAdvDrawerOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {hi ? "जोड़ें" : "Add"}
                </AdminButton>
              </div>
              {advertisers.length === 0 ? (
                <AdminEmptyState
                  icon={Megaphone}
                  title={hi ? "कोई विज्ञापनदाता दर्ज नहीं" : "No advertisers yet"}
                  description={hi ? "अपने प्रथम-पक्ष विज्ञापनदाताओं का निजी रिकॉर्ड यहाँ रखें।" : "Manage private records for direct advertisers here."}
                />
              ) : (
                <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
                  {advertisers.map((a) => (
                    <div key={a.id} className="flex items-center justify-between py-3 px-1">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--admin-text)] truncate">{a.name}</p>
                        <p className="text-xs text-[var(--admin-text-muted)] truncate">
                          {[a.company, a.contactEmail, a.contactPhone].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                      <AdminBadge status="Draft" label={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "reports" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
                <div className="grid grid-cols-3 gap-6">
                  <div>
                    <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "इंप्रेशन" : "Impressions"}</p>
                    <p className="font-serif text-xl font-semibold text-[var(--admin-text)] tabular-nums">{totalImpressions}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "दृश्यमान (Viewable)" : "Viewable"}</p>
                    <p className="font-serif text-xl font-semibold text-[var(--admin-text)] tabular-nums">{totalViewable}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "क्लिक / CTR" : "Clicks / CTR"}</p>
                    <p className="font-serif text-xl font-semibold text-[var(--admin-text)] tabular-nums">{totalClicks} ({ctr}%)</p>
                  </div>
                </div>
                <AdminButton size="sm" variant="secondary" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {hi ? "CSV निर्यात" : "Export CSV"}
                </AdminButton>
              </div>
              <p className="text-xs text-[var(--admin-text-muted)]">
                {hi
                  ? "केवल वास्तविक प्रथम-पक्ष ईवेंट गिने जाते हैं। CSV निर्यात स्प्रेडशीट फ़ॉर्मूला इंजेक्शन से सुरक्षित है।"
                  : "Reports reflect real first-party events only. CSV export neutralizes spreadsheet formula injection."}
              </p>
            </div>
          )}
        </>
      )}

      {/* Campaign Slide-Over */}
      <AdminSlideOver
        open={campaignDrawerOpen}
        title={editingCampaignId ? (hi ? "अभियान संपादित करें" : "Edit Campaign") : (hi ? "नया अभियान" : "New Campaign")}
        onClose={() => setCampaignDrawerOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setCampaignDrawerOpen(false)}>
              {hi ? "रद्द करें" : "Cancel"}
            </AdminButton>
            <AdminButton variant="primary" type="submit" form="ad-campaign-form" disabled={busy}>
              {hi ? "सहेजें" : "Save"}
            </AdminButton>
          </div>
        }
      >
        <form id="ad-campaign-form" onSubmit={handleSaveCampaign} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "अभियान का नाम" : "Campaign Name"}</label>
            <AdminInput required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "स्लॉट" : "Slot"}</label>
              <AdminSelect value={draft.slotId} onChange={(e) => setDraft({ ...draft, slotId: e.target.value as AdSlotId })}>
                {(["AD01", "AD02", "AD03", "AD04", "AD05", "AD06", "AD07", "AD08"] as AdSlotId[]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </AdminSelect>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "स्थिति" : "Status"}</label>
              <AdminSelect value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as AdCampaignStatus })}>
                <option value="draft">draft</option>
                <option value="scheduled">scheduled</option>
                <option value="active">active</option>
                <option value="paused">paused</option>
                <option value="completed">completed</option>
                <option value="archived">archived</option>
              </AdminSelect>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "डिवाइस" : "Device"}</label>
              <AdminSelect value={draft.deviceTarget} onChange={(e) => setDraft({ ...draft, deviceTarget: e.target.value as AdDeviceTarget })}>
                <option value="all">All</option>
                <option value="desktop">Desktop</option>
                <option value="mobile">Mobile</option>
              </AdminSelect>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "प्राथमिकता" : "Priority"}</label>
              <AdminInput
                type="number"
                value={draft.priority}
                onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">Destination URL (https://)</label>
            <AdminInput
              required
              type="url"
              placeholder="https://example.com"
              value={draft.destinationUrl}
              onChange={(e) => setDraft({ ...draft, destinationUrl: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">Desktop Creative (WebP/JPG/PNG)</label>
            <div className="flex gap-2">
              <AdminInput
                required
                placeholder="https://..."
                value={draft.desktopImageUrl}
                onChange={(e) => setDraft({ ...draft, desktopImageUrl: e.target.value })}
              />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--admin-border)] px-3 text-xs hover:bg-[var(--admin-surface-subtle)] shrink-0">
                <Upload className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/webp,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => handleUpload("desktopImageUrl", e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">Mobile Creative (Optional)</label>
            <div className="flex gap-2">
              <AdminInput
                placeholder="https://..."
                value={draft.mobileImageUrl || ""}
                onChange={(e) => setDraft({ ...draft, mobileImageUrl: e.target.value })}
              />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--admin-border)] px-3 text-xs hover:bg-[var(--admin-surface-subtle)] shrink-0">
                <Upload className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/webp,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => handleUpload("mobileImageUrl", e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {hi ? "प्रारंभ तिथि/समय (IST)" : "Start Date/Time (IST)"}
              </label>
              <AdminInput
                type="datetime-local"
                value={draft.startAt ? draft.startAt.slice(0, 16) : ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    startAt: e.target.value ? `${e.target.value}:00+05:30` : "",
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {hi ? "समाप्ति तिथि/समय (IST)" : "End Date/Time (IST)"}
              </label>
              <AdminInput
                type="datetime-local"
                value={draft.endAt ? draft.endAt.slice(0, 16) : ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    endAt: e.target.value ? `${e.target.value}:00+05:30` : "",
                  })
                }
              />
            </div>
          </div>
          <p className="text-[11px] text-[var(--admin-text-muted)]">
            {hi
              ? "सभी समय भारतीय मानक समय (IST, UTC+05:30) में सहेजे जाते हैं। पूर्वावलोकन एनालिटिक्स को प्रभावित नहीं करता।"
              : "Times are saved normalized to IST (UTC+05:30). Previews never pollute production analytics."}
          </p>
        </form>
      </AdminSlideOver>

      {/* Advertiser Slide-Over */}
      <AdminSlideOver
        open={advDrawerOpen}
        title={hi ? "विज्ञापनदाता जोड़ें" : "Add Advertiser"}
        onClose={() => setAdvDrawerOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setAdvDrawerOpen(false)}>
              {hi ? "रद्द करें" : "Cancel"}
            </AdminButton>
            <AdminButton variant="primary" type="submit" form="ad-adv-form" disabled={busy}>
              {hi ? "सहेजें" : "Save"}
            </AdminButton>
          </div>
        }
      >
        <form id="ad-adv-form" onSubmit={handleSaveAdvertiser} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "नाम" : "Contact Name"}</label>
            <AdminInput required value={advDraft.name} onChange={(e) => setAdvDraft({ ...advDraft, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{hi ? "संगठन" : "Company"}</label>
            <AdminInput value={advDraft.company} onChange={(e) => setAdvDraft({ ...advDraft, company: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">Email</label>
            <AdminInput type="email" value={advDraft.contactEmail} onChange={(e) => setAdvDraft({ ...advDraft, contactEmail: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">Phone</label>
            <AdminInput value={advDraft.contactPhone} onChange={(e) => setAdvDraft({ ...advDraft, contactPhone: e.target.value })} />
          </div>
        </form>
      </AdminSlideOver>
    </div>
  );
}
