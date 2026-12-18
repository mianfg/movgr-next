"use client";

/**
 * Stale-while-revalidate for data that rarely changes (stop lists): the last copy shows at once
 * and the network refreshes it in the background, so the map is usable before the API answers.
 */
export function readCache<T>(key: string, maxAgeMs = 7 * 24 * 3600 * 1000): T | null {
  try {
    const raw = localStorage.getItem(`movgr.cache.${key}`);
    if (!raw) return null;
    const { at, data } = JSON.parse(raw) as { at: number; data: T };
    return Date.now() - at < maxAgeMs ? data : null;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`movgr.cache.${key}`, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // Storage full or blocked: the cache is only an optimisation.
  }
}

export async function cachedFetch<T>(key: string, fetcher: () => Promise<T>, onData: (data: T) => void): Promise<void> {
  const cached = readCache<T>(key);
  if (cached) onData(cached);
  try {
    const fresh = await fetcher();
    if (Array.isArray(fresh) ? fresh.length > 0 : fresh) {
      writeCache(key, fresh);
      onData(fresh);
    }
  } catch (error) {
    if (!cached) throw error;
  }
}
