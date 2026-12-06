const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_LIMIT = 30;
const MAX_TRACKED_IPS = 5_000;

/** Outcome of checking an incoming request against the sliding window limiter. */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const ipHits = new Map<string, number[]>();

/** Clear all tracked IP hit windows (for test isolation). */
export function resetRateLimitStore(): void {
  ipHits.clear();
}

/** Extract a normalized client IP identifier from incoming request headers. */
export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded !== null && forwarded.trim().length > 0) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

/** Check and record one request against a per-IP sliding window limit (30/min default). */
export function checkRateLimit(
  ip: string,
  nowMs = Date.now(),
  limit = DEFAULT_LIMIT,
  windowMs = DEFAULT_WINDOW_MS,
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= limit) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    ipHits.set(ip, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  if (!ipHits.has(ip) && ipHits.size >= MAX_TRACKED_IPS) {
    const oldestIp = ipHits.keys().next().value;
    if (oldestIp !== undefined) ipHits.delete(oldestIp);
  }
  recent.push(nowMs);
  ipHits.set(ip, recent);
  return { allowed: true, remaining: Math.max(0, limit - recent.length), retryAfterSeconds: 0 };
}
