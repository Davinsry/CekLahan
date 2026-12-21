import { fetchWithTimeout } from './fetch-safe';

export type IsochroneMode = 'auto' | 'pedestrian';

export interface IsochroneResult {
  status: 'ok' | 'unavailable';
  provider: 'valhalla' | 'openrouteservice' | 'none';
  mode: IsochroneMode;
  contoursMinutes: number[];
  geojson: {
    type: 'FeatureCollection';
    features: Array<{
      type: 'Feature';
      properties: {
        contour: number;
        color: string;
        fillOpacity: number;
      };
      geometry: unknown;
    }>;
  } | null;
  note?: string;
}

const CONTOUR_COLORS: Record<number, string> = {
  5: '#17594A',
  10: '#2E7D32',
  15: '#B45309',
};

export async function fetchIsochrone(
  lat: number,
  lng: number,
  mode: IsochroneMode = 'auto'
): Promise<IsochroneResult> {
  const contoursMinutes = [5, 10, 15];

  const orsApiKey = process.env.ORS_API_KEY;
  if (orsApiKey) {
    try {
      const profile = mode === 'pedestrian' ? 'foot-walking' : 'driving-car';
      const res = await fetchWithTimeout(
        `https://api.openrouteservice.org/v2/isochrones/${profile}`,
        {
          method: 'POST',
          headers: {
            Authorization: orsApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            locations: [[lng, lat]],
            range: contoursMinutes.map((m) => m * 60),
          }),
        },
        8000
      );

      if (res.ok) {
        const json = (await res.json()) as {
          features?: Array<{ properties?: { value?: number }; geometry: unknown }>;
        };
        if (Array.isArray(json.features) && json.features.length > 0) {
          return {
            status: 'ok',
            provider: 'openrouteservice',
            mode,
            contoursMinutes,
            geojson: {
              type: 'FeatureCollection',
              features: json.features.map((f) => {
                const mins = Math.round((f.properties?.value ?? 300) / 60);
                return {
                  type: 'Feature',
                  properties: {
                    contour: mins,
                    color: CONTOUR_COLORS[mins] ?? '#17594A',
                    fillOpacity: mins === 5 ? 0.24 : mins === 10 ? 0.16 : 0.1,
                  },
                  geometry: f.geometry,
                };
              }),
            },
          };
        }
      }
    } catch {
      // Lanjutkan ke Valhalla publik jika OpenRouteService gagal
    }
  }

  const valhallaBase =
    process.env.VALHALLA_API_URL || 'https://valhalla1.openstreetmap.de';

  try {
    const res = await fetchWithTimeout(
      `${valhallaBase}/isochrone`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locations: [{ lat, lon: lng }],
          costing: mode === 'pedestrian' ? 'pedestrian' : 'auto',
          contours: contoursMinutes.map((time) => ({ time })),
          polygons: true,
          denoise: 0.5,
          generalize: 150,
        }),
      },
      8000
    );

    if (res.ok) {
      const json = (await res.json()) as {
        features?: Array<{ properties?: { contour?: number }; geometry: unknown }>;
      };

      if (Array.isArray(json.features) && json.features.length > 0) {
        return {
          status: 'ok',
          provider: 'valhalla',
          mode,
          contoursMinutes,
          geojson: {
            type: 'FeatureCollection',
            features: json.features.map((f) => {
              const mins = Math.round(f.properties?.contour ?? 5);
              return {
                type: 'Feature',
                properties: {
                  contour: mins,
                  color: CONTOUR_COLORS[mins] ?? '#17594A',
                  fillOpacity: mins === 5 ? 0.24 : mins === 10 ? 0.16 : 0.1,
                },
                geometry: f.geometry,
              };
            }),
          },
        };
      }
    }
  } catch {
    // Kembalikan status unavailable di bawah jika Valhalla juga gagal
  }

  return {
    status: 'unavailable',
    provider: 'none',
    mode,
    contoursMinutes,
    geojson: null,
    note: 'Layanan routing isochrone sedang sibuk atau mencapai batas kuota. Coba lagi beberapa saat lagi.',
  };
}
