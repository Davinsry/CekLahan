import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSpatialCacheKey,
  isValidIndonesiaCoordinate,
  roundCoordinate,
} from '@/lib/geo';
import { CACHE_TTL_SECONDS, cacheGet, cacheSet } from '@/lib/cache';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { findCommunityNotesNear, loadRegistry } from '@/lib/registry-loader';
import { loadCommunityNotesWithSupabase } from '@/lib/supabase-data';
import { haversineMeters } from '@/lib/geo';
import { matchRegionFromRegistry, resolveAdminAndRegion } from '@/lib/region-matcher';
import { inspectNationalSpatialLayers } from '@/lib/upstream/national-gis';
import {
  fetchAirQualityAndWeather,
  fetchElevationAndSlope,
} from '@/lib/upstream/environment';
import { fetchOsmSurroundings, type OsmSiteContext } from '@/lib/upstream/overpass';
import type { HazardMetric, InspectResponse } from '@/lib/types';

function enrichRestrictedLandAndZoning(
  items: HazardMetric[],
  siteContext: OsmSiteContext | null
): HazardMetric[] {
  if (!siteContext) return items;

  return items.map((item) => {
    if (item.status === 'ok') return item;

    if (item.key === 'bidang_tanah') {
      const buildingParts: string[] = [];
      if (siteContext.nearbyBuildingCount > 0) {
        const nearestDesc = siteContext.nearestBuildingName
          ? `${siteContext.nearestBuildingName} (${siteContext.nearestBuildingDistanceMeters ?? 0} m)`
          : `${siteContext.nearestBuildingType ?? 'Bangunan terbangun'} (${siteContext.nearestBuildingDistanceMeters ?? 0} m)`;
        const levelDesc = siteContext.nearestBuildingLevels
          ? `, ${siteContext.nearestBuildingLevels} lantai`
          : '';
        buildingParts.push(
          `Terdeteksi ${siteContext.nearbyBuildingCount} tapak bangunan di sekitar titik (terdekat: ${nearestDesc}${levelDesc}).`
        );
      } else {
        buildingParts.push(
          'Belum terdeteksi tapak bangunan dalam radius 45 m pada peta OSM (indikasi lahan terbuka/non-terbangun).'
        );
      }

      return {
        ...item,
        label: 'Indikasi Tapak Lahan (OSM / BHUMI)',
        level: siteContext.hasSensitiveLanduse ? 'sedang' : 'rendah',
        detail: `${buildingParts.join(' ')} Status sertifikat resmi (SHM/HGB) diverifikasi lewat Portal BHUMI ATR/BPN.`,
        source: 'OpenStreetMap (Indikasi) + Portal BHUMI',
        sourceUrl: 'https://bhumi.atrbpn.go.id/peta',
        serviceUrl: null,
        status: 'ok',
      };
    }

    if (item.key === 'pola_ruang') {
      const combined = [...siteContext.landuseLabels, ...siteContext.naturalLabels];
      const summary =
        combined.length > 0
          ? `Indikasi penggunaan lahan sekitar: ${combined.join(', ')}.`
          : siteContext.nearbyBuildingCount >= 3
            ? `Indikasi kawasan terbangun / permukiman (${siteContext.nearbyBuildingCount} tapak bangunan di sekitar titik).`
            : 'Indikasi lahan terbuka / minim bangunan pada peta OSM.';

      return {
        ...item,
        label: 'Indikasi Penggunaan Lahan (OSM / GISTARU)',
        level: siteContext.hasSensitiveLanduse ? 'sedang' : 'rendah',
        detail: `${summary} Penetapan zonasi hukum RDTR/RTRW resmi dicek melalui Portal GISTARU ATR/BPN.`,
        source: 'OpenStreetMap (Indikasi) + Portal GISTARU',
        sourceUrl: 'https://gistaru.atrbpn.go.id/rdtrinteraktif/',
        serviceUrl: null,
        status: 'ok',
      };
    }

    return item;
  });
}

const QuerySchema = z.object({
  lat: z.coerce.number(),
  lng: z.coerce.number(),
});

interface CachedSpatialPayload {
  adminArea: InspectResponse['adminArea'];
  region: InspectResponse['region'];
  disasters: InspectResponse['disasters'];
  geology: InspectResponse['geology'];
  landAndZoning: InspectResponse['landAndZoning'];
  elevation: Awaited<ReturnType<typeof fetchElevationAndSlope>>;
  osm: InspectResponse['osm'];
}

type CachedWeatherPayload = Awaited<ReturnType<typeof fetchAirQualityAndWeather>>;

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit('inspect', ip, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan inspeksi. Silakan coba lagi dalam 1 menit.' },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lng: searchParams.get('lng'),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parameter lat dan lng wajib berupa angka koordinat yang valid.' },
      { status: 400 }
    );
  }

  const { lat, lng } = parsed.data;
  if (!isValidIndonesiaCoordinate(lat, lng)) {
    return NextResponse.json(
      {
        error:
          'Koordinat berada di luar batas geografis Indonesia (lat: -11.5 s.d. 6.5, lng: 94.5 s.d. 141.5).',
      },
      { status: 400 }
    );
  }

  const roundedLat = roundCoordinate(lat, 4);
  const roundedLng = roundCoordinate(lng, 4);

  const spatialKey = buildSpatialCacheKey('spatial_v4', roundedLat, roundedLng);
  const weatherKey = buildSpatialCacheKey('weather', roundedLat, roundedLng);

  const [cachedSpatial, cachedWeather] = await Promise.all([
    cacheGet<CachedSpatialPayload>(spatialKey),
    cacheGet<CachedWeatherPayload>(weatherKey),
  ]);

  const spatialHit = cachedSpatial !== null;
  const weatherHit = cachedWeather !== null;

  const [spatialData, weatherData] = await Promise.all([
    cachedSpatial
      ? Promise.resolve(cachedSpatial)
      : (async (): Promise<CachedSpatialPayload> => {
          const quickRegion = matchRegionFromRegistry(roundedLat, roundedLng, []);
          const [adminAndRegion, nationalGis, elevation, osm] = await Promise.all([
            resolveAdminAndRegion(roundedLat, roundedLng),
            inspectNationalSpatialLayers(roundedLat, roundedLng, quickRegion.config.layers),
            fetchElevationAndSlope(roundedLat, roundedLng),
            fetchOsmSurroundings(roundedLat, roundedLng, 1000),
          ]);

          const enrichedLandAndZoning = enrichRestrictedLandAndZoning(
            nationalGis.landAndZoning,
            osm.siteContext
          );

          const payload: CachedSpatialPayload = {
            adminArea: adminAndRegion.adminArea,
            region: adminAndRegion.region,
            disasters: nationalGis.disasters,
            geology: nationalGis.geology,
            landAndZoning: enrichedLandAndZoning,
            elevation,
            osm: {
              status: osm.status,
              radiusMeters: osm.radiusMeters,
              redFlags: osm.redFlags,
              facilities: osm.facilities,
              nearestRoad: osm.nearestRoad,
            },
          };

          // Cache singkat 60 detik bila ada sumber inti gagal agar cepat pulih saat dicoba ulang.
          const coreHealthy =
            osm.status === 'ok' &&
            nationalGis.disasters.every((d) => d.status === 'ok') &&
            nationalGis.geology.every((g) => g.status === 'ok');

          await cacheSet(
            spatialKey,
            payload,
            coreHealthy ? CACHE_TTL_SECONDS.SPATIAL : 60
          );
          return payload;
        })(),
    cachedWeather
      ? Promise.resolve(cachedWeather)
      : (async (): Promise<CachedWeatherPayload> => {
          const payload = await fetchAirQualityAndWeather(roundedLat, roundedLng);
          await cacheSet(weatherKey, payload, CACHE_TTL_SECONDS.WEATHER_AQI);
          return payload;
        })(),
  ]);

  const communityRadiusMeters = 2000;
  const reg = loadRegistry();
  const allNotes = await loadCommunityNotesWithSupabase(reg.communityNotes);
  const nearbyNotes =
    allNotes.length === reg.communityNotes.length
      ? findCommunityNotesNear(lat, lng, communityRadiusMeters)
      : allNotes
          .map((note) => ({
            ...note,
            distanceMeters: haversineMeters(lat, lng, note.lat, note.lng),
          }))
          .filter((note) => (note.distanceMeters ?? Infinity) <= communityRadiusMeters)
          .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));

  const responseBody: InspectResponse = {
    coordinates: {
      lat,
      lng,
      roundedLat,
      roundedLng,
    },
    cache: {
      spatialHit,
      weatherHit,
      key: spatialKey,
    },
    adminArea: spatialData.adminArea,
    region: spatialData.region,
    disasters: spatialData.disasters,
    geology: spatialData.geology,
    landAndZoning: spatialData.landAndZoning,
    environment: {
      elevationMeters: spatialData.elevation.elevationMeters,
      slopePercent: spatialData.elevation.slopePercent,
      slopeDegrees: spatialData.elevation.slopeDegrees,
      slopeLabel: spatialData.elevation.slopeLabel,
      elevationStatus: spatialData.elevation.status,
      aqi: weatherData.aqi,
      aqiLabel: weatherData.aqiLabel,
      pm25: weatherData.pm25,
      pm10: weatherData.pm10,
      currentTempC: weatherData.currentTempC,
      humidityPct: weatherData.humidityPct,
      avgTemp30dC: weatherData.avgTemp30dC,
      avgDailyRain30dMm: weatherData.avgDailyRain30dMm,
      airQualityStatus: weatherData.airQualityStatus,
      weatherStatus: weatherData.weatherStatus,
    },
    osm: spatialData.osm,
    communityNotes: {
      radiusMeters: communityRadiusMeters,
      notes: nearbyNotes,
    },
    checkedAt: new Date().toISOString(),
  };

  return NextResponse.json(responseBody, {
    headers: {
      'Cache-Control': 'public, max-age=300',
      'X-Cache-Spatial': spatialHit ? 'HIT' : 'MISS',
      'X-Cache-Weather': weatherHit ? 'HIT' : 'MISS',
    },
  });
}
