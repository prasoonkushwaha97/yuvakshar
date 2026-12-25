export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Pure bounded sliding-window rate limiter store.
 * Note: In serverless deployments, each instance maintains its own memory; pair with
 * platform-level WAF/Edge rate limits for strict global enforcement across instances.
 */
export class BoundedRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxKeys: number;

  constructor(maxKeys = 5000) {
    this.maxKeys = maxKeys;
  }

  check(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
    const safeKey = String(key || "anon").slice(0, 200);
    const cutoff = now - windowMs;
    const prev = this.buckets.get(safeKey) || [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= limit) {
      this.buckets.set(safeKey, active);
      return {
        allowed: false,
        remaining: 0,
        resetAt: active[0] + windowMs,
      };
    }

    if (!this.buckets.has(safeKey) && this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }

    active.push(now);
    this.buckets.set(safeKey, active);
    return {
      allowed: true,
      remaining: Math.max(0, limit - active.length),
      resetAt: now + windowMs,
    };
  }
}

export function extractClientIp(headersLike: { get(name: string): string | null }): string {
  const realIp = headersLike.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) return realIp;
  const forwarded = headersLike.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && first.length <= 64) return first;
  }
  return "unknown";
}
