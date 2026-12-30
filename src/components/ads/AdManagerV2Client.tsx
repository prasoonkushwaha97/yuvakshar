"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CreditCard,
  Download,
  LayoutGrid,
  Megaphone,
  Palette,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  BarChart3,
  Eye,
  AlertTriangle,
  Layers,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteAdCampaign,
  exportAdReportCsvAction,
  savePrivateAdvertiser,
  setAdGlobalEnabled,
  updateAdPageCaps,
  updateAdSlot,
} from "@/lib/actions/adCenterActions";
import {
  addPaymentEntryAction,
  getAdManagerV2State,
  saveAdPackageAction,
  saveBillingRecordAction,
  saveBookingAction,
  saveMultiSlotAdCampaign,
  saveRateCardAction,
  type AdManagerV2State,
} from "@/lib/actions/adManagerActions";
import {
  AD_SLOT_SPECS,
  ALL_AD_SLOT_IDS,
  getCampaignAssignments,
  type AdCampaign,
  type AdCampaignStatus,
  type AdDeviceTarget,
  type AdSlotAssignment,
  type AdSlotId,
  type AdvertiserLeadStage,
} from "@/lib/ads/adEngine";
import {
  computeBillingTotals,
  formatDateIst,
  inrToPaise,
  paiseToInrFormatted,
  type RateUnit,
} from "@/lib/ads/adManagerTypes";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import { AdminWorkspaceNav } from "@/components/admin/ui/primitives";
import dynamic from "next/dynamic";
import { AdsCentreSkeleton, ModuleWorkspaceSkeleton } from "@/components/admin/ui/NolaSkeletons";
import {
  getCompatibleSlotsForDimensions,
  getSlotRequiredDimensions,
  isCreativeCompatibleWithSlot,
  type AdCreativeAsset,
  type CreativeDevice,
} from "@/lib/ads/creativeRegistry";
import type { MultiSlotSelectionKey } from "@/lib/ads/multiSlotAssignment";

const AdCreativeStudio = dynamic(() => import("./AdCreativeStudio"), {
  loading: () => <ModuleWorkspaceSkeleton cards={0} rows={4} />,
});
const AdCreativeLibraryPanel = dynamic(() => import("./AdCreativeLibraryPanel"), {
  loading: () => <ModuleWorkspaceSkeleton cards={0} rows={4} />,
});
const AdAnalyticsCharts = dynamic(() => import("./AdAnalyticsCharts"), {
  loading: () => <ModuleWorkspaceSkeleton cards={2} rows={4} />,
});
const AdCreativeEditorModal = dynamic(() => import("./AdCreativeEditorModal"), { ssr: false });
const MultiSlotAssignPanel = dynamic(() => import("./MultiSlotAssignPanel"), { ssr: false });

type ModuleTab =
  | "overview"
  | "inventory"
  | "campaigns"
  | "library"
  | "studio"
  | "crm"
  | "calendar"
  | "rates"
  | "billing"
  | "analytics"
  | "settings";

const SUPPRESSION_HI: Record<string, string> = {
  global_ads_disabled: "वैश्विक विज्ञापन बंद है",
  slot_disabled: "स्लॉट बंद है",
  page_cap_reached: "पृष्ठ सीमा पूर्ण — कैप बढ़ाएँ या प्राथमिकता समायोजित करें",
  page_cap_zero: "पृष्ठ सीमा शून्य",
  no_campaigns: "कोई अभियान नहीं जोड़ा गया",
  no_eligible_campaign: "कोई पात्र अभियान नहीं",
  not_started: "भविष्य के लिए निर्धारित",
  expired: "अवधि समाप्त",
  mobile_unsupported_slot: "मोबाइल पर असमर्थित (केवल डेस्कटॉप)",
  duplicate_campaign_on_page: "दोहराव रोका गया",
};

export default function AdManagerV2Client({
  initialState = null,
}: {
  initialState?: AdManagerV2State | null;
}) {
  const { locale } = useAdmin();
  const hi = locale === "hi";
  const [tab, setTab] = useState<ModuleTab>("overview");
  const [state, setState] = useState<AdManagerV2State | null>(initialState);
  const [loading, setLoading] = useState(!initialState);
  const [busy, setBusy] = useState(false);

  // Campaign builder state (Multi-slot!)
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [campName, setCampName] = useState("");
  const [campAdvertiserId, setCampAdvertiserId] = useState("");
  const [campStatus, setCampStatus] = useState<AdCampaignStatus>("draft");
  const [campPriority, setCampPriority] = useState(50);
  const [campDesktopUrl, setCampDesktopUrl] = useState("");
  const [campMobileUrl, setCampMobileUrl] = useState("");
  const [campDestUrl, setCampDestUrl] = useState("");
  const [campAlt, setCampAlt] = useState("विज्ञापन");
  const [campDevice, setCampDevice] = useState<AdDeviceTarget>("all");
  const [campStart, setCampStart] = useState("");
  const [campEnd, setCampEnd] = useState("");
  const [campAllowRepeat, setCampAllowRepeat] = useState(false);
  const [campSlots, setCampSlots] = useState<AdSlotId[]>(["AD01"]);
  const [slotMedia, setSlotMedia] = useState<
    Record<
      string,
      {
        desktopImageUrl: string;
        desktopCreativeId: string | null;
        desktopEnabled: boolean;
        mobileImageUrl: string;
        mobileCreativeId: string | null;
        mobileEnabled: boolean;
      }
    >
  >({});
  const [creativeModalTarget, setCreativeModalTarget] = useState<{
    mode: "editor" | "picker";
    slotId: AdSlotId;
    device: CreativeDevice;
  } | null>(null);
  const [multiSlotDraft, setMultiSlotDraft] = useState<{
    creative: AdCreativeAsset;
    currentSlotId: AdSlotId;
    device: CreativeDevice;
  } | null>(null);

  // CRM quick form
  const [advName, setAdvName] = useState("");
  const [advCompany, setAdvCompany] = useState("");
  const [advEmail, setAdvEmail] = useState("");
  const [advPhone, setAdvPhone] = useState("");
  const [advNotes, setAdvNotes] = useState("");

  // Rate card quick form
  const [rcSlot, setRcSlot] = useState<AdSlotId>("AD01");
  const [rcUnit, setRcUnit] = useState<RateUnit>("monthly");
  const [rcInr, setRcInr] = useState("");

  // Package quick form
  const [pkgName, setPkgName] = useState("");
  const [pkgSlots, setPkgSlots] = useState<AdSlotId[]>(["AD01", "AD04"]);
  const [pkgDays, setPkgDays] = useState(30);
  const [pkgInr, setPkgInr] = useState("");

  // Booking quick form
  const [bkTitle, setBkTitle] = useState("");
  const [bkSlot, setBkSlot] = useState<AdSlotId>("AD04");
  const [bkStart, setBkStart] = useState("");
  const [bkEnd, setBkEnd] = useState("");
  const [bkExclusive, setBkExclusive] = useState(false);

  // Billing quick form
  const [invNumber, setInvNumber] = useState("");
  const [invDesc, setInvDesc] = useState("");
  const [invAmountInr, setInvAmountInr] = useState("");
  const [invDue, setInvDue] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await getAdManagerV2State();
      setState(res);
    } catch {
      toast.error(hi ? "विज्ञापन केंद्र डेटा लोड नहीं हो सका।" : "Failed to load Ad Manager data.");
    } finally {
      setLoading(false);
    }
  }, [hi]);

  useEffect(() => {
    if (!initialState) {
      load();
    }
  }, [initialState, load]);

  const toggleSlotInCampaign = (id: AdSlotId) => {
    setCampSlots((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const resetCampaignForm = () => {
    setEditingCampaignId(null);
    setCampName("");
    setCampAdvertiserId("");
    setCampStatus("draft");
    setCampPriority(50);
    setCampDesktopUrl("");
    setCampMobileUrl("");
    setCampDestUrl("");
    setCampAlt("विज्ञापन");
    setCampDevice("all");
    setCampStart("");
    setCampEnd("");
    setCampAllowRepeat(false);
    setCampSlots(["AD01"]);
    setSlotMedia({});
  };

  const startEditCampaign = (c: AdCampaign) => {
    setEditingCampaignId(c.id);
    setCampName(c.name);
    setCampAdvertiserId(c.advertiserId || "");
    setCampStatus(c.status);
    setCampPriority(c.priority);
    setCampDesktopUrl(c.desktopImageUrl);
    setCampMobileUrl(c.mobileImageUrl || "");
    setCampDestUrl(c.destinationUrl);
    setCampAlt(c.altText || "विज्ञापन");
    setCampDevice(c.deviceTarget);
    setCampStart(c.startAt ? c.startAt.slice(0, 16) : "");
    setCampEnd(c.endAt ? c.endAt.slice(0, 16) : "");
    setCampAllowRepeat(Boolean(c.allowRepeatOnPage));
    const list = getCampaignAssignments(c);
    setCampSlots(list.map((a) => a.slotId));
    const nextMedia: typeof slotMedia = {};
    for (const a of list) {
      nextMedia[a.slotId] = {
        desktopImageUrl: a.desktopImageUrl || c.desktopImageUrl || "",
        desktopCreativeId: a.desktopCreativeId || null,
        desktopEnabled: typeof a.desktopEnabled === "boolean" ? a.desktopEnabled : true,
        mobileImageUrl: a.mobileImageUrl || c.mobileImageUrl || "",
        mobileCreativeId: a.mobileCreativeId || null,
        mobileEnabled: typeof a.mobileEnabled === "boolean" ? a.mobileEnabled : Boolean(a.mobileImageUrl || c.mobileImageUrl),
      };
    }
    setSlotMedia(nextMedia);
    setTab("campaigns");
  };

  const applyCreativeToTargets = (
    creative: AdCreativeAsset,
    targets: MultiSlotSelectionKey[]
  ) => {
    const validTargets = targets.filter((t) =>
      isCreativeCompatibleWithSlot(creative, t.slotId, t.device).compatible
    );
    if (validTargets.length === 0) return;

    setCampSlots((prev) => {
      const next = new Set(prev);
      for (const t of validTargets) next.add(t.slotId);
      return Array.from(next);
    });

    setSlotMedia((prev) => {
      const next = { ...prev };
      for (const t of validTargets) {
        const cur = next[t.slotId] || {
          desktopImageUrl: "",
          desktopCreativeId: null,
          desktopEnabled: true,
          mobileImageUrl: "",
          mobileCreativeId: null,
          mobileEnabled: false,
        };
        next[t.slotId] =
          t.device === "desktop"
            ? { ...cur, desktopImageUrl: creative.publicUrl, desktopCreativeId: creative.id, desktopEnabled: true }
            : { ...cur, mobileImageUrl: creative.publicUrl, mobileCreativeId: creative.id, mobileEnabled: true };
      }
      return next;
    });

    if (validTargets.some((t) => t.device === "desktop") && !campDesktopUrl) {
      setCampDesktopUrl(creative.publicUrl);
    }
    if (validTargets.some((t) => t.device === "mobile") && !campMobileUrl) {
      setCampMobileUrl(creative.publicUrl);
    }
  };

  const assignCreativeToSlot = (
    slotId: AdSlotId,
    device: CreativeDevice,
    creative: AdCreativeAsset,
    promptMultiSlot = true
  ) => {
    const check = isCreativeCompatibleWithSlot(creative, slotId, device);
    if (!check.compatible) {
      toast.error(hi ? check.reasonHi || "आयाम मेल नहीं खाते" : check.reasonEn || "Dimension mismatch");
      return;
    }
    applyCreativeToTargets(creative, [{ slotId, device }]);

    // Automatically offer compatible slot reuse when more than 1 slot accepts this exact size
    if (promptMultiSlot) {
      const compatible = getCompatibleSlotsForDimensions(creative.width, creative.height, device);
      if (compatible.length > 1) {
        setMultiSlotDraft({ creative, currentSlotId: slotId, device });
      }
    }
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (campSlots.length === 0) {
      toast.error(hi ? "कम से कम एक स्लॉट चुनें।" : "Select at least one slot.");
      return;
    }

    const fallbackDesktop =
      campSlots.map((id) => slotMedia[id]?.desktopImageUrl).find(Boolean) || campDesktopUrl;
    if (!fallbackDesktop) {
      toast.error(
        hi
          ? "कृपया चयनित स्लॉट के लिए कम से कम एक डेस्कटॉप क्रिएटिव अपलोड या चुनें।"
          : "Please upload or select at least one desktop creative."
      );
      return;
    }

    const fallbackMobile =
      campSlots.map((id) => slotMedia[id]?.mobileImageUrl).find(Boolean) || campMobileUrl || null;

    setBusy(true);
    try {
      const assignments: AdSlotAssignment[] = campSlots.map((slotId) => {
        const m = slotMedia[slotId];
        return {
          slotId,
          enabled: true,
          deviceTarget: campDevice,
          desktopImageUrl: m?.desktopImageUrl || fallbackDesktop,
          desktopCreativeId: m?.desktopCreativeId || null,
          desktopEnabled: m ? m.desktopEnabled : true,
          mobileImageUrl: m?.mobileImageUrl || fallbackMobile || null,
          mobileCreativeId: m?.mobileCreativeId || null,
          mobileEnabled: m ? m.mobileEnabled : Boolean(fallbackMobile),
          priority: campPriority,
        };
      });
      const res = await saveMultiSlotAdCampaign({
        id: editingCampaignId || undefined,
        advertiserId: campAdvertiserId || null,
        name: campName,
        slotId: campSlots[0],
        assignments,
        status: campStatus,
        priority: campPriority,
        desktopImageUrl: fallbackDesktop,
        mobileImageUrl: fallbackMobile,
        altText: campAlt,
        destinationUrl: campDestUrl,
        deviceTarget: campDevice,
        allowRepeatOnPage: campAllowRepeat,
        startAt: campStart ? new Date(campStart).toISOString() : null,
        endAt: campEnd ? new Date(campEnd).toISOString() : null,
      });
      if (!res.success) {
        toast.error(res.error || "Error saving campaign");
        return;
      }
      toast.success(hi ? "अभियान सहेजा गया!" : "Campaign saved!");
      resetCampaignForm();
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    const res = await exportAdReportCsvAction();
    if (!res.success || !res.csv) {
      toast.error(hi ? "CSV निर्यात विफल।" : "CSV export failed.");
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

  const navTabs: Array<{ id: ModuleTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: hi ? "अवलोकन" : "Overview", icon: Eye },
    { id: "inventory", label: hi ? "स्लॉट (AD01–AD11)" : "Inventory", icon: LayoutGrid },
    { id: "campaigns", label: hi ? "अभियान" : "Campaigns", icon: Megaphone },
    { id: "library", label: hi ? "क्रिएटिव लाइब्रेरी" : "Creative Library", icon: Layers },
    { id: "studio", label: hi ? "क्रिएटिव स्टूडियो" : "Creative Studio", icon: Palette },
    { id: "crm", label: hi ? "विज्ञापनदाता CRM" : "Advertiser CRM", icon: Users },
    { id: "calendar", label: hi ? "बुकिंग कैलेंडर" : "Calendar", icon: Calendar },
    { id: "rates", label: hi ? "रेट कार्ड व पैकेज" : "Rates & Packages", icon: Tag },
    { id: "billing", label: hi ? "बिलिंग व भुगतान" : "Billing", icon: CreditCard },
    { id: "analytics", label: hi ? "एनालिटिक्स" : "Analytics", icon: BarChart3 },
    { id: "settings", label: hi ? "सेटिंग्स" : "Settings", icon: Settings },
  ];

  if (loading || !state) {
    return <AdsCentreSkeleton />;
  }

  const { config, advertisers, rateCards, packages, bookings, billing, dailyMetrics, diagnostics } = state;
  const allDiag = [...diagnostics.homepage, ...diagnostics.article, ...diagnostics.magazine_listing];
  const diagMap = new Map(allDiag.map((d) => [d.slotId, d]));

  const totalClicks = dailyMetrics.reduce((s, r) => s + r.clicks, 0);
  const totalImp = dailyMetrics.reduce((s, r) => s + r.impressions, 0);
  const activeCount = config.campaigns.filter((c) => c.status === "active").length;
  const ad04Diag = diagMap.get("AD04");

  const ctrPct = totalImp > 0 ? `${((totalClicks / totalImp) * 100).toFixed(2)}%` : "N/A";
  const collectedPaise = billing.reduce((sum, b) => sum + computeBillingTotals(b).netReceivedPaise, 0);
  const outstandingPaise = billing.reduce((sum, b) => sum + computeBillingTotals(b).outstandingPaise, 0);

  return (
    <div className="space-y-5 pb-12">
      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {/* Commercial Control Room Command Header */}
      <div className="os-glass relative overflow-hidden rounded-3xl border p-5 space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[var(--admin-accent)]/12 blur-3xl"
        />
        <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  config.globalEnabled
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${config.globalEnabled ? "bg-emerald-500" : "bg-zinc-400"}`} />
                {config.globalEnabled ? (hi ? "प्रसारण सक्रिय" : "Serving Active") : hi ? "प्रसारण रुका हुआ" : "Serving Paused"}
              </span>
              <span className="text-xs text-[var(--admin-text-muted)] tabular-nums">
                CTR: <strong className="text-[var(--admin-text)]">{ctrPct}</strong>
              </span>
              <span className="text-xs text-[var(--admin-text-muted)] tabular-nums">
                {hi ? "प्राप्त:" : "Collected:"}{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">{paiseToInrFormatted(collectedPaise)}</strong>
              </span>
              {outstandingPaise > 0 && (
                <span className="text-xs text-[var(--admin-text-muted)] tabular-nums">
                  {hi ? "बकाया:" : "Due:"}{" "}
                  <strong className="text-amber-600 dark:text-amber-400">{paiseToInrFormatted(outstandingPaise)}</strong>
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--admin-text)]">
              {hi ? "विज्ञापन केंद्र" : "Advertising Centre"}
            </h1>
            <p className="text-xs text-[var(--admin-text-muted)]">
              {hi
                ? "स्वतंत्र वाणिज्यिक संचालन कक्ष — बिना क्रॉप क्रिएटिव स्टूडियो, CRM, कैलेंडर और बिलिंग।"
                : "Independent commercial control room — No-Crop Creative Studio, CRM, Calendar & Billing."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-3 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-3 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                await setAdGlobalEnabled(!config.globalEnabled);
                await load();
                setBusy(false);
              }}
              disabled={busy}
              className={`h-8 px-3.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-50 ${
                config.globalEnabled ? "bg-emerald-600 hover:bg-emerald-700" : "bg-zinc-600 hover:bg-zinc-700"
              }`}
            >
              {config.globalEnabled ? (hi ? "विज्ञापन: चालू" : "Global Ads: ON") : hi ? "विज्ञापन: बंद" : "Global Ads: OFF"}
            </button>
          </div>
        </div>

        {/* Segmented Glass 10-Module Pill Rail */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none border-t border-[var(--admin-border)] pt-3">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-[var(--admin-accent)] text-white shadow-sm shadow-[var(--admin-accent-glow)]"
                    : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-soft)] hover:text-[var(--admin-text)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-5">
          {ad04Diag && !ad04Diag.eligible && ad04Diag.suppressedReason === "page_cap_reached" && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>{hi ? "AD04 (फ़ुटर से ठीक पहले) स्थिति:" : "AD04 (Before Footer) Note:"}</strong>{" "}
                {hi
                  ? `होमपेज कैप अभी ${config.pageCaps.homepage} है। उच्च प्राथमिकता वाले स्लॉट (AD01–AD03) सक्रिय होने के कारण AD04 दबा हुआ है। सेटिंग्स टैब में होमपेज कैप 3–4 करें या प्राथमिकता बदलें।`
                  : `Homepage cap is currently ${config.pageCaps.homepage}, suppressing AD04 after higher-priority slots (AD01–AD03). Increase homepage cap in Settings to display AD04.`}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="os-glass rounded-2xl border p-4">
              <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "सक्रिय अभियान" : "Active Campaigns"}</p>
              <p className="text-2xl font-bold mt-1 tabular-nums text-[var(--admin-text)]">{activeCount} / {config.campaigns.length}</p>
            </div>
            <div className="os-glass rounded-2xl border p-4">
              <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "कुल क्लिक" : "Total Clicks"}</p>
              <p className="text-2xl font-bold mt-1 tabular-nums text-[var(--admin-accent)]">{totalClicks.toLocaleString("en-IN")}</p>
            </div>
            <div className="os-glass rounded-2xl border p-4">
              <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "कुल इंप्रेशन" : "Total Impressions"}</p>
              <p className="text-2xl font-bold mt-1 tabular-nums text-[var(--admin-text)]">{totalImp.toLocaleString("en-IN")}</p>
            </div>
            <div className="os-glass rounded-2xl border p-4">
              <p className="text-xs text-[var(--admin-text-muted)]">{hi ? "निजी विज्ञापनदाता" : "Advertisers"}</p>
              <p className="text-2xl font-bold mt-1 tabular-nums text-[var(--admin-text)]">{advertisers.length}</p>
            </div>
          </div>

          <AdAnalyticsCharts hi={hi} campaigns={config.campaigns} dailyMetrics={dailyMetrics} billing={billing} />
        </div>
      )}

      {/* 2. INVENTORY & VISUAL PLACEMENT PREVIEW */}
      {tab === "inventory" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ALL_AD_SLOT_IDS.map((id) => {
            const slot = config.slots[id];
            const spec = AD_SLOT_SPECS[id];
            const diag = diagMap.get(id);
            const activeCamp = diag?.selectedCampaignId
              ? config.campaigns.find((c) => c.id === diag.selectedCampaignId)
              : null;
            return (
              <div
                key={id}
                className="os-glass border rounded-2xl p-4 space-y-3 hover:border-[var(--admin-accent)] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#c2410c]">{id}</span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                        {spec.orientation}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 mt-1">
                      {hi ? spec.locationHi : spec.locationEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await updateAdSlot(id, { enabled: !slot.enabled });
                      await load();
                      setBusy(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold text-white shrink-0 ${
                      slot.enabled ? "bg-emerald-600" : "bg-zinc-400"
                    }`}
                  >
                    {slot.enabled ? "ON" : "OFF"}
                  </button>
                </div>

                {/* Visual Wireframe Preview */}
                {(() => {
                  const assignment = activeCamp?.assignments?.find((a) => a.slotId === id);
                  const desktopPreviewUrl = assignment?.desktopImageUrl || activeCamp?.desktopImageUrl || null;
                  const mobilePreviewUrl = spec.mobileSupported
                    ? assignment?.mobileImageUrl || activeCamp?.mobileImageUrl || null
                    : null;
                  return (
                    <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#1C1E22] p-2.5 flex flex-col items-center justify-center gap-2 min-h-[84px]">
                      {activeCamp && desktopPreviewUrl ? (
                        <>
                          <div className="w-full flex flex-col items-center gap-1">
                            <span className="text-[9px] uppercase tracking-wider font-semibold text-zinc-400">
                              {hi ? "डेस्कटॉप" : "Desktop"} · {spec.desktopWidth}×{spec.desktopHeight}
                            </span>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={desktopPreviewUrl}
                              alt={`${activeCamp.name} desktop`}
                              className="max-h-20 w-auto max-w-full object-contain rounded"
                            />
                          </div>
                          {mobilePreviewUrl && (
                            <div className="w-full pt-2 border-t border-zinc-200/70 dark:border-zinc-700/60 flex flex-col items-center gap-1">
                              <span className="text-[9px] uppercase tracking-wider font-semibold text-zinc-400">
                                {hi ? "मोबाइल" : "Mobile"} · {spec.mobileWidth}×{spec.mobileHeight}
                              </span>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={mobilePreviewUrl}
                                alt={`${activeCamp.name} mobile`}
                                className="max-h-14 w-auto max-w-full object-contain rounded"
                              />
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] font-mono text-zinc-400">
                          {spec.desktopWidth}×{spec.desktopHeight}px
                          {spec.mobileSupported ? ` · Mob ${spec.mobileWidth}×${spec.mobileHeight}` : " · Desktop only"}
                        </span>
                      )}
                    </div>
                  );
                })()}

                <div className="text-[11px] text-zinc-500 space-y-1">
                  <div>
                    {hi ? "आकार:" : "Size:"} <strong className="font-mono">{spec.desktopWidth}×{spec.desktopHeight}</strong>
                    {spec.alternateDesktopPresets.length > 0 && ` (${spec.alternateDesktopPresets.join(", ")})`}
                  </div>
                  <div>
                    {hi ? "स्थिति:" : "Status:"}{" "}
                    {diag?.eligible ? (
                      <span className="text-emerald-600 font-semibold">{hi ? "प्रदर्शित" : "Serving"} ({activeCamp?.name})</span>
                    ) : (
                      <span className="text-amber-600 font-semibold">
                        {(diag?.suppressedReason && (hi ? SUPPRESSION_HI[diag.suppressedReason] : diag.suppressedReason)) || "—"}
                      </span>
                    )}
                  </div>
                  {(hi ? spec.conditionalNoteHi : spec.conditionalNoteEn) && (
                    <div className="text-[10px] text-zinc-400">
                      {hi ? spec.conditionalNoteHi : spec.conditionalNoteEn}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-zinc-200/70 dark:border-[#303238] flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCreativeModalTarget({ mode: "picker", slotId: id, device: "desktop" })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#c2410c] hover:text-[#c2410c] transition-colors cursor-pointer"
                  >
                    <Layers className="w-3 h-3" />
                    {hi ? "डेस्कटॉप लाइब्रेरी" : "Desktop Library"}
                  </button>
                  {spec.mobileSupported && (
                    <button
                      type="button"
                      onClick={() => setCreativeModalTarget({ mode: "picker", slotId: id, device: "mobile" })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#c2410c] hover:text-[#c2410c] transition-colors cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      {hi ? "मोबाइल लाइब्रेरी" : "Mobile Library"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. MULTI-SLOT CAMPAIGN MANAGER */}
      {tab === "campaigns" && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveCampaign}
            className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingCampaignId
                  ? hi ? "अभियान संपादित करें (मल्टी-स्लॉट)" : "Edit Multi-Slot Campaign"
                  : hi ? "नया मल्टी-स्लॉट अभियान बनाएँ" : "New Multi-Slot Campaign"}
              </h3>
              {editingCampaignId && (
                <button type="button" onClick={resetCampaignForm} className="text-zinc-500 underline">
                  {hi ? "नया बनाएँ" : "Cancel edit"}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                required
                placeholder={hi ? "अभियान का नाम" : "Campaign Name"}
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
              <select
                value={campAdvertiserId}
                onChange={(e) => setCampAdvertiserId(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-3 py-2"
              >
                <option value="">{hi ? "विज्ञापनदाता चुनें (वैकल्पिक)" : "Select Advertiser (Optional)"}</option>
                {advertisers.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                value={campStatus}
                onChange={(e) => setCampStatus(e.target.value as AdCampaignStatus)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-3 py-2"
              >
                {(["draft", "scheduled", "active", "paused", "expired", "completed", "archived"] as AdCampaignStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {st.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="font-semibold mb-1.5">{hi ? "स्लॉट चुनें (एक अभियान, अनेक स्लॉट)" : "Assign Multiple Slots"}</p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_AD_SLOT_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleSlotInCampaign(id)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border transition-colors ${
                      campSlots.includes(id)
                        ? "bg-[#c2410c] text-white border-[#c2410c]"
                        : "bg-zinc-50 dark:bg-[#1C1E22] border-zinc-200 dark:border-zinc-700"
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>

            {/* Per-Slot Strict Dimension-Based Creative Assignment */}
            <div className="space-y-3">
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                {hi
                  ? "स्लॉट-आधारित क्रिएटिव असाइनमेंट (सटीक पिक्सेल आयाम अनिवार्य)"
                  : "Per-Slot Creative Assignment (Exact pixel dimensions required)"}
              </p>
              <div className="space-y-3">
                {campSlots.map((slotId) => {
                  const spec = AD_SLOT_SPECS[slotId];
                  const deskReq = getSlotRequiredDimensions(slotId, "desktop");
                  const mobReq = getSlotRequiredDimensions(slotId, "mobile");
                  const m = slotMedia[slotId] || {
                    desktopImageUrl: campDesktopUrl,
                    desktopCreativeId: null,
                    desktopEnabled: true,
                    mobileImageUrl: campMobileUrl,
                    mobileCreativeId: null,
                    mobileEnabled: Boolean(campMobileUrl),
                  };

                  return (
                    <div
                      key={slotId}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#17191C] p-3 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#c2410c]">{slotId}</span>
                          <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {hi ? spec.locationHi : spec.locationEn}
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-500">
                          {hi ? "डेस्कटॉप:" : "Desktop:"} <strong>{deskReq?.label}</strong>
                          {spec.mobileSupported && mobReq ? (
                            <>
                              {" · "}
                              {hi ? "मोबाइल:" : "Mobile:"} <strong>{mobReq.label}</strong>
                            </>
                          ) : (
                            <> · {hi ? "केवल डेस्कटॉप" : "Desktop only"}</>
                          )}
                        </span>
                      </div>

                      <div className={`grid grid-cols-1 ${spec.mobileSupported ? "md:grid-cols-2" : ""} gap-3`}>
                        {/* Desktop Creative */}
                        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#101114] p-2.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[11px]">
                              {hi ? `डेस्कटॉप (${deskReq?.label})` : `Desktop (${deskReq?.label})`}
                            </span>
                            {m.desktopImageUrl && !m.desktopCreativeId && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                                Legacy URL
                              </span>
                            )}
                          </div>
                          {m.desktopImageUrl ? (
                            <div className="h-20 rounded bg-zinc-50 dark:bg-[#17191C] flex items-center justify-center p-1.5 border border-zinc-100 dark:border-zinc-800">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={m.desktopImageUrl} alt={`${slotId} desktop`} className="max-h-16 max-w-full object-contain rounded" />
                            </div>
                          ) : (
                            <div className="h-20 rounded border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-[11px] text-zinc-400">
                              {hi ? "कोई डेस्कटॉप क्रिएटिव नहीं चुना गया" : "No desktop creative selected"}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCreativeModalTarget({ mode: "editor", slotId, device: "desktop" })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#c2410c] text-white text-[11px] font-semibold hover:bg-[#9a3412]"
                            >
                              <Upload className="w-3 h-3" />
                              {hi ? "अपलोड / संपादित" : "Upload / Edit"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setCreativeModalTarget({ mode: "picker", slotId, device: "desktop" })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold hover:border-[#c2410c]"
                            >
                              <Layers className="w-3 h-3" />
                              {hi ? "लाइब्रेरी से चुनें" : "Library"}
                            </button>
                            {m.desktopCreativeId && (() => {
                              const cr = (state.creatives || []).find((c) => c.id === m.desktopCreativeId);
                              if (!cr) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() => setMultiSlotDraft({ creative: cr, currentSlotId: slotId, device: "desktop" })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#c2410c]/10 text-[#c2410c] text-[11px] font-semibold hover:bg-[#c2410c] hover:text-white transition-colors cursor-pointer"
                                >
                                  <Layers className="w-3 h-3" />
                                  {hi ? "अन्य स्लॉट" : "Assign Slots"}
                                </button>
                              );
                            })()}
                            {m.desktopImageUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSlotMedia((prev) => ({
                                    ...prev,
                                    [slotId]: { ...m, desktopImageUrl: "", desktopCreativeId: null },
                                  }))
                                }
                                className="ml-auto text-rose-600 text-[11px] font-semibold hover:underline"
                              >
                                {hi ? "हटाएँ" : "Remove"}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Mobile Creative (only on slots that support mobile) */}
                        {spec.mobileSupported && mobReq && (
                          <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#101114] p-2.5 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[11px]">
                                {hi ? `मोबाइल (${mobReq.label})` : `Mobile (${mobReq.label})`}
                              </span>
                              <label className="inline-flex items-center gap-1 text-[10px] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={m.mobileEnabled}
                                  onChange={(e) =>
                                    setSlotMedia((prev) => ({
                                      ...prev,
                                      [slotId]: { ...m, mobileEnabled: e.target.checked },
                                    }))
                                  }
                                  className="accent-[#c2410c]"
                                />
                                <span>{hi ? "सक्रिय" : "Enabled"}</span>
                              </label>
                            </div>
                            {m.mobileImageUrl ? (
                              <div className="h-20 rounded bg-zinc-50 dark:bg-[#17191C] flex items-center justify-center p-1.5 border border-zinc-100 dark:border-zinc-800">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={m.mobileImageUrl} alt={`${slotId} mobile`} className="max-h-16 max-w-full object-contain rounded" />
                              </div>
                            ) : (
                              <div className="h-20 rounded border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-[11px] text-zinc-400">
                                {hi ? "कोई मोबाइल क्रिएटिव नहीं (वैकल्पिक)" : "No mobile creative (optional)"}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCreativeModalTarget({ mode: "editor", slotId, device: "mobile" })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#c2410c] text-white text-[11px] font-semibold hover:bg-[#9a3412]"
                              >
                                <Upload className="w-3 h-3" />
                                {hi ? "अपलोड / संपादित" : "Upload / Edit"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setCreativeModalTarget({ mode: "picker", slotId, device: "mobile" })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold hover:border-[#c2410c]"
                              >
                                <Layers className="w-3 h-3" />
                                {hi ? "लाइब्रेरी से चुनें" : "Library"}
                              </button>
                              {m.mobileCreativeId && (() => {
                                const cr = (state.creatives || []).find((c) => c.id === m.mobileCreativeId);
                                if (!cr) return null;
                                return (
                                  <button
                                    type="button"
                                    onClick={() => setMultiSlotDraft({ creative: cr, currentSlotId: slotId, device: "mobile" })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#c2410c]/10 text-[#c2410c] text-[11px] font-semibold hover:bg-[#c2410c] hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Layers className="w-3 h-3" />
                                    {hi ? "अन्य स्लॉट" : "Assign Slots"}
                                  </button>
                                );
                              })()}
                              {m.mobileImageUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSlotMedia((prev) => ({
                                      ...prev,
                                      [slotId]: { ...m, mobileImageUrl: "", mobileCreativeId: null, mobileEnabled: false },
                                    }))
                                  }
                                  className="ml-auto text-rose-600 text-[11px] font-semibold hover:underline"
                                >
                                  {hi ? "हटाएँ" : "Remove"}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                required
                placeholder={hi ? "विज्ञापन क्लिक गंतव्य URL (https://... या /...)" : "Destination URL (https://... or /...)"}
                value={campDestUrl}
                onChange={(e) => setCampDestUrl(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
              <input
                placeholder={hi ? "सुलभता विवरण (Alt text)" : "Alt text"}
                value={campAlt}
                onChange={(e) => setCampAlt(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <select
                value={campDevice}
                onChange={(e) => setCampDevice(e.target.value as AdDeviceTarget)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-3 py-2"
              >
                <option value="all">{hi ? "सभी डिवाइस" : "All Devices"}</option>
                <option value="desktop">{hi ? "केवल डेस्कटॉप" : "Desktop Only"}</option>
                <option value="mobile">{hi ? "केवल मोबाइल" : "Mobile Only"}</option>
              </select>
              <input
                type="number"
                value={campPriority}
                onChange={(e) => setCampPriority(Number(e.target.value))}
                placeholder="Priority"
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
              <input
                type="datetime-local"
                value={campStart}
                onChange={(e) => setCampStart(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
              <input
                type="datetime-local"
                value={campEnd}
                onChange={(e) => setCampEnd(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={campAllowRepeat}
                  onChange={(e) => setCampAllowRepeat(e.target.checked)}
                  className="accent-[#c2410c]"
                />
                <span>{hi ? "एक ही पृष्ठ पर दोहराव की अनुमति दें" : "Allow repeat on same page"}</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#c2410c] text-white font-bold hover:bg-[#9a3412] disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {hi ? "अभियान सहेजें" : "Save Campaign"}
              </button>
            </div>
          </form>

          {/* Existing Campaigns Table */}
          <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-[#1C1E22] text-zinc-500 border-b border-zinc-200 dark:border-[#303238]">
                <tr>
                  <th className="p-3">{hi ? "अभियान" : "Campaign"}</th>
                  <th className="p-3">{hi ? "स्लॉट" : "Slots"}</th>
                  <th className="p-3">{hi ? "स्थिति" : "Status"}</th>
                  <th className="p-3 text-right">{hi ? "क्लिक" : "Clicks"}</th>
                  <th className="p-3 text-right">{hi ? "इंप्रेशन" : "Impressions"}</th>
                  <th className="p-3 text-right">{hi ? "कार्य" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {config.campaigns.map((c) => {
                  const slots = getCampaignAssignments(c).map((a) => a.slotId).join(", ");
                  return (
                    <tr key={c.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50">
                      <td className="p-3 font-semibold">{c.name}</td>
                      <td className="p-3 font-mono text-[#c2410c]">{slots}</td>
                      <td className="p-3 uppercase text-[11px] font-bold">{c.status}</td>
                      <td className="p-3 text-right tabular-nums">{c.clicks}</td>
                      <td className="p-3 text-right tabular-nums">{c.impressions}</td>
                      <td className="p-3 text-right space-x-2 whitespace-nowrap">
                        <button type="button" onClick={() => startEditCampaign(c)} className="text-blue-600 font-semibold hover:underline">
                          {hi ? "संपादित" : "Edit"}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteAdCampaign(c.id);
                            await load();
                          }}
                          className="text-rose-600 hover:underline"
                          aria-label="Delete campaign"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3B. CREATIVE LIBRARY */}
      {tab === "library" && (
        <AdCreativeLibraryPanel
          hi={hi}
          creatives={state.creatives || []}
          usageByCreativeId={state.creativeUsage || {}}
          advertisers={advertisers}
          config={config}
          bookings={state.bookings || []}
          rateCards={state.rateCards || []}
          packages={state.packages || []}
          onStartNewCampaignWithSlots={(creative, targets) => {
            resetCampaignForm();
            applyCreativeToTargets(creative, targets);
            setTab("campaigns");
          }}
          onRefresh={load}
        />
      )}

      {/* Campaign Builder Post-Upload / Post-Pick Multi-Slot Assignment Prompt */}
      {multiSlotDraft && (
        <MultiSlotAssignPanel
          hi={hi}
          creative={multiSlotDraft.creative}
          config={config}
          bookings={state.bookings || []}
          rateCards={state.rateCards || []}
          packages={state.packages || []}
          currentSlotId={multiSlotDraft.currentSlotId}
          deviceFilter={multiSlotDraft.device}
          campaignId={editingCampaignId}
          startAt={campStart ? new Date(campStart).toISOString() : null}
          endAt={campEnd ? new Date(campEnd).toISOString() : null}
          asModal
          onApplyDraft={(targets) => {
            applyCreativeToTargets(multiSlotDraft.creative, targets);
            setMultiSlotDraft(null);
          }}
          onClose={() => setMultiSlotDraft(null)}
        />
      )}

      {/* 4. CREATIVE STUDIO */}
      {tab === "studio" && (
        <AdCreativeStudio
          hi={hi}
          onCreativeUploaded={async (_slotId, device, url) => {
            if (device === "desktop") setCampDesktopUrl(url);
            else setCampMobileUrl(url);
            await load();
          }}
          onAssignToSlots={(creative, slotId, device) => {
            setMultiSlotDraft({ creative, currentSlotId: slotId, device });
          }}
        />
      )}

      {/* Per-Slot Direct Creative Editor / Strict Library Picker Modals */}
      {creativeModalTarget?.mode === "editor" && (() => {
        const req = getSlotRequiredDimensions(creativeModalTarget.slotId, creativeModalTarget.device);
        const currentId =
          creativeModalTarget.device === "desktop"
            ? slotMedia[creativeModalTarget.slotId]?.desktopCreativeId
            : slotMedia[creativeModalTarget.slotId]?.mobileCreativeId;
        const editing = currentId
          ? (state.creatives || []).find((c) => c.id === currentId) || null
          : null;
        return (
          <AdCreativeEditorModal
            open
            hi={hi}
            advertisers={advertisers}
            lockedWidth={req?.width || null}
            lockedHeight={req?.height || null}
            defaultDeviceHint={creativeModalTarget.device}
            defaultAdvertiserId={campAdvertiserId || null}
            editingCreative={editing}
            activeUsageCount={
              editing
                ? (state.creativeUsage?.[editing.id] || []).filter((u) => u.campaignStatus !== "archived").length
                : 0
            }
            onClose={() => setCreativeModalTarget(null)}
            onSaved={async (creative) => {
              assignCreativeToSlot(creativeModalTarget.slotId, creativeModalTarget.device, creative);
              await load();
            }}
          />
        );
      })()}

      {creativeModalTarget?.mode === "picker" && (() => {
        const req = getSlotRequiredDimensions(creativeModalTarget.slotId, creativeModalTarget.device);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={hi ? "क्रिएटिव चुनें" : "Select Creative"}
          >
            <div className="w-full max-w-4xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#101114] shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    {hi
                      ? `${creativeModalTarget.slotId} (${creativeModalTarget.device === "mobile" ? "मोबाइल" : "डेस्कटॉप"}) के लिए क्रिएटिव चुनें`
                      : `Select Creative for ${creativeModalTarget.slotId} (${creativeModalTarget.device})`}
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    {hi
                      ? `केवल ठीक ${req?.label || "—"} पिक्सेल वाले क्रिएटिव ही चुने जा सकते हैं।`
                      : `Only creatives matching exactly ${req?.label || "—"} can be assigned.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreativeModalTarget(null)}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto">
                <AdCreativeLibraryPanel
                  hi={hi}
                  creatives={state.creatives || []}
                  usageByCreativeId={state.creativeUsage || {}}
                  advertisers={advertisers}
                  pickerSlotId={creativeModalTarget.slotId}
                  pickerDevice={creativeModalTarget.device}
                  onRefresh={load}
                  onSelectCreative={(cr) => {
                    assignCreativeToSlot(creativeModalTarget.slotId, creativeModalTarget.device, cr);
                    setCreativeModalTarget(null);
                  }}
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. ADVERTISER CRM */}
      {tab === "crm" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              await savePrivateAdvertiser({
                name: advName,
                company: advCompany,
                contactEmail: advEmail,
                contactPhone: advPhone,
                notes: advNotes,
                status: "active",
              });
              setAdvName("");
              setAdvCompany("");
              setAdvEmail("");
              setAdvPhone("");
              setAdvNotes("");
              await load();
              setBusy(false);
              toast.success(hi ? "विज्ञापनदाता सहेजा गया।" : "Advertiser saved.");
            }}
            className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
          >
            <input required placeholder={hi ? "नाम / संस्था" : "Name / Organization"} value={advName} onChange={(e) => setAdvName(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <input placeholder={hi ? "कंपनी" : "Company"} value={advCompany} onChange={(e) => setAdvCompany(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <input type="email" placeholder={hi ? "ईमेल" : "Email"} value={advEmail} onChange={(e) => setAdvEmail(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <input placeholder={hi ? "फ़ोन" : "Phone"} value={advPhone} onChange={(e) => setAdvPhone(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <input placeholder={hi ? "आंतरिक नोट्स" : "Private notes"} value={advNotes} onChange={(e) => setAdvNotes(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded-xl bg-[#c2410c] text-white font-bold px-4 py-2">
              {hi ? "विज्ञापनदाता जोड़ें" : "Add Advertiser"}
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {advertisers.map((a) => (
              <div key={a.id} className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-4 text-xs space-y-1">
                <div className="flex justify-between">
                  <strong className="text-sm">{a.name}</strong>
                  <span className="uppercase text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                    {(a.leadStage || a.status) as AdvertiserLeadStage | string}
                  </span>
                </div>
                {a.company && <p className="text-zinc-500">{a.company}</p>}
                <p className="text-zinc-500">{a.contactEmail || "—"} · {a.contactPhone || "—"}</p>
                {a.notes && <p className="text-zinc-400 italic">{a.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. BOOKING CALENDAR */}
      {tab === "calendar" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const res = await saveBookingAction({
                title: bkTitle,
                slotId: bkSlot,
                device: "all",
                startAt: new Date(bkStart).toISOString(),
                endAt: new Date(bkEnd).toISOString(),
                isExclusive: bkExclusive,
                status: "confirmed",
              });
              if (!res.success) toast.error(res.error);
              else {
                toast.success(hi ? "बुकिंग सहेजी गई।" : "Booking saved.");
                setBkTitle("");
                await load();
              }
              setBusy(false);
            }}
            className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs items-center"
          >
            <input required placeholder={hi ? "बुकिंग शीर्षक" : "Booking Title"} value={bkTitle} onChange={(e) => setBkTitle(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <select value={bkSlot} onChange={(e) => setBkSlot(e.target.value as AdSlotId)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-3 py-2">
              {ALL_AD_SLOT_IDS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input required type="datetime-local" value={bkStart} onChange={(e) => setBkStart(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <input required type="datetime-local" value={bkEnd} onChange={(e) => setBkEnd(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1 whitespace-nowrap">
                <input type="checkbox" checked={bkExclusive} onChange={(e) => setBkExclusive(e.target.checked)} className="accent-[#c2410c]" />
                {hi ? "एक्सक्लूसिव" : "Exclusive"}
              </label>
              <button type="submit" disabled={busy} className="rounded-xl bg-[#c2410c] text-white font-bold px-3 py-2">
                {hi ? "जोड़ें" : "Book"}
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            {bookings.length === 0 ? (
              <p className="p-6 text-center text-zinc-400">{hi ? "अभी कोई बुकिंग नहीं है।" : "No bookings scheduled yet."}</p>
            ) : (
              bookings.map((b) => (
                <div key={b.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#c2410c] mr-2">{b.slotId}</span>
                    <strong>{b.title}</strong>
                    {b.isExclusive && <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">EXCLUSIVE</span>}
                  </div>
                  <div className="text-zinc-500">
                    {formatDateIst(b.startAt)} → {formatDateIst(b.endAt)} (IST)
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 7. RATE CARDS & PACKAGES */}
      {tab === "rates" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold">{hi ? "रेट कार्ड (Rate Cards)" : "Rate Cards"}</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveRateCardAction({
                  slotId: rcSlot,
                  device: "all",
                  unit: rcUnit,
                  amountPaise: inrToPaise(Number(rcInr || 0)),
                  currency: "INR",
                  effectiveFrom: new Date().toISOString(),
                  active: true,
                });
                setRcInr("");
                await load();
                toast.success(hi ? "रेट कार्ड सहेजा गया।" : "Rate card saved.");
              }}
              className="flex flex-wrap gap-2"
            >
              <select value={rcSlot} onChange={(e) => setRcSlot(e.target.value as AdSlotId)} className="rounded-lg border px-2 py-1.5 bg-white dark:bg-[#101114]">
                {ALL_AD_SLOT_IDS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={rcUnit} onChange={(e) => setRcUnit(e.target.value as RateUnit)} className="rounded-lg border px-2 py-1.5 bg-white dark:bg-[#101114]">
                {(["daily", "weekly", "monthly", "fixed", "complimentary", "house"] as RateUnit[]).map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <input type="number" min="0" placeholder="₹ INR" value={rcInr} onChange={(e) => setRcInr(e.target.value)} className="w-28 rounded-lg border px-2 py-1.5 bg-transparent" />
              <button type="submit" className="rounded-lg bg-[#c2410c] text-white font-bold px-3 py-1.5">{hi ? "सहेजें" : "Save"}</button>
            </form>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rateCards.map((r) => (
                <div key={r.id} className="py-2 flex justify-between">
                  <span className="font-mono">{r.slotId} · {r.unit} (v{r.version})</span>
                  <strong>{paiseToInrFormatted(r.amountPaise)}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold">{hi ? "विज्ञापन पैकेज (Packages)" : "Ad Packages"}</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveAdPackageAction({
                  name: pkgName,
                  slotIds: pkgSlots,
                  durationDays: pkgDays,
                  device: "all",
                  pricePaise: inrToPaise(Number(pkgInr || 0)),
                  currency: "INR",
                  active: true,
                });
                setPkgName("");
                setPkgInr("");
                await load();
                toast.success(hi ? "पैकेज सहेजा गया।" : "Package saved.");
              }}
              className="space-y-2"
            >
              <input required placeholder={hi ? "पैकेज नाम" : "Package Name"} value={pkgName} onChange={(e) => setPkgName(e.target.value)} className="w-full rounded-lg border px-2 py-1.5 bg-transparent" />
              <div className="flex gap-2">
                <input type="number" min="1" value={pkgDays} onChange={(e) => setPkgDays(Number(e.target.value))} className="w-20 rounded-lg border px-2 py-1.5 bg-transparent" />
                <input type="number" min="0" placeholder="₹ INR" value={pkgInr} onChange={(e) => setPkgInr(e.target.value)} className="flex-1 rounded-lg border px-2 py-1.5 bg-transparent" />
                <button type="submit" className="rounded-lg bg-[#c2410c] text-white font-bold px-3 py-1.5">{hi ? "बनाएँ" : "Create"}</button>
              </div>
              <div className="flex flex-wrap gap-1">
                {ALL_AD_SLOT_IDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setPkgSlots((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))}
                    className={`px-2 py-0.5 rounded font-mono text-[10px] border ${pkgSlots.includes(s) ? "bg-[#c2410c] text-white border-[#c2410c]" : ""}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </form>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {packages.map((p) => (
                <div key={p.id} className="py-2 flex justify-between">
                  <span><strong>{p.name}</strong> ({p.slotIds.join(", ")} · {p.durationDays}d)</span>
                  <strong>{paiseToInrFormatted(p.pricePaise)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 8. BILLING & PAYMENTS */}
      {tab === "billing" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveBillingRecordAction({
                invoiceNumber: invNumber,
                description: invDesc,
                agreedAmountPaise: inrToPaise(Number(invAmountInr || 0)),
                billedAmountPaise: inrToPaise(Number(invAmountInr || 0)),
                dueDate: invDue || null,
              });
              setInvNumber("");
              setInvDesc("");
              setInvAmountInr("");
              setInvDue("");
              await load();
              toast.success(hi ? "इनवॉइस बनाया गया।" : "Invoice recorded.");
            }}
            className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
          >
            <input required placeholder={hi ? "इनवॉइस #" : "Invoice #"} value={invNumber} onChange={(e) => setInvNumber(e.target.value)} className="rounded-xl border px-3 py-2 bg-transparent" />
            <input required placeholder={hi ? "विवरण" : "Description"} value={invDesc} onChange={(e) => setInvDesc(e.target.value)} className="rounded-xl border px-3 py-2 bg-transparent" />
            <input required type="number" min="0" placeholder="₹ Amount" value={invAmountInr} onChange={(e) => setInvAmountInr(e.target.value)} className="rounded-xl border px-3 py-2 bg-transparent" />
            <input type="date" value={invDue} onChange={(e) => setInvDue(e.target.value)} className="rounded-xl border px-3 py-2 bg-transparent" />
            <button type="submit" className="rounded-xl bg-[#c2410c] text-white font-bold px-4 py-2">{hi ? "इनवॉइस जोड़ें" : "Add Invoice"}</button>
          </form>

          <div className="space-y-3">
            {billing.map((b) => {
              const t = computeBillingTotals(b);
              return (
                <div key={b.id} className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-4 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong className="font-mono">{b.invoiceNumber}</strong> — {b.description}
                    <p className="text-zinc-500 mt-0.5">
                      {hi ? "बिल:" : "Billed:"} {paiseToInrFormatted(b.billedAmountPaise)} ·{" "}
                      {hi ? "प्राप्त:" : "Received:"} {paiseToInrFormatted(t.netReceivedPaise)} ·{" "}
                      {hi ? "बकाया:" : "Due:"} <strong>{paiseToInrFormatted(t.outstandingPaise)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-zinc-100 dark:bg-zinc-800">
                      {t.computedStatus}
                    </span>
                    {t.outstandingPaise > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await addPaymentEntryAction(b.id, {
                            amountPaise: t.outstandingPaise,
                            type: "final",
                            method: "upi",
                            paidAt: new Date().toISOString(),
                          });
                          if (!res.success) toast.error(res.error);
                          else {
                            toast.success(hi ? "भुगतान दर्ज हुआ।" : "Payment recorded.");
                            await load();
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold text-[11px]"
                      >
                        {hi ? "भुगतान पूर्ण चिह्नित करें" : "Mark Paid"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 9. ANALYTICS */}
      {tab === "analytics" && (
        <AdAnalyticsCharts hi={hi} campaigns={config.campaigns} dailyMetrics={dailyMetrics} billing={billing} />
      )}

      {/* 10. SETTINGS & GOVERNANCE */}
      {tab === "settings" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#c2410c]" />
              {hi ? "पृष्ठ विज्ञापन सीमा (Page Caps)" : "Page Advertisement Caps"}
            </h3>
            {(
              [
                ["homepage", hi ? "होमपेज (AD04 हेतु 3 या 4 अनुशंसित)" : "Homepage (3–4 recommended for AD04)"],
                ["article", hi ? "सामान्य लेख" : "Normal Article"],
                ["articleLong", hi ? "लंबा लेख (650+ शब्द)" : "Long Article (650+ words)"],
                ["magazineListing", hi ? "प्रकाशन पुस्तकालय" : "Publications Library"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-2">
                <span>{label}</span>
                <input
                  type="number"
                  min={0}
                  max={6}
                  defaultValue={config.pageCaps[key]}
                  onBlur={async (e) => {
                    await updateAdPageCaps({ [key]: Number(e.target.value) });
                    await load();
                    toast.success(hi ? "सीमा अपडेट हुई।" : "Cap updated.");
                  }}
                  className="w-16 rounded-lg border px-2 py-1 text-center bg-transparent"
                />
              </div>
            ))}
          </div>

          <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-bold">{hi ? "स्थायी रूप से विज्ञापन-मुक्त क्षेत्र" : "Permanently Ad-Free Zones"}</h3>
            <ul className="list-disc pl-5 text-zinc-600 dark:text-zinc-400 space-y-1">
              <li>{hi ? "पत्रिका / PDF / दस्तावेज़ रीडर" : "Magazine / PDF / Document Reader"}</li>
              <li>{hi ? "चौपाल व समुदाय पृष्ठ" : "Chaupal & Community Pages"}</li>
              <li>{hi ? "लॉगिन, पंजीकरण व खाता सुरक्षा" : "Login, Signup & Account Security"}</li>
              <li>{hi ? "उपयोगकर्ता प्रोफ़ाइल व वर्कस्पेस" : "User Profiles & Workspace"}</li>
              <li>{hi ? "CMS, प्रशासन व नीति पृष्ठ" : "CMS, Admin & Institutional Policy Pages"}</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
