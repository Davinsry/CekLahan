import { NextResponse } from 'next/server';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import {
  buildDarkOsmStyle,
  fetchOpenFreeMapStyle,
  type MapLibreStyleSpec,
} from '@/lib/map-style';

export async function GET() {
  const cacheKey = 'ceklahan:style:dark:v2';
  const cached = await cacheGet<MapLibreStyleSpec>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    });
  }

  try {
    const [dark, liberty] = await Promise.all([
      fetchOpenFreeMapStyle('dark'),
      fetchOpenFreeMapStyle('liberty'),
    ]);
    const styled = buildDarkOsmStyle(dark, liberty);
    await cacheSet(cacheKey, styled, CACHE_TTL_SECONDS.WAYBACK);

    return NextResponse.json(styled, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Server style peta gelap sedang tidak dapat dijangkau.' },
      { status: 504 }
    );
  }
}
