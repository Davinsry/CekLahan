import { NextResponse } from 'next/server';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { fetchWithTimeout } from '@/lib/upstream/fetch-safe';

interface NominatimSearchHit {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  addresstype?: string;
}

export interface GeocodeResultItem {
  id: string;
  label: string;
  lat: number;
  lng: number;
  type: string;
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit('geocode', ip, 25, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak pencarian alamat. Tunggu sebentar lalu coba lagi.' },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get('q') || '').trim();

  if (rawQuery.length < 2 || rawQuery.length > 140) {
    return NextResponse.json({ results: [] });
  }

  const cacheKey = `ceklahan:geocode:${rawQuery.toLowerCase()}`;
  const cached = await cacheGet<GeocodeResultItem[]>(cacheKey);
  if (cached) {
    return NextResponse.json({ results: cached, cached: true });
  }

  const nominatimUrl =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=id&limit=6&accept-language=id&q=${encodeURIComponent(
      rawQuery
    )}`;

  try {
    const res = await fetchWithTimeout(nominatimUrl, {}, 7000);
    if (!res.ok) {
      return NextResponse.json(
        {
          results: [],
          status: 'unavailable',
          error: 'Layanan pencarian alamat (Nominatim OSM) sedang sibuk.',
        },
        { status: 502 }
      );
    }

    const hits = (await res.json()) as NominatimSearchHit[];
    const results: GeocodeResultItem[] = hits
      .map((item) => ({
        id: String(item.place_id),
        label: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        type: item.addresstype || item.type || 'lokasi',
      }))
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));

    await cacheSet(cacheKey, results, CACHE_TTL_SECONDS.GEOCODE);

    return NextResponse.json({ results, cached: false });
  } catch {
    return NextResponse.json(
      {
        results: [],
        status: 'unavailable',
        error: 'Pencarian alamat timeout. Periksa koneksi atau klik langsung pada peta.',
      },
      { status: 504 }
    );
  }
}
