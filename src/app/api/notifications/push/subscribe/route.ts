import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import { extractClientIp } from "@/lib/security/rateLimitCore";

function isValidPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length < 20 || endpoint.length > 1000) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = extractClientIp(req.headers);
    const rl = await checkPublicRateLimit(ip, "push_subscribe");
    if (!rl.allowed) {
      return NextResponse.json({ error: "बहुत अधिक अनुरोध।" }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    const sub = body?.subscription;
    if (!sub || !isValidPushEndpoint(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
      return NextResponse.json({ error: "अमान्य पुश सब्सक्रिप्शन डेटा।" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    const ua = req.headers.get("user-agent") || "";
    const platform = /Android/i.test(ua)
      ? "android"
      : /iPhone|iPad/i.test(ua)
      ? "ios"
      : "desktop";

    // Handle rotated endpoint cleanup
    if (body?.oldEndpoint && typeof body.oldEndpoint === "string" && body.oldEndpoint !== sub.endpoint) {
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("endpoint", body.oldEndpoint);
    }

    const row: Record<string, unknown> = {
      endpoint: sub.endpoint,
      p256dh: String(sub.keys.p256dh).slice(0, 300),
      auth: String(sub.keys.auth).slice(0, 200),
      platform,
      device_label: typeof body?.deviceLabel === "string" ? body.deviceLabel.slice(0, 80) : null,
      is_active: true,
      failure_count: 0,
      last_error: null,
      updated_at: new Date().toISOString(),
    };

    if (user?.id) {
      row.user_id = user.id;
    }

    if (body?.categories && typeof body.categories === "object") {
      row.categories = body.categories;
    }

    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .upsert(row, { onConflict: "endpoint" });

    if (error) {
      return NextResponse.json({ error: "सब्सक्रिप्शन सहेजा नहीं जा सका।" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "सर्वर त्रुटि।" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!isValidPushEndpoint(body?.endpoint)) {
      return NextResponse.json({ error: "अमान्य एंडपॉइंट।" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    let q = supabaseAdmin
      .from("push_subscriptions")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("endpoint", body.endpoint);

    if (user?.id) {
      q = q.or(`user_id.eq.${user.id},user_id.is.null`);
    } else {
      q = q.is("user_id", null);
    }

    await q;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
