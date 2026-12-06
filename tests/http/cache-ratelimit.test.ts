import { describe, expect, it } from "vitest";
import { LruTtlCache, buildCacheKey } from "../../src/lib/http/cache";
import { checkRateLimit, resetRateLimitStore } from "../../src/lib/http/rate-limit";

describe("LruTtlCache", () => {
  it("enforces TTL expiration and LRU eviction at maxEntries", () => {
    const cache = new LruTtlCache<string>(2, 1000);
    cache.set("a", "1", 0);
    cache.set("b", "2", 0);
    expect(cache.get("a", 500)).toBe("1");
    cache.set("c", "3", 500);
    expect(cache.get("b", 500)).toBeUndefined();
    expect(cache.get("a", 1200)).toBeUndefined();
    expect(buildCacheKey("brief", { x: 1 })).toBe(buildCacheKey("brief", { x: 1 }));
    expect(buildCacheKey("brief", { x: 1 })).not.toBe(buildCacheKey("ask", { x: 1 }));
  });
});

describe("checkRateLimit", () => {
  it("allows 30 requests per minute per IP and blocks the 31st until window slides", () => {
    resetRateLimitStore();
    for (let i = 0; i < 30; i += 1) {
      expect(checkRateLimit("10.0.0.1", 1000 + i).allowed).toBe(true);
    }
    const blocked = checkRateLimit("10.0.0.1", 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(checkRateLimit("10.0.0.2", 2000).allowed).toBe(true);
    expect(checkRateLimit("10.0.0.1", 62_000).allowed).toBe(true);
  });
});
