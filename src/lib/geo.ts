export const INDONESIA_BOUNDS = {
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
} as const;

export const INDONESIA_CENTER = {
  lat: -2.5,
  lng: 118.0,
  zoom: 4.5,
} as const;

export function isValidIndonesiaCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= INDONESIA_BOUNDS.minLat &&
    lat <= INDONESIA_BOUNDS.maxLat &&
    lng >= INDONESIA_BOUNDS.minLng &&
    lng <= INDONESIA_BOUNDS.maxLng
  );
}

// Pembulatan 4 desimal (~11 m) menjaga privasi sekaligus menaikkan hit rate cache.
export function roundCoordinate(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function buildSpatialCacheKey(prefix: string, lat: number, lng: number): string {
  const rLat = roundCoordinate(lat, 4).toFixed(4);
  const rLng = roundCoordinate(lng, 4).toFixed(4);
  return `ceklahan:${prefix}:${rLat}:${rLng}`;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function isPointInBbox(
  lat: number,
  lng: number,
  bbox: [number, number, number, number]
): boolean {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
}

// Estimasi kemiringan lereng dari 4 titik mata angin berjarak stepMeters dari pusat.
export function computeSlopeFromCardinalElevations(
  northM: number,
  southM: number,
  eastM: number,
  westM: number,
  stepMeters = 100
): { slopePercent: number; slopeDegrees: number; slopeLabel: string } {
  const dzDy = (northM - southM) / (2 * stepMeters);
  const dzDx = (eastM - westM) / (2 * stepMeters);
  const gradient = Math.sqrt(dzDx * dzDx + dzDy * dzDy);
  const slopePercent = Math.round(gradient * 1000) / 10;
  const slopeDegrees = Math.round(((Math.atan(gradient) * 180) / Math.PI) * 10) / 10;

  let slopeLabel = 'Datar';
  if (slopePercent >= 40) {
    slopeLabel = 'Sangat Curam';
  } else if (slopePercent >= 25) {
    slopeLabel = 'Curam';
  } else if (slopePercent >= 15) {
    slopeLabel = 'Agak Curam';
  } else if (slopePercent >= 8) {
    slopeLabel = 'Landai';
  } else if (slopePercent >= 3) {
    slopeLabel = 'Sedikit Miring';
  }

  return { slopePercent, slopeDegrees, slopeLabel };
}

export function interpretUsAqi(aqi: number): string {
  if (aqi <= 50) return 'Baik';
  if (aqi <= 100) return 'Sedang';
  if (aqi <= 150) return 'Kurang Sehat (Sensitif)';
  if (aqi <= 200) return 'Tidak Sehat';
  if (aqi <= 300) return 'Sangat Tidak Sehat';
  return 'Berbahaya';
}
