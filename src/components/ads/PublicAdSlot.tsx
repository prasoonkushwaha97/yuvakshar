"use client";

import React, { useEffect, useRef, useState } from "react";
import { AD_SLOT_SPECS, type PublicAdSlotVariant, type PublicRenderableAd } from "@/lib/ads/adEngine";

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
 */
export default function PublicAdSlot({
  ad,
  variant,
  className = "",
}: {
  ad?: PublicRenderableAd | null;
  variant?: PublicAdSlotVariant | null;
  className?: string;
}) {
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

  const imgSrc =
    activeDevice === "mobile" && resolvedAd.mobileImageUrl
      ? resolvedAd.mobileImageUrl
      : resolvedAd.desktopImageUrl;

  const spec = AD_SLOT_SPECS[resolvedAd.slotId];
  const specWidth =
    activeDevice === "mobile" && spec?.mobileSupported && spec.mobileWidth
      ? spec.mobileWidth
      : spec?.desktopWidth || undefined;
  const specHeight =
    activeDevice === "mobile" && spec?.mobileSupported && spec.mobileHeight
      ? spec.mobileHeight
      : spec?.desktopHeight || undefined;

  return (
    <div
      ref={containerRef}
      data-ad-slot={resolvedAd.slotId}
      data-ad-campaign={resolvedAd.campaignId}
      data-ad-device={activeDevice}
      data-ad-spec={specWidth && specHeight ? `${specWidth}x${specHeight}` : undefined}
      className={`my-4 flex flex-col items-center justify-center ${className}`}
    >
      <span className="mb-1 text-[10px] font-medium tracking-wider uppercase text-zinc-600 dark:text-zinc-400">
        {resolvedAd.label || "विज्ञापन"}
      </span>
      <a
        href={resolvedAd.destinationUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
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
        className="flex w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 dark:border-[#303238] bg-white dark:bg-[#1C1E22] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c]"
      >
        <img
          src={imgSrc}
          alt={resolvedAd.altText || "विज्ञापन"}
          loading="lazy"
          decoding="async"
          style={{
            maxWidth: specWidth ? `${specWidth}px` : "100%",
            maxHeight: specHeight ? `${specHeight}px` : undefined,
          }}
          className="block h-auto w-auto max-w-full object-contain"
        />
      </a>
    </div>
  );
}
