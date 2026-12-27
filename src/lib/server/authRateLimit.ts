import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type AuthRateLimitScope =
  | "login_ip"
  | "login_account"
  | "signup_ip"
  | "recovery_ip"
  | "recovery_account"
  | "resend_account";

const SCOPE_CONFIG: Record<AuthRateLimitScope, { limit: number; windowSeconds: number }> = {
  login_ip: { limit: 20, windowSeconds: 300 },        // 20 attempts / 5 min per IP
  login_account: { limit: 8, windowSeconds: 300 },    // 8 attempts / 5 min per account
  signup_ip: { limit: 6, windowSeconds: 900 },        // 6 signups / 15 min per IP
  recovery_ip: { limit: 8, windowSeconds: 900 },      // 8 resets / 15 min per IP
  recovery_account: { limit: 3, windowSeconds: 900 }, // 3 resets / 15 min per account
  resend_account: { limit: 3, windowSeconds: 600 },   // 3 resends / 10 min per account
};

/**
 * Produces a privacy-preserving SHA-256 bucket key so zero raw emails or IPs
 * are stored in `public.auth_rate_limits`.
 */
export function buildHashedRateLimitKey(scope: AuthRateLimitScope, rawIdentifier: string): string {
  const normalized = rawIdentifier.trim().toLowerCase().slice(0, 254) || "unknown";
  const digest = createHash("sha256").update(`${scope}:${normalized}`).digest("hex").slice(0, 32);
  return `${scope}:${digest}`;
}

export async function consumeAuthRateLimit(
  scope: AuthRateLimitScope,
  rawIdentifier: string
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const cfg = SCOPE_CONFIG[scope];
  const bucketKey = buildHashedRateLimitKey(scope, rawIdentifier);

  try {
    const { data, error } = await supabaseAdmin.rpc("consume_auth_rate_limit", {
      p_bucket_key: bucketKey,
      p_limit: cfg.limit,
      p_window_seconds: cfg.windowSeconds,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      // Fail open on transient DB unavailability so legitimate logins are never blocked
      return { allowed: true, retryAfterSeconds: 0 };
    }

    const row = data[0] as { allowed: boolean; retry_after_seconds: number };
    return {
      allowed: Boolean(row.allowed),
      retryAfterSeconds: Number(row.retry_after_seconds || 0),
    };
  } catch {
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
