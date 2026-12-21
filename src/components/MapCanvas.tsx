'use client';

import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type {
  CommunityNoteItem,
  NationalLayerConfig,
  PoiCategoryId,
  RedFlagItem,
  WaybackRelease,
} from '@/lib/types';
import {
  areAllPoiCategoriesEnabled,
  getAllowedPoiClasses,
} from '@/lib/poi-filters';
import { INDONESIA_CENTER, isValidIndonesiaCoordinate } from '@/lib/geo';
import type { ActiveLayerState, BasemapId } from './LayerControlDrawer';

interface IsochroneGeoJson {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: { contour: number; color: string; fillOpacity: number };
    geometry: unknown;
  }>;
}

export type SatelliteSourceId = 'standard' | 'clarity';

export interface PinCalloutSummary {
  loading: boolean;
  score: number | null;
  tier: 'tinggi' | 'sedang' | 'rendah' | 'tidak_tersedia';
  primaryMetricLabel: string;
  primaryMetricValue: string;
  elevationLabel: string;
}

interface MapCanvasProps {
  basemap: BasemapId;
  satelliteSource: SatelliteSourceId;
  waybackRelease: WaybackRelease | null;
  pinCallout: PinCalloutSummary | null;
  onZoomChange?: (zoom: number) => void;
  layers: NationalLayerConfig[];
  layerStates: Record<string, ActiveLayerState>;
  onLayerStatusChange: (
    layerId: string,
    status: 'loading' | 'loaded' | 'error',
    errorMessage?: string
  ) => void;
  selectedCoords: { lat: number; lng: number } | null;
  flyTarget: {
    lat: number;
    lng: number;
    zoom?: number;
    bbox?: [number, number, number, number] | null;
    seq: number;
  } | null;
  onMapClick: (lat: number, lng: number) => void;
  highlightedRedFlag: RedFlagItem | null;
  isochroneGeoJson: IsochroneGeoJson | null;
  communityNotes: CommunityNoteItem[];
  showCommunityPins: boolean;
  showPoiLabels: boolean;
  showSatelliteRoads: boolean;
  enabledPoiCategories?: Record<PoiCategoryId, boolean>;
  onSelectCommunityNote: (note: CommunityNoteItem) => void;
}

const OSM_RASTER_TILES = {
  tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
  attribution: '&copy; OpenStreetMap contributors',
  maxzoom: 19,
};

const ESRI_SATELLITE_TILES = {
  tiles: [
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  ],
  attribution: 'Tiles &copy; Esri World Imagery',
  maxzoom: 19,
};

const CLARITY_SATELLITE_TILES = {
  tiles: [
    'https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  ],
  attribution: 'Tiles &copy; Esri World Imagery Clarity',
  maxzoom: 19,
};

function buildRasterStyle(
  tiles: string[],
  attribution: string,
  maxzoom: number
): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      'basemap-source': {
        type: 'raster',
        tiles,
        tileSize: 256,
        maxzoom,
        attribution,
      },
    },
    layers: [
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap-source',
      },
    ],
  };
}

let cachedDarkStyleSpec: maplibregl.StyleSpecification | null = null;
let cachedLightStyleSpec: maplibregl.StyleSpecification | null = null;
let cachedSatelliteOverlaySpec: maplibregl.StyleSpecification | null = null;

const POI_STYLE_LAYER_IDS = new Set(['poi_r20', 'poi_r7', 'poi_r1', 'poi_transit']);

function mergeSatelliteOverlay(
  tiles: string[],
  attribution: string,
  maxzoom: number,
  overlay: maplibregl.StyleSpecification | null
): maplibregl.StyleSpecification {
  const base = buildRasterStyle(tiles, attribution, maxzoom);
  if (!overlay) return base;

  return {
    version: 8,
    name: 'CekLahan Satellite',
    sources: {
      ...base.sources,
      ...overlay.sources,
    },
    sprite: overlay.sprite,
    glyphs: overlay.glyphs,
    layers: [...base.layers, ...overlay.layers],
  };
}

function applyOverlayVisibility(
  map: maplibregl.Map,
  basemap: BasemapId,
  showPoiLabels: boolean,
  showSatelliteRoads: boolean,
  enabledPoiCategories?: Record<PoiCategoryId, boolean>,
  originalFilters?: Map<string, maplibregl.FilterSpecification | null>
): void {
  const layers = map.getStyle()?.layers;
  if (!layers) return;

  const filterAllOn = !enabledPoiCategories || areAllPoiCategoriesEnabled(enabledPoiCategories);
  const allowedClasses = enabledPoiCategories ? getAllowedPoiClasses(enabledPoiCategories) : [];

  for (const layer of layers) {
    if (POI_STYLE_LAYER_IDS.has(layer.id)) {
      if (!showPoiLabels) {
        map.setLayoutProperty(layer.id, 'visibility', 'none');
        continue;
      }

      if (layer.id === 'waterway_line_label' || layer.id.startsWith('water_name_')) {
        const showWater = enabledPoiCategories ? enabledPoiCategories.sungai : true;
        map.setLayoutProperty(layer.id, 'visibility', showWater ? 'visible' : 'none');
        continue;
      }

      if (layer.id === 'poi_transit') {
        const showTransit = enabledPoiCategories ? enabledPoiCategories.transport : true;
        map.setLayoutProperty(layer.id, 'visibility', showTransit ? 'visible' : 'none');
        continue;
      }

      if (layer.id === 'poi_r20' || layer.id === 'poi_r7' || layer.id === 'poi_r1') {
        if (originalFilters && !originalFilters.has(layer.id)) {
          originalFilters.set(
            layer.id,
            (map.getFilter(layer.id) as maplibregl.FilterSpecification | undefined) ?? null
          );
        }
        if (filterAllOn) {
          map.setLayoutProperty(layer.id, 'visibility', 'visible');
          if (originalFilters?.has(layer.id)) {
            map.setFilter(layer.id, originalFilters.get(layer.id) ?? null);
          }
        } else if (allowedClasses.length === 0) {
          map.setLayoutProperty(layer.id, 'visibility', 'none');
        } else {
          map.setLayoutProperty(layer.id, 'visibility', 'visible');
          const baseFilter = originalFilters?.get(layer.id);
          const classFilter: maplibregl.ExpressionSpecification = [
            'match',
            ['get', 'class'],
            allowedClasses,
            true,
            false,
          ];
          const combined = (
            baseFilter ? ['all', baseFilter, classFilter] : classFilter
          ) as maplibregl.FilterSpecification;
          map.setFilter(layer.id, combined);
        }
        continue;
      }

      map.setLayoutProperty(layer.id, 'visibility', 'visible');
      continue;
    }

    if (basemap === 'satellite' && layer.id !== 'basemap-layer') {
      const isSatelliteReference =
        layer.id.startsWith('sat_road_') ||
        layer.id.startsWith('highway-name') ||
        layer.id === 'highway-shield-non-us' ||
        layer.id === 'airport' ||
        layer.id.startsWith('label_') ||
        layer.id.startsWith('waterway_line_label') ||
        layer.id.startsWith('water_name_');
      if (isSatelliteReference) {
        map.setLayoutProperty(
          layer.id,
          'visibility',
          showSatelliteRoads ? 'visible' : 'none'
        );
      }
    }
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createSelectedPinElement(
  coordsTitle: string,
  callout: PinCalloutSummary | null
): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.setAttribute('title', coordsTitle);
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.alignItems = 'center';
  wrap.style.pointerEvents = 'none';

  const calloutHtml = callout
    ? callout.loading
      ? `
        <div style="
          margin-bottom: 8px;
          background: #111417;
          color: #F4F5F6;
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 8px;
          padding: 6px 10px;
          box-shadow: 0 12px 28px rgba(0,0,0,0.42);
          font-family: var(--font-sans), system-ui, sans-serif;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        ">
          Memeriksa titik...
        </div>
      `
      : `
        <div style="
          position: relative;
          margin-bottom: 10px;
          background: #111417;
          color: #F4F5F6;
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 8px;
          padding: 7px 11px;
          box-shadow: 0 14px 32px rgba(0,0,0,0.45);
          display: flex;
          align-items: center;
          gap: 14px;
          font-family: var(--font-sans), system-ui, sans-serif;
          white-space: nowrap;
        ">
          <div style="text-align: center;">
            <div style="font-family: var(--font-mono), monospace; font-size: 15px; font-weight: 700; line-height: 1.15;">
              ${callout.score !== null ? escapeHtml(String(callout.score)) : '-'}
            </div>
            <div style="font-size: 10px; color: #A1AAB2; margin-top: 2px;">Skor</div>
          </div>
          <div style="width: 1px; height: 24px; background: rgba(255,255,255,0.12);"></div>
          <div style="text-align: center;">
            <div style="font-size: 13px; font-weight: 700; line-height: 1.15;">
              ${escapeHtml(callout.primaryMetricValue)}
            </div>
            <div style="font-size: 10px; color: #A1AAB2; margin-top: 2px;">${escapeHtml(callout.primaryMetricLabel)}</div>
          </div>
          <div style="width: 1px; height: 24px; background: rgba(255,255,255,0.12);"></div>
          <div style="text-align: center;">
            <div style="font-family: var(--font-mono), monospace; font-size: 14px; font-weight: 700; line-height: 1.15;">
              ${escapeHtml(callout.elevationLabel)}
            </div>
            <div style="font-size: 10px; color: #A1AAB2; margin-top: 2px;">Elevasi</div>
          </div>
          <div style="
            position: absolute;
            bottom: -6px;
            left: 50%;
            width: 10px;
            height: 10px;
            background: #111417;
            border-right: 1px solid rgba(255,255,255,0.14);
            border-bottom: 1px solid rgba(255,255,255,0.14);
            transform: translateX(-50%) rotate(45deg);
          "></div>
        </div>
      `
    : '';

  wrap.innerHTML = `
    ${calloutHtml}
    <div style="
      width: 28px;
      height: 28px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.28);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28);
    ">
      <div style="
        width: 14px;
        height: 14px;
        border-radius: 999px;
        background: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="width: 6px; height: 6px; border-radius: 999px; background: #111417;"></div>
      </div>
    </div>
  `;

  return wrap;
}

function createPinElement(variant: 'redflag' | 'community', title: string): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('title', title);
  el.style.cursor = 'pointer';

  if (variant === 'redflag') {
    el.innerHTML = `
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 2L26 24H2L14 2Z" fill="#B91C1C" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M14 10V16M14 19.2H14.01" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="square"/>
      </svg>
    `;
  } else {
    el.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="2" width="16" height="16" rx="4" fill="#B45309" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="10" cy="10" r="2.5" fill="#FFFFFF"/>
      </svg>
    `;
  }
  return el;
}

function findLabelAnchorLayerId(map: maplibregl.Map): string | undefined {
  const layers = map.getStyle()?.layers;
  if (!layers) return undefined;
  return layers.find(
    (l) =>
      l.type === 'symbol' &&
      l.id !== 'water_name' &&
      !l.id.startsWith('road_oneway') &&
      !l.id.startsWith('sat_road_')
  )?.id;
}

export function MapCanvas({
  basemap,
  satelliteSource,
  waybackRelease,
  pinCallout,
  onZoomChange,
  layers,
  layerStates,
  onLayerStatusChange,
  selectedCoords,
  flyTarget,
  onMapClick,
  highlightedRedFlag,
  isochroneGeoJson,
  communityNotes,
  showCommunityPins,
  showPoiLabels,
  showSatelliteRoads,
  enabledPoiCategories,
  onSelectCommunityNote,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const originalFiltersRef = useRef<Map<string, maplibregl.FilterSpecification | null>>(new Map());
  const currentStyleKeyRef = useRef<string>('bootstrap');
  const styleLoadedRef = useRef<boolean>(false);
  const [styleVersion, setStyleVersion] = useState(0);

  const selectedMarkerRef = useRef<maplibregl.Marker | null>(null);
  const redFlagMarkerRef = useRef<maplibregl.Marker | null>(null);
  const communityMarkersRef = useRef<maplibregl.Marker[]>([]);

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  const onLayerStatusRef = useRef(onLayerStatusChange);
  onLayerStatusRef.current = onLayerStatusChange;

  const onSelectNoteRef = useRef(onSelectCommunityNote);
  onSelectNoteRef.current = onSelectCommunityNote;

  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const urlParams = new URLSearchParams(window.location.search);
    const rawLat = urlParams.get('lat');
    const rawLng = urlParams.get('lng');
    const paramLat = rawLat && rawLat.trim() !== '' ? Number(rawLat) : Number.NaN;
    const paramLng = rawLng && rawLng.trim() !== '' ? Number(rawLng) : Number.NaN;
    const paramZoom = Number(urlParams.get('z') ?? urlParams.get('zoom'));
    const hasValidUrlCoords = isValidIndonesiaCoordinate(paramLat, paramLng);
    const initialCenter: [number, number] = hasValidUrlCoords
      ? [paramLng, paramLat]
      : [INDONESIA_CENTER.lng, INDONESIA_CENTER.lat];
    const initialZoom = hasValidUrlCoords
      ? Number.isFinite(paramZoom) && paramZoom >= 4 && paramZoom <= 19
        ? paramZoom
        : 15
      : INDONESIA_CENTER.zoom;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildRasterStyle(
        OSM_RASTER_TILES.tiles,
        OSM_RASTER_TILES.attribution,
        OSM_RASTER_TILES.maxzoom
      ),
      center: initialCenter,
      zoom: initialZoom,
      minZoom: 3.5,
      maxZoom: 19,
      attributionControl: false,
    });

    // MapLibre menyisipkan kontrol bottom-right dari bawah ke atas (yang pertama ditambahkan berada paling bawah)
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-right');
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

    map.on('style.load', () => {
      originalFiltersRef.current.clear();
      styleLoadedRef.current = true;
      setStyleVersion((v) => v + 1);
      onZoomChangeRef.current?.(Math.round(map.getZoom() * 10) / 10);
    });

    map.on('zoomend', () => {
      onZoomChangeRef.current?.(Math.round(map.getZoom() * 10) / 10);
    });

    map.on('click', (e) => {
      onMapClickRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    map.on('sourcedataloading', (e) => {
      if (e.sourceId?.startsWith('overlay-src-')) {
        const layerId = e.sourceId.replace('overlay-src-', '');
        onLayerStatusRef.current(layerId, 'loading');
      }
    });

    map.on('sourcedata', (e) => {
      if (e.sourceId?.startsWith('overlay-src-') && e.isSourceLoaded) {
        const layerId = e.sourceId.replace('overlay-src-', '');
        onLayerStatusRef.current(layerId, 'loaded');
      }
    });

    map.on('error', (e) => {
      const sourceId = (e as { sourceId?: string }).sourceId;
      if (sourceId?.startsWith('overlay-src-')) {
        const layerId = sourceId.replace('overlay-src-', '');
        onLayerStatusRef.current(
          layerId,
          'error',
          'Server layer sumber gagal memuat tile (timeout atau akses dibatasi).'
        );
      }
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.resize();
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const styleKey =
      basemap === 'dark'
        ? 'dark'
        : basemap === 'satellite'
          ? satelliteSource === 'clarity'
            ? 'satellite:clarity'
            : waybackRelease
              ? `satellite:wayback:${waybackRelease.releaseNum}`
              : 'satellite:standard'
          : 'osm';

    if (currentStyleKeyRef.current === styleKey) return;

    let cancelled = false;

    async function applyStyle() {
      if (!map) return;

      if (basemap === 'dark') {
        if (!cachedDarkStyleSpec) {
          try {
            const res = await fetch('/api/style/dark?v=2');
            if (res.ok) {
              cachedDarkStyleSpec = (await res.json()) as maplibregl.StyleSpecification;
            } else {
              console.warn('[CekLahan] Gagal memuat /api/style/dark:', res.status);
            }
          } catch (err) {
            console.warn('[CekLahan] Error memuat /api/style/dark:', err);
          }
        }
        if (cancelled) return;
        if (cachedDarkStyleSpec) {
          currentStyleKeyRef.current = styleKey;
          styleLoadedRef.current = false;
          map.setStyle(cachedDarkStyleSpec, { diff: false });
          return;
        }
        currentStyleKeyRef.current = 'osm';
      } else {
        currentStyleKeyRef.current = styleKey;
      }

      if (basemap === 'satellite') {
        if (!cachedSatelliteOverlaySpec) {
          try {
            const res = await fetch('/api/style/satellite?v=2');
            if (res.ok) {
              cachedSatelliteOverlaySpec =
                (await res.json()) as maplibregl.StyleSpecification;
            }
          } catch {
            // Fallback ke citra satelit polos bila overlay label tidak tersedia.
          }
        }
        if (cancelled) return;
        styleLoadedRef.current = false;
        if (satelliteSource === 'clarity') {
          map.setStyle(
            mergeSatelliteOverlay(
              CLARITY_SATELLITE_TILES.tiles,
              CLARITY_SATELLITE_TILES.attribution,
              CLARITY_SATELLITE_TILES.maxzoom,
              cachedSatelliteOverlaySpec
            ),
            { diff: false }
          );
          return;
        }
        if (waybackRelease) {
          map.setStyle(
            mergeSatelliteOverlay(
              [waybackRelease.tileUrl],
              `Esri World Imagery Wayback (${waybackRelease.date})`,
              19,
              cachedSatelliteOverlaySpec
            ),
            { diff: false }
          );
          return;
        }
        map.setStyle(
          mergeSatelliteOverlay(
            ESRI_SATELLITE_TILES.tiles,
            ESRI_SATELLITE_TILES.attribution,
            ESRI_SATELLITE_TILES.maxzoom,
            cachedSatelliteOverlaySpec
          ),
          { diff: false }
        );
        return;
      }

      if (!cachedLightStyleSpec) {
        try {
          const res = await fetch('/api/style/light?v=2');
          if (res.ok) {
            cachedLightStyleSpec = (await res.json()) as maplibregl.StyleSpecification;
          }
        } catch {
          // Fallback ke raster tile OSM bila endpoint vektor tidak tersedia.
        }
      }
      if (cancelled) return;
      styleLoadedRef.current = false;
      if (cachedLightStyleSpec) {
        map.setStyle(cachedLightStyleSpec, { diff: false });
        return;
      }
      map.setStyle(
        buildRasterStyle(
          OSM_RASTER_TILES.tiles,
          OSM_RASTER_TILES.attribution,
          OSM_RASTER_TILES.maxzoom
        ),
        { diff: false }
      );
    }

    void applyStyle();

    return () => {
      cancelled = true;
    };
  }, [basemap, satelliteSource, waybackRelease]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current || styleVersion === 0) return;
    applyOverlayVisibility(
      map,
      basemap,
      showPoiLabels,
      showSatelliteRoads,
      enabledPoiCategories,
      originalFiltersRef.current
    );
  }, [basemap, showPoiLabels, showSatelliteRoads, enabledPoiCategories, styleVersion]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current || styleVersion === 0) return;

    const labelAnchor = findLabelAnchorLayerId(map);

    for (const layer of layers) {
      const st = layerStates[layer.id];
      const srcId = `overlay-src-${layer.id}`;
      const lyrId = `overlay-lyr-${layer.id}`;
      const exists = Boolean(map.getLayer(lyrId));

      if (st?.visible) {
        if (!exists) {
          const tileTemplate = `/api/proxy/wms?layerId=${encodeURIComponent(
            layer.id
          )}&bbox={bbox-epsg-3857}&width=256&height=256`;

          if (!map.getSource(srcId)) {
            map.addSource(srcId, {
              type: 'raster',
              tiles: [tileTemplate],
              tileSize: 256,
              attribution: layer.attribution,
            });
          }

          const beforeId = map.getLayer('isochrone-fill')
            ? 'isochrone-fill'
            : labelAnchor;

          map.addLayer(
            {
              id: lyrId,
              type: 'raster',
              source: srcId,
              paint: {
                'raster-opacity': st.opacity,
                'raster-saturation': -0.22,
                'raster-fade-duration': 250,
              },
            },
            beforeId
          );
        } else {
          map.setPaintProperty(lyrId, 'raster-opacity', st.opacity);
        }
      } else if (exists) {
        map.removeLayer(lyrId);
        if (map.getSource(srcId)) {
          map.removeSource(srcId);
        }
      }
    }
  }, [layers, layerStates, styleVersion]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current || styleVersion === 0) return;

    const srcId = 'isochrone-src';
    if (map.getLayer('isochrone-line')) map.removeLayer('isochrone-line');
    if (map.getLayer('isochrone-fill')) map.removeLayer('isochrone-fill');
    if (map.getSource(srcId)) map.removeSource(srcId);

    if (!isochroneGeoJson) return;

    const labelAnchor = findLabelAnchorLayerId(map);

    map.addSource(srcId, {
      type: 'geojson',
      data: isochroneGeoJson as unknown as GeoJSON.GeoJSON,
    });

    map.addLayer(
      {
        id: 'isochrone-fill',
        type: 'fill',
        source: srcId,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['get', 'fillOpacity'],
        },
      },
      labelAnchor
    );

    map.addLayer(
      {
        id: 'isochrone-line',
        type: 'line',
        source: srcId,
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2,
        },
      },
      labelAnchor
    );
  }, [isochroneGeoJson, styleVersion]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedMarkerRef.current) {
      selectedMarkerRef.current.remove();
      selectedMarkerRef.current = null;
    }

    if (selectedCoords) {
      const el = createSelectedPinElement(
        `Titik inspeksi: ${selectedCoords.lat.toFixed(5)}, ${selectedCoords.lng.toFixed(5)}`,
        pinCallout
      );
      selectedMarkerRef.current = new maplibregl.Marker({
        element: el,
        anchor: 'bottom',
        offset: [0, 14],
      })
        .setLngLat([selectedCoords.lng, selectedCoords.lat])
        .addTo(map);
    }
  }, [selectedCoords, pinCallout]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    if (flyTarget.bbox && flyTarget.bbox.length === 4) {
      const [west, south, east, north] = flyTarget.bbox;
      map.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        { padding: 52, duration: 750, maxZoom: 16 }
      );
      return;
    }
    map.flyTo({
      center: [flyTarget.lng, flyTarget.lat],
      zoom: flyTarget.zoom ?? Math.max(map.getZoom(), 14.5),
      duration: 750,
    });
  }, [flyTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (redFlagMarkerRef.current) {
      redFlagMarkerRef.current.remove();
      redFlagMarkerRef.current = null;
    }

    if (highlightedRedFlag) {
      const el = createPinElement(
        'redflag',
        `${highlightedRedFlag.label} (${highlightedRedFlag.distanceMeters} m)`
      );
      redFlagMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([highlightedRedFlag.lng, highlightedRedFlag.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 18 }).setText(
            `${highlightedRedFlag.name || highlightedRedFlag.label} (${highlightedRedFlag.distanceMeters} m)`
          )
        )
        .addTo(map);
      redFlagMarkerRef.current.togglePopup();
      map.flyTo({
        center: [highlightedRedFlag.lng, highlightedRedFlag.lat],
        zoom: Math.max(map.getZoom(), 15),
        duration: 600,
      });
    }
  }, [highlightedRedFlag]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const marker of communityMarkersRef.current) {
      marker.remove();
    }
    communityMarkersRef.current = [];

    if (!showCommunityPins) return;

    for (const note of communityNotes) {
      const el = createPinElement('community', `${note.category}: ${note.title}`);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectNoteRef.current(note);
      });
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([note.lng, note.lat])
        .addTo(map);
      communityMarkersRef.current.push(marker);
    }
  }, [communityNotes, showCommunityPins]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Peta interaktif Indonesia CekLahan. Klik titik mana saja untuk memeriksa kondisi lahan."
      className="h-full w-full"
    />
  );
}
