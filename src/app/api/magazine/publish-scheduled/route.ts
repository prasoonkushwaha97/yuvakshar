import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { publishMagazineEditionInternal } from "@/lib/actions/magazineActions";
import { processNotificationQueue } from "@/lib/server/notificationQueue";
import { canPublishMagazineIssueForUser } from "@/lib/rbacService";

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
    .select("id, title, scheduled_at, updated_by, created_by")
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .limit(10);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const published: string[] = [];
  const held: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const row of due || []) {
    try {
      const initiatorId = row.updated_by || row.created_by || null;
      const authorized = initiatorId ? await canPublishMagazineIssueForUser(initiatorId) : false;

      if (!authorized) {
        held.push(row.id);
        await supabaseAdmin
          .from("magazine_issues")
          .update({
            status: "draft",
            last_error: "रोका गया: निर्धारित प्रकाशक के पास अब पत्रिका प्रकाशन अधिकार नहीं है।",
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);

        await supabaseAdmin.from("magazine_operational_logs").insert({
          issue_id: row.id,
          event_type: "scheduled_publish_held",
          status: "warning",
          message: "Held private: initiating publisher is no longer authorized to publish magazine issues.",
          actor_id: initiatorId,
        });
        continue;
      }

      await publishMagazineEditionInternal(row.id, initiatorId);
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
    held,
    failed,
    notificationQueue,
  });
}
