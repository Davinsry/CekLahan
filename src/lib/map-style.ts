import { fetchWithTimeout } from './upstream/fetch-safe';

const OPENFREEMAP_DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const OPENFREEMAP_LIBERTY_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export interface MapLibreLayer {
  id: string;
  type: string;
  'source-layer'?: string;
  minzoom?: number;
  maxzoom?: number;
  filter?: unknown;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface MapLibreStyleSpec {
  version: number;
  name?: string;
  sources: Record<string, unknown>;
  sprite?: string;
  glyphs?: string;
  layers: MapLibreLayer[];
  [key: string]: unknown;
}

export const POI_LAYER_IDS = new Set(['poi_r20', 'poi_r7', 'poi_r1', 'poi_transit']);

export const WATER_LABEL_LAYER_IDS = new Set([
  'waterway_line_label',
  'water_name_point_label',
  'water_name_line_label',
]);

function tunePoiLayer(
  layer: MapLibreLayer,
  mode: 'light' | 'dark' | 'satellite'
): MapLibreLayer {
  const layout = { ...(layer.layout ?? {}) };
  const paint = { ...(layer.paint ?? {}) };

  if (layer.id === 'poi_r1') {
    // Turunkan minzoom ke 14 agar masjid, sekolah, dan fasilitas utama langsung tampak pada zoom pendaratan.
    layer = { ...layer, minzoom: 14 };
  }

  if (mode === 'dark') {
    paint['text-color'] = layer.id === 'poi_transit' ? '#8DC5F5' : '#E3EAF2';
    paint['text-halo-color'] = '#0D1217';
    paint['text-halo-width'] = 1.4;
    paint['text-halo-blur'] = 0.4;
  } else if (mode === 'satellite') {
    paint['text-color'] = layer.id === 'poi_transit' ? '#A8D8FF' : '#FFFFFF';
    paint['text-halo-color'] = 'rgba(10, 14, 18, 0.9)';
    paint['text-halo-width'] = 1.6;
    paint['text-halo-blur'] = 0.4;
  }

  return {
    ...layer,
    layout,
    paint,
  };
}

function tuneWaterLabelLayer(
  layer: MapLibreLayer,
  mode: 'dark' | 'satellite'
): MapLibreLayer {
  const paint = { ...(layer.paint ?? {}) };
  paint['text-color'] = '#8DC5F5';
  paint['text-halo-color'] = mode === 'satellite' ? 'rgba(8, 16, 24, 0.88)' : '#0D1824';
  paint['text-halo-width'] = 1.4;
  return { ...layer, paint };
}

export async function fetchOpenFreeMapStyle(
  target: 'dark' | 'liberty'
): Promise<MapLibreStyleSpec> {
  const url =
    target === 'dark' ? OPENFREEMAP_DARK_STYLE_URL : OPENFREEMAP_LIBERTY_STYLE_URL;
  const res = await fetchWithTimeout(url, {}, 8000);
  if (!res.ok) {
    throw new Error(`OpenFreeMap ${target} responded HTTP ${res.status}`);
  }
  return (await res.json()) as MapLibreStyleSpec;
}

export function buildLightOsmStyle(liberty: MapLibreStyleSpec): MapLibreStyleSpec {
  return {
    ...liberty,
    name: 'CekLahan Light OSM',
    layers: liberty.layers.map((layer) =>
      POI_LAYER_IDS.has(layer.id) ? tunePoiLayer(layer, 'light') : layer
    ),
  };
}

export function buildDarkOsmStyle(
  dark: MapLibreStyleSpec,
  liberty: MapLibreStyleSpec
): MapLibreStyleSpec {
  const baseLayers = dark.layers.map((layer) => {
    const paint = { ...(layer.paint ?? {}) };

    if (layer.id === 'background') {
      paint['background-color'] = '#13171C';
    } else if (layer.id === 'landuse_park') {
      paint['fill-color'] = '#16241D';
    } else if (layer.id === 'landuse_residential') {
      paint['fill-color'] = '#171C22';
      paint['fill-opacity'] = 0.45;
    } else if (layer.id === 'landcover_wood') {
      delete paint['fill-pattern'];
      paint['fill-color'] = '#15221B';
      paint['fill-opacity'] = 0.45;
    } else if (layer.id === 'water') {
      paint['fill-color'] = [
        'match',
        ['get', 'class'],
        'ocean',
        '#0F253A',
        '#1D5C94',
      ];
      paint['fill-antialias'] = true;
    } else if (layer.id === 'waterway') {
      paint['line-color'] = '#3488D6';
      paint['line-width'] = [
        'interpolate',
        ['linear'],
        ['zoom'],
        8,
        0.9,
        12,
        1.8,
        15,
        3.2,
        18,
        5,
      ];
    } else if (layer.id === 'building') {
      paint['fill-color'] = '#1D232B';
      paint['fill-outline-color'] = '#27303A';
    } else if (layer.id === 'highway_path') {
      paint['line-color'] = '#2F3944';
    } else if (layer.id === 'highway_minor') {
      paint['line-color'] = '#3B4755';
    } else if (layer.id === 'highway_major_casing') {
      paint['line-color'] = '#181E25';
    } else if (layer.id === 'highway_major_inner' || layer.id === 'highway_major_subtle') {
      paint['line-color'] = '#556578';
    } else if (layer.id === 'highway_motorway_casing') {
      paint['line-color'] = '#151B21';
    } else if (
      layer.id === 'highway_motorway_inner' ||
      layer.id === 'highway_motorway_subtle'
    ) {
      paint['line-color'] = '#70859E';
    } else if (layer.id === 'railway' || layer.id === 'railway_transit' || layer.id === 'railway_minor') {
      paint['line-color'] = '#45515E';
    } else if (layer.id === 'water_name') {
      paint['text-color'] = '#8DC5F5';
      paint['text-halo-color'] = '#0D1824';
      paint['text-halo-width'] = 1.2;
    } else if (layer.id.startsWith('highway_name')) {
      paint['text-color'] = '#C8D3DE';
      paint['text-halo-color'] = '#11161B';
      paint['text-halo-width'] = 1.3;
    } else if (layer.id.startsWith('place_') || layer.id.startsWith('label_')) {
      paint['text-color'] = '#E1E8EF';
      paint['text-halo-color'] = '#0F1419';
      paint['text-halo-width'] = 1.3;
    }

    return { ...layer, paint };
  });

  // Style dark OpenFreeMap tidak menyertakan layer POI; gabungkan dari style liberty yang berbagi sprite sama.
  const existingIds = new Set(baseLayers.map((l) => l.id));
  const extraWaterLabels = liberty.layers
    .filter((l) => WATER_LABEL_LAYER_IDS.has(l.id) && !existingIds.has(l.id))
    .map((l) => tuneWaterLabelLayer(l, 'dark'));
  const extraPois = liberty.layers
    .filter((l) => POI_LAYER_IDS.has(l.id) && !existingIds.has(l.id))
    .map((l) => tunePoiLayer(l, 'dark'));

  const firstPlaceIdx = baseLayers.findIndex((l) => l.id.startsWith('place_'));
  const insertAt = firstPlaceIdx >= 0 ? firstPlaceIdx : baseLayers.length;

  const layers = [
    ...baseLayers.slice(0, insertAt),
    ...extraWaterLabels,
    ...extraPois,
    ...baseLayers.slice(insertAt),
  ];

  return {
    ...dark,
    sprite: dark.sprite ?? liberty.sprite,
    glyphs: dark.glyphs ?? liberty.glyphs,
    name: 'CekLahan Dark OSM',
    layers,
  };
}

export function buildSatelliteOverlaySpec(
  liberty: MapLibreStyleSpec
): MapLibreStyleSpec {
  const openMapTiles = liberty.sources['openmaptiles'];
  const roadLayers: MapLibreLayer[] = liberty.layers
    .filter((l) =>
      [
        'road_minor',
        'road_secondary_tertiary',
        'road_trunk_primary',
        'road_motorway',
        'road_motorway_link',
      ].includes(l.id)
    )
    .map((l) => {
      const isMinor = l.id === 'road_minor';
      const isMotorway = l.id.startsWith('road_motorway');
      return {
        ...l,
        id: `sat_${l.id}`,
        paint: {
          ...(l.paint ?? {}),
          'line-color': isMotorway
            ? 'rgba(255, 209, 128, 0.55)'
            : isMinor
              ? 'rgba(255, 255, 255, 0.25)'
              : 'rgba(255, 255, 255, 0.42)',
        },
      };
    });

  const labelAndBoundaryLayers: MapLibreLayer[] = liberty.layers
    .filter(
      (l) =>
        l.type === 'symbol' &&
        (l.id.startsWith('highway-name') ||
          l.id === 'highway-shield-non-us' ||
          l.id === 'airport' ||
          l.id.startsWith('label_') ||
          WATER_LABEL_LAYER_IDS.has(l.id))
    )
    .map((l) => {
      if (WATER_LABEL_LAYER_IDS.has(l.id)) {
        return tuneWaterLabelLayer(l, 'satellite');
      }
      return {
        ...l,
        paint: {
          ...(l.paint ?? {}),
          'text-color': '#FFFFFF',
          'text-halo-color': 'rgba(10, 14, 18, 0.9)',
          'text-halo-width': 1.5,
          'text-halo-blur': 0.4,
        },
      };
    });

  const poiLayers = liberty.layers
    .filter((l) => POI_LAYER_IDS.has(l.id))
    .map((l) => tunePoiLayer(l, 'satellite'));

  return {
    version: 8,
    name: 'CekLahan Satellite Overlay',
    sources: openMapTiles ? { openmaptiles: openMapTiles } : {},
    sprite: liberty.sprite,
    glyphs: liberty.glyphs,
    layers: [...roadLayers, ...labelAndBoundaryLayers, ...poiLayers],
  };
}
