"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Edit3,
  ExternalLink,
  Eye,
  LayoutGrid,
  Loader2,
  Megaphone,
  Monitor,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AD_SLOT_SPECS,
  ALL_AD_SLOT_IDS,
  type AdCampaign,
  type AdPageCaps,
  type AdSlotId,
} from "@/lib/ads/adEngine";
import {
  deleteAdCampaign,
  removeAdAssignment,
  setAdGlobalEnabled,
  toggleAdAssignmentEnabled,
  toggleAdCampaignStatus,
  updateAdDeviceControls,
  updateAdPageCaps,
  updateAdSlot,
} from "@/lib/actions/adCenterActions";
import {
  getAdManagerV2State,
  type AdManagerV2State,
} from "@/lib/actions/adManagerActions";
import { AdminWorkspaceNav } from "@/components/admin/ui/primitives";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import AdEditorDrawer from "./AdEditorDrawer";
import {
  extractHostname,
  formatRelativeDateHi,
  getCampaignDeliveryStatus,
  getSlotIdsByPage,
  getSlotOccupants,
  PAGE_LABELS_HI,
  summarizeCampaign,
  type AdPageGroup,
} from "./adUiHelpers";

type MainTab = "ads" | "slots" | "settings";
type StatusFilter = "all" | "active" | "inactive" | "draft";

const PROTECTED_AD_FREE_ZONES = [
  "पत्रिका एवं प्रकाशन रीडर",
  "चौपाल (समुदाय एवं विमर्श)",
  "लॉगिन एवं साइनअप पृष्ठ",
  "खाता एवं गोपनीयता सेटिंग्स",
  "एडमिन एवं CMS कार्यक्षेत्र",
] as const;

function ToggleSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer ${
        checked ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-700"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

export default function AdManagementClient({
  initialState,
}: {
  initialState: AdManagerV2State | null;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [state, setState] = useState<AdManagerV2State | null>(initialState);
  const [loading, setLoading] = useState(!initialState);
  const [tab, setTab] = useState<MainTab>("ads");

  // Ads tab state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Drawer / Modal state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<AdCampaign | null>(null);
  const [previewCampaign, setPreviewCampaign] = useState<AdCampaign | null>(null);
  const [previewSlotId, setPreviewSlotId] = useState<AdSlotId | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdCampaign | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Slots tab filter
  const [slotPageFilter, setSlotPageFilter] = useState<"all" | AdPageGroup>("all");

  // Settings tab local draft for page caps
  const [capsDraft, setCapsDraft] = useState<AdPageCaps>(
    initialState?.config.pageCaps || {
      homepage: 3,
      article: 2,
      articleLong: 3,
      magazineListing: 2,
    }
  );
  const [savingCaps, setSavingCaps] = useState(false);

  const refreshState = useCallback(async () => {
    try {
      const next = await getAdManagerV2State();
      setState(next);
      setCapsDraft(next.config.pageCaps);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "डेटा लोड करने में समस्या आई।");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialState) void refreshState();
  }, [initialState, refreshState]);

  // Close row contextual menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const onDocClick = () => setOpenMenuId(null);
    window.addEventListener("click", onDocClick);
    return () => window.removeEventListener("click", onDocClick);
  }, [openMenuId]);

  const creativeById = useMemo(
    () => new Map((state?.creatives || []).map((c) => [c.id, c])),
    [state?.creatives]
  );

  const campaigns = useMemo(() => state?.config.campaigns || [], [state?.config.campaigns]);

  const totalCount = campaigns.length;
  const activeCount = useMemo(
    () => campaigns.filter((c) => c.status === "active").length,
    [campaigns]
  );
  const inactiveCount = totalCount - activeCount;

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter === "active" && c.status !== "active") return false;
      if (statusFilter === "draft" && c.status !== "draft") return false;
      if (statusFilter === "inactive" && (c.status === "active" || c.status === "draft")) return false;
      if (q) {
        const hay = `${c.name} ${c.destinationUrl} ${c.slotId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, searchQuery, statusFilter]);

  const visibleSlotIds = useMemo(
    () =>
      slotPageFilter === "all" ? [...ALL_AD_SLOT_IDS] : getSlotIdsByPage(slotPageFilter),
    [slotPageFilter]
  );

  // Optimistic toggle helpers (revert automatically on server error)
  const handleToggleCampaign = async (campaign: AdCampaign, nextActive: boolean) => {
    if (!state) return;
    const nextStatus = nextActive ? "active" : "paused";
    const prevStatus = campaign.status;
    setBusyId(`camp:${campaign.id}`);

    setState((prev) =>
      prev
        ? {
            ...prev,
            config: {
              ...prev.config,
              campaigns: prev.config.campaigns.map((c) =>
                c.id === campaign.id ? { ...c, status: nextStatus } : c
              ),
            },
          }
        : prev
    );

    try {
      const res = await toggleAdCampaignStatus(campaign.id, nextStatus);
      if (!res.success) {
        throw new Error(res.error || "स्थिति अपडेट नहीं हो सकी।");
      }
      toast.success(nextActive ? "विज्ञापन सक्रिय किया गया।" : "विज्ञापन निष्क्रिय किया गया।");
      await refreshState();
    } catch (err) {
      setState((prev) =>
        prev
          ? {
              ...prev,
              config: {
                ...prev.config,
                campaigns: prev.config.campaigns.map((c) =>
                  c.id === campaign.id ? { ...c, status: prevStatus } : c
                ),
              },
            }
          : prev
      );
      toast.error(err instanceof Error ? err.message : "स्थिति अपडेट नहीं हो सकी।");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSlot = async (slotId: AdSlotId, nextEnabled: boolean) => {
    if (!state) return;
    const prevEnabled = state.config.slots[slotId].enabled;
    setBusyId(`slot:${slotId}`);

    setState((prev) =>
      prev
        ? {
            ...prev,
            config: {
              ...prev.config,
              slots: {
                ...prev.config.slots,
                [slotId]: { ...prev.config.slots[slotId], enabled: nextEnabled },
              },
            },
          }
        : prev
    );

    try {
      const res = await updateAdSlot(slotId, { enabled: nextEnabled });
      if (!res.success) throw new Error(res.error || "स्लॉट अपडेट नहीं हो सका।");
      toast.success(`${slotId} ${nextEnabled ? "चालू" : "बंद"} किया गया।`);
      await refreshState();
    } catch (err) {
      setState((prev) =>
        prev
          ? {
              ...prev,
              config: {
                ...prev.config,
                slots: {
                  ...prev.config.slots,
                  [slotId]: { ...prev.config.slots[slotId], enabled: prevEnabled },
                },
              },
            }
          : prev
      );
      toast.error(err instanceof Error ? err.message : "स्लॉट अपडेट नहीं हो सका।");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleGlobal = async (next: boolean) => {
    if (!state) return;
    const prevVal = state.config.globalEnabled;
    setBusyId("global");
    setState((prev) =>
      prev ? { ...prev, config: { ...prev.config, globalEnabled: next } } : prev
    );
    try {
      const res = await setAdGlobalEnabled(next);
      if (!res.success) throw new Error(res.error || "अपडेट विफल रहा।");
      toast.success(next ? "ग्लोबल विज्ञापन चालू किए गए।" : "ग्लोबल विज्ञापन बंद किए गए।");
      await refreshState();
    } catch (err) {
      setState((prev) =>
        prev ? { ...prev, config: { ...prev.config, globalEnabled: prevVal } } : prev
      );
      toast.error(err instanceof Error ? err.message : "अपडेट विफल रहा।");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDevice = async (device: "desktop" | "mobile", next: boolean) => {
    if (!state) return;
    const key = device === "desktop" ? "desktopEnabled" : "mobileEnabled";
    const prevVal = state.config[key] !== false;
    setBusyId(`device:${device}`);
    setState((prev) =>
      prev ? { ...prev, config: { ...prev.config, [key]: next } } : prev
    );
    try {
      const res = await updateAdDeviceControls({ [key]: next });
      if (!res.success) throw new Error(res.error || "अपडेट विफल रहा।");
      toast.success(
        `${device === "desktop" ? "डेस्कटॉप" : "मोबाइल"} विज्ञापन ${next ? "चालू" : "बंद"} किए गए।`
      );
      await refreshState();
    } catch (err) {
      setState((prev) =>
        prev ? { ...prev, config: { ...prev.config, [key]: prevVal } } : prev
      );
      toast.error(err instanceof Error ? err.message : "अपडेट विफल रहा।");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCaps = async () => {
    setSavingCaps(true);
    try {
      const res = await updateAdPageCaps(capsDraft);
      if (!res.success) throw new Error(res.error || "सीमाएँ सहेजी नहीं जा सकीं।");
      toast.success("पृष्ठ विज्ञापन सीमाएँ सहेजी गईं।");
      await refreshState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "सीमाएँ सहेजी नहीं जा सकीं।");
    } finally {
      setSavingCaps(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteAdCampaign(deleteTarget.id);
      if (!res.success) throw new Error(res.error || "हटाया नहीं जा सका।");
      toast.success("विज्ञापन हटाया गया।");
      setDeleteTarget(null);
      await refreshState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "हटाया नहीं जा सका।");
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleAssignment = async (campaignId: string, slotId: AdSlotId, next: boolean) => {
    setBusyId(`assign:${campaignId}:${slotId}`);
    try {
      const res = await toggleAdAssignmentEnabled(campaignId, slotId, next);
      if (!res.success) throw new Error(res.error || "अपडेट विफल रहा।");
      toast.success(next ? "असाइनमेंट सक्रिय किया गया।" : "असाइनमेंट रोका गया।");
      await refreshState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "अपडेट विफल रहा।");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveAssignment = async (campaignId: string, slotId: AdSlotId) => {
    setBusyId(`rm:${campaignId}:${slotId}`);
    try {
      const res = await removeAdAssignment(campaignId, slotId);
      if (!res.success) throw new Error(res.error || "हटाया नहीं जा सका।");
      toast.success(`${slotId} से असाइनमेंट हटाया गया।`);
      await refreshState();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "हटाया नहीं जा सका।");
    } finally {
      setBusyId(null);
    }
  };

  if (loading || !state) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#c2410c]" />
      </div>
    );
  }

  const { config } = state;
  const tabs: Array<{ id: MainTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "ads", label: "विज्ञापन", icon: Megaphone },
    { id: "slots", label: "विज्ञापन स्लॉट", icon: LayoutGrid },
    { id: "settings", label: "सेटिंग्स", icon: Settings },
  ];

  const desktopGlobalOn = config.desktopEnabled !== false;
  const mobileGlobalOn = config.mobileEnabled !== false;

  return (
    <div className="space-y-5 pb-12">
      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
            विज्ञापन प्रबंधन
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            विज्ञापन, उनके क्रिएटिव, संगत स्लॉट और ग्लोबल नियंत्रण एक ही स्थान पर।
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCampaign(null);
            setDrawerOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#c2410c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9a3412] transition-colors cursor-pointer shrink-0 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>नया विज्ञापन</span>
        </button>
      </header>

      {/* Global OFF banner (concise & actionable) */}
      {!config.globalEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/25 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <span>
            ग्लोबल विज्ञापन अभी बंद हैं — सक्रिय विज्ञापन सार्वजनिक वेबसाइट पर नहीं दिखेंगे।
          </span>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className="font-semibold text-[#c2410c] hover:underline cursor-pointer"
          >
            सेटिंग्स खोलें →
          </button>
        </div>
      )}

      {/* 3 Primary Tabs with Smooth Active Indicator */}
      <nav
        role="tablist"
        aria-label="विज्ञापन प्रबंधन अनुभाग"
        className="flex items-center gap-1 border-b border-zinc-200 dark:border-[#2C2F36] overflow-x-auto scrollbar-none"
      >
        {tabs.map((tItem) => {
          const Icon = tItem.icon;
          const active = tab === tItem.id;
          return (
            <button
              key={tItem.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(tItem.id)}
              className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "text-[#c2410c]"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tItem.label}</span>
              {active && (
                <motion.span
                  layoutId="adsMainTabIndicator"
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.18,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t-full bg-[#c2410c]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Animated Tab Panels */}
      <AnimatePresence mode="wait" initial={false}>
        {/* TAB 1: ADVERTISEMENTS */}
        {tab === "ads" && (
          <motion.div
            key="tab-ads"
            role="tabpanel"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: "easeOut" }}
            className="space-y-4"
          >
            {/* Maximum 3 Compact Summary Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] px-4 py-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">कुल विज्ञापन</p>
                <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mt-0.5 tabular-nums">
                  {totalCount}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] px-4 py-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">सक्रिय</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {activeCount}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] px-4 py-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">निष्क्रिय</p>
                <p className="text-2xl font-bold text-zinc-600 dark:text-zinc-300 mt-0.5 tabular-nums">
                  {inactiveCount}
                </p>
              </div>
            </div>

            {/* Compact Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="विज्ञापन खोजें..."
                  className="w-full rounded-lg border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#191B20] pl-9 pr-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/30 focus:border-[#c2410c] transition-colors"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {(
                  [
                    { id: "all", label: "सभी" },
                    { id: "active", label: "सक्रिय" },
                    { id: "inactive", label: "निष्क्रिय" },
                    { id: "draft", label: "ड्राफ़्ट" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      statusFilter === f.id
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-[#23252A] dark:text-zinc-300 dark:hover:bg-[#2E3138]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Empty State */}
            {filteredCampaigns.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 dark:border-[#303238] bg-white dark:bg-[#191B20] px-6 py-12 text-center space-y-3">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#c2410c]">
                  <Megaphone className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                  {totalCount === 0
                    ? "अभी कोई विज्ञापन नहीं बनाया गया है।"
                    : "आपकी खोज या फ़िल्टर से कोई विज्ञापन मेल नहीं खाता।"}
                </p>
                {totalCount === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCampaign(null);
                      setDrawerOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c2410c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a3412] transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>पहला विज्ञापन जोड़ें</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                    }}
                    className="text-xs font-semibold text-[#c2410c] hover:underline cursor-pointer"
                  >
                    फ़िल्टर साफ़ करें
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] overflow-visible">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-[#2C2F36] text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        <th className="py-3 pl-4 pr-3">विज्ञापन</th>
                        <th className="py-3 px-3">क्रिएटिव</th>
                        <th className="py-3 px-3">स्लॉट</th>
                        <th className="py-3 px-3">स्थिति</th>
                        <th className="py-3 px-3">अपडेट</th>
                        <th className="py-3 pl-3 pr-4 text-right">कार्रवाई</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-[#262930]">
                      {filteredCampaigns.map((camp) => {
                        const summary = summarizeCampaign(camp, creativeById);
                        const delivery = getCampaignDeliveryStatus(camp, config);
                        const isBusy = busyId === `camp:${camp.id}`;
                        const menuOpen = openMenuId === camp.id;

                        return (
                          <tr
                            key={camp.id}
                            className="hover:bg-zinc-50/70 dark:hover:bg-[#1E2026] transition-colors"
                          >
                            <td className="py-3 pl-4 pr-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="h-11 w-16 shrink-0 rounded-md bg-zinc-100 dark:bg-[#121317] flex items-center justify-center overflow-hidden p-0.5">
                                  {summary.thumbnailUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={summary.thumbnailUrl}
                                      alt={camp.name}
                                      className="max-h-full max-w-full object-contain"
                                    />
                                  ) : (
                                    <Megaphone className="h-4 w-4 text-zinc-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                    {camp.name}
                                  </p>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[220px]">
                                    {extractHostname(camp.destinationUrl)}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                              {summary.creativeCount} क्रिएटिव
                            </td>

                            <td className="py-3 px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                              {summary.slotCount} स्लॉट
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2.5">
                                <ToggleSwitch
                                  checked={camp.status === "active"}
                                  disabled={isBusy}
                                  onChange={(next) => void handleToggleCampaign(camp, next)}
                                  label={`${camp.name} चालू या बंद करें`}
                                />
                                <span
                                  title={delivery.reasonHi}
                                  className={`text-[11px] font-semibold ${
                                    delivery.tone === "emerald"
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : delivery.tone === "amber"
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-zinc-500 dark:text-zinc-400"
                                  }`}
                                >
                                  {delivery.labelHi}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                              {formatRelativeDateHi(camp.updatedAt)}
                            </td>

                            <td className="py-3 pl-3 pr-4">
                              <div className="relative flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCampaign(camp);
                                    setDrawerOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-[#343740] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#c2410c] hover:text-[#c2410c] transition-colors cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>संपादित करें</span>
                                </button>

                                <button
                                  type="button"
                                  aria-label="अन्य विकल्प"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(menuOpen ? null : camp.id);
                                  }}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#282B33] transition-colors cursor-pointer"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>

                                <AnimatePresence>
                                  {menuOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, y: 4, scale: 0.98 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                                      transition={{ duration: prefersReducedMotion ? 0 : 0.12 }}
                                      onClick={(e) => e.stopPropagation()}
                                      className="absolute right-0 top-9 z-30 w-40 rounded-xl border border-zinc-200 dark:border-[#343740] bg-white dark:bg-[#1E2026] shadow-lg py-1"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPreviewCampaign(camp);
                                          setOpenMenuId(null);
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#2A2D36] cursor-pointer"
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                        <span>पूर्वावलोकन</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setDeleteTarget(camp);
                                          setOpenMenuId(null);
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>हटाएँ</span>
                                      </button>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Card List */}
                <div className="md:hidden space-y-2.5">
                  {filteredCampaigns.map((camp) => {
                    const summary = summarizeCampaign(camp, creativeById);
                    const delivery = getCampaignDeliveryStatus(camp, config);
                    const isBusy = busyId === `camp:${camp.id}`;

                    return (
                      <div
                        key={camp.id}
                        className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-3.5 space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="h-12 w-16 shrink-0 rounded-md bg-zinc-100 dark:bg-[#121317] flex items-center justify-center overflow-hidden p-0.5">
                            {summary.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={summary.thumbnailUrl}
                                alt={camp.name}
                                className="max-h-full max-w-full object-contain"
                              />
                            ) : (
                              <Megaphone className="h-4 w-4 text-zinc-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {camp.name}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              {summary.creativeCount} क्रिएटिव · {summary.slotCount} स्लॉट ·{" "}
                              <span
                                className={
                                  delivery.tone === "emerald"
                                    ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                    : delivery.tone === "amber"
                                    ? "text-amber-600 dark:text-amber-400 font-semibold"
                                    : "text-zinc-500"
                                }
                              >
                                {delivery.labelHi}
                              </span>
                            </p>
                          </div>
                          <ToggleSwitch
                            checked={camp.status === "active"}
                            disabled={isBusy}
                            onChange={(next) => void handleToggleCampaign(camp, next)}
                            label={`${camp.name} चालू या बंद करें`}
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-[#262930]">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCampaign(camp);
                              setDrawerOpen(true);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#343740] py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>संपादित करें</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewCampaign(camp)}
                            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-[#343740] px-3 py-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer"
                            aria-label="पूर्वावलोकन"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(camp)}
                            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 dark:border-[#343740] px-3 py-1.5 text-xs text-red-600 cursor-pointer"
                            aria-label="हटाएँ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </motion.div>
        )}

        {/* TAB 2: ADVERTISEMENT SLOTS */}
        {tab === "slots" && (
          <motion.div
            key="tab-slots"
            role="tabpanel"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: "easeOut" }}
            className="space-y-4"
          >
            {/* Page Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {(
                [
                  { id: "all", label: "सभी पृष्ठ" },
                  { id: "homepage", label: "होमपेज" },
                  { id: "article", label: "लेख पृष्ठ" },
                  { id: "magazine_listing", label: "प्रकाशन सूची" },
                ] as const
              ).map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setSlotPageFilter(pg.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    slotPageFilter === pg.id
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-[#23252A] dark:text-zinc-300 dark:hover:bg-[#2E3138]"
                  }`}
                >
                  {pg.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleSlotIds.map((slotId) => {
                const spec = AD_SLOT_SPECS[slotId];
                const slot = config.slots[slotId];
                const occupants = getSlotOccupants(config, slotId);
                const uniqueCampaigns = Array.from(
                  new Map(occupants.map((o) => [o.campaignId, o])).values()
                );
                const isBusy = busyId === `slot:${slotId}`;

                return (
                  <div
                    key={slotId}
                    className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#c2410c]">
                            {slotId}
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {PAGE_LABELS_HI[spec.pageType]}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                          {spec.locationHi}
                        </h3>
                      </div>

                      <ToggleSwitch
                        checked={slot.enabled}
                        disabled={isBusy}
                        onChange={(next) => void handleToggleSlot(slotId, next)}
                        label={`${slotId} स्लॉट चालू या बंद करें`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Monitor className="h-3.5 w-3.5 text-zinc-400" />
                        {spec.desktopWidth}×{spec.desktopHeight}
                      </span>
                      {spec.mobileSupported && spec.mobileWidth && spec.mobileHeight ? (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Smartphone className="h-3.5 w-3.5 text-zinc-400" />
                          {spec.mobileWidth}×{spec.mobileHeight}
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-400">केवल डेस्कटॉप</span>
                      )}
                    </div>

                    {/* Assigned Advertisements */}
                    <div className="pt-2.5 border-t border-zinc-100 dark:border-[#262930] space-y-2 mt-auto">
                      {uniqueCampaigns.length === 0 ? (
                        <p className="text-xs text-zinc-400">कोई विज्ञापन जुड़ा नहीं है।</p>
                      ) : (
                        <div className="space-y-1.5">
                          {uniqueCampaigns.map((occ) => (
                            <div
                              key={`${slotId}-${occ.campaignId}`}
                              className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 dark:bg-[#141519] px-2.5 py-1.5"
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                {occ.imageUrl && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={occ.imageUrl}
                                    alt={occ.campaignName}
                                    className="h-6 w-10 object-contain rounded shrink-0"
                                  />
                                )}
                                <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                                  {occ.campaignName}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyId === `assign:${occ.campaignId}:${slotId}`}
                                  onClick={() =>
                                    void handleToggleAssignment(
                                      occ.campaignId,
                                      slotId,
                                      !occ.assignmentEnabled
                                    )
                                  }
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded cursor-pointer ${
                                    occ.assignmentEnabled
                                      ? "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300"
                                      : "text-zinc-500 bg-zinc-200/70 dark:bg-zinc-800 dark:text-zinc-400"
                                  }`}
                                >
                                  {occ.assignmentEnabled ? "सक्रिय" : "रोका गया"}
                                </button>
                                <button
                                  type="button"
                                  title="इस स्लॉट से हटाएँ"
                                  disabled={busyId === `rm:${occ.campaignId}:${slotId}`}
                                  onClick={() => void handleRemoveAssignment(occ.campaignId, slotId)}
                                  className="text-zinc-400 hover:text-red-600 transition-colors cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {uniqueCampaigns.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewSlotId(slotId)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#c2410c] hover:underline cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>स्लॉट पूर्वावलोकन</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* TAB 3: SETTINGS */}
        {tab === "settings" && (
          <motion.div
            key="tab-settings"
            role="tabpanel"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: "easeOut" }}
            className="max-w-2xl space-y-5"
          >
            {/* Global Controls */}
            <section className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] divide-y divide-zinc-100 dark:divide-[#262930]">
              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    ग्लोबल विज्ञापन
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    बंद करने पर पूरी वेबसाइट पर सभी विज्ञापन तुरंत छुप जाएंगे।
                  </p>
                </div>
                <ToggleSwitch
                  checked={config.globalEnabled}
                  disabled={busyId === "global"}
                  onChange={(next) => void handleToggleGlobal(next)}
                  label="ग्लोबल विज्ञापन चालू या बंद करें"
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    डेस्कटॉप विज्ञापन
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    लैपटॉप और बड़ी स्क्रीन पर योग्य डेस्कटॉप विज्ञापन दिखाएँ।
                  </p>
                </div>
                <ToggleSwitch
                  checked={desktopGlobalOn}
                  disabled={busyId === "device:desktop"}
                  onChange={(next) => void handleToggleDevice("desktop", next)}
                  label="डेस्कटॉप विज्ञापन चालू या बंद करें"
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    मोबाइल विज्ञापन
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    मोबाइल स्क्रीन पर केवल समर्पित 320×100 विज्ञापन दिखाएँ।
                  </p>
                </div>
                <ToggleSwitch
                  checked={mobileGlobalOn}
                  disabled={busyId === "device:mobile"}
                  onChange={(next) => void handleToggleDevice("mobile", next)}
                  label="मोबाइल विज्ञापन चालू या बंद करें"
                />
              </div>
            </section>

            {/* Page-Level Limits */}
            <section className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  प्रति पृष्ठ अधिकतम विज्ञापन सीमा
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  पठन अनुभव को संतुलित रखने के लिए प्रत्येक पृष्ठ पर एक समय में दिखाई देने वाले अधिकतम विज्ञापन।
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    { key: "homepage", label: "होमपेज", max: 6 },
                    { key: "article", label: "सामान्य लेख", max: 4 },
                    { key: "articleLong", label: "लंबा लेख", max: 5 },
                    { key: "magazineListing", label: "प्रकाशन सूची", max: 3 },
                  ] as const
                ).map((item) => (
                  <div key={item.key}>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                      {item.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={item.max}
                      value={capsDraft[item.key]}
                      onChange={(e) =>
                        setCapsDraft((prev) => ({
                          ...prev,
                          [item.key]: Math.max(0, Math.min(item.max, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full rounded-lg border border-zinc-300 dark:border-[#343740] bg-white dark:bg-[#141519] px-3 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingCaps}
                  onClick={() => void handleSaveCaps()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#c2410c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a3412] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {savingCaps ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>सीमाएँ सहेजें</span>
                </button>
              </div>
            </section>

            {/* Protected Ad-Free Zones */}
            <section className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  संरक्षित विज्ञापन-मुक्त क्षेत्र
                </h3>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                इन क्षेत्रों में विज्ञापन स्थायी रूप से बंद रहते हैं ताकि पाठक अनुभव सुरक्षित रहे।
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                {PROTECTED_AD_FREE_ZONES.map((zone) => (
                  <li
                    key={zone}
                    className="flex items-center gap-2 rounded-lg bg-zinc-50 dark:bg-[#141519] px-3 py-2"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>{zone}</span>
                  </li>
                ))}
              </ul>
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unified Creation / Editing Drawer */}
      <AdEditorDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingCampaign(null);
        }}
        config={config}
        creatives={state.creatives}
        editingCampaign={editingCampaign}
        onSaved={refreshState}
      />

      {/* Lightweight Campaign Preview Modal */}
      <AnimatePresence>
        {previewCampaign && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              onClick={() => setPreviewCampaign(null)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              className="relative z-10 w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-serif font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {previewCampaign.name}
                  </h3>
                  <a
                    href={previewCampaign.destinationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#c2410c] hover:underline"
                  >
                    <span>{extractHostname(previewCampaign.destinationUrl)}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewCampaign(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#252830] cursor-pointer"
                  aria-label="बंद करें"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-xl bg-[#FDFCF7] dark:bg-[#101114] border border-zinc-200/70 dark:border-[#2C2F36] p-5 flex flex-col items-center">
                <span className="mb-1.5 text-[10px] font-medium tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                  विज्ञापन
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={summarizeCampaign(previewCampaign, creativeById).thumbnailUrl || previewCampaign.desktopImageUrl}
                  alt={previewCampaign.name}
                  className="block max-h-[380px] w-auto max-w-full object-contain rounded-md"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Lightweight Slot Preview Modal */}
      <AnimatePresence>
        {previewSlotId && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              onClick={() => setPreviewSlotId(null)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              className="relative z-10 w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-serif font-bold text-zinc-900 dark:text-zinc-100">
                    {previewSlotId} — {AD_SLOT_SPECS[previewSlotId].locationHi}
                  </h3>
                  <p className="text-xs font-mono text-zinc-500 mt-0.5">
                    {AD_SLOT_SPECS[previewSlotId].desktopWidth}×{AD_SLOT_SPECS[previewSlotId].desktopHeight}
                    {AD_SLOT_SPECS[previewSlotId].mobileSupported
                      ? ` · मोबाइल ${AD_SLOT_SPECS[previewSlotId].mobileWidth}×${AD_SLOT_SPECS[previewSlotId].mobileHeight}`
                      : " · केवल डेस्कटॉप"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewSlotId(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#252830] cursor-pointer"
                  aria-label="बंद करें"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3">
                {getSlotOccupants(config, previewSlotId).map((occ, idx) => (
                  <div
                    key={`${occ.campaignId}-${occ.device}-${idx}`}
                    className="rounded-xl bg-[#FDFCF7] dark:bg-[#101114] border border-zinc-200/70 dark:border-[#2C2F36] p-4 flex flex-col items-center gap-2"
                  >
                    <div className="w-full flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {occ.campaignName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {occ.device === "mobile" ? (
                          <Smartphone className="h-3 w-3" />
                        ) : (
                          <Monitor className="h-3 w-3" />
                        )}
                        {occ.device === "mobile" ? "मोबाइल" : "डेस्कटॉप"}
                      </span>
                    </div>
                    {occ.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={occ.imageUrl}
                        alt={occ.campaignName}
                        className="block max-h-[320px] w-auto max-w-full object-contain rounded-md"
                      />
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="alertdialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              onClick={() => !deleting && setDeleteTarget(null)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              className="relative z-10 w-full max-w-sm rounded-2xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-5 shadow-2xl space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  विज्ञापन हटाएँ?
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  क्या आप वाकई <strong>{deleteTarget.name}</strong> को हटाना चाहते हैं? इसके क्रिएटिव चित्र लाइब्रेरी में सुरक्षित रहेंगे।
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg border border-zinc-300 dark:border-[#343740] px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
                >
                  {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>हाँ, हटाएँ</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
