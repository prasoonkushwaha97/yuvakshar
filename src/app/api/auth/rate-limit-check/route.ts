import { NextRequest, NextResponse } from "next/server";
import { extractClientIp } from "@/lib/security/rateLimitCore";
import { consumeAuthRateLimit, type AuthRateLimitScope } from "@/lib/server/authRateLimit";

export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set(["login", "signup", "recovery", "resend"]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { action?: string; identifier?: string } | null;
    const action = String(body?.action || "").toLowerCase();
    if (!ALLOWED_ACTIONS.has(action)) {
      return NextResponse.json({ allowed: false, error: "Invalid action" }, { status: 400 });
    }

    const ip = extractClientIp(req.headers);
    const identifier = typeof body?.identifier === "string" ? body.identifier.trim().toLowerCase().slice(0, 254) : "";

    const checks: Array<[AuthRateLimitScope, string]> = [];
    if (action === "login") {
      checks.push(["login_ip", ip]);
      if (identifier) checks.push(["login_account", identifier]);
    } else if (action === "signup") {
      checks.push(["signup_ip", ip]);
    } else if (action === "recovery") {
      checks.push(["recovery_ip", ip]);
      if (identifier) checks.push(["recovery_account", identifier]);
    } else if (action === "resend") {
      checks.push(["recovery_ip", ip]);
      if (identifier) checks.push(["resend_account", identifier]);
    }

    let maxRetryAfter = 0;
    for (const [scope, key] of checks) {
      const res = await consumeAuthRateLimit(scope, key);
      if (!res.allowed) {
        maxRetryAfter = Math.max(maxRetryAfter, res.retryAfterSeconds);
      }
    }

    if (maxRetryAfter > 0) {
      return NextResponse.json(
        { allowed: false, retryAfterSeconds: maxRetryAfter },
        {
          status: 429,
          headers: { "Retry-After": String(maxRetryAfter) },
        }
      );
    }

    return NextResponse.json({ allowed: true, retryAfterSeconds: 0 });
  } catch {
    return NextResponse.json({ allowed: true, retryAfterSeconds: 0 });
  }
}
