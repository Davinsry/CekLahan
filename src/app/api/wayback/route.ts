import { NextResponse } from 'next/server';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import { fetchWaybackReleases } from '@/lib/upstream/wayback';
import type { WaybackRelease } from '@/lib/types';

interface WaybackPayload {
  status: 'ok' | 'fallback';
  releases: WaybackRelease[];
}

export async function GET() {
  const cacheKey = 'ceklahan:wayback:releases';
  const cached = await cacheGet<WaybackPayload>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': 'public, max-age=3600' },
    });
  }

  const data = await fetchWaybackReleases();
  await cacheSet(cacheKey, data, CACHE_TTL_SECONDS.WAYBACK);

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, max-age=3600' },
  });
}
