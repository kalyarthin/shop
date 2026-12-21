import { NextRequest } from "next/server";
import { AppError } from "./errors";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitEntry>();

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function checkRateLimit(
  identifier: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const existing = buckets.get(identifier);
  if (!existing || now >= existing.resetAt) {
    buckets.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, retryAfterSeconds: 0 };
}

export function enforceRateLimit(
  req: NextRequest,
  scope: string,
  limit: number,
  windowMs = 60_000
): void {
  const ip = getClientIp(req);
  const res = checkRateLimit(`${scope}:${ip}`, limit, windowMs);
  if (!res.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      `Too many requests. Please try again in ${res.retryAfterSeconds}s.`,
      429,
      { retryAfterSeconds: res.retryAfterSeconds }
    );
  }
}

export function clearRateLimitBucketsForTests(): void {
  buckets.clear();
}
