import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { safeForwardedOrigin, safeRelativeRedirect } from "@/lib/security/safe";

const ALLOWED_EMAIL_OTP_TYPES = new Set<EmailOtpType>(["signup", "email", "recovery", "email_change"]);

/**
 * Auth callback exclusively for Email Verification and Password Recovery flows.
 * Google OAuth and other external OAuth providers are permanently disabled.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const provider = (searchParams.get("provider") || "").toLowerCase();
  const oauthParam = searchParams.get("oauth");

  if (provider === "google" || (provider && provider !== "email") || oauthParam) {
    return NextResponse.redirect(`${origin}/login?error=oauth_disabled`);
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type") as EmailOtpType | null;
  const safeNext = safeRelativeRedirect(
    searchParams.get("next"),
    typeParam === "recovery" ? "/reset-password" : "/"
  );

  const forwardedHost = request.headers.get("x-forwarded-host");
  const targetOrigin =
    process.env.NODE_ENV === "development"
      ? origin
      : safeForwardedOrigin(forwardedHost, origin);

  try {
    const supabase = await createClient();

    if (tokenHash && typeParam && ALLOWED_EMAIL_OTP_TYPES.has(typeParam)) {
      const { error } = await supabase.auth.verifyOtp({
        type: typeParam,
        token_hash: tokenHash,
      });
      if (!error) {
        return NextResponse.redirect(`${targetOrigin}${safeNext}`);
      }
      console.error("Supabase verifyOtp error:", error.message);
      return NextResponse.redirect(`${targetOrigin}/login?error=verification_failed`);
    }

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${targetOrigin}${safeNext}`);
      }
      console.error("Supabase auth callback error:", error.message);
      return NextResponse.redirect(`${targetOrigin}/login?error=verification_failed`);
    }
  } catch (err) {
    console.error("Supabase auth callback exception:", err instanceof Error ? err.message : "unknown");
    return NextResponse.redirect(`${targetOrigin}/login?error=verification_failed`);
  }

  return NextResponse.redirect(`${targetOrigin}${safeNext}`);
}
