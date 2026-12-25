import "server-only";
import { headers } from "next/headers";
import { BoundedRateLimiter, extractClientIp, type RateLimitResult } from "./rateLimitCore";

const globalLimiter = new BoundedRateLimiter(5000);

export async function checkPublicRateLimit(
  scope: string,
  identifier: string,
  limit = 5,
  windowMs = 10 * 60 * 1000
): Promise<RateLimitResult> {
  let ip = "unknown";
  try {
    const h = await headers();
    ip = extractClientIp(h);
  } catch {
    // Non-request context fallback
  }
  const key = `${scope}:${ip}:${identifier.slice(0, 80).toLowerCase()}`;
  return globalLimiter.check(key, limit, windowMs);
}
