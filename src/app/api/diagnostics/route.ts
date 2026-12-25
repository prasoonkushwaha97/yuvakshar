import { NextResponse } from "next/server";
import { hasAnyRole } from "@/lib/rbacService";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  return NextResponse.json({
    SUPABASE_URL_EXISTS: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_KEY_EXISTS: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NODE_ENV: process.env.NODE_ENV,
    TIMESTAMP: new Date().toISOString(),
  });
}
