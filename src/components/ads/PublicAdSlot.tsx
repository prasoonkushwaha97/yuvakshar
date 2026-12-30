"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AD_SLOT_SPECS,
  sanitizeAdDestinationUrl,
  sanitizeAdImageUrl,
  type PublicAdSlotVariant,
  type PublicRenderableAd,
} from "@/lib/ads/adEngine";
import { useLanguage } from "@/store/LanguageContext";

function createNonce(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // fallback
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sendAdEvent(
  campaignId: string,
  slotId: string,
  eventType: "impression" | "viewable" | "click",
  device: "desktop" | "mobile",
  nonce: string
) {
  try {
    const payload = JSON.stringify({ campaignId, slotId, eventType, device, nonce });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/ads/event", blob);
      return;
    }
    fetch("/api/ads/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}

/**
 * Zero-footprint, device-aware first-party public ad slot.
 * Evaluates true desktop vs mobile eligibility (including fallback & page caps computed server-side)
 * before rendering or firing any analytics event. Renders literally `null` when ineligible.
 *
 * Rendering contract:
 * - Preserves natural creative aspect ratio (`w-full h-auto max-w-full object-contain`).
 * - Never crops, stretches, clips, or overflows its parent container.
 * - Reserves intrinsic aspect ratio via `width`/`height` attributes to prevent CLS.
 * - Localizes default disclosure label between Hindi (`विज्ञापन`) and English (`Advertisement`).
 */
export default function PublicAdSlot({
  ad,
  variant,
  className = "",
  priority = false,
}: {
  ad?: PublicRenderableAd | null;
  variant?: PublicAdSlotVariant | null;
  className?: string;
  priority?: boolean;
}) {
  const { t } = useLanguage();
  const [viewport, setViewport] = useState<"desktop" | "mobile" | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackedKeyRef = useRef<string>("");
  const viewNonceRef = useRef<string>("");
  const viewableSentRef = useRef<string>("");

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setViewport(mq.matches ? "mobile" : "desktop");
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    return undefined;
  }, []);

  const resolvedAd: PublicRenderableAd | null = (() => {
    if (variant) {
      if (!viewport) return null;
      return viewport === "mobile" ? variant.mobile : variant.desktop;
    }
    if (!ad) return null;
    if (viewport && ad.deviceTarget && ad.deviceTarget !== "all" && ad.deviceTarget !== viewport) {
      return null;
    }
    return ad;
  })();

  const activeDevice: "desktop" | "mobile" = viewport || "desktop";

  useEffect(() => {
    if (!resolvedAd || !viewport) return;
    const key = `${resolvedAd.campaignId}:${resolvedAd.slotId}:${viewport}`;
    if (trackedKeyRef.current !== key) {
      trackedKeyRef.current = key;
      viewNonceRef.current = createNonce();
      sendAdEvent(resolvedAd.campaignId, resolvedAd.slotId, "impression", viewport, viewNonceRef.current);
    }

    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined" || viewableSentRef.current === key) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!timer) {
            timer = setTimeout(() => {
              if (viewableSentRef.current !== key) {
                viewableSentRef.current = key;
                sendAdEvent(resolvedAd.campaignId, resolvedAd.slotId, "viewable", viewport, viewNonceRef.current);
              }
            }, 1000);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0.5] }
    );

    observer.observe(node);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [resolvedAd, viewport]);

  if (!resolvedAd) return null;

  const rawImgSrc =
    activeDevice === "mobile" && resolvedAd.mobileImageUrl
      ? resolvedAd.mobileImageUrl
      : resolvedAd.desktopImageUrl;
  const imgSrc = sanitizeAdImageUrl(rawImgSrc);
  const destinationUrl = sanitizeAdDestinationUrl(resolvedAd.destinationUrl);
  if (!imgSrc || !destinationUrl) return null;

  const spec = AD_SLOT_SPECS[resolvedAd.slotId];
  const specWidth =
    activeDevice === "mobile" && spec?.mobileSupported && spec.mobileWidth
      ? spec.mobileWidth
      : spec?.desktopWidth || undefined;
  const specHeight =
    activeDevice === "mobile" && spec?.mobileSupported && spec.mobileHeight
      ? spec.mobileHeight
      : spec?.desktopHeight || undefined;

  const localizedDefaultLabel = t("ad.disclosure");
  const rawLabel = resolvedAd.label?.trim();
  const isDefaultLabel =
    !rawLabel ||
    rawLabel === "विज्ञापन" ||
    rawLabel.toLowerCase() === "advertisement" ||
    rawLabel.toLowerCase() === "ad";
  const disclosureLabel = isDefaultLabel ? localizedDefaultLabel : rawLabel;

  const altText = resolvedAd.altText?.trim() || disclosureLabel;

  return (
    <div
      ref={containerRef}
      data-ad-slot={resolvedAd.slotId}
      data-ad-campaign={resolvedAd.campaignId}
      data-ad-device={activeDevice}
      data-ad-orientation={resolvedAd.orientation}
      data-ad-spec={specWidth && specHeight ? `${specWidth}x${specHeight}` : undefined}
      className={`my-4 w-full min-w-0 max-w-full flex flex-col items-center justify-center ${className}`}
    >
      <span className="mb-1.5 text-[10px] font-medium leading-none tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400 select-none">
        {disclosureLabel}
      </span>
      <a
        href={destinationUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
        aria-label={`${disclosureLabel}: ${altText}`}
        onClick={() =>
          sendAdEvent(
            resolvedAd.campaignId,
            resolvedAd.slotId,
            "click",
            activeDevice,
            viewNonceRef.current || createNonce()
          )
        }
        style={specWidth ? { maxWidth: `${specWidth}px` } : undefined}
        className="block w-full min-w-0 overflow-hidden rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDFCF7] dark:focus-visible:ring-offset-[#101114]"
      >
        <img
          src={imgSrc}
          alt={altText}
          width={specWidth}
          height={specHeight}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="block h-auto w-full max-w-full object-contain"
        />
      </a>
    </div>
  );
}
