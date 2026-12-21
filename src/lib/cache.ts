import Redis from 'ioredis';
import { getSupabaseAdminClient } from './supabase';

export const CACHE_TTL_SECONDS = {
  WEATHER_AQI: 60 * 60,
  SPATIAL: 24 * 60 * 60,
  GEOCODE: 12 * 60 * 60,
  ISOCHRONE: 24 * 60 * 60,
  WAYBACK: 24 * 60 * 60,
  GITHUB_STARS: 60 * 60,
} as const;

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const MAX_MEMORY_ENTRIES = 2000;
const BACKOFF_MS = 30_000;
const memoryStore = new Map<string, MemoryEntry>();

let redisClient: Redis | null = null;
let redisUnavailableUntil = 0;
let supabaseUnavailableUntil = 0;

function getRedisClient(): Redis | null {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;
  if (Date.now() < redisUnavailableUntil) return null;

  if (!redisClient) {
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    redisClient.on('error', () => {
      redisUnavailableUntil = Date.now() + BACKOFF_MS;
    });
  }
  return redisClient;
}

function getActiveSupabaseClient() {
  if (Date.now() < supabaseUnavailableUntil) return null;
  return getSupabaseAdminClient();
}

function pruneMemoryIfNeeded(): void {
  if (memoryStore.size <= MAX_MEMORY_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.expiresAt <= now) {
      memoryStore.delete(key);
    }
  }
  if (memoryStore.size > MAX_MEMORY_ENTRIES) {
    const excess = memoryStore.size - MAX_MEMORY_ENTRIES;
    let removed = 0;
    for (const key of memoryStore.keys()) {
      memoryStore.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const mem = memoryStore.get(key);
  if (mem) {
    if (Date.now() <= mem.expiresAt) {
      return JSON.parse(mem.value) as T;
    }
    memoryStore.delete(key);
  }

  const supabase = getActiveSupabaseClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('spatial_cache')
        .select('value,expires_at')
        .eq('key', key)
        .maybeSingle();

      if (error) {
        supabaseUnavailableUntil = Date.now() + BACKOFF_MS;
      } else if (data) {
        const expiresAtMs = new Date(data.expires_at).getTime();
        if (expiresAtMs > Date.now()) {
          pruneMemoryIfNeeded();
          memoryStore.set(key, {
            value: JSON.stringify(data.value),
            expiresAt: expiresAtMs,
          });
          return data.value as T;
        }
      }
    } catch {
      supabaseUnavailableUntil = Date.now() + BACKOFF_MS;
    }
  }

  const client = getRedisClient();
  if (client) {
    try {
      if (client.status === 'wait') {
        await client.connect();
      }
      const raw = await client.get(key);
      if (raw !== null) {
        return JSON.parse(raw) as T;
      }
    } catch {
      redisUnavailableUntil = Date.now() + BACKOFF_MS;
    }
  }

  return null;
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  const serialized = JSON.stringify(value);
  const expiresAtMs = Date.now() + ttlSeconds * 1000;

  pruneMemoryIfNeeded();
  memoryStore.set(key, {
    value: serialized,
    expiresAt: expiresAtMs,
  });

  const supabase = getActiveSupabaseClient();
  if (supabase) {
    try {
      const { error } = await supabase.from('spatial_cache').upsert({
        key,
        value,
        expires_at: new Date(expiresAtMs).toISOString(),
        updated_at: new Date().toISOString(),
      });
      if (error) {
        supabaseUnavailableUntil = Date.now() + BACKOFF_MS;
      }
    } catch {
      supabaseUnavailableUntil = Date.now() + BACKOFF_MS;
    }
  }

  const client = getRedisClient();
  if (client) {
    try {
      if (client.status === 'wait') {
        await client.connect();
      }
      await client.set(key, serialized, 'EX', ttlSeconds);
    } catch {
      redisUnavailableUntil = Date.now() + BACKOFF_MS;
    }
  }
}

export function clearMemoryCache(): void {
  memoryStore.clear();
}
