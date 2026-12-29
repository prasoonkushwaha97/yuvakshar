"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Archive,
  CheckCircle2,
  Copy,
  Edit2,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  CREATIVE_SIZE_REGISTRY,
  getCompatibleSlotsForDimensions,
  isCreativeCompatibleWithSlot,
  type AdCreativeAsset,
  type CreativeDevice,
  type CreativeUsageRef,
} from "@/lib/ads/creativeRegistry";
import { formatFileSize } from "@/lib/ads/creativeOptimizer";
import type { AdCenterConfig, AdPrivateAdvertiser, AdSlotId } from "@/lib/ads/adEngine";
import type { AdBookingRecord, AdPackage, AdRateCard } from "@/lib/ads/adManagerTypes";
import type { MultiSlotSelectionKey } from "@/lib/ads/multiSlotAssignment";
import {
  archiveAdCreativeAsset,
  deleteAdCreativeAsset,
  duplicateAdCreativeAsset,
} from "@/lib/actions/adCreativeActions";

// Lazy-load heavy Canvas image editor & multi-slot panel only when opened
const AdCreativeEditorModal = dynamic(() => import("./AdCreativeEditorModal"), { ssr: false });
const MultiSlotAssignPanel = dynamic(() => import("./MultiSlotAssignPanel"), { ssr: false });

interface AdCreativeLibraryPanelProps {
  hi: boolean;
  creatives: AdCreativeAsset[];
  usageByCreativeId: Record<string, CreativeUsageRef[]>;
  advertisers: AdPrivateAdvertiser[];
  onRefresh: () => Promise<void>;
  /** Optional strict slot picker mode used inside Campaign Creation/Editing. */
  pickerSlotId?: AdSlotId | null;
  pickerDevice?: CreativeDevice | null;
  onSelectCreative?: (creative: AdCreativeAsset) => void;
  /** Optional Ad Manager state enabling one-click Multi-Slot Assignment directly from Library / post-upload. */
  config?: AdCenterConfig;
  bookings?: AdBookingRecord[];
  rateCards?: AdRateCard[];
  packages?: AdPackage[];
  onStartNewCampaignWithSlots?: (creative: AdCreativeAsset, targets: MultiSlotSelectionKey[]) => void;
}

export default function AdCreativeLibraryPanel({
  hi,
  creatives,
  usageByCreativeId,
  advertisers,
  onRefresh,
  pickerSlotId = null,
  pickerDevice = null,
  onSelectCreative,
  config,
  bookings = [],
  rateCards = [],
  packages = [],
  onStartNewCampaignWithSlots,
}: AdCreativeLibraryPanelProps) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [query, setQuery] = useState("");
  const [sizeFilter, setSizeFilter] = useState<string>("all");
  const [advFilter, setAdvFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "archived" | "all">("active");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCreative, setEditingCreative] = useState<AdCreativeAsset | null>(null);
  const [multiSlotCreative, setMultiSlotCreative] = useState<AdCreativeAsset | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const advertiserName = (id?: string | null) =>
    advertisers.find((a) => a.id === id)?.name || (hi ? "—" : "—");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return creatives.filter((cr) => {
      if (statusFilter !== "all" && cr.status !== statusFilter) return false;
      if (sizeFilter !== "all" && cr.sizeKey !== sizeFilter) return false;
      if (advFilter !== "all" && (cr.advertiserId || "") !== advFilter) return false;
      if (q && !cr.name.toLowerCase().includes(q) && !cr.sizeKey.includes(q)) return false;
      return true;
    });
  }, [creatives, query, sizeFilter, advFilter, statusFilter]);

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    try {
      const res = await duplicateAdCreativeAsset(id);
      if (!res.success) toast.error(res.error || "Failed");
      else {
        toast.success(hi ? "क्रिएटिव की कॉपी बन गई।" : "Creative duplicated.");
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleArchive = async (cr: AdCreativeAsset) => {
    setBusyId(cr.id);
    try {
      const next = cr.status !== "archived";
      const res = await archiveAdCreativeAsset(cr.id, next);
      if (!res.success) toast.error(res.error || "Failed");
      else {
        toast.success(
          next
            ? hi ? "क्रिएटिव संग्रहित किया गया।" : "Creative archived."
            : hi ? "क्रिएटिव पुनर्स्थापित किया गया।" : "Creative restored."
        );
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (cr: AdCreativeAsset) => {
    setBusyId(cr.id);
    try {
      const res = await deleteAdCreativeAsset(cr.id);
      if (!res.success) toast.error(res.error || "Cannot delete");
      else {
        toast.success(hi ? "क्रिएटिव हटाया गया।" : "Creative deleted.");
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 justify-between bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={hi ? "क्रिएटिव खोजें..." : "Search creatives..."}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent pl-8 pr-3 py-1.5"
            />
          </div>

          <select
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
            className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-2.5 py-1.5"
          >
            <option value="all">{hi ? "सभी आयाम" : "All Sizes"}</option>
            {CREATIVE_SIZE_REGISTRY.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={advFilter}
            onChange={(e) => setAdvFilter(e.target.value)}
            className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-2.5 py-1.5"
          >
            <option value="all">{hi ? "सभी विज्ञापनदाता" : "All Advertisers"}</option>
            {advertisers.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "active" | "archived" | "all")}
            className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-2.5 py-1.5"
          >
            <option value="active">{hi ? "सक्रिय" : "Active"}</option>
            <option value="archived">{hi ? "संग्रहित" : "Archived"}</option>
            <option value="all">{hi ? "सभी" : "All"}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              className={`p-1.5 ${view === "grid" ? "bg-[#c2410c] text-white" : "text-zinc-500"}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label="List view"
              className={`p-1.5 ${view === "list" ? "bg-[#c2410c] text-white" : "text-zinc-500"}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingCreative(null);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#c2410c] text-white font-bold hover:bg-[#9a3412]"
          >
            <Plus className="w-3.5 h-3.5" />
            {hi ? "क्रिएटिव अपलोड" : "Upload Creative"}
          </button>
        </div>
      </div>

      {/* Empty */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-10 text-center text-xs text-zinc-500">
          {hi
            ? "कोई क्रिएटिव नहीं मिला। ऊपर 'क्रिएटिव अपलोड' बटन से नया चित्र जोड़ें।"
            : "No creatives found. Click 'Upload Creative' to add one."}
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((cr) => {
            const usage = usageByCreativeId[cr.id] || [];
            const activeUsage = usage.filter((u) => u.campaignStatus !== "archived");
            const compatSlots = getCompatibleSlotsForDimensions(cr.width, cr.height);
            const pickerCheck =
              pickerSlotId && pickerDevice
                ? isCreativeCompatibleWithSlot(cr, pickerSlotId, pickerDevice)
                : null;
            const disabledInPicker = Boolean(pickerCheck && !pickerCheck.compatible);

            return (
              <div
                key={cr.id}
                className={`rounded-2xl border bg-white dark:bg-[#101114] overflow-hidden flex flex-col text-xs ${
                  disabledInPicker
                    ? "border-zinc-200 dark:border-zinc-800 opacity-60"
                    : "border-zinc-200 dark:border-[#303238]"
                }`}
              >
                <div className="h-32 bg-zinc-50 dark:bg-[#17191C] flex items-center justify-center p-2 border-b border-zinc-100 dark:border-zinc-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cr.publicUrl}
                    alt={cr.name}
                    className="max-h-28 max-w-full object-contain rounded"
                  />
                </div>
                <div className="p-3 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">{cr.name}</p>
                    <span className="shrink-0 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200">
                      {cr.width}×{cr.height}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {cr.format.toUpperCase()} · {formatFileSize(cr.sizeBytes)} · {advertiserName(cr.advertiserId)}
                  </p>
                  <p className="text-[11px] text-zinc-500 font-mono">
                    {hi ? "अनुकूल:" : "Fits:"}{" "}
                    {compatSlots.length > 0
                      ? compatSlots.map((s) => s.slotId).filter((v, i, a) => a.indexOf(v) === i).join(", ")
                      : "—"}
                    {" · "}
                    <span className="font-sans">
                      {activeUsage.length} {hi ? "प्लेसमेंट" : "active"}
                    </span>
                  </p>
                  {activeUsage.length > 0 && (
                    <p className="text-[11px] text-[#c2410c] font-mono">
                      {hi ? "असाइन स्लॉट:" : "Assigned:"}{" "}
                      {activeUsage
                        .map((u) => u.slotId)
                        .filter((v, i, a) => a.indexOf(v) === i)
                        .join(", ")}
                    </p>
                  )}

                  {disabledInPicker && pickerCheck?.reasonHi && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      {hi ? pickerCheck.reasonHi : pickerCheck.reasonEn}
                    </p>
                  )}

                  <div className="mt-auto pt-2 flex flex-wrap items-center gap-1.5 border-t border-zinc-100 dark:border-zinc-800">
                    {onSelectCreative ? (
                      <button
                        type="button"
                        disabled={disabledInPicker}
                        onClick={() => onSelectCreative(cr)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#c2410c] text-white font-semibold disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {hi ? "चुनें" : "Select"}
                      </button>
                    ) : null}

                    {config && cr.status === "active" && !onSelectCreative && (
                      <button
                        type="button"
                        onClick={() => setMultiSlotCreative(cr)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#c2410c]/10 text-[#c2410c] font-semibold hover:bg-[#c2410c] hover:text-white transition-colors cursor-pointer"
                        title={hi ? "एकाधिक अनुकूल स्लॉट में असाइन करें" : "Assign to multiple compatible slots"}
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>{hi ? "स्लॉट असाइन" : "Assign"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingCreative(cr);
                        setEditorOpen(true);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-[#c2410c]"
                      title={hi ? "संपादित करें" : "Edit"}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cr.id}
                      onClick={() => handleDuplicate(cr.id)}
                      className="px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700"
                      title={hi ? "कॉपी बनाएँ" : "Duplicate"}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cr.id}
                      onClick={() => handleArchive(cr)}
                      className="px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700"
                      title={cr.status === "archived" ? (hi ? "पुनर्स्थापित" : "Restore") : (hi ? "संग्रहित" : "Archive")}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cr.id}
                      onClick={() => handleDelete(cr)}
                      className="px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-rose-600"
                      title={hi ? "हटाएँ" : "Delete"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-[#1C1E22] text-zinc-500 border-b border-zinc-200 dark:border-[#303238]">
              <tr>
                <th className="p-2.5">{hi ? "क्रिएटिव" : "Creative"}</th>
                <th className="p-2.5">{hi ? "आयाम" : "Dimensions"}</th>
                <th className="p-2.5">{hi ? "प्रारूप" : "Format"}</th>
                <th className="p-2.5">{hi ? "उपयोग" : "Usage"}</th>
                <th className="p-2.5 text-right">{hi ? "कार्य" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {filtered.map((cr) => {
                const activeUsage = (usageByCreativeId[cr.id] || []).filter(
                  (u) => u.campaignStatus !== "archived"
                );
                return (
                  <tr key={cr.id}>
                    <td className="p-2.5 font-semibold">{cr.name}</td>
                    <td className="p-2.5 font-mono">{cr.width} × {cr.height} px</td>
                    <td className="p-2.5 uppercase">{cr.format} · {formatFileSize(cr.sizeBytes)}</td>
                    <td className="p-2.5 tabular-nums">
                      <span>{activeUsage.length}</span>
                      {activeUsage.length > 0 && (
                        <span className="block text-[10px] font-mono text-[#c2410c]">
                          {activeUsage
                            .map((u) => u.slotId)
                            .filter((v, i, a) => a.indexOf(v) === i)
                            .join(", ")}
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-right space-x-2">
                      {config && cr.status === "active" && !onSelectCreative && (
                        <button
                          type="button"
                          onClick={() => setMultiSlotCreative(cr)}
                          className="text-[#c2410c] font-semibold hover:underline cursor-pointer"
                        >
                          {hi ? "स्लॉट असाइन" : "Assign Slots"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCreative(cr);
                          setEditorOpen(true);
                        }}
                        className="text-blue-600 font-semibold hover:underline"
                      >
                        {hi ? "संपादित" : "Edit"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cr)}
                        className="text-rose-600 hover:underline"
                      >
                        {hi ? "हटाएँ" : "Delete"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editorOpen && (
        <AdCreativeEditorModal
          open={editorOpen}
          hi={hi}
          advertisers={advertisers}
          editingCreative={editingCreative}
          activeUsageCount={
            editingCreative
              ? (usageByCreativeId[editingCreative.id] || []).filter(
                  (u) => u.campaignStatus !== "archived"
                ).length
              : 0
          }
          onClose={() => setEditorOpen(false)}
          onSaved={async (savedCreative) => {
            await onRefresh();
            if (config && !onSelectCreative && !editingCreative && savedCreative) {
              setMultiSlotCreative(savedCreative);
            }
          }}
        />
      )}

      {multiSlotCreative && config && (
        <MultiSlotAssignPanel
          hi={hi}
          creative={multiSlotCreative}
          config={config}
          bookings={bookings}
          rateCards={rateCards}
          packages={packages}
          asModal
          onStartNewCampaign={
            onStartNewCampaignWithSlots
              ? (cr, targets) => {
                  setMultiSlotCreative(null);
                  onStartNewCampaignWithSlots(cr, targets);
                }
              : undefined
          }
          onAssigned={onRefresh}
          onClose={() => setMultiSlotCreative(null)}
        />
      )}
    </div>
  );
}
