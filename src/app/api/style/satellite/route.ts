import { NextResponse } from 'next/server';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import {
  buildSatelliteOverlaySpec,
  fetchOpenFreeMapStyle,
  type MapLibreStyleSpec,
} from '@/lib/map-style';

export async function GET() {
  const cacheKey = 'ceklahan:style:satellite-overlay:v1';
  const cached = await cacheGet<MapLibreStyleSpec>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    });
  }

  try {
    const liberty = await fetchOpenFreeMapStyle('liberty');
    const overlay = buildSatelliteOverlaySpec(liberty);
    await cacheSet(cacheKey, overlay, CACHE_TTL_SECONDS.WAYBACK);

    return NextResponse.json(overlay, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Server label dan ikon peta satelit sedang tidak dapat dijangkau.' },
      { status: 504 }
    );
  }
}
