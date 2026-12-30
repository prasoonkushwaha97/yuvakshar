"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  Layers,
  Loader2,
  Monitor,
  RefreshCw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AD_SLOT_SPECS,
  getCampaignAssignments,
  sanitizeAdDestinationUrl,
  type AdCampaign,
  type AdCampaignStatus,
  type AdCenterConfig,
  type AdSlotAssignment,
  type AdSlotId,
} from "@/lib/ads/adEngine";
import {
  formatDimensionLabel,
  getCompatibleSlotsForDimensions,
  type AdCreativeAsset,
  type CreativeDevice,
} from "@/lib/ads/creativeRegistry";
import { formatFileSize } from "@/lib/ads/creativeOptimizer";
import { saveAdCreativeAsset } from "@/lib/actions/adCreativeActions";
import { saveMultiSlotAdCampaign } from "@/lib/actions/adManagerActions";
import {
  extractHostname,
  getAllSupportedDimensionLabels,
  getSlotOccupants,
  PAGE_LABELS_HI,
  simplifyAspectRatio,
  type AdPageGroup,
} from "./adUiHelpers";

interface DraftCreativeItem {
  localId: string;
  creativeId: string | null;
  name: string;
  url: string;
  width: number;
  height: number;
  sizeBytes: number | null;
  format: string;
  selectedTargets: string[]; // "SLOTID:device"
  confirmedConflicts: string[]; // "SLOTID:device" where user explicitly confirmed overwrite
}

interface AdEditorDrawerProps {
  open: boolean;
  onClose: () => void;
  config: AdCenterConfig;
  creatives: AdCreativeAsset[];
  editingCampaign: AdCampaign | null;
  onSaved: () => Promise<void>;
}

const TARGET_SEP = ":";
const makeTargetKey = (slotId: AdSlotId, device: CreativeDevice) => `${slotId}${TARGET_SEP}${device}`;
const parseTargetKey = (key: string): { slotId: AdSlotId; device: CreativeDevice } => {
  const [slotId, device] = key.split(TARGET_SEP);
  return { slotId: slotId as AdSlotId, device: device === "mobile" ? "mobile" : "desktop" };
};

function detectLocalImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const dims =
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : null;
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

function hydrateDraftCreativesFromCampaign(
  campaign: AdCampaign,
  creativeById: Map<string, AdCreativeAsset>,
  creativeByUrl: Map<string, AdCreativeAsset>
): DraftCreativeItem[] {
  const assignments = getCampaignAssignments(campaign);
  const grouped = new Map<string, DraftCreativeItem>();

  const ensureItem = (
    creative: AdCreativeAsset | undefined,
    fallbackUrl: string,
    slotId: AdSlotId,
    device: CreativeDevice
  ) => {
    const spec = AD_SLOT_SPECS[slotId];
    const url = creative?.publicUrl || fallbackUrl;
    const key = creative?.id ? `id:${creative.id}` : `url:${url}`;
    const width =
      creative?.width ||
      (device === "mobile" && spec.mobileWidth ? spec.mobileWidth : spec.desktopWidth);
    const height =
      creative?.height ||
      (device === "mobile" && spec.mobileHeight ? spec.mobileHeight : spec.desktopHeight);

    let item = grouped.get(key);
    if (!item) {
      item = {
        localId: key,
        creativeId: creative?.id || null,
        name: creative?.name || `${campaign.name} (${width}×${height})`,
        url,
        width,
        height,
        sizeBytes: creative?.sizeBytes ?? null,
        format: creative?.format?.toUpperCase() || "WEBP",
        selectedTargets: [],
        confirmedConflicts: [],
      };
      grouped.set(key, item);
    }
    const targetKey = makeTargetKey(slotId, device);
    if (!item.selectedTargets.includes(targetKey)) {
      item.selectedTargets.push(targetKey);
    }
  };

  for (const a of assignments) {
    const dCreative = a.desktopCreativeId
      ? creativeById.get(a.desktopCreativeId)
      : a.desktopImageUrl
      ? creativeByUrl.get(a.desktopImageUrl)
      : undefined;
    if (dCreative || a.desktopImageUrl) {
      ensureItem(dCreative, a.desktopImageUrl || campaign.desktopImageUrl, a.slotId, "desktop");
    }

    if (AD_SLOT_SPECS[a.slotId]?.mobileSupported) {
      const mCreative = a.mobileCreativeId
        ? creativeById.get(a.mobileCreativeId)
        : a.mobileImageUrl
        ? creativeByUrl.get(a.mobileImageUrl)
        : undefined;
      if (mCreative || a.mobileImageUrl) {
        ensureItem(mCreative, a.mobileImageUrl || "", a.slotId, "mobile");
      }
    }
  }

  return Array.from(grouped.values());
}

export default function AdEditorDrawer({
  open,
  onClose,
  config,
  creatives,
  editingCampaign,
  onSaved,
}: AdEditorDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  const [name, setName] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [status, setStatus] = useState<AdCampaignStatus>("active");
  const [items, setItems] = useState<DraftCreativeItem[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [previewTargetKey, setPreviewTargetKey] = useState<string | null>(null);

  const creativeById = useMemo(
    () => new Map(creatives.map((c) => [c.id, c])),
    [creatives]
  );
  const creativeByUrl = useMemo(
    () => new Map(creatives.map((c) => [c.publicUrl, c])),
    [creatives]
  );
  const activeLibraryCreatives = useMemo(
    () => creatives.filter((c) => c.status === "active"),
    [creatives]
  );

  // Initialize form state whenever drawer opens or editingCampaign changes
  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setShowLibraryPicker(false);
    setUploadProgress(0);
    setUploadingCount(0);

    if (editingCampaign) {
      setName(editingCampaign.name || "");
      setDestinationUrl(editingCampaign.destinationUrl || "");
      setInternalNotes(editingCampaign.internalNotes || "");
      setStatus(
        editingCampaign.status === "active" ||
          editingCampaign.status === "paused" ||
          editingCampaign.status === "draft"
          ? editingCampaign.status
          : "paused"
      );
      const hydrated = hydrateDraftCreativesFromCampaign(
        editingCampaign,
        creativeById,
        creativeByUrl
      );
      setItems(hydrated);
      const expanded: Record<string, boolean> = {};
      hydrated.forEach((it, idx) => {
        expanded[it.localId] = idx === 0;
      });
      setExpandedItems(expanded);
      const firstKey = hydrated[0]?.selectedTargets[0] || null;
      setPreviewTargetKey(firstKey);
    } else {
      setName("");
      setDestinationUrl("");
      setInternalNotes("");
      setStatus("active");
      setItems([]);
      setExpandedItems({});
      setPreviewTargetKey(null);
    }

    const focusTimer = setTimeout(() => titleInputRef.current?.focus(), 120);
    return () => clearTimeout(focusTimer);
  }, [open, editingCampaign, creativeById, creativeByUrl]);

  // Body scroll lock & Escape close
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, saving]);

  const uploadSingleFile = useCallback(
    async (file: File, replaceLocalId?: string | null) => {
      const allowed = new Set(["image/webp", "image/jpeg", "image/png"]);
      if (!allowed.has(file.type)) {
        toast.error(`अमान्य फ़ाइल (${file.name}): केवल JPG, PNG या WebP चित्र अनुमत हैं।`);
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        toast.error(`फ़ाइल बड़ी है (${file.name}): अधिकतम 3 MB अनुमत है।`);
        return;
      }

      const localDims = await detectLocalImageDimensions(file);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", name.trim() ? `${name.trim()} (${localDims ? `${localDims.width}×${localDims.height}` : file.name})` : file.name.replace(/\.[^.]+$/, ""));
      formData.append("deviceHint", localDims && localDims.width <= 360 ? "mobile" : "desktop");

      const res = await saveAdCreativeAsset(formData);
      if (!res.success || !res.creative) {
        toast.error(res.error || `अपलोड विफल: ${file.name}`);
        return;
      }

      const cr = res.creative;
      const newItem: DraftCreativeItem = {
        localId: `id:${cr.id}`,
        creativeId: cr.id,
        name: cr.name,
        url: cr.publicUrl,
        width: cr.width,
        height: cr.height,
        sizeBytes: cr.sizeBytes,
        format: cr.format.toUpperCase(),
        selectedTargets: [],
        confirmedConflicts: [],
      };

      setItems((prev) => {
        if (replaceLocalId) {
          return prev.map((it) => {
            if (it.localId !== replaceLocalId) return it;
            const compatibleSet = new Set(
              getCompatibleSlotsForDimensions(cr.width, cr.height).map((s) =>
                makeTargetKey(s.slotId, s.device)
              )
            );
            const preservedTargets = it.selectedTargets.filter((tk) => compatibleSet.has(tk));
            return {
              ...newItem,
              selectedTargets: preservedTargets,
              confirmedConflicts: it.confirmedConflicts.filter((tk) => preservedTargets.includes(tk)),
            };
          });
        }
        return [...prev, newItem];
      });

      setExpandedItems((prev) => ({ ...prev, [newItem.localId]: true }));
      const firstCompat = getCompatibleSlotsForDimensions(cr.width, cr.height)[0];
      if (firstCompat && !previewTargetKey) {
        setPreviewTargetKey(makeTargetKey(firstCompat.slotId, firstCompat.device));
      }
      toast.success(`क्रिएटिव अपलोड हुआ: ${cr.width} × ${cr.height} px`);
    },
    [name, previewTargetKey]
  );

  const handleFilesSelected = useCallback(
    async (fileList: FileList | null, replaceLocalId?: string | null) => {
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList);
      setUploadingCount(files.length);
      setUploadProgress(15);

      try {
        for (let i = 0; i < files.length; i++) {
          await uploadSingleFile(files[i], i === 0 ? replaceLocalId : null);
          setUploadProgress(Math.round(((i + 1) / files.length) * 100));
        }
      } finally {
        setTimeout(() => {
          setUploadingCount(0);
          setUploadProgress(0);
        }, 250);
      }
    },
    [uploadSingleFile]
  );

  const handleAddFromLibrary = (cr: AdCreativeAsset) => {
    const localId = `id:${cr.id}`;
    if (items.some((it) => it.localId === localId || it.creativeId === cr.id)) {
      toast.info("यह क्रिएटिव पहले से जुड़ा हुआ है।");
      return;
    }
    const newItem: DraftCreativeItem = {
      localId,
      creativeId: cr.id,
      name: cr.name,
      url: cr.publicUrl,
      width: cr.width,
      height: cr.height,
      sizeBytes: cr.sizeBytes,
      format: cr.format.toUpperCase(),
      selectedTargets: [],
      confirmedConflicts: [],
    };
    setItems((prev) => [...prev, newItem]);
    setExpandedItems((prev) => ({ ...prev, [localId]: true }));
    setShowLibraryPicker(false);
    toast.success(`लाइब्रेरी से जोड़ा गया: ${cr.width} × ${cr.height} px`);
  };

  const toggleTarget = (localId: string, targetKey: string, hasConflict: boolean) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.localId !== localId) return it;
        const already = it.selectedTargets.includes(targetKey);
        if (already) {
          return {
            ...it,
            selectedTargets: it.selectedTargets.filter((k) => k !== targetKey),
            confirmedConflicts: it.confirmedConflicts.filter((k) => k !== targetKey),
          };
        }
        return {
          ...it,
          selectedTargets: [...it.selectedTargets, targetKey],
          confirmedConflicts: hasConflict ? it.confirmedConflicts : it.confirmedConflicts,
        };
      })
    );
    setPreviewTargetKey(targetKey);
  };

  const toggleConflictConfirmation = (localId: string, targetKey: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.localId !== localId) return it;
        const exists = it.confirmedConflicts.includes(targetKey);
        return {
          ...it,
          confirmedConflicts: exists
            ? it.confirmedConflicts.filter((k) => k !== targetKey)
            : [...it.confirmedConflicts, targetKey],
        };
      })
    );
  };

  const selectAllCompatible = (localId: string, compatibleKeys: string[]) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.localId !== localId) return it;
        // Only auto-select unoccupied compatible slots to protect existing assignments
        const nextSet = new Set(it.selectedTargets);
        for (const tk of compatibleKeys) {
          const { slotId, device } = parseTargetKey(tk);
          const occupants = getSlotOccupants(config, slotId, editingCampaign?.id).filter(
            (o) => o.device === device && o.status === "active" && o.assignmentEnabled
          );
          if (occupants.length === 0) nextSet.add(tk);
        }
        const addedCount = nextSet.size - it.selectedTargets.length;
        if (addedCount === 0 && compatibleKeys.length > 0) {
          toast.info("अन्य संगत स्लॉट में पहले से विज्ञापन सक्रिय है — उन्हें व्यक्तिगत रूप से पुष्टि करके चुनें।");
        }
        return { ...it, selectedTargets: Array.from(nextSet) };
      })
    );
  };

  const clearItemSelection = (localId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.localId === localId ? { ...it, selectedTargets: [], confirmedConflicts: [] } : it
      )
    );
  };

  const removeCreativeItem = (localId: string) => {
    setItems((prev) => prev.filter((it) => it.localId !== localId));
  };

  const totalSelectedSlots = useMemo(() => {
    const s = new Set<string>();
    for (const it of items) {
      for (const tk of it.selectedTargets) s.add(parseTargetKey(tk).slotId);
    }
    return s.size;
  }, [items]);

  const unconfirmedConflictsCount = useMemo(() => {
    let count = 0;
    for (const it of items) {
      for (const tk of it.selectedTargets) {
        const { slotId, device } = parseTargetKey(tk);
        const occupied = getSlotOccupants(config, slotId, editingCampaign?.id).some(
          (o) => o.device === device && o.status === "active" && o.assignmentEnabled
        );
        if (occupied && !it.confirmedConflicts.includes(tk)) {
          count++;
        }
      }
    }
    return count;
  }, [items, config, editingCampaign?.id]);

  // All selected placement preview options
  const previewOptions = useMemo(() => {
    const list: Array<{
      targetKey: string;
      slotId: AdSlotId;
      device: CreativeDevice;
      creative: DraftCreativeItem;
    }> = [];
    for (const it of items) {
      for (const tk of it.selectedTargets) {
        const { slotId, device } = parseTargetKey(tk);
        list.push({ targetKey: tk, slotId, device, creative: it });
      }
    }
    return list;
  }, [items]);

  const activePreview =
    previewOptions.find((o) => o.targetKey === previewTargetKey) ||
    previewOptions[0] ||
    (items[0]
      ? {
          targetKey: "preview-default",
          slotId: (getCompatibleSlotsForDimensions(items[0].width, items[0].height)[0]?.slotId || "AD01") as AdSlotId,
          device: (getCompatibleSlotsForDimensions(items[0].width, items[0].height)[0]?.device || "desktop") as CreativeDevice,
          creative: items[0],
        }
      : null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("कृपया विज्ञापन का नाम दर्ज करें।");
      return;
    }
    const safeDest = sanitizeAdDestinationUrl(destinationUrl);
    if (!safeDest) {
      setErrorMsg("कृपया मान्य गंतव्य URL दर्ज करें (https://, http:// या / से शुरू)।");
      return;
    }
    if (items.length === 0) {
      setErrorMsg("कृपया कम से कम एक क्रिएटिव चित्र अपलोड करें।");
      return;
    }
    const allTargetsCount = items.reduce((sum, it) => sum + it.selectedTargets.length, 0);
    if (allTargetsCount === 0) {
      setErrorMsg("कृपया कम से कम एक संगत विज्ञापन स्लॉट चुनें।");
      return;
    }
    if (unconfirmedConflictsCount > 0) {
      setErrorMsg(
        `${unconfirmedConflictsCount} चयनित स्लॉट में पहले से सक्रिय विज्ञापन है। कृपया प्रतिस्थापन की पुष्टि करें।`
      );
      return;
    }

    // Build consolidated slot assignments map (supports multiple creatives per single advertisement)
    const assignmentMap = new Map<AdSlotId, AdSlotAssignment>();
    for (const it of items) {
      for (const tk of it.selectedTargets) {
        const { slotId, device } = parseTargetKey(tk);
        const current = assignmentMap.get(slotId) || {
          slotId,
          enabled: true,
          deviceTarget: "all",
          desktopImageUrl: null,
          mobileImageUrl: null,
          desktopCreativeId: null,
          mobileCreativeId: null,
          desktopEnabled: false,
          mobileEnabled: false,
          priority: editingCampaign?.priority ?? 50,
        };
        if (device === "desktop") {
          current.desktopImageUrl = it.url;
          current.desktopCreativeId = it.creativeId;
          current.desktopEnabled = true;
        } else {
          current.mobileImageUrl = it.url;
          current.mobileCreativeId = it.creativeId;
          current.mobileEnabled = true;
        }
        if (current.desktopEnabled && current.mobileEnabled) current.deviceTarget = "all";
        else if (current.mobileEnabled) current.deviceTarget = "mobile";
        else current.deviceTarget = "desktop";
        assignmentMap.set(slotId, current);
      }
    }

    const assignments = Array.from(assignmentMap.values());
    const hasDesktop = assignments.some((a) => a.desktopEnabled);
    const hasMobile = assignments.some((a) => a.mobileEnabled);
    const fallbackDesktop =
      assignments.find((a) => a.desktopImageUrl)?.desktopImageUrl || items[0].url;
    const fallbackMobile = assignments.find((a) => a.mobileImageUrl)?.mobileImageUrl || null;

    setSaving(true);
    try {
      const res = await saveMultiSlotAdCampaign({
        id: editingCampaign?.id,
        advertiserId: editingCampaign?.advertiserId || null,
        name: name.trim(),
        slotId: assignments[0].slotId,
        assignments,
        status,
        priority: editingCampaign?.priority ?? 50,
        desktopImageUrl: fallbackDesktop,
        mobileImageUrl: fallbackMobile,
        altText: name.trim(),
        destinationUrl: safeDest,
        label: editingCampaign?.label || "विज्ञापन",
        deviceTarget: hasDesktop && hasMobile ? "all" : hasMobile ? "mobile" : "desktop",
        excludedCategories: editingCampaign?.excludedCategories || [],
        targetCategories: editingCampaign?.targetCategories || [],
        allowRepeatOnPage: editingCampaign?.allowRepeatOnPage ?? false,
        internalNotes: internalNotes.trim(),
        startAt: editingCampaign?.startAt || null,
        endAt: editingCampaign?.endAt || null,
      });

      if (!res.success) {
        setErrorMsg(res.error || "विज्ञापन सहेजते समय त्रुटि आई।");
        return;
      }

      toast.success(editingCampaign ? "विज्ञापन अपडेट किया गया।" : "नया विज्ञापन सफलतापूर्वक बन गया।");
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const supportedDimsHint = getAllSupportedDimensionLabels().join(", ");

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ad-editor-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            onClick={() => !saving && onClose()}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          {/* Slide-over Drawer */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { x: "100%", opacity: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: "100%", opacity: 0.96 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-full max-w-[1040px] flex-col bg-[#FDFCF7] dark:bg-[#141519] shadow-2xl border-l border-zinc-200 dark:border-[#2C2F36]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-[#2C2F36] px-5 py-4 shrink-0 bg-white/80 dark:bg-[#181A1F]/90 backdrop-blur-sm">
              <div className="min-w-0">
                <h2
                  id="ad-editor-title"
                  className="text-lg font-serif font-bold text-zinc-900 dark:text-zinc-100 truncate"
                >
                  {editingCampaign ? "विज्ञापन संपादित करें" : "नया विज्ञापन"}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  एक विज्ञापन में अनेक क्रिएटिव जोड़ें और संगत स्लॉट स्वतः चुनें।
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="बंद करें"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 dark:border-[#303238] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#23252A] transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Unified Form Sections */}
                  <div className="lg:col-span-7 space-y-6">
                    {errorMsg && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    {/* Section A: Basic Information */}
                    <section className="space-y-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        1. मूल जानकारी
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                            विज्ञापन का नाम <span className="text-[#c2410c]">*</span>
                          </label>
                          <input
                            ref={titleInputRef}
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="उदाहरण: GeoDoctrine"
                            maxLength={140}
                            className="w-full rounded-lg border border-zinc-300 dark:border-[#343740] bg-white dark:bg-[#1C1E22] px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/40 focus:border-[#c2410c] transition-colors"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                            गंतव्य URL <span className="text-[#c2410c]">*</span>
                          </label>
                          <input
                            type="text"
                            value={destinationUrl}
                            onChange={(e) => setDestinationUrl(e.target.value)}
                            placeholder="https://example.com/"
                            className="w-full rounded-lg border border-zinc-300 dark:border-[#343740] bg-white dark:bg-[#1C1E22] px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/40 focus:border-[#c2410c] transition-colors"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                            स्थिति
                          </label>
                          <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value as AdCampaignStatus)}
                            className="w-full rounded-lg border border-zinc-300 dark:border-[#343740] bg-white dark:bg-[#1C1E22] px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/40 focus:border-[#c2410c] transition-colors"
                          >
                            <option value="active">सक्रिय</option>
                            <option value="paused">निष्क्रिय</option>
                            <option value="draft">ड्राफ़्ट</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200 mb-1.5">
                            आंतरिक टिप्पणी <span className="text-zinc-400 font-normal">(वैकल्पिक)</span>
                          </label>
                          <input
                            type="text"
                            value={internalNotes}
                            onChange={(e) => setInternalNotes(e.target.value)}
                            placeholder="संक्षिप्त संदर्भ..."
                            maxLength={400}
                            className="w-full rounded-lg border border-zinc-300 dark:border-[#343740] bg-white dark:bg-[#1C1E22] px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/40 focus:border-[#c2410c] transition-colors"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Section B: Creatives & Intelligent Slot Matching */}
                    <section className="space-y-3.5 pt-2 border-t border-zinc-200/80 dark:border-[#2C2F36]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          2. विज्ञापन क्रिएटिव एवं स्लॉट
                        </h3>
                        {activeLibraryCreatives.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowLibraryPicker((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c2410c] hover:text-[#9a3412] transition-colors cursor-pointer"
                          >
                            <Layers className="h-3.5 w-3.5" />
                            <span>{showLibraryPicker ? "लाइब्रेरी छुपाएँ" : "लाइब्रेरी से जोड़ें"}</span>
                          </button>
                        )}
                      </div>

                      {/* Optional Library Picker (Progressive Disclosure) */}
                      <AnimatePresence initial={false}>
                        {showLibraryPicker && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="rounded-xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-3">
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-2">
                                मौजूदा अपलोड किए गए क्रिएटिव को पुनः उपयोग करने के लिए चुनें:
                              </p>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                                {activeLibraryCreatives.map((cr) => {
                                  const alreadyAdded = items.some((it) => it.creativeId === cr.id);
                                  return (
                                    <button
                                      key={cr.id}
                                      type="button"
                                      disabled={alreadyAdded}
                                      onClick={() => handleAddFromLibrary(cr)}
                                      className="flex flex-col items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#303238] p-2 text-left hover:border-[#c2410c] transition-colors disabled:opacity-45 cursor-pointer"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={cr.publicUrl}
                                        alt={cr.name}
                                        className="h-11 w-full object-contain rounded"
                                      />
                                      <span className="w-full truncate text-[10px] font-mono text-zinc-600 dark:text-zinc-300 text-center">
                                        {cr.width}×{cr.height}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Drag & Drop Upload Zone */}
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragging(false);
                          void handleFilesSelected(e.dataTransfer.files);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
                          dragging
                            ? "border-[#c2410c] bg-orange-50/70 dark:bg-orange-950/20"
                            : "border-zinc-300 dark:border-[#3A3E47] bg-white dark:bg-[#191B20] hover:border-[#c2410c]/70"
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/webp,image/png,image/jpeg"
                          className="hidden"
                          onChange={(e) => {
                            void handleFilesSelected(e.target.files);
                            e.target.value = "";
                          }}
                        />
                        <input
                          ref={replaceInputRef}
                          type="file"
                          accept="image/webp,image/png,image/jpeg"
                          className="hidden"
                          onChange={(e) => {
                            void handleFilesSelected(e.target.files, replaceTargetIdRef.current);
                            replaceTargetIdRef.current = null;
                            e.target.value = "";
                          }}
                        />

                        {uploadingCount > 0 ? (
                          <div className="w-full max-w-xs space-y-2">
                            <div className="flex items-center justify-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                              <Loader2 className="h-4 w-4 animate-spin text-[#c2410c]" />
                              <span>{uploadingCount} चित्र अपलोड हो रहा है... ({uploadProgress}%)</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                              <div
                                className="h-full bg-[#c2410c] transition-all duration-200"
                                style={{ width: `${uploadProgress}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#c2410c]">
                              <Upload className="h-4 w-4" />
                            </div>
                            <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                              एक या अनेक क्रिएटिव चित्र यहाँ छोड़ें या चुनें
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              WebP, PNG, JPG · अधिकतम 3 MB · आयाम और संगत स्लॉट स्वतः पहचाने जाएंगे
                            </p>
                          </>
                        )}
                      </div>

                      {/* Uploaded Creative Items with Auto-Detected Compatible Slots */}
                      <div className="space-y-3">
                        <AnimatePresence initial={false}>
                          {items.map((item) => {
                            const compat = getCompatibleSlotsForDimensions(item.width, item.height);
                            const compatKeys = compat.map((c) => makeTargetKey(c.slotId, c.device));
                            const isExpanded = Boolean(expandedItems[item.localId]);
                            const ratio = simplifyAspectRatio(item.width, item.height);

                            // Group compatible slots by page -> device
                            const pageGroups = new Map<
                              AdPageGroup,
                              Array<{ slotId: AdSlotId; device: CreativeDevice; key: string }>
                            >();
                            for (const c of compat) {
                              const pg = AD_SLOT_SPECS[c.slotId].pageType;
                              const arr = pageGroups.get(pg) || [];
                              arr.push({
                                slotId: c.slotId,
                                device: c.device,
                                key: makeTargetKey(c.slotId, c.device),
                              });
                              pageGroups.set(pg, arr);
                            }

                            return (
                              <motion.div
                                key={item.localId}
                                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                                transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                                className="rounded-xl border border-zinc-200 dark:border-[#2F323A] bg-white dark:bg-[#191B20] overflow-hidden"
                              >
                                {/* Creative Summary Row */}
                                <div className="flex items-center gap-3 p-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedItems((prev) => ({
                                        ...prev,
                                        [item.localId]: !prev[item.localId],
                                      }))
                                    }
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#252830] cursor-pointer"
                                    aria-label={isExpanded ? "संक्षिप्त करें" : "स्लॉट देखें"}
                                  >
                                    {isExpanded ? (
                                      <ChevronDown className="h-4 w-4" />
                                    ) : (
                                      <ChevronRight className="h-4 w-4" />
                                    )}
                                  </button>

                                  <div className="h-12 w-20 shrink-0 rounded-md bg-zinc-100 dark:bg-[#121317] flex items-center justify-center overflow-hidden p-1">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={item.url}
                                      alt={item.name}
                                      className="max-h-full max-w-full object-contain"
                                    />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                        {item.width} × {item.height} px
                                      </span>
                                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                        अनुपात {ratio} · {item.format}
                                        {item.sizeBytes ? ` · ${formatFileSize(item.sizeBytes)}` : ""}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                                      {compat.length > 0 ? (
                                        <>
                                          <strong className="text-emerald-700 dark:text-emerald-400">
                                            {compat.length} संगत स्लॉट
                                          </strong>
                                          {" · "}
                                          <strong className="text-[#c2410c]">
                                            {item.selectedTargets.length} चयनित
                                          </strong>
                                        </>
                                      ) : (
                                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                                          कोई संगत स्लॉट नहीं मिला
                                        </span>
                                      )}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        replaceTargetIdRef.current = item.localId;
                                        replaceInputRef.current?.click();
                                      }}
                                      title="चित्र बदलें"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#252830] hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                                    >
                                      <RefreshCw className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeCreativeItem(item.localId)}
                                      title="हटाएँ"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Compatible Slot Selector (Expanded) */}
                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                                      className="overflow-hidden border-t border-zinc-200/80 dark:border-[#2C2F36]"
                                    >
                                      <div className="p-3 bg-zinc-50/70 dark:bg-[#15171C] space-y-3">
                                        {compat.length === 0 ? (
                                          <div className="text-xs text-amber-700 dark:text-amber-300 space-y-1">
                                            <p className="font-medium">
                                              यह चित्र ({item.width} × {item.height} px) किसी वर्तमान स्लॉट से मेल नहीं खाता।
                                            </p>
                                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                              उपलब्ध स्लॉट आकार: {supportedDimsHint}
                                            </p>
                                          </div>
                                        ) : (
                                          <>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                              <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                                                संगत स्लॉट चुनें ({item.selectedTargets.length}/{compat.length})
                                              </span>
                                              <div className="flex items-center gap-3">
                                                <button
                                                  type="button"
                                                  onClick={() => selectAllCompatible(item.localId, compatKeys)}
                                                  title="केवल खाली संगत स्लॉट चुनें; पहले से सक्रिय स्लॉट सुरक्षित रहेंगे"
                                                  className="text-[11px] font-semibold text-[#c2410c] hover:underline cursor-pointer"
                                                >
                                                  सभी खाली चुनें
                                                </button>
                                                {item.selectedTargets.length > 0 && (
                                                  <button
                                                    type="button"
                                                    onClick={() => clearItemSelection(item.localId)}
                                                    className="text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:underline cursor-pointer"
                                                  >
                                                    चयन हटाएँ
                                                  </button>
                                                )}
                                              </div>
                                            </div>

                                            <div className="space-y-2.5">
                                              {Array.from(pageGroups.entries()).map(([pageGroup, slots]) => (
                                                <div key={pageGroup} className="space-y-1.5">
                                                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                                    {PAGE_LABELS_HI[pageGroup]}
                                                  </p>
                                                  <div className="space-y-1.5">
                                                    {slots.map(({ slotId, device, key }) => {
                                                      const spec = AD_SLOT_SPECS[slotId];
                                                      const slotEnabled = Boolean(config.slots[slotId]?.enabled);
                                                      const checked = item.selectedTargets.includes(key);
                                                      const occupants = getSlotOccupants(
                                                        config,
                                                        slotId,
                                                        editingCampaign?.id
                                                      ).filter(
                                                        (o) =>
                                                          o.device === device &&
                                                          o.status === "active" &&
                                                          o.assignmentEnabled
                                                      );
                                                      const hasConflict = occupants.length > 0;
                                                      const confirmed = item.confirmedConflicts.includes(key);
                                                      const reqW =
                                                        device === "mobile" && spec.mobileWidth
                                                          ? spec.mobileWidth
                                                          : spec.desktopWidth;
                                                      const reqH =
                                                        device === "mobile" && spec.mobileHeight
                                                          ? spec.mobileHeight
                                                          : spec.desktopHeight;

                                                      return (
                                                        <div
                                                          key={key}
                                                          className={`rounded-lg border px-2.5 py-2 transition-colors ${
                                                            checked
                                                              ? "border-[#c2410c]/60 bg-orange-50/50 dark:bg-orange-950/15"
                                                              : "border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20]"
                                                          }`}
                                                        >
                                                          <label className="flex items-start gap-2.5 cursor-pointer">
                                                            <input
                                                              type="checkbox"
                                                              checked={checked}
                                                              onChange={() =>
                                                                toggleTarget(item.localId, key, hasConflict)
                                                              }
                                                              className="mt-0.5 h-4 w-4 rounded accent-[#c2410c] shrink-0"
                                                            />
                                                            <div className="min-w-0 flex-1">
                                                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                                <span className="font-mono text-[11px] font-bold text-[#c2410c]">
                                                                  {slotId}
                                                                </span>
                                                                <span className="text-xs font-medium text-zinc-800 dark:text-zinc-100">
                                                                  {spec.locationHi}
                                                                </span>
                                                              </div>
                                                              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                                                                <span className="inline-flex items-center gap-1">
                                                                  {device === "mobile" ? (
                                                                    <Smartphone className="h-3 w-3" />
                                                                  ) : (
                                                                    <Monitor className="h-3 w-3" />
                                                                  )}
                                                                  {device === "mobile" ? "मोबाइल" : "डेस्कटॉप"}
                                                                </span>
                                                                <span className="font-mono">
                                                                  {formatDimensionLabel(reqW, reqH)}
                                                                </span>
                                                                <span
                                                                  className={
                                                                    slotEnabled
                                                                      ? "text-emerald-600 dark:text-emerald-400"
                                                                      : "text-zinc-400"
                                                                  }
                                                                >
                                                                  {slotEnabled ? "स्लॉट चालू" : "स्लॉट बंद"}
                                                                </span>
                                                              </div>
                                                              {hasConflict && (
                                                                <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                                                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                                                  <span>
                                                                    वर्तमान में सक्रिय: {occupants[0].campaignName}
                                                                  </span>
                                                                </p>
                                                              )}
                                                            </div>
                                                          </label>

                                                          {checked && hasConflict && (
                                                            <label className="mt-2 ml-6 flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-200 cursor-pointer">
                                                              <input
                                                                type="checkbox"
                                                                checked={confirmed}
                                                                onChange={() =>
                                                                  toggleConflictConfirmation(item.localId, key)
                                                                }
                                                                className="h-3.5 w-3.5 rounded accent-amber-600"
                                                              />
                                                              <span>
                                                                मैं इस स्लॉट में साझा/प्रतिस्थापन असाइनमेंट की पुष्टि करता हूँ
                                                              </span>
                                                            </label>
                                                          )}
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      </div>
                    </section>
                  </div>

                  {/* Right: Lightweight Live Preview (Zero iframes) */}
                  <aside className="lg:col-span-5 lg:sticky lg:top-0 space-y-3">
                    <div className="rounded-xl border border-zinc-200 dark:border-[#2C2F36] bg-white dark:bg-[#191B20] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          पूर्वावलोकन
                        </h3>
                        {activePreview && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                            {activePreview.device === "mobile" ? (
                              <Smartphone className="h-3 w-3" />
                            ) : (
                              <Monitor className="h-3 w-3" />
                            )}
                            {activePreview.creative.width}×{activePreview.creative.height}
                          </span>
                        )}
                      </div>

                      {previewOptions.length > 1 && (
                        <select
                          value={activePreview?.targetKey || ""}
                          onChange={(e) => setPreviewTargetKey(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 dark:border-[#303238] bg-zinc-50 dark:bg-[#141519] px-2.5 py-1.5 text-xs text-zinc-800 dark:text-zinc-200"
                        >
                          {previewOptions.map((opt) => (
                            <option key={opt.targetKey} value={opt.targetKey}>
                              {opt.slotId} ({opt.device === "mobile" ? "मोबाइल" : "डेस्कटॉप"}) — {AD_SLOT_SPECS[opt.slotId].locationHi}
                            </option>
                          ))}
                        </select>
                      )}

                      {activePreview ? (
                        <div className="rounded-lg bg-[#FDFCF7] dark:bg-[#101114] border border-zinc-200/70 dark:border-[#2C2F36] p-4 flex flex-col items-center justify-center min-h-[200px]">
                          <span className="mb-1.5 text-[10px] font-medium tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                            विज्ञापन
                          </span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activePreview.creative.url}
                            alt={name || "विज्ञापन पूर्वावलोकन"}
                            className={`block h-auto w-full object-contain rounded-md ${
                              activePreview.device === "mobile" ? "max-w-[320px]" : "max-w-full"
                            }`}
                          />
                          <div className="mt-3 w-full pt-2.5 border-t border-zinc-200/60 dark:border-[#2C2F36] flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                            <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                              {AD_SLOT_SPECS[activePreview.slotId]?.locationHi || activePreview.slotId}
                            </span>
                            {destinationUrl && sanitizeAdDestinationUrl(destinationUrl) && (
                              <span className="inline-flex items-center gap-1 shrink-0 text-[#c2410c]">
                                <ExternalLink className="h-3 w-3" />
                                {extractHostname(destinationUrl)}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-zinc-200 dark:border-[#2C2F36] p-8 text-center text-xs text-zinc-400 flex flex-col items-center gap-2">
                          <ImagePlus className="h-6 w-6 text-zinc-300 dark:text-zinc-600" />
                          <span>पूर्वावलोकन देखने के लिए एक क्रिएटिव जोड़ें।</span>
                        </div>
                      )}

                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        विज्ञापन केवल तभी सार्वजनिक रूप से दिखेगा जब ग्लोबल स्विच, डिवाइस नियंत्रण, संबंधित स्लॉट और यह विज्ञापन — चारों सक्रिय हों।
                      </p>
                    </div>
                  </aside>
                </div>
              </div>

              {/* Sticky Footer Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-[#2C2F36] px-5 py-3.5 shrink-0 bg-white/95 dark:bg-[#181A1F]/95 backdrop-blur-sm">
                <div className="text-xs text-zinc-600 dark:text-zinc-300">
                  <strong>{items.length}</strong> क्रिएटिव · <strong>{totalSelectedSlots}</strong> स्लॉट चयनित
                  {unconfirmedConflictsCount > 0 && (
                    <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                      ({unconfirmedConflictsCount} पुष्टि शेष)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="rounded-lg border border-zinc-300 dark:border-[#343740] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#23252A] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingCount > 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#c2410c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a3412] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    <span>{editingCampaign ? "परिवर्तन सहेजें" : "विज्ञापन सहेजें"}</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
