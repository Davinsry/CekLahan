import fs from 'node:fs';
import path from 'node:path';
import type {
  CommunityNoteItem,
  CommunityNoteProperties,
  NationalLayerConfig,
  NationalRegistryFile,
  RegionConfig,
} from './types';
import { haversineMeters } from './geo';

interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: {
      type: 'Point';
      coordinates: [number, number];
    };
    properties: CommunityNoteProperties;
  }>;
}

export interface LoadedRegistry {
  nationalLayers: NationalLayerConfig[];
  defaultRegion: RegionConfig;
  regions: RegionConfig[];
  communityNotes: CommunityNoteItem[];
  allowedProxyHosts: Set<string>;
}

let cachedRegistry: LoadedRegistry | null = null;

function getRegistryDir(): string {
  return path.join(process.cwd(), 'registry');
}

function safeReadJson<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as T;
}

function extractHost(urlString: string): string | null {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function loadRegistry(forceReload = false): LoadedRegistry {
  if (cachedRegistry && !forceReload && process.env.NODE_ENV === 'production') {
    return cachedRegistry;
  }

  const registryDir = getRegistryDir();
  const nationalDir = path.join(registryDir, 'national');
  const regionsDir = path.join(registryDir, 'regions');
  const notesDir = path.join(registryDir, 'community-notes');

  const nationalLayers: NationalLayerConfig[] = [];
  const allowedProxyHosts = new Set<string>();

  if (fs.existsSync(nationalDir)) {
    const files = fs
      .readdirSync(nationalDir)
      .filter((f) => f.endsWith('.json'))
      .sort();

    for (const file of files) {
      const parsed = safeReadJson<NationalRegistryFile>(path.join(nationalDir, file));
      for (const layer of parsed.layers) {
        nationalLayers.push(layer);
        const host = extractHost(layer.url);
        if (host) allowedProxyHosts.add(host);
      }
    }
  }

  let defaultRegion: RegionConfig = {
    code: '_default',
    name: 'Standar Minimal Nasional (Fallback)',
    bphtb_npoptkp: 80_000_000,
    bphtb_rate: 0.05,
    bapenda_pbb_url: null,
    layers: [],
    apbd_summary: null,
  };

  const regions: RegionConfig[] = [];

  if (fs.existsSync(regionsDir)) {
    const files = fs
      .readdirSync(regionsDir)
      .filter((f) => f.endsWith('.json'))
      .sort();

    for (const file of files) {
      const parsed = safeReadJson<RegionConfig>(path.join(regionsDir, file));
      if (file === '_default.json' || parsed.code === '_default') {
        defaultRegion = parsed;
      } else {
        regions.push(parsed);
      }
      for (const layer of parsed.layers) {
        const host = extractHost(layer.url);
        if (host) allowedProxyHosts.add(host);
      }
    }
  }

  const communityNotes: CommunityNoteItem[] = [];
  if (fs.existsSync(notesDir)) {
    const files = fs
      .readdirSync(notesDir)
      .filter((f) => f.endsWith('.geojson') || f.endsWith('.json'))
      .sort();

    for (const file of files) {
      const parsed = safeReadJson<GeoJsonFeatureCollection>(path.join(notesDir, file));
      for (const feature of parsed.features) {
        if (feature.geometry?.type !== 'Point') continue;
        const [lng, lat] = feature.geometry.coordinates;
        communityNotes.push({
          ...feature.properties,
          lat,
          lng,
        });
      }
    }
  }

  cachedRegistry = {
    nationalLayers,
    defaultRegion,
    regions,
    communityNotes,
    allowedProxyHosts,
  };

  return cachedRegistry;
}

export function getLayerById(layerId: string): NationalLayerConfig | null {
  const reg = loadRegistry();
  const national = reg.nationalLayers.find((l) => l.id === layerId);
  if (national) return national;

  for (const region of reg.regions) {
    const found = region.layers.find((l) => l.id === layerId);
    if (found) {
      return {
        ...found,
        category: found.category ?? 'tata_ruang',
        portal_url: found.portal_url ?? undefined,
      };
    }
  }
  return null;
}

export function findCommunityNotesNear(
  lat: number,
  lng: number,
  radiusMeters = 2000
): CommunityNoteItem[] {
  const reg = loadRegistry();
  return reg.communityNotes
    .map((note) => ({
      ...note,
      distanceMeters: haversineMeters(lat, lng, note.lat, note.lng),
    }))
    .filter((note) => (note.distanceMeters ?? Infinity) <= radiusMeters)
    .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
}
