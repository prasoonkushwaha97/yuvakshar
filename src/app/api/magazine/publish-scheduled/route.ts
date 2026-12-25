import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { publishMagazineEditionInternal } from "@/lib/actions/magazineActions";
import { processNotificationQueue } from "@/lib/server/notificationQueue";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  const { data: due, error } = await supabaseAdmin
    .from("magazine_issues")
    .select("id, title, scheduled_at")
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .limit(10);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const published: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const row of due || []) {
    try {
      await publishMagazineEditionInternal(row.id, null);
      published.push(row.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "publish error";
      failed.push({ id: row.id, error: msg });
      await supabaseAdmin
        .from("magazine_issues")
        .update({ last_error: msg })
        .eq("id", row.id);
    }
  }

  const notificationQueue = await processNotificationQueue(15).catch(() => null);

  return NextResponse.json({
    ok: true,
    checked: due?.length || 0,
    published,
    failed,
    notificationQueue,
  });
}
