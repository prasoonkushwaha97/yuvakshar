import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { publishDueScheduledArticles } from "@/lib/server/scheduledArticlePublisher";

export const dynamic = "force-dynamic";

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const auth = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(auth, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * External/manual trigger for scheduled article publishing (fail-closed timingSafeEqual).
 * Automated daily execution is also wired directly inside /api/magazine/publish-scheduled
 * (existing Vercel Cron slot in vercel.json).
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await publishDueScheduledArticles(20);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "worker error" },
      { status: 500 }
    );
  }
}
