import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { BoundedRateLimiter, extractClientIp } from "@/lib/security/rateLimitCore";

export const runtime = "nodejs";

const loginRecordLimiter = new BoundedRateLimiter(1000);

function detectDeviceCategory(ua: string): string {
  const lower = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(lower)) return "Tablet";
  if (/mobi|android|iphone|ipod/.test(lower)) return "Mobile";
  if (/windows|macintosh|linux|cros/.test(lower)) return "Desktop";
  return "Unknown";
}

/**
 * Records a verified successful sign-in event in public.user_login_history.
 * Never accepts arbitrary user IDs from the request body and never stores passwords,
 * access tokens, refresh tokens, recovery codes, or MFA secrets.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = extractClientIp(req.headers);
    if (!loginRecordLimiter.check(ip, 20, 60_000).allowed) {
      return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    const ua = (req.headers.get("user-agent") || "").slice(0, 240);
    const deviceInfo = detectDeviceCategory(ua);
    // Store only coarse IP prefix or safe IP string (never credentials/tokens)
    const safeIp = ip && ip !== "unknown" ? ip.slice(0, 64) : null;

    const { error } = await supabaseAdmin.from("user_login_history").insert({
      user_id: user.id,
      ip_address: safeIp,
      user_agent: ua || null,
      device_info: deviceInfo,
      location: null,
      success: true,
      login_time: new Date().toISOString(),
    });

    if (error) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
