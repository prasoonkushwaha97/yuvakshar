import { NextRequest, NextResponse } from "next/server";
import { processNotificationQueue } from "@/lib/server/notificationQueue";
import { hasAnyRole } from "@/lib/rbacService";

export const dynamic = "force-dynamic";

async function handleProcess(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET || process.env.NOTIFICATION_WORKER_SECRET;
  const authHeader = req.headers.get("authorization");
  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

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
