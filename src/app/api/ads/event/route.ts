import { NextRequest, NextResponse } from "next/server";
import { recordAdEventServer } from "@/lib/actions/adCenterActions";
import { BoundedRateLimiter, extractClientIp } from "@/lib/security/rateLimitCore";
import type { AdSlotId } from "@/lib/ads/adEngine";

export const runtime = "nodejs";

const VALID_SLOTS = new Set<AdSlotId>([
  "AD01",
  "AD02",
  "AD03",
  "AD04",
  "AD05",
  "AD06",
  "AD07",
  "AD08",
  "AD09",
  "AD10",
  "AD11",
]);

const adEventLimiter = new BoundedRateLimiter(2000);

export async function POST(req: NextRequest) {
  try {
    const ip = extractClientIp(req.headers);
    if (!adEventLimiter.check(ip, 60, 60_000).allowed) {
      return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
    }

    const body = (await req.json().catch(() => null)) as {
      campaignId?: unknown;
      slotId?: unknown;
      eventType?: unknown;
      device?: unknown;
      nonce?: unknown;
    } | null;

    const campaignId = typeof body?.campaignId === "string" ? body.campaignId.trim() : "";
    const slotId = typeof body?.slotId === "string" ? (body.slotId.trim() as AdSlotId) : null;
    const eventType =
      body?.eventType === "impression" ||
      body?.eventType === "viewable" ||
      body?.eventType === "click"
        ? body.eventType
        : null;
    const device =
      body?.device === "desktop" || body?.device === "mobile"
        ? body.device
        : undefined;
    const nonce =
      typeof body?.nonce === "string" ? body.nonce.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) : "";

    if (!campaignId || campaignId.length > 80 || !slotId || !VALID_SLOTS.has(slotId) || !eventType) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const dedupKey = nonce
      ? `${eventType}:${campaignId}:${slotId}:${nonce}`
      : `${eventType}:${campaignId}:${slotId}:${ip}`;
    const ok = await recordAdEventServer(campaignId, slotId, eventType, dedupKey, device);
    return NextResponse.json({ ok }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
