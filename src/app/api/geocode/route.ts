import { NextResponse } from 'next/server';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { fetchWithTimeout } from '@/lib/upstream/fetch-safe';

interface NominatimAddress {
  village?: string;
  hamlet?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  municipality?: string;
  town?: string;
  city?: string;
  county?: string;
  regency?: string;
  state?: string;
  region?: string;
  road?: string;
}

interface NominatimSearchHit {
  place_id: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  class?: string;
  addresstype?: string;
  boundingbox?: [string, string, string, string];
  address?: NominatimAddress;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    name?: string;
    city?: string;
    county?: string;
    district?: string;
    locality?: string;
    street?: string;
    state?: string;
    countrycode?: string;
    type?: string;
    osm_value?: string;
    extent?: [number, number, number, number];
  };
}

export interface GeocodeResultItem {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  categoryLabel: string;
  lat: number;
  lng: number;
  type: string;
  isArea: boolean;
  bbox: [number, number, number, number] | null;
}

function mapCategoryLabel(rawType: string): { label: string; isArea: boolean } {
  const t = rawType.toLowerCase();
  if (t === 'state' || t === 'province' || t === 'region') {
    return { label: 'Provinsi', isArea: true };
  }
  if (t === 'city' || t === 'municipality' || t === 'county' || t === 'regency') {
    return { label: 'Kota / Kab', isArea: true };
  }
  if (t === 'district' || t === 'city_district' || t === 'subdistrict' || t === 'town') {
    return { label: 'Kecamatan', isArea: true };
  }
  if (t === 'village' || t === 'suburb' || t === 'quarter' || t === 'hamlet' || t === 'neighbourhood' || t === 'locality') {
    return { label: 'Desa / Kel', isArea: true };
  }
  if (t === 'station' || t === 'halt' || t === 'subway_entrance') {
    return { label: 'Stasiun', isArea: false };
  }
  if (t === 'road' || t === 'street' || t === 'residential' || t === 'primary' || t === 'secondary') {
    return { label: 'Jalan', isArea: false };
  }
  return { label: 'Lokasi', isArea: false };
}

function parseNominatimBbox(raw?: [string, string, string, string]): [number, number, number, number] | null {
  if (!raw || raw.length !== 4) return null;
  const south = Number(raw[0]);
  const north = Number(raw[1]);
  const west = Number(raw[2]);
  const east = Number(raw[3]);
  if (![south, north, west, east].every(Number.isFinite)) return null;
  if (east <= west || north <= south) return null;
  return [west, south, east, north];
}

function formatNominatimHit(item: NominatimSearchHit): GeocodeResultItem | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const addr = item.address;
  const rawType = item.addresstype || item.type || 'lokasi';
  const { label: categoryLabel, isArea } = mapCategoryLabel(rawType);
  const shortLabel = (item.name || item.display_name.split(',')[0] || '').trim();

  const hierarchy = addr
    ? [
        addr.village || addr.suburb || addr.quarter,
        addr.city_district || addr.municipality,
        addr.city || addr.county || addr.regency || addr.town,
        addr.state || addr.region,
      ].filter((part): part is string => Boolean(part && part.toLowerCase() !== shortLabel.toLowerCase()))
    : item.display_name.split(',').slice(1, 4).map((s) => s.trim()).filter(Boolean);

  const uniqueHierarchy = [...new Set(hierarchy)];

  return {
    id: `nom-${item.place_id}`,
    label: item.display_name,
    shortLabel: shortLabel || item.display_name,
    subtitle: uniqueHierarchy.join(', '),
    categoryLabel,
    lat,
    lng,
    type: rawType,
    isArea,
    bbox: parseNominatimBbox(item.boundingbox),
  };
}

function formatPhotonHit(feature: PhotonFeature, idx: number): GeocodeResultItem | null {
  const props = feature.properties;
  const coords = feature.geometry?.coordinates;
  if (!props || !coords || coords.length < 2) return null;
  if (props.countrycode && props.countrycode.toUpperCase() !== 'ID') return null;

  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -11.5 || lat > 6.5 || lng < 94.5 || lng > 141.5) return null;

  const rawType = props.osm_value || props.type || 'lokasi';
  const { label: categoryLabel, isArea } = mapCategoryLabel(rawType);
  const shortLabel = (props.name || props.street || props.district || props.city || '').trim();
  if (!shortLabel) return null;

  const hierarchy = [props.locality, props.district, props.city || props.county, props.state]
    .filter((part): part is string => Boolean(part && part.toLowerCase() !== shortLabel.toLowerCase()));
  const uniqueHierarchy = [...new Set(hierarchy)];

  let bbox: [number, number, number, number] | null = null;
  if (props.extent && props.extent.length === 4 && props.extent.every(Number.isFinite)) {
    const [w, n, e, s] = props.extent;
    if (e > w && n > s) bbox = [w, s, e, n];
  }

  return {
    id: `pho-${props.osm_id ?? idx}-${lat.toFixed(4)}`,
    label: [shortLabel, ...uniqueHierarchy].join(', '),
    shortLabel,
    subtitle: uniqueHierarchy.join(', '),
    categoryLabel,
    lat,
    lng,
    type: rawType,
    isArea,
    bbox,
  };
}

async function fetchPhotonFallback(query: string): Promise<GeocodeResultItem[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8&bbox=94.5,-11.5,141.5,6.5`;
  try {
    const res = await fetchWithTimeout(url, {}, 5500);
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    return (data.features ?? [])
      .map((f, idx) => formatPhotonHit(f, idx))
      .filter((item): item is GeocodeResultItem => item !== null);
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit('geocode', ip, 30, 60_000);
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

  const cacheKey = `ceklahan:geocode:v2:${rawQuery.toLowerCase()}`;
  const cached = await cacheGet<GeocodeResultItem[]>(cacheKey);
  if (cached) {
    return NextResponse.json({ results: cached, cached: true });
  }

  const nominatimUrl =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=id&addressdetails=1&limit=10&accept-language=id&q=${encodeURIComponent(
      rawQuery
    )}`;

  let results: GeocodeResultItem[] = [];
  let nominatimOk = false;

  try {
    const res = await fetchWithTimeout(nominatimUrl, {}, 6500);
    if (res.ok) {
      nominatimOk = true;
      const hits = (await res.json()) as NominatimSearchHit[];
      results = hits
        .map(formatNominatimHit)
        .filter((item): item is GeocodeResultItem => item !== null);
    }
  } catch {
    nominatimOk = false;
  }

  if (results.length < 3) {
    const fallbackHits = await fetchPhotonFallback(rawQuery);
    const seen = new Set(results.map((r) => `${r.shortLabel.toLowerCase()}|${r.subtitle.toLowerCase()}`));
    for (const hit of fallbackHits) {
      const sig = `${hit.shortLabel.toLowerCase()}|${hit.subtitle.toLowerCase()}`;
      if (!seen.has(sig)) {
        results.push(hit);
        seen.add(sig);
      }
      if (results.length >= 10) break;
    }
  }

  if (!nominatimOk && results.length === 0) {
    return NextResponse.json(
      {
        results: [],
        status: 'unavailable',
        error: 'Layanan pencarian lokasi sedang sibuk. Coba lagi sebentar atau klik langsung pada peta.',
      },
      { status: 502 }
    );
  }

  await cacheSet(cacheKey, results, CACHE_TTL_SECONDS.GEOCODE);
  return NextResponse.json({ results, cached: false });
}
