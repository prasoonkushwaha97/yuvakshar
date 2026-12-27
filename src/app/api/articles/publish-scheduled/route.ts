import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { invalidateArticleCaches } from "@/lib/cache/revalidatePublic";

export const dynamic = "force-dynamic";

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const auth = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Server-side scheduled article publisher (fail-closed timingSafeEqual CRON_SECRET).
 * Note: Trigger via external scheduler / Vercel Pro cron or consolidate inside an existing Hobby cron.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  const { data: due, error } = await supabaseAdmin
    .from("articles")
    .select("id, title, slug, scheduled_for")
    .eq("status", "Scheduled")
    .not("scheduled_for", "is", null)
    .lte("scheduled_for", nowIso)
    .limit(20);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const published: string[] = [];
  for (const row of due || []) {
    const { error: updateErr } = await supabaseAdmin
      .from("articles")
      .update({ status: "Published", updated_at: nowIso })
      .eq("id", row.id)
      .eq("status", "Scheduled");

    if (!updateErr) {
      published.push(row.id);
      invalidateArticleCaches(row.slug);
      await supabaseAdmin.from("workflow_history").insert({
        article_id: row.id,
        old_status: "Scheduled",
        new_status: "Published",
        notes: "Published automatically by server schedule worker",
      });
    }
  }

  return NextResponse.json({ ok: true, checked: due?.length || 0, published });
}
