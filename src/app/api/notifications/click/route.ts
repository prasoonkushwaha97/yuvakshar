import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import { extractClientIp } from "@/lib/security/rateLimitCore";

export async function POST(req: NextRequest) {
  try {
    const ip = extractClientIp(req.headers);
    const rl = await checkPublicRateLimit(ip, "notif_click");
    if (!rl.allowed) return NextResponse.json({ ok: false }, { status: 429 });

    const body = await req.json().catch(() => null);
    const campaignId = typeof body?.campaignId === "string" && isUuid(body.campaignId) ? body.campaignId : null;
    const jobId = typeof body?.jobId === "string" && isUuid(body.jobId) ? body.jobId : null;
    const subscriptionId = typeof body?.subscriptionId === "string" && isUuid(body.subscriptionId) ? body.subscriptionId : null;

    await supabaseAdmin.from("notification_delivery_logs").insert({
      campaign_id: campaignId,
      job_id: jobId,
      subscription_id: subscriptionId,
      channel: "push",
      status: "clicked",
    });

    if (campaignId) {
      const { data: camp } = await supabaseAdmin
        .from("notification_campaigns")
        .select("click_count")
        .eq("id", campaignId)
        .maybeSingle();
      if (camp) {
        await supabaseAdmin
          .from("notification_campaigns")
          .update({ click_count: (camp.click_count || 0) + 1 })
          .eq("id", campaignId);
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
