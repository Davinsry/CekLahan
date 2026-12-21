import { describe, expect, it } from 'vitest';
import {
  areAllPoiCategoriesEnabled,
  DEFAULT_ENABLED_POI_CATEGORIES,
  getAllowedPoiClasses,
} from '@/lib/poi-filters';

describe('POI legend filters', () => {
  it('enables all legend categories by default', () => {
    expect(areAllPoiCategoriesEnabled(DEFAULT_ENABLED_POI_CATEGORIES)).toBe(true);
    expect(getAllowedPoiClasses(DEFAULT_ENABLED_POI_CATEGORIES)).toContain('place_of_worship');
    expect(getAllowedPoiClasses(DEFAULT_ENABLED_POI_CATEGORIES)).toContain('hospital');
  });

  it('excludes disabled categories from allowed OpenMapTiles classes', () => {
    const onlyMosque = {
      ...DEFAULT_ENABLED_POI_CATEGORIES,
      kesehatan: false,
      pendidikan: false,
      belanja: false,
      transport: false,
      taman: false,
      sungai: false,
    };
    expect(areAllPoiCategoriesEnabled(onlyMosque)).toBe(false);
    expect(getAllowedPoiClasses(onlyMosque)).toEqual(['place_of_worship']);
  });
});
