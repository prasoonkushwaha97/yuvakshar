// Pure, deterministic Creative Size Registry, binary image-dimension parser,
// and strict exact-pixel slot compatibility validator for Yuvakshar Advertising Centre.
// Intentionally free of Next.js/server imports so unit tests can import directly.

import { AD_SLOT_SPECS, ALL_AD_SLOT_IDS, type AdCampaign, type AdSlotId } from "./adEngine.ts";

export type CreativeDevice = "desktop" | "mobile";
export type CreativeFitMode = "contain" | "cover";
export type CreativeFormat = "webp" | "png" | "jpeg";
export type CreativeStatus = "active" | "archived";

export interface CreativeDimensionPreset {
  key: string; // e.g. "970x90"
  width: number;
  height: number;
  label: string; // e.g. "970 × 90 px"
  devices: CreativeDevice[];
  compatibleSlotIds: AdSlotId[];
}

export interface CreativeEditState {
  fitMode: CreativeFitMode;
  zoom: number;
  offsetX: number; // px on target canvas relative to center
  offsetY: number; // px on target canvas relative to center
  rotation: number; // degrees
  padding: number; // px
  bgColor: string;
  transparentBg: boolean;
}

export interface AdCreativeAsset {
  id: string;
  name: string;
  advertiserId?: string | null;
  campaignId?: string | null;
  width: number;
  height: number;
  sizeKey: string; // "WxH"
  format: CreativeFormat;
  mimeType: string;
  sizeBytes: number;
  publicUrl: string;
  storagePath: string;
  sourceAssetId?: string | null;
  sourceStoragePath?: string | null;
  sourceWidth?: number | null;
  sourceHeight?: number | null;
  deviceHint?: CreativeDevice | "both";
  fitMode: CreativeFitMode;
  editState?: CreativeEditState | null;
  status: CreativeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreativeUsageRef {
  campaignId: string;
  campaignName: string;
  slotId: AdSlotId;
  device: CreativeDevice;
  campaignStatus: string;
}

export function formatDimensionKey(width: number, height: number): string {
  return `${Math.floor(width)}x${Math.floor(height)}`;
}

export function formatDimensionLabel(width: number, height: number): string {
  return `${Math.floor(width)} × ${Math.floor(height)} px`;
}

/**
 * Centralized, deduplicated Creative Size Registry derived directly from AD_SLOT_SPECS.
 * Never invents missing heights or modifies existing public slot dimensions.
 */
export function buildCreativeSizeRegistry(): CreativeDimensionPreset[] {
  const map = new Map<string, CreativeDimensionPreset>();

  for (const slotId of ALL_AD_SLOT_IDS) {
    const spec = AD_SLOT_SPECS[slotId];

    // Desktop preset
    const dKey = formatDimensionKey(spec.desktopWidth, spec.desktopHeight);
    const dExisting = map.get(dKey);
    if (dExisting) {
      if (!dExisting.devices.includes("desktop")) dExisting.devices.push("desktop");
      if (!dExisting.compatibleSlotIds.includes(slotId)) dExisting.compatibleSlotIds.push(slotId);
    } else {
      map.set(dKey, {
        key: dKey,
        width: spec.desktopWidth,
        height: spec.desktopHeight,
        label: formatDimensionLabel(spec.desktopWidth, spec.desktopHeight),
        devices: ["desktop"],
        compatibleSlotIds: [slotId],
      });
    }

    // Mobile preset (only when slot supports mobile)
    if (spec.mobileSupported && spec.mobileWidth && spec.mobileHeight) {
      const mKey = formatDimensionKey(spec.mobileWidth, spec.mobileHeight);
      const mExisting = map.get(mKey);
      if (mExisting) {
        if (!mExisting.devices.includes("mobile")) mExisting.devices.push("mobile");
        if (!mExisting.compatibleSlotIds.includes(slotId)) mExisting.compatibleSlotIds.push(slotId);
      } else {
        map.set(mKey, {
          key: mKey,
          width: spec.mobileWidth,
          height: spec.mobileHeight,
          label: formatDimensionLabel(spec.mobileWidth, spec.mobileHeight),
          devices: ["mobile"],
          compatibleSlotIds: [slotId],
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.width * b.height - a.width * a.height);
}

export const CREATIVE_SIZE_REGISTRY: CreativeDimensionPreset[] = buildCreativeSizeRegistry();

export function getSlotRequiredDimensions(
  slotId: AdSlotId,
  device: CreativeDevice
): { width: number; height: number; key: string; label: string } | null {
  const spec = AD_SLOT_SPECS[slotId];
  if (!spec) return null;
  if (device === "mobile") {
    if (!spec.mobileSupported || !spec.mobileWidth || !spec.mobileHeight) return null;
    return {
      width: spec.mobileWidth,
      height: spec.mobileHeight,
      key: formatDimensionKey(spec.mobileWidth, spec.mobileHeight),
      label: formatDimensionLabel(spec.mobileWidth, spec.mobileHeight),
    };
  }
  return {
    width: spec.desktopWidth,
    height: spec.desktopHeight,
    key: formatDimensionKey(spec.desktopWidth, spec.desktopHeight),
    label: formatDimensionLabel(spec.desktopWidth, spec.desktopHeight),
  };
}

/**
 * Strict business rule: BOTH width AND height must match EXACTLY.
 * Matching aspect ratio alone is rejected.
 */
export function isCreativeCompatibleWithSlot(
  creative: Pick<AdCreativeAsset, "width" | "height">,
  slotId: AdSlotId,
  device: CreativeDevice
): { compatible: boolean; reasonHi?: string; reasonEn?: string } {
  const required = getSlotRequiredDimensions(slotId, device);
  if (!required) {
    return {
      compatible: false,
      reasonHi: `${slotId} स्लॉट मोबाइल विज्ञापनों का समर्थन नहीं करता।`,
      reasonEn: `${slotId} does not support mobile advertisements.`,
    };
  }

  const cw = Math.floor(Number(creative.width));
  const ch = Math.floor(Number(creative.height));

  if (cw === required.width && ch === required.height) {
    return { compatible: true };
  }

  return {
    compatible: false,
    reasonHi: `यह Creative ${cw} × ${ch} पिक्सेल का है। इस स्लॉट के लिए ${required.width} × ${required.height} पिक्सेल का Creative आवश्यक है।`,
    reasonEn: `This creative is ${cw} × ${ch} px. Slot ${slotId} (${device}) requires exactly ${required.width} × ${required.height} px.`,
  };
}

export function getCompatibleSlotsForDimensions(
  width: number,
  height: number,
  device?: CreativeDevice
): { slotId: AdSlotId; device: CreativeDevice }[] {
  const out: { slotId: AdSlotId; device: CreativeDevice }[] = [];
  const w = Math.floor(width);
  const h = Math.floor(height);

  for (const slotId of ALL_AD_SLOT_IDS) {
    const spec = AD_SLOT_SPECS[slotId];
    if ((!device || device === "desktop") && spec.desktopWidth === w && spec.desktopHeight === h) {
      out.push({ slotId, device: "desktop" });
    }
    if (
      (!device || device === "mobile") &&
      spec.mobileSupported &&
      spec.mobileWidth === w &&
      spec.mobileHeight === h
    ) {
      out.push({ slotId, device: "mobile" });
    }
  }
  return out;
}

export function findCreativeUsage(
  creative: Pick<AdCreativeAsset, "id" | "publicUrl">,
  campaigns: AdCampaign[]
): CreativeUsageRef[] {
  const refs: CreativeUsageRef[] = [];
  const seen = new Set<string>();

  for (const camp of campaigns || []) {
    const assignments =
      Array.isArray(camp.assignments) && camp.assignments.length > 0
        ? camp.assignments
        : [{ slotId: camp.slotId, enabled: true, deviceTarget: camp.deviceTarget, desktopImageUrl: camp.desktopImageUrl, mobileImageUrl: camp.mobileImageUrl }];

    for (const a of assignments) {
      const aRec = a as unknown as Record<string, unknown>;
      const deskMatch =
        aRec.desktopCreativeId === creative.id ||
        (a.desktopImageUrl && a.desktopImageUrl === creative.publicUrl);
      const mobMatch =
        aRec.mobileCreativeId === creative.id ||
        (a.mobileImageUrl && a.mobileImageUrl === creative.publicUrl);

      if (deskMatch) {
        const key = `${camp.id}:${a.slotId}:desktop`;
        if (!seen.has(key)) {
          seen.add(key);
          refs.push({
            campaignId: camp.id,
            campaignName: camp.name,
            slotId: a.slotId,
            device: "desktop",
            campaignStatus: camp.status,
          });
        }
      }
      if (mobMatch) {
        const key = `${camp.id}:${a.slotId}:mobile`;
        if (!seen.has(key)) {
          seen.add(key);
          refs.push({
            campaignId: camp.id,
            campaignName: camp.name,
            slotId: a.slotId,
            device: "mobile",
            campaignStatus: camp.status,
          });
        }
      }
    }
  }

  return refs;
}

/**
 * Pure binary parser to extract real pixel dimensions directly from PNG, JPEG, or WebP bytes.
 * Used server-side so client-supplied dimension metadata is never blindly trusted.
 */
export function extractImageDimensions(
  bytes: Uint8Array
): { width: number; height: number; format: CreativeFormat; mimeType: string } | null {
  if (!bytes || bytes.length < 24) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width/height big-endian uint32 at offsets 16..24
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) {
      return { width, height, format: "png", mimeType: "image/png" };
    }
    return null;
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);

    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      if (width > 0 && height > 0) {
        return { width, height, format: "webp", mimeType: "image/webp" };
      }
    } else if (chunk === "VP8L" && bytes.length >= 25 && bytes[20] === 0x2f) {
      const b1 = bytes[21];
      const b2 = bytes[22];
      const b3 = bytes[23];
      const b4 = bytes[24];
      const width = 1 + (((b2 & 0x3f) << 8) | b1);
      const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
      if (width > 0 && height > 0) {
        return { width, height, format: "webp", mimeType: "image/webp" };
      }
    } else if (chunk === "VP8 " && bytes.length >= 30) {
      // Lossy VP8 bitstream header: start code 0x9d 0x01 0x2a at offset 23
      if (bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        const width = view.getUint16(26, true) & 0x3fff;
        const height = view.getUint16(28, true) & 0x3fff;
        if (width > 0 && height > 0) {
          return { width, height, format: "webp", mimeType: "image/webp" };
        }
      }
    }
    return null;
  }

  // JPEG: FF D8 FF ... scan markers for SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      if (offset >= bytes.length) break;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue; // standalone
      if (offset + 2 > bytes.length) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > bytes.length) break;

      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 <= bytes.length) {
        const height = view.getUint16(offset + 3, false);
        const width = view.getUint16(offset + 5, false);
        if (width > 0 && height > 0) {
          return { width, height, format: "jpeg", mimeType: "image/jpeg" };
        }
        return null;
      }
      offset += segLen;
    }
  }

  return null;
}

export const DEFAULT_CREATIVE_EDIT_STATE: CreativeEditState = {
  fitMode: "contain",
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  padding: 0,
  bgColor: "#FFFFFF",
  transparentBg: false,
};
