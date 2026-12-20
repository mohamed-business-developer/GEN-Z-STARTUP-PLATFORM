const MAX_ENTRIES = 60;

interface CacheItem<T> {
  value: T;
  savedAt: number;
}

const memoryStore = new Map<string, CacheItem<unknown>>();

/** Reads an in-memory client cache entry with freshness metadata for SWR-style instant renders. */
export function readClientCache<T>(
  key: string,
  freshWindowMs = 15_000,
): { value: T; isFresh: boolean } | null {
  const entry = memoryStore.get(key) as CacheItem<T> | undefined;
  if (!entry) return null;

  // Refresh LRU insertion order on read
  memoryStore.delete(key);
  memoryStore.set(key, entry);

  return {
    value: entry.value,
    isFresh: Date.now() - entry.savedAt < freshWindowMs,
  };
}

/** Stores a client cache value with bounded capacity. */
export function writeClientCache<T>(key: string, value: T): void {
  if (memoryStore.has(key)) {
    memoryStore.delete(key);
  } else if (memoryStore.size >= MAX_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey !== undefined) {
      memoryStore.delete(oldestKey);
    }
  }
  memoryStore.set(key, { value, savedAt: Date.now() });
}

/** Invalidates all cache entries matching a prefix (or everything when omitted). */
export function invalidateClientCache(prefix?: string): void {
  if (!prefix) {
    memoryStore.clear();
    return;
  }
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }
}
