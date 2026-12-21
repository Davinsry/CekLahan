import { describe, expect, it } from 'vitest';
import { calculateCompatibilityScore, DEFAULT_SCORE_WEIGHTS } from '@/lib/score';
import type { InspectResponse } from '@/lib/types';

function makeMockInspect(overrides: Partial<InspectResponse> = {}): InspectResponse {
  return {
    coordinates: { lat: -6.2, lng: 106.8, roundedLat: -6.2, roundedLng: 106.8 },
    cache: { spatialHit: false, weatherHit: false, key: 'test' },
    adminArea: {
      village: 'Gambir',
      district: 'Gambir',
      city: 'Jakarta Pusat',
      province: 'DKI Jakarta',
      displayName: 'Gambir, Jakarta Pusat, DKI Jakarta',
      source: 'nominatim',
    },
    region: {
      config: {
        code: '31',
        name: 'DKI Jakarta',
        bphtb_npoptkp: 250_000_000,
        bphtb_rate: 0.05,
        bapenda_pbb_url: 'https://pajakonline.jakarta.go.id/',
        layers: [],
        apbd_summary: null,
      },
      isFallback: false,
      matchedBy: 'name',
    },
    disasters: [
      {
        key: 'banjir',
        label: 'Bahaya Banjir',
        level: 'rendah',
        numericValue: 0.1,
        detail: 'Rendah',
        source: 'InaRISK BNPB',
        sourceUrl: 'https://inarisk.bnpb.go.id/',
        status: 'ok',
      },
    ],
    geology: [
      {
        key: 'gerakan_tanah',
        label: 'Gerakan Tanah',
        level: 'rendah',
        numericValue: null,
        detail: 'Sangat Rendah',
        source: 'Badan Geologi ESDM',
        sourceUrl: 'https://geoportal.esdm.go.id/',
        status: 'ok',
      },
    ],
    landAndZoning: [],
    environment: {
      elevationMeters: 15,
      slopePercent: 2,
      slopeDegrees: 1.1,
      slopeLabel: 'Datar',
      aqi: 45,
      aqiLabel: 'Baik',
      pm25: 10,
      pm10: 18,
      currentTempC: 30,
      humidityPct: 70,
      avgTemp30dC: 29,
      avgDailyRain30dMm: 4,
      elevationStatus: 'ok',
      airQualityStatus: 'ok',
      weatherStatus: 'ok',
    },
    osm: {
      status: 'ok',
      radiusMeters: 1000,
      redFlags: [],
      facilities: [
        { id: '1', category: 'kesehatan', label: 'RS', name: 'RS A', distanceMeters: 400, lat: -6.2, lng: 106.8 },
        { id: '2', category: 'pendidikan', label: 'Sekolah', name: 'SDN 1', distanceMeters: 300, lat: -6.2, lng: 106.8 },
        { id: '3', category: 'belanja', label: 'Pasar', name: 'Pasar A', distanceMeters: 500, lat: -6.2, lng: 106.8 },
        { id: '4', category: 'transportasi', label: 'Stasiun', name: 'Stasiun A', distanceMeters: 700, lat: -6.2, lng: 106.8 },
        { id: '5', category: 'ibadah', label: 'Masjid', name: 'Masjid A', distanceMeters: 200, lat: -6.2, lng: 106.8 },
      ],
      nearestRoad: null,
    },
    communityNotes: { radiusMeters: 2000, notes: [] },
    checkedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('compatibility score engine', () => {
  it('scores a safe, accessible location above 80 (Sangat Cocok)', () => {
    const res = calculateCompatibilityScore(makeMockInspect(), DEFAULT_SCORE_WEIGHTS);
    expect(res.total).toBeGreaterThanOrEqual(80);
    expect(res.verdict).toBe('Sangat Cocok');
    expect(res.availableCount).toBe(4);
  });

  it('excludes unavailable variables fairly without dragging total score down', () => {
    const partialData = makeMockInspect({
      osm: {
        status: 'unavailable',
        radiusMeters: 1000,
        redFlags: [],
        facilities: [],
        nearestRoad: null,
      },
    });

    const res = calculateCompatibilityScore(partialData, DEFAULT_SCORE_WEIGHTS);
    expect(res.availableCount).toBe(2);
    expect(res.total).toBeGreaterThanOrEqual(85);
    expect(res.subScores.find((s) => s.key === 'lingkungan')?.available).toBe(false);
    expect(res.subScores.find((s) => s.key === 'aksesibilitas')?.available).toBe(false);
  });

  it('responds dynamically to custom priority weights', () => {
    const floodProne = makeMockInspect({
      disasters: [
        {
          key: 'banjir',
          label: 'Bahaya Banjir',
          level: 'tinggi',
          numericValue: 0.9,
          detail: 'Tinggi',
          source: 'InaRISK BNPB',
          sourceUrl: 'https://inarisk.bnpb.go.id/',
          status: 'ok',
        },
      ],
      geology: [],
    });

    const disasterHeavy = calculateCompatibilityScore(floodProne, {
      bencana: 5,
      lingkungan: 1,
      aksesibilitas: 1,
      fisik: 1,
    });
    const disasterLight = calculateCompatibilityScore(floodProne, {
      bencana: 1,
      lingkungan: 5,
      aksesibilitas: 5,
      fisik: 5,
    });

    expect(disasterHeavy.total).not.toBeNull();
    expect(disasterLight.total).not.toBeNull();
    expect(disasterHeavy.total!).toBeLessThan(disasterLight.total!);
  });
});
