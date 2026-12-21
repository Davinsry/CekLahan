import type { AdminAreaInfo, RegionConfig } from './types';
import { isPointInBbox } from './geo';
import { loadRegistry } from './registry-loader';
import { fetchWithTimeout } from './upstream/fetch-safe';

interface NominatimReverseResponse {
  display_name?: string;
  address?: {
    village?: string;
    suburb?: string;
    hamlet?: string;
    neighbourhood?: string;
    city_district?: string;
    district?: string;
    county?: string;
    city?: string;
    town?: string;
    municipality?: string;
    state?: string;
    region?: string;
  };
}

function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .replace(/^(kota administrasi|kota|kabupaten|kab\.?|provinsi|prov\.?|daerah khusus ibukota)\s+/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchRegionFromRegistry(
  lat: number,
  lng: number,
  adminCandidates: string[]
): { config: RegionConfig; isFallback: boolean; matchedBy: 'name' | 'bbox' | 'default' } {
  const reg = loadRegistry();
  // Prioritaskan wilayah yang lebih spesifik (kab/kota kode 4-5 karakter sebelum provinsi 2 karakter)
  const orderedRegions = [...reg.regions].sort((a, b) => b.code.length - a.code.length);
  const normalizedCandidates = adminCandidates
    .filter(Boolean)
    .map((c) => normalizeName(c))
    .filter((c) => c.length > 0);

  for (const region of orderedRegions) {
    const namesToMatch = [region.name, ...(region.aliases ?? [])].map(normalizeName);
    for (const candidate of normalizedCandidates) {
      if (
        namesToMatch.some(
          (alias) =>
            alias === candidate ||
            (candidate.length >= 5 && alias.includes(candidate)) ||
            (alias.length >= 5 && candidate.includes(alias))
        )
      ) {
        return { config: region, isFallback: false, matchedBy: 'name' };
      }
    }
  }

  for (const region of orderedRegions) {
    if (region.bbox && isPointInBbox(lat, lng, region.bbox)) {
      return { config: region, isFallback: false, matchedBy: 'bbox' };
    }
  }

  return { config: reg.defaultRegion, isFallback: true, matchedBy: 'default' };
}

export async function resolveAdminAndRegion(
  lat: number,
  lng: number
): Promise<{
  adminArea: AdminAreaInfo;
  region: { config: RegionConfig; isFallback: boolean; matchedBy: 'name' | 'bbox' | 'default' };
}> {
  let adminArea: AdminAreaInfo = {
    village: null,
    district: null,
    city: null,
    province: null,
    displayName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    source: 'unknown',
  };

  const candidates: string[] = [];

  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=14&addressdetails=1&accept-language=id`;

    const res = await fetchWithTimeout(nominatimUrl, {}, 6500);
    if (res.ok) {
      const data = (await res.json()) as NominatimReverseResponse;
      const addr = data.address ?? {};
      const village = addr.village ?? addr.suburb ?? addr.neighbourhood ?? addr.hamlet ?? null;
      const district = addr.city_district ?? addr.district ?? null;
      const city = addr.city ?? addr.town ?? addr.county ?? addr.municipality ?? null;
      const province = addr.state ?? addr.region ?? null;

      const parts = [village, district, city, province].filter(Boolean);
      adminArea = {
        village,
        district,
        city,
        province,
        displayName:
          parts.length > 0
            ? parts.join(', ')
            : data.display_name ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        source: 'nominatim',
      };

      if (city) candidates.push(city);
      if (district) candidates.push(district);
      if (province) candidates.push(province);
    }
  } catch {
    // Tetap lanjutkan ke pencocokan bbox lokal jika Nominatim tidak tersedia
  }

  const region = matchRegionFromRegistry(lat, lng, candidates);

  if (adminArea.source === 'unknown' && !region.isFallback) {
    adminArea = {
      village: null,
      district: null,
      city: region.config.name,
      province: region.config.province ?? null,
      displayName: [region.config.name, region.config.province].filter(Boolean).join(', '),
      source: 'local_bbox',
    };
  }

  return { adminArea, region };
}
