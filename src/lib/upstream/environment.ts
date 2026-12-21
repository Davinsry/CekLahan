import type { EnvironmentData } from '../types';
import { computeSlopeFromCardinalElevations, interpretUsAqi } from '../geo';
import { fetchWithTimeout } from './fetch-safe';

interface ElevationResponse {
  elevation?: number[];
}

interface AirQualityResponse {
  current?: {
    us_aqi?: number;
    pm2_5?: number;
    pm10?: number;
  };
}

interface WeatherResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
  };
  daily?: {
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
    precipitation_sum?: Array<number | null>;
  };
}

export async function fetchElevationAndSlope(
  lat: number,
  lng: number
): Promise<{
  elevationMeters: number | null;
  slopePercent: number | null;
  slopeDegrees: number | null;
  slopeLabel: string | null;
  status: 'ok' | 'unavailable';
}> {
  // ~100 meter offset di empat arah mata angin untuk estimasi kemiringan lereng DEM
  const stepMeters = 100;
  const dLat = stepMeters / 111_320;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLng = stepMeters / (111_320 * cosLat);

  const lats = [lat, lat + dLat, lat - dLat, lat, lat].map((v) => v.toFixed(5)).join(',');
  const lngs = [lng, lng, lng, lng + dLng, lng - dLng].map((v) => v.toFixed(5)).join(',');

  try {
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`;
    const res = await fetchWithTimeout(url, {}, 7000);
    if (!res.ok) {
      return {
        elevationMeters: null,
        slopePercent: null,
        slopeDegrees: null,
        slopeLabel: null,
        status: 'unavailable',
      };
    }

    const json = (await res.json()) as ElevationResponse;
    const elevs = json.elevation;
    if (!Array.isArray(elevs) || elevs.length < 5 || elevs.some((v) => !Number.isFinite(v))) {
      return {
        elevationMeters: null,
        slopePercent: null,
        slopeDegrees: null,
        slopeLabel: null,
        status: 'unavailable',
      };
    }

    const [center, north, south, east, west] = elevs;
    const slope = computeSlopeFromCardinalElevations(north, south, east, west, stepMeters);

    return {
      elevationMeters: Math.round(center),
      slopePercent: slope.slopePercent,
      slopeDegrees: slope.slopeDegrees,
      slopeLabel: slope.slopeLabel,
      status: 'ok',
    };
  } catch {
    return {
      elevationMeters: null,
      slopePercent: null,
      slopeDegrees: null,
      slopeLabel: null,
      status: 'unavailable',
    };
  }
}

export async function fetchAirQualityAndWeather(
  lat: number,
  lng: number
): Promise<
  Pick<
    EnvironmentData,
    | 'aqi'
    | 'aqiLabel'
    | 'pm25'
    | 'pm10'
    | 'currentTempC'
    | 'humidityPct'
    | 'avgTemp30dC'
    | 'avgDailyRain30dMm'
    | 'airQualityStatus'
    | 'weatherStatus'
  >
> {
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(
    4
  )}&longitude=${lng.toFixed(4)}&current=us_aqi,pm2_5,pm10&timezone=auto`;

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
    4
  )}&longitude=${lng.toFixed(
    4
  )}&current=temperature_2m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=30&forecast_days=1&timezone=auto`;

  const [aqRes, weatherRes] = await Promise.allSettled([
    fetchWithTimeout(aqUrl, {}, 7000),
    fetchWithTimeout(weatherUrl, {}, 7000),
  ]);

  let aqi: number | null = null;
  let aqiLabel: string | null = null;
  let pm25: number | null = null;
  let pm10: number | null = null;
  let airQualityStatus: 'ok' | 'unavailable' = 'unavailable';

  if (aqRes.status === 'fulfilled' && aqRes.value.ok) {
    try {
      const aqJson = (await aqRes.value.json()) as AirQualityResponse;
      if (aqJson.current && Number.isFinite(aqJson.current.us_aqi)) {
        aqi = Math.round(aqJson.current.us_aqi as number);
        aqiLabel = interpretUsAqi(aqi);
        pm25 =
          aqJson.current.pm2_5 !== undefined
            ? Math.round(aqJson.current.pm2_5 * 10) / 10
            : null;
        pm10 =
          aqJson.current.pm10 !== undefined
            ? Math.round(aqJson.current.pm10 * 10) / 10
            : null;
        airQualityStatus = 'ok';
      }
    } catch {
      airQualityStatus = 'unavailable';
    }
  }

  let currentTempC: number | null = null;
  let humidityPct: number | null = null;
  let avgTemp30dC: number | null = null;
  let avgDailyRain30dMm: number | null = null;
  let weatherStatus: 'ok' | 'unavailable' = 'unavailable';

  if (weatherRes.status === 'fulfilled' && weatherRes.value.ok) {
    try {
      const wJson = (await weatherRes.value.json()) as WeatherResponse;
      if (wJson.current && Number.isFinite(wJson.current.temperature_2m)) {
        currentTempC = Math.round((wJson.current.temperature_2m as number) * 10) / 10;
        humidityPct =
          wJson.current.relative_humidity_2m !== undefined
            ? Math.round(wJson.current.relative_humidity_2m)
            : null;
        weatherStatus = 'ok';
      }

      const maxes = wJson.daily?.temperature_2m_max ?? [];
      const mins = wJson.daily?.temperature_2m_min ?? [];
      const dailyMeans: number[] = [];
      for (let i = 0; i < Math.min(maxes.length, mins.length); i += 1) {
        const hi = maxes[i];
        const lo = mins[i];
        if (typeof hi === 'number' && typeof lo === 'number') {
          dailyMeans.push((hi + lo) / 2);
        }
      }
      if (dailyMeans.length > 0) {
        avgTemp30dC =
          Math.round(
            (dailyMeans.reduce((s, n) => s + n, 0) / dailyMeans.length) * 10
          ) / 10;
      }

      const rains = (wJson.daily?.precipitation_sum ?? []).filter(
        (v): v is number => typeof v === 'number'
      );
      if (rains.length > 0) {
        avgDailyRain30dMm =
          Math.round((rains.reduce((s, n) => s + n, 0) / rains.length) * 10) / 10;
      }
    } catch {
      weatherStatus = 'unavailable';
    }
  }

  return {
    aqi,
    aqiLabel,
    pm25,
    pm10,
    currentTempC,
    humidityPct,
    avgTemp30dC,
    avgDailyRain30dMm,
    airQualityStatus,
    weatherStatus,
  };
}
