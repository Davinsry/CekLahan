import { describe, expect, it } from 'vitest';
import {
  buildDarkOsmStyle,
  buildLightOsmStyle,
  buildSatelliteOverlaySpec,
  type MapLibreStyleSpec,
} from '../src/lib/map-style';

const mockDark: MapLibreStyleSpec = {
  version: 8,
  sources: {
    openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  sprite: 'https://tiles.openfreemap.org/sprites/ofm_f384/ofm',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#000' } },
    { id: 'water', type: 'fill', paint: { 'fill-color': '#000' } },
    { id: 'waterway', type: 'line', paint: { 'line-color': '#000' } },
    { id: 'place_city', type: 'symbol', paint: { 'text-color': '#ccc' } },
  ],
};

const mockLiberty: MapLibreStyleSpec = {
  version: 8,
  sources: {
    openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  sprite: 'https://tiles.openfreemap.org/sprites/ofm_f384/ofm',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    { id: 'road_minor', type: 'line', paint: { 'line-color': '#fff' } },
    { id: 'road_motorway', type: 'line', paint: { 'line-color': '#fc8' } },
    { id: 'waterway_line_label', type: 'symbol', paint: { 'text-color': '#00f' } },
    { id: 'poi_r20', type: 'symbol', minzoom: 17, paint: { 'text-color': '#666' } },
    { id: 'poi_r7', type: 'symbol', minzoom: 16, paint: { 'text-color': '#666' } },
    { id: 'poi_r1', type: 'symbol', minzoom: 15, paint: { 'text-color': '#666' } },
    { id: 'poi_transit', type: 'symbol', paint: { 'text-color': '#2e5a80' } },
    { id: 'highway-name-minor', type: 'symbol', paint: { 'text-color': '#444' } },
    { id: 'highway-name-major', type: 'symbol', paint: { 'text-color': '#222' } },
    { id: 'label_city', type: 'symbol', paint: { 'text-color': '#111' } },
  ],
};

describe('map-style builders', () => {
  it('menyertakan layer POI dan label sungai di mode gelap dengan halo kontras tinggi', () => {
    const style = buildDarkOsmStyle(mockDark, mockLiberty);
    const ids = style.layers.map((l) => l.id);

    expect(ids).toContain('poi_r1');
    expect(ids).toContain('poi_r7');
    expect(ids).toContain('poi_r20');
    expect(ids).toContain('poi_transit');
    expect(ids).toContain('waterway_line_label');

    const poiR1 = style.layers.find((l) => l.id === 'poi_r1');
    expect(poiR1?.minzoom).toBe(14);
    expect(poiR1?.paint?.['text-color']).toBe('#E3EAF2');
    expect(poiR1?.paint?.['text-halo-color']).toBe('#0D1217');

    const waterway = style.layers.find((l) => l.id === 'waterway');
    expect(waterway?.paint?.['line-color']).toBe('#3488D6');
  });

  it('menyusun overlay satelit berisi jalan transparan, nama jalan, label wilayah, dan ikon POI', () => {
    const overlay = buildSatelliteOverlaySpec(mockLiberty);
    const ids = overlay.layers.map((l) => l.id);

    expect(overlay.sprite).toBe(mockLiberty.sprite);
    expect(ids).toContain('sat_road_minor');
    expect(ids).toContain('sat_road_motorway');
    expect(ids).toContain('highway-name-minor');
    expect(ids).toContain('highway-name-major');
    expect(ids).toContain('label_city');
    expect(ids).toContain('poi_r1');
    expect(ids).toContain('poi_transit');
    expect(ids).toContain('waterway_line_label');
  });

  it('menurunkan minzoom poi_r1 ke 14 pada mode terang agar fasilitas tampil di zoom pendaratan', () => {
    const light = buildLightOsmStyle(mockLiberty);
    const poiR1 = light.layers.find((l) => l.id === 'poi_r1');
    expect(poiR1?.minzoom).toBe(14);
  });
});
