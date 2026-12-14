/**
 * Fixed-window, in-memory rate limiter.
 *
 * On Vercel each serverless instance keeps its own window, so this is a
 * per-instance safety net, not a global guarantee. For hard global limits add a
 * Vercel Firewall rate-limit rule (see docs/SECURITY.md).
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  if (now - lastSweep > 60_000 || buckets.size > 50_000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    lastSweep = now;
  }
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  const allowed = b.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - b.count),
    retryAfterSeconds: allowed ? 0 : Math.ceil((b.resetAt - now) / 1000),
  };
}

export function resetRateLimits(): void {
  buckets.clear();
}

function envInt(name: string, fallback: number): number {
  const v = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export const limits = {
  publicPerMinute: () => envInt("RATE_LIMIT_PUBLIC_PER_MINUTE", 120),
  trackPerMinute: () => envInt("RATE_LIMIT_TRACK_PER_MINUTE", 60),
  redirectPerMinute: () => envInt("RATE_LIMIT_REDIRECT_PER_MINUTE", 30),
  adminPerMinute: () => envInt("RATE_LIMIT_ADMIN_PER_MINUTE", 300),
  loginPerMinute: () => envInt("RATE_LIMIT_LOGIN_PER_MINUTE", 10),
};
