"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Layers,
  Loader2,
  Monitor,
  Smartphone,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { AdCenterConfig, AdSlotId } from "@/lib/ads/adEngine";
import {
  paiseToInrFormatted,
  type AdBookingRecord,
  type AdPackage,
  type AdRateCard,
} from "@/lib/ads/adManagerTypes";
import type { AdCreativeAsset, CreativeDevice } from "@/lib/ads/creativeRegistry";
import {
  buildCompatibleSlotOptions,
  calculateMultiSlotPricing,
  selectionKey,
  type CompatibleSlotOption,
  type MultiSlotSelectionKey,
} from "@/lib/ads/multiSlotAssignment";
import { assignCreativeToMultipleSlots } from "@/lib/actions/adCreativeActions";

interface MultiSlotAssignPanelProps {
  hi: boolean;
  creative: AdCreativeAsset;
  config: AdCenterConfig;
  bookings?: AdBookingRecord[];
  rateCards?: AdRateCard[];
  packages?: AdPackage[];
  /** Currently targeted slot (selected by default). */
  currentSlotId?: AdSlotId | null;
  /** Restrict compatible list to one device type so desktop/mobile remain independent. */
  deviceFilter?: CreativeDevice;
  /** Optional campaign already selected (for draft mode or pre-selected immediate mode). */
  campaignId?: string | null;
  /** Optional schedule range for overlap checking. */
  startAt?: string | null;
  endAt?: string | null;
  /** If provided, operates in draft mode (Campaign Builder) and calls this immediately. */
  onApplyDraft?: (targets: MultiSlotSelectionKey[]) => void;
  /** If provided, lets admin jump to creating a new campaign pre-filled with selected slots. */
  onStartNewCampaign?: (creative: AdCreativeAsset, targets: MultiSlotSelectionKey[]) => void;
  /** Called after immediate server assignment succeeds. */
  onAssigned?: () => Promise<void> | void;
  onClose?: () => void;
  /** Render as modal dialog when opened from Creative Library / post-upload flow. */
  asModal?: boolean;
}

export default function MultiSlotAssignPanel({
  hi,
  creative,
  config,
  bookings = [],
  rateCards = [],
  packages = [],
  currentSlotId = null,
  deviceFilter,
  campaignId = null,
  startAt = null,
  endAt = null,
  onApplyDraft,
  onStartNewCampaign,
  onAssigned,
  onClose,
  asModal = false,
}: MultiSlotAssignPanelProps) {
  const isDraftMode = Boolean(onApplyDraft);

  const [targetCampaignId, setTargetCampaignId] = useState<string>(
    campaignId || config.campaigns[0]?.id || ""
  );
  const [confirmConflicts, setConfirmConflicts] = useState(false);
  const [busy, setBusy] = useState(false);
  const [discountInr, setDiscountInr] = useState("");

  const activeCampaignObj = useMemo(
    () => config.campaigns.find((c) => c.id === targetCampaignId) || null,
    [config.campaigns, targetCampaignId]
  );

  const effectiveStart = startAt ?? activeCampaignObj?.startAt ?? null;
  const effectiveEnd = endAt ?? activeCampaignObj?.endAt ?? null;
  const durationDays = useMemo(() => {
    if (effectiveStart && effectiveEnd) {
      const diff = Date.parse(effectiveEnd) - Date.parse(effectiveStart);
      if (Number.isFinite(diff) && diff > 0) {
        return Math.max(1, Math.ceil(diff / 86_400_000));
      }
    }
    return 30;
  }, [effectiveStart, effectiveEnd]);

  const options = useMemo(
    () =>
      buildCompatibleSlotOptions(creative, {
        config,
        bookings,
        rateCards,
        currentCampaignId: isDraftMode ? campaignId : targetCampaignId || null,
        startAt: effectiveStart,
        endAt: effectiveEnd,
        deviceFilter,
        durationDays,
      }),
    [creative, config, bookings, rateCards, isDraftMode, campaignId, targetCampaignId, effectiveStart, effectiveEnd, deviceFilter, durationDays]
  );

  // Default selection: current slot if compatible, otherwise first compatible slot
  const defaultKeys = useMemo(() => {
    if (currentSlotId) {
      const match = options.find((o) => o.slotId === currentSlotId);
      if (match) return [selectionKey(match.slotId, match.device)];
    }
    return options[0] ? [selectionKey(options[0].slotId, options[0].device)] : [];
  }, [currentSlotId, options]);

  const [selectedKeys, setSelectedKeys] = useState<string[]>(defaultKeys);

  const desktopOptions = useMemo(() => options.filter((o) => o.device === "desktop"), [options]);
  const mobileOptions = useMemo(() => options.filter((o) => o.device === "mobile"), [options]);

  const selectedTargets = useMemo<MultiSlotSelectionKey[]>(() => {
    const keySet = new Set(selectedKeys);
    return options
      .filter((o) => keySet.has(selectionKey(o.slotId, o.device)))
      .map((o) => ({ slotId: o.slotId, device: o.device }));
  }, [options, selectedKeys]);

  const selectedWithConflicts = useMemo(() => {
    const keySet = new Set(selectedKeys);
    return options.filter((o) => keySet.has(selectionKey(o.slotId, o.device)) && o.conflicts.length > 0);
  }, [options, selectedKeys]);

  const discountPaise = useMemo(() => {
    const parsed = Number(discountInr);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100);
  }, [discountInr]);

  const pricing = useMemo(
    () =>
      calculateMultiSlotPricing({
        selected: selectedTargets,
        rateCards,
        packages,
        durationDays,
        discountPaise,
      }),
    [selectedTargets, rateCards, packages, durationDays, discountPaise]
  );

  const toggleKey = (opt: CompatibleSlotOption) => {
    const k = selectionKey(opt.slotId, opt.device);
    setConfirmConflicts(false);
    setSelectedKeys((prev) => (prev.includes(k) ? prev.filter((item) => item !== k) : [...prev, k]));
  };

  const selectAllCompatible = (subset?: CompatibleSlotOption[]) => {
    const list = subset || options;
    setConfirmConflicts(false);
    setSelectedKeys(list.map((o) => selectionKey(o.slotId, o.device)));
  };

  const selectCurrentOnly = () => {
    setConfirmConflicts(false);
    setSelectedKeys(defaultKeys);
  };

  const clearSelection = () => {
    setConfirmConflicts(false);
    setSelectedKeys([]);
  };

  const handleConfirm = async () => {
    if (selectedTargets.length === 0) {
      toast.error(hi ? "कम से कम एक अनुकूल स्लॉट चुनें।" : "Select at least one compatible slot.");
      return;
    }
    if (selectedWithConflicts.length > 0 && !confirmConflicts) {
      toast.error(
        hi
          ? "टकराव वाले स्लॉट के लिए कृपया पहले पुष्टि बॉक्स चेक करें।"
          : "Please confirm the conflict checkbox before assigning overlapping slots."
      );
      return;
    }

    if (onApplyDraft) {
      onApplyDraft(selectedTargets);
      toast.success(
        hi
          ? `एक ही क्रिएटिव ${selectedTargets.length} अनुकूल स्लॉट में चुना गया।`
          : `Assigned this creative to ${selectedTargets.length} compatible slot(s).`
      );
      onClose?.();
      return;
    }

    if (!targetCampaignId) {
      toast.error(hi ? "कृपया लक्ष्य अभियान चुनें या नया अभियान बनाएँ।" : "Select a target campaign or create a new one.");
      return;
    }

    setBusy(true);
    try {
      const res = await assignCreativeToMultipleSlots({
        creativeId: creative.id,
        campaignId: targetCampaignId,
        targets: selectedTargets,
        confirmConflicts,
      });

      if (res.requiresConfirmation) {
        setConfirmConflicts(false);
        toast.warning(res.error || (hi ? "टकराव पाया गया — कृपया पुष्टि करें।" : "Conflict detected — please confirm."));
        return;
      }

      if (!res.success) {
        toast.error(res.error || (hi ? "असाइनमेंट विफल।" : "Assignment failed."));
        return;
      }

      toast.success(
        hi
          ? `क्रिएटिव सफलतापूर्वक ${res.assignedCount} स्लॉट में असाइन किया गया।`
          : `Creative assigned to ${res.assignedCount} slot(s) with zero duplicate uploads.`
      );
      await onAssigned?.();
      onClose?.();
    } finally {
      setBusy(false);
    }
  };

  const renderStatusBadge = (opt: CompatibleSlotOption) => {
    if (opt.status === "booked_overlap") {
      return (
        <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
          {hi ? "बुकिंग ओवरलैप" : "Booked overlap"}
        </span>
      );
    }
    if (opt.status === "active_other_campaign") {
      return (
        <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
          {hi ? "सक्रिय अभियान" : "Active elsewhere"}
        </span>
      );
    }
    if (opt.status === "assigned_same_campaign") {
      return (
        <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 text-[10px] font-semibold">
          {hi ? "इसी अभियान में" : "Already assigned"}
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
        {hi ? "उपलब्ध" : "Available"}
      </span>
    );
  };

  const renderGroup = (title: string, icon: React.ReactNode, items: CompatibleSlotOption[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
            {icon}
            <span>{title}</span>
            <span className="text-[11px] font-mono text-zinc-500">({items.length})</span>
          </p>
          {desktopOptions.length > 0 && mobileOptions.length > 0 && (
            <button
              type="button"
              onClick={() => selectAllCompatible(items)}
              className="text-[11px] font-semibold text-[#c2410c] hover:underline cursor-pointer"
            >
              {hi ? "समूह के सभी चुनें" : "Select group"}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((opt) => {
            const k = selectionKey(opt.slotId, opt.device);
            const checked = selectedKeys.includes(k);
            const isCurrent = currentSlotId === opt.slotId;
            return (
              <label
                key={k}
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                  checked
                    ? "border-[#c2410c] bg-orange-50/60 dark:bg-[#23252A]"
                    : "border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] hover:border-zinc-300 dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleKey(opt)}
                  className="mt-0.5 accent-[#c2410c] w-4 h-4 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-[#c2410c]">{opt.slotId}</span>
                      {isCurrent && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                          {hi ? "वर्तमान" : "Current"}
                        </span>
                      )}
                      {!opt.slotEnabled && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {hi ? "निष्क्रिय" : "Disabled"}
                        </span>
                      )}
                    </div>
                    {renderStatusBadge(opt)}
                  </div>

                  <p className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 line-clamp-1">
                    {hi ? opt.locationHi : opt.locationEn}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-zinc-500 dark:text-[#A1A1AA]">
                    <span className="font-mono uppercase">
                      {opt.device} · {opt.requiredLabel}
                    </span>
                    <span className="font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                      {opt.rateCard
                        ? paiseToInrFormatted(opt.estimatedRatePaise)
                        : hi
                          ? "दर सेट नहीं"
                          : "No rate card"}
                    </span>
                  </div>

                  {opt.conflicts.length > 0 && (
                    <p className="text-[10px] text-amber-700 dark:text-amber-400 flex items-start gap-1 pt-0.5">
                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">
                        {opt.conflicts.map((c) => c.title).join(", ")}
                      </span>
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  const panelBody = (
    <div className="bg-white dark:bg-[#1C1E22] border border-zinc-200 dark:border-[#303238] rounded-2xl overflow-hidden text-xs text-zinc-900 dark:text-[#F5F5F5] shadow-sm">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-[#303238] flex items-start justify-between gap-3 bg-zinc-50/70 dark:bg-[#151619]">
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-sm flex items-center gap-1.5 text-zinc-900 dark:text-[#F5F5F5]">
            <Layers className="w-4 h-4 text-[#c2410c] shrink-0" />
            <span>
              {hi
                ? "क्या आप इस क्रिएटिव को अन्य अनुकूल विज्ञापन स्लॉट में उपयोग करना चाहते हैं?"
                : "Would you like to use this creative in other compatible advertisement slots?"}
            </span>
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
            {creative.name} · <span className="font-mono">{creative.width} × {creative.height} px</span> ·{" "}
            {hi
              ? "एक ही फ़ाइल बिना डुप्लीकेट अपलोड के साझा होगी।"
              : "Reuses this exact creative ID with zero duplicate uploads or storage objects."}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={hi ? "बंद करें" : "Close"}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-[#23252A] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
        {/* Campaign selector in immediate mode */}
        {!isDraftMode && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-zinc-200 dark:border-[#303238] bg-zinc-50/60 dark:bg-[#151619] p-3">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 shrink-0">
              {hi ? "लक्ष्य अभियान:" : "Target Campaign:"}
            </label>
            <select
              value={targetCampaignId}
              onChange={(e) => {
                setTargetCampaignId(e.target.value);
                setConfirmConflicts(false);
              }}
              className="flex-1 rounded-lg border border-zinc-300 dark:border-[#303238] bg-white dark:bg-[#1C1E22] px-2.5 py-1.5 text-xs"
            >
              {config.campaigns.length === 0 ? (
                <option value="">{hi ? "कोई अभियान उपलब्ध नहीं" : "No campaigns yet"}</option>
              ) : (
                config.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.status})
                  </option>
                ))
              )}
            </select>
            {onStartNewCampaign && (
              <button
                type="button"
                onClick={() => onStartNewCampaign(creative, selectedTargets)}
                className="px-3 py-1.5 rounded-lg border border-[#c2410c] text-[#c2410c] font-semibold hover:bg-orange-50 dark:hover:bg-[#23252A] shrink-0 cursor-pointer"
              >
                {hi ? "+ नया अभियान" : "+ New Campaign"}
              </button>
            )}
          </div>
        )}

        {/* Quick selection buttons */}
        {options.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => selectAllCompatible()}
                  className="px-2.5 py-1.5 rounded-lg border border-[#c2410c]/50 bg-orange-50 dark:bg-[#23252A] text-[#c2410c] font-semibold hover:bg-orange-100 cursor-pointer"
                >
                  {hi ? "सभी अनुकूल स्लॉट चुनें" : "Select All Compatible Slots"}
                </button>
                {currentSlotId && (
                  <button
                    type="button"
                    onClick={selectCurrentOnly}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#151619] hover:border-zinc-400 cursor-pointer"
                  >
                    {hi ? "केवल वर्तमान स्लॉट" : "Current Slot Only"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearSelection}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#151619] text-zinc-600 dark:text-[#A1A1AA] hover:border-zinc-400 cursor-pointer"
                >
                  {hi ? "चयन हटाएँ" : "Clear Selection"}
                </button>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                {hi ? `चयनित स्लॉट: ${selectedTargets.length}` : `Selected: ${selectedTargets.length} slot(s)`}
              </span>
            </div>

            {renderGroup(
              hi ? "डेस्कटॉप स्लॉट" : "Desktop Slots",
              <Monitor className="w-3.5 h-3.5 text-zinc-500" />,
              desktopOptions
            )}
            {renderGroup(
              hi ? "मोबाइल स्लॉट" : "Mobile Slots",
              <Smartphone className="w-3.5 h-3.5 text-zinc-500" />,
              mobileOptions
            )}
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-300 dark:border-[#303238] p-6 text-center text-zinc-500 dark:text-[#A1A1AA]">
            {hi
              ? `AD_SLOT_SPECS में ${creative.width} × ${creative.height} px के लिए कोई अनुकूल स्लॉट नहीं मिला।`
              : `No slots in AD_SLOT_SPECS accept exact dimensions ${creative.width} × ${creative.height} px.`}
          </div>
        )}

        {/* Conflict confirmation gate */}
        {selectedWithConflicts.length > 0 && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
            <p className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {hi
                ? `${selectedWithConflicts.length} चयनित स्लॉट में पहले से सक्रिय अभियान/बुकिंग मौजूद है`
                : `${selectedWithConflicts.length} selected slot(s) have an overlapping booking or active campaign`}
            </p>
            <label className="flex items-start gap-2 cursor-pointer text-[11px] text-amber-900 dark:text-amber-200">
              <input
                type="checkbox"
                checked={confirmConflicts}
                onChange={(e) => setConfirmConflicts(e.target.checked)}
                className="mt-0.5 accent-[#c2410c]"
              />
              <span>
                {hi
                  ? "मैं समझता हूँ कि अन्य अभियान अपने-आप बंद नहीं होंगे; मैं इन स्लॉट्स पर इस क्रिएटिव को जोड़ने की स्पष्ट पुष्टि करता हूँ।"
                  : "I understand other campaigns will NOT be silently overwritten or deactivated; I explicitly confirm adding this creative to these slots."}
              </span>
            </label>
          </div>
        )}

        {/* Pricing summary */}
        {selectedTargets.length > 0 && (
          <div className="rounded-xl border border-zinc-200 dark:border-[#303238] bg-zinc-50/70 dark:bg-[#151619] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#c2410c]" />
                {hi
                  ? `मूल्य अनुमान (${durationDays} दिन)`
                  : `Pricing Estimate (${durationDays} days)`}
              </p>
              <span className="font-bold text-sm tabular-nums text-[#c2410c]">
                {paiseToInrFormatted(pricing.totalPaise)}
              </span>
            </div>

            {pricing.matchedPackage && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {hi
                    ? `पैकेज उपलब्ध: ${pricing.matchedPackage.name} (${paiseToInrFormatted(pricing.matchedPackage.pricePaise)})`
                    : `Matching package: ${pricing.matchedPackage.name} (${paiseToInrFormatted(pricing.matchedPackage.pricePaise)})`}
                </span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-[#A1A1AA] pt-1 border-t border-zinc-200 dark:border-[#303238]">
              <span>
                {hi ? "उप-योग:" : "Subtotal:"}{" "}
                <strong className="text-zinc-800 dark:text-zinc-200 tabular-nums">
                  {paiseToInrFormatted(pricing.subtotalPaise)}
                </strong>
              </span>
              <label className="inline-flex items-center gap-1.5">
                <span>{hi ? "छूट (₹):" : "Discount (₹):"}</span>
                <input
                  type="number"
                  min={0}
                  value={discountInr}
                  onChange={(e) => setDiscountInr(e.target.value)}
                  placeholder="0"
                  className="w-20 rounded-md border border-zinc-300 dark:border-[#303238] bg-white dark:bg-[#1C1E22] px-2 py-0.5 text-right tabular-nums text-[11px]"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Footer confirmation */}
      <div className="px-4 py-3 border-t border-zinc-200 dark:border-[#303238] bg-zinc-50/70 dark:bg-[#151619] flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] inline-flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          {hi ? "एकल संग्रहण · स्वतंत्र एनालिटिक्स" : "Single storage object · Independent analytics"}
        </span>
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="px-3 py-1.5 rounded-xl border border-zinc-300 dark:border-[#303238] text-xs font-medium hover:bg-zinc-100 dark:hover:bg-[#23252A] cursor-pointer"
            >
              {hi ? "रद्द करें" : "Cancel"}
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy || selectedTargets.length === 0 || (!isDraftMode && !targetCampaignId)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#c2410c] hover:bg-[#9a3412] text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>
              {hi
                ? `${selectedTargets.length} स्लॉट में असाइन करें`
                : `Assign to ${selectedTargets.length} Slot${selectedTargets.length === 1 ? "" : "s"}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  if (asModal) {
    return (
      <div
        className="fixed inset-0 z-[130] bg-black/55 flex items-center justify-center p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !busy) onClose?.();
        }}
      >
        <div className="w-full max-w-2xl">{panelBody}</div>
      </div>
    );
  }

  return panelBody;
}
