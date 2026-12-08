import type { NextFunction, Request, Response } from "express";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keySelector?: (req: Request) => string;
}

const MAX_TRACKED_KEYS = 2000;

/** Creates a bounded sliding-window rate limiter middleware keyed by client IP and optional selector. */
export function createRateLimiter({
  windowMs,
  maxRequests,
  message,
  keySelector,
}: RateLimiterOptions) {
  const buckets = new Map<string, RateLimitBucket>();

  function pruneExpired(now: number) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size >= MAX_TRACKED_KEYS) {
      pruneExpired(now);
    }

    const clientIp =
      req.ip ||
      req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ||
      "unknown";
    const extraKey = keySelector ? keySelector(req) : "";
    const bucketKey = extraKey ? `${clientIp}:${extraKey}` : clientIp;

    const existing = buckets.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      buckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
      res.setHeader("RateLimit-Limit", String(maxRequests));
      res.setHeader("RateLimit-Remaining", String(maxRequests - 1));
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.setHeader("RateLimit-Limit", String(maxRequests));
      res.setHeader("RateLimit-Remaining", "0");
      res.status(429).json({ ok: false, message });
      return;
    }

    existing.count += 1;
    res.setHeader("RateLimit-Limit", String(maxRequests));
    res.setHeader(
      "RateLimit-Remaining",
      String(Math.max(0, maxRequests - existing.count)),
    );
    next();
  };
}
