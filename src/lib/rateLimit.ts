interface RateWindow {
  timestamps: number[];
}

const buckets = new Map<string, RateWindow>();
const MAX_BUCKET_ENTRIES = 2000;

export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  return "unknown";
}

export function checkRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): { allowed: boolean; retryAfterSec: number } {
  const now = options.nowMs ?? Date.now();
  const cutoff = now - options.windowMs;

  if (buckets.size > MAX_BUCKET_ENTRIES) {
    for (const [bucketKey, entry] of buckets) {
      if (entry.timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(bucketKey);
      }
    }
  }

  const current = buckets.get(options.key) ?? { timestamps: [] };
  const active = current.timestamps.filter((ts) => ts > cutoff);

  if (active.length >= options.limit) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    buckets.set(options.key, { timestamps: active });
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  buckets.set(options.key, { timestamps: active });
  return { allowed: true, retryAfterSec: 0 };
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const requestUrl = new URL(request.url);
      return originUrl.host === requestUrl.host;
    } catch {
      return false;
    }
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      const requestUrl = new URL(request.url);
      return refererUrl.host === requestUrl.host;
    } catch {
      return false;
    }
  }
  return true;
}

export function resetRateLimitStore(): void {
  buckets.clear();
}
