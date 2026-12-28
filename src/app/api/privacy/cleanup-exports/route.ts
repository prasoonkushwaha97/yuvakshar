import crypto from "crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

function isAuthorizedCron(req: Request): boolean {
  const configured = process.env.CRON_SECRET;
  if (!configured || configured.length < 16) return false;
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(configured, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Deletes expired personal data export objects from private storage and marks
 * their `privacy_export_jobs` rows as expired with `storage_path = null`.
 * Fail-closed: requires valid `CRON_SECRET` Bearer token.
 */
export async function POST(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  const { data: expired, error } = await supabaseAdmin
    .from("privacy_export_jobs")
    .select("id, storage_bucket, storage_path")
    .lt("expires_at", nowIso)
    .in("status", ["ready", "downloaded"])
    .limit(200);

  if (error) {
    return NextResponse.json({ ok: false, error: "Query failed" }, { status: 500 });
  }

  const rows = expired || [];
  let deletedFiles = 0;

  // Group object paths by bucket and delete in batches
  const byBucket = new Map<string, string[]>();
  for (const row of rows) {
    if (row.storage_path) {
      const bucket = row.storage_bucket || "privacy-exports";
      if (!byBucket.has(bucket)) byBucket.set(bucket, []);
      byBucket.get(bucket)!.push(row.storage_path);
    }
  }

  for (const [bucket, paths] of byBucket.entries()) {
    const { data: removed } = await supabaseAdmin.storage.from(bucket).remove(paths);
    deletedFiles += removed?.length || paths.length;
  }

  if (rows.length > 0) {
    await supabaseAdmin
      .from("privacy_export_jobs")
      .update({ status: "expired", storage_path: null })
      .in(
        "id",
        rows.map((r) => r.id)
      );
  }

  return NextResponse.json({
    ok: true,
    expiredJobs: rows.length,
    deletedFiles,
    cleanedAt: nowIso,
  });
}
