import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import { extractClientIp } from "@/lib/security/rateLimitCore";

const ALLOWED_EVENTS = new Set([
  "view",
  "page_view",
  "session_duration",
  "completion",
  "share",
  "bookmark",
]);
const ALLOWED_SOURCES = new Set(["direct", "chaupal", "notification", "social", "referral"]);
const ALLOWED_DEVICES = new Set(["mobile", "desktop", "tablet"]);

export async function POST(req: NextRequest) {
  try {
    const ip = extractClientIp(req.headers);
    const rl = await checkPublicRateLimit(ip, "mag_analytics");
    if (!rl.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const eventType = String(body.eventType || "");
    if (!ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const issueId = typeof body.issueId === "string" && isUuid(body.issueId) ? body.issueId : null;
    const pageNumber =
      Number.isInteger(Number(body.pageNumber)) && Number(body.pageNumber) >= 1
        ? Math.min(2000, Number(body.pageNumber))
        : null;
    const durationSeconds =
      Number.isFinite(Number(body.durationSeconds)) && Number(body.durationSeconds) >= 0
        ? Math.min(7200, Math.round(Number(body.durationSeconds)))
        : null;
    const sessionHash =
      typeof body.sessionHash === "string" && /^[a-f0-9]{8,32}$/i.test(body.sessionHash)
        ? body.sessionHash.toLowerCase()
        : null;
    const trafficSource =
      typeof body.trafficSource === "string" && ALLOWED_SOURCES.has(body.trafficSource)
        ? body.trafficSource
        : "direct";
    const deviceCategory =
      typeof body.deviceCategory === "string" && ALLOWED_DEVICES.has(body.deviceCategory)
        ? body.deviceCategory
        : "desktop";

    // Privacy-preserving coarse geo from Vercel edge headers (NO IP stored, NO GPS)
    const countryCode = (req.headers.get("x-vercel-ip-country") || "").toUpperCase().slice(0, 2) || null;
    const regionCode = (req.headers.get("x-vercel-ip-country-region") || "").toUpperCase().slice(0, 12) || null;

    await supabaseAdmin.from("magazine_analytics_events").insert({
      issue_id: issueId,
      event_type: eventType,
      page_number: pageNumber,
      duration_seconds: durationSeconds,
      session_hash: sessionHash,
      traffic_source: trafficSource,
      device_category: deviceCategory,
      country_code: countryCode,
      region_code: regionCode,
      event_date: new Date().toISOString().slice(0, 10),
    });

    return NextResponse.json({ ok: true });
  } catch {
    // Analytics must never disrupt reading
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
