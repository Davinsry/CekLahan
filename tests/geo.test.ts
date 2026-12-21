import { describe, expect, it } from 'vitest';
import {
  buildSpatialCacheKey,
  computeSlopeFromCardinalElevations,
  formatDistance,
  haversineMeters,
  interpretUsAqi,
  isValidIndonesiaCoordinate,
  roundCoordinate,
} from '@/lib/geo';

describe('geo utilities', () => {
  it('validates coordinates inside Indonesia bounds', () => {
    expect(isValidIndonesiaCoordinate(-6.2088, 106.8456)).toBe(true); // Jakarta
    expect(isValidIndonesiaCoordinate(5.5483, 95.3238)).toBe(true); // Banda Aceh
    expect(isValidIndonesiaCoordinate(-2.5916, 140.669)).toBe(true); // Jayapura
    expect(isValidIndonesiaCoordinate(-10.1772, 123.607)).toBe(true); // Kupang
  });

  it('rejects coordinates outside Indonesia or non-finite values', () => {
    expect(isValidIndonesiaCoordinate(35.6762, 139.6503)).toBe(false); // Tokyo
    expect(isValidIndonesiaCoordinate(1.3521, 103.8198)).toBe(true); // Inside bounding box
    expect(isValidIndonesiaCoordinate(-33.8688, 151.2093)).toBe(false); // Sydney
    expect(isValidIndonesiaCoordinate(Number.NaN, 106.8)).toBe(false);
    expect(isValidIndonesiaCoordinate(-6.2, Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('rounds coordinates to 4 decimals (~11m precision) for spatial caching', () => {
    expect(roundCoordinate(-6.2088432, 4)).toBe(-6.2088);
    expect(roundCoordinate(106.8456789, 4)).toBe(106.8457);
    expect(buildSpatialCacheKey('spatial', -6.20884, 106.84561)).toBe(
      'ceklahan:spatial:-6.2088:106.8456'
    );
  });

  it('calculates haversine distance accurately', () => {
    // Monas (-6.1754, 106.8272) ke Bundaran HI (-6.1950, 106.8230) ~ 2.2 km
    const dist = haversineMeters(-6.1754, 106.8272, -6.195, 106.823);
    expect(dist).toBeGreaterThan(2000);
    expect(dist).toBeLessThan(2400);
    expect(formatDistance(320)).toBe('320 m');
    expect(formatDistance(1450)).toBe('1.45 km');
  });

  it('computes slope percent, degrees, and human label', () => {
    const flat = computeSlopeFromCardinalElevations(10, 10, 10, 10, 100);
    expect(flat.slopePercent).toBe(0);
    expect(flat.slopeLabel).toBe('Datar');

    // 20m drop across 200m (N-S) -> 10% slope (Landai)
    const gentle = computeSlopeFromCardinalElevations(30, 10, 20, 20, 100);
    expect(gentle.slopePercent).toBe(10);
    expect(gentle.slopeLabel).toBe('Landai');

    // 60m drop across 200m -> 30% slope (Curam)
    const steep = computeSlopeFromCardinalElevations(80, 20, 50, 50, 100);
    expect(steep.slopePercent).toBe(30);
    expect(steep.slopeLabel).toBe('Curam');
  });

  it('interprets US AQI values into Indonesian categories', () => {
    expect(interpretUsAqi(35)).toBe('Baik');
    expect(interpretUsAqi(72)).toBe('Sedang');
    expect(interpretUsAqi(125)).toBe('Kurang Sehat (Sensitif)');
    expect(interpretUsAqi(175)).toBe('Tidak Sehat');
  });
});
