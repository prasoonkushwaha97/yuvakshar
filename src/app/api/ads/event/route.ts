import { NextRequest, NextResponse } from "next/server";
import { recordAdEventServer } from "@/lib/actions/adCenterActions";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      campaignId?: unknown;
      eventType?: unknown;
    } | null;

    const campaignId = typeof body?.campaignId === "string" ? body.campaignId.trim() : "";
    const eventType =
      body?.eventType === "impression" ||
      body?.eventType === "viewable" ||
      body?.eventType === "click"
        ? body.eventType
        : null;

    if (!campaignId || !eventType || campaignId.length > 80) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const ok = await recordAdEventServer(campaignId, eventType);
    return NextResponse.json({ ok }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
