import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { processNotificationQueue } from "@/lib/server/notificationQueue";
import { hasAnyRole } from "@/lib/rbacService";

export const dynamic = "force-dynamic";

function matchesBearerSecret(authHeader: string | null, secret: string | undefined): boolean {
  if (!authHeader || !secret || !authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7);
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function handleProcess(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const isCronAuthorized =
    matchesBearerSecret(authHeader, process.env.CRON_SECRET) ||
    matchesBearerSecret(authHeader, process.env.NOTIFICATION_WORKER_SECRET);

  if (!isCronAuthorized) {
    const isAdmin = await hasAnyRole(["founder", "admin"]);
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const stats = await processNotificationQueue(15);
  return NextResponse.json({ ok: true, ...stats });
}

export async function GET(req: NextRequest) {
  return handleProcess(req);
}

export async function POST(req: NextRequest) {
  return handleProcess(req);
}
