import { createHash } from "node:crypto";

const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 200;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/** Bounded LRU cache with per-entry TTL for deterministic AI response reuse. */
export class LruTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  /** Construct an LruTtlCache with bounded capacity and TTL in milliseconds. */
  public constructor(maxEntries = DEFAULT_MAX_ENTRIES, ttlMs = DEFAULT_CACHE_TTL_MS) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }

  /** Retrieve a non-expired entry and refresh its LRU recency. */
  public get(key: string, nowMs = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (entry === undefined) return undefined;
    if (nowMs >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /** Store an entry under key, evicting the least recently used key when full. */
  public set(key: string, value: T, nowMs = Date.now()): void {
    this.store.delete(key);
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expiresAt: nowMs + this.ttlMs });
  }

  /** Clear all cached entries (primarily for test isolation). */
  public clear(): void {
    this.store.clear();
  }
}

/** Compute a deterministic SHA-256 cache key for a task and digest payload. */
export function buildCacheKey(task: string, payload: unknown): string {
  return createHash("sha256")
    .update(task)
    .update("\0")
    .update(JSON.stringify(payload))
    .digest("hex");
}
