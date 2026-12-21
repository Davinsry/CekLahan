import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSpatialCacheKey,
  isValidIndonesiaCoordinate,
  roundCoordinate,
} from '@/lib/geo';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { fetchIsochrone, type IsochroneResult } from '@/lib/upstream/isochrone';

const QuerySchema = z.object({
  lat: z.coerce.number(),
  lng: z.coerce.number(),
  mode: z.enum(['auto', 'pedestrian']).default('auto'),
});

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit('isochrone', ip, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan isochrone. Silakan tunggu 1 menit.' },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
    mode: searchParams.get('mode') || 'auto',
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parameter lat, lng, atau mode (auto/pedestrian) tidak valid.' },
      { status: 400 }
    );
  }

  const { lat, lng, mode } = parsed.data;
  if (!isValidIndonesiaCoordinate(lat, lng)) {
    return NextResponse.json(
      { error: 'Koordinat berada di luar batas geografis Indonesia.' },
      { status: 400 }
    );
  }

  const rLat = roundCoordinate(lat, 4);
  const rLng = roundCoordinate(lng, 4);
  const cacheKey = buildSpatialCacheKey(`iso:${mode}`, rLat, rLng);

  const cached = await cacheGet<IsochroneResult>(cacheKey);
  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const result = await fetchIsochrone(rLat, rLng, mode);
  if (result.status === 'ok') {
    await cacheSet(cacheKey, result, CACHE_TTL_SECONDS.ISOCHRONE);
  }

  return NextResponse.json({ ...result, cached: false });
}
