const MAX_CACHE_ENTRIES = 128;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const valueCache = new Map<string, CacheEntry<unknown>>();
const inFlightLoads = new Map<string, Promise<unknown>>();
const keyVersions = new Map<string, number>();

function bumpKeyVersion(key: string): void {
  keyVersions.set(key, (keyVersions.get(key) ?? 0) + 1);
}

/**
 * Serves short-TTL cached values with in-flight request deduplication
 * and monotonic version guards so concurrent mutations never leave stale data.
 */
export async function getOrLoadCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const hit = valueCache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const existingFlight = inFlightLoads.get(key) as Promise<T> | undefined;
  if (existingFlight) {
    return existingFlight;
  }

  const startVersion = keyVersions.get(key) ?? 0;

  let flight!: Promise<T>;
  flight = (async () => {
    try {
      const value = await loader();
      if ((keyVersions.get(key) ?? 0) === startVersion) {
        if (valueCache.size >= MAX_CACHE_ENTRIES && !valueCache.has(key)) {
          const oldestKey = valueCache.keys().next().value;
          if (oldestKey !== undefined) {
            valueCache.delete(oldestKey);
          }
        }
        valueCache.set(key, { value, expiresAt: Date.now() + ttlMs });
      }
      return value;
    } finally {
      if (inFlightLoads.get(key) === flight) {
        inFlightLoads.delete(key);
      }
    }
  })();

  inFlightLoads.set(key, flight);
  return flight;
}

export function invalidateCacheKey(key: string): void {
  bumpKeyVersion(key);
  valueCache.delete(key);
  inFlightLoads.delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  const keys = new Set<string>([
    ...valueCache.keys(),
    ...inFlightLoads.keys(),
    ...keyVersions.keys(),
  ]);
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      invalidateCacheKey(key);
    }
  }
}

export function invalidateAllDerivedCaches(): void {
  invalidateCacheKey("public:stats");
  invalidateCachePrefix("admin:summary:");
}
