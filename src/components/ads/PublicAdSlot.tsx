"use client";

import React, { useEffect, useRef } from "react";
import type { PublicRenderableAd } from "@/lib/ads/adEngine";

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
  nonce: string
) {
  try {
    const payload = JSON.stringify({ campaignId, slotId, eventType, nonce });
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
 * Zero-footprint first-party public ad slot.
 * Renders literally `null` (zero DOM wrapper, zero height, zero margins) whenever `ad` is null/undefined.
 */
export default function PublicAdSlot({
  ad,
  className = "",
}: {
  ad: PublicRenderableAd | null | undefined;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewNonceRef = useRef<string>("");
  const impressionSent = useRef(false);
  const viewableSent = useRef(false);

  useEffect(() => {
    if (!ad) return;
    if (!viewNonceRef.current) {
      viewNonceRef.current = createNonce();
    }
    if (!impressionSent.current) {
      impressionSent.current = true;
      sendAdEvent(ad.campaignId, ad.slotId, "impression", viewNonceRef.current);
    }

    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined" || viewableSent.current) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!timer) {
            timer = setTimeout(() => {
              if (!viewableSent.current) {
                viewableSent.current = true;
                sendAdEvent(ad.campaignId, ad.slotId, "viewable", viewNonceRef.current);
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
  }, [ad]);

  if (!ad) return null;

  return (
    <div
      ref={containerRef}
      data-ad-slot={ad.slotId}
      className={`my-6 flex flex-col items-center justify-center ${className}`}
    >
      <span className="mb-1 text-[10px] font-medium tracking-wider uppercase text-zinc-500 dark:text-zinc-400">
        {ad.label || "विज्ञापन"}
      </span>
      <a
        href={ad.destinationUrl}
        target="_blank"
        rel="sponsored noopener noreferrer"
        onClick={() => sendAdEvent(ad.campaignId, ad.slotId, "click", viewNonceRef.current || createNonce())}
        className="block max-w-full overflow-hidden rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c]"
      >
        <picture>
          {ad.mobileImageUrl && (
            <source media="(max-width: 767px)" srcSet={ad.mobileImageUrl} />
          )}
          <img
            src={ad.desktopImageUrl}
            alt={ad.altText || "विज्ञापन"}
            loading="lazy"
            decoding="async"
            className="block h-auto max-h-[250px] w-auto max-w-full object-contain"
          />
        </picture>
      </a>
    </div>
  );
}
