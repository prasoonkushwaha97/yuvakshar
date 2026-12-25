import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { safeForwardedOrigin, safeRelativeRedirect } from "@/lib/security/safe";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const safeNext = safeRelativeRedirect(searchParams.get("next"), "/");

  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        const forwardedHost = request.headers.get("x-forwarded-host");
        const targetOrigin =
          process.env.NODE_ENV === "development"
            ? origin
            : safeForwardedOrigin(forwardedHost, origin);

        return NextResponse.redirect(`${targetOrigin}${safeNext}`);
      } else {
        console.error("Supabase auth callback error:", error.message);
      }
    } catch (err) {
      console.error("Supabase auth callback exception:", err instanceof Error ? err.message : "unknown");
    }
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
