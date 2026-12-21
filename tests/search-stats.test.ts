import { describe, expect, it } from 'vitest';
import { cleanAreaDisplayLabel, normalizeAreaKey } from '@/lib/search-stats';

describe('search stats helpers', () => {
  it('normalizes Indonesian administrative prefixes for consistent counting', () => {
    expect(normalizeAreaKey('Kecamatan Menteng')).toBe('menteng');
    expect(normalizeAreaKey('Menteng, Jakarta Pusat')).toBe('menteng-jakarta-pusat');
    expect(normalizeAreaKey('Kelurahan Ngupasan')).toBe('ngupasan');
    expect(normalizeAreaKey('Kota Surabaya')).toBe('surabaya');
  });

  it('extracts concise display labels', () => {
    expect(cleanAreaDisplayLabel('Menteng, Jakarta Pusat, DKI Jakarta')).toBe('Menteng');
  });
});
