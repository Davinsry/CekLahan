import type {
  FacilityCategory,
  FacilityItem,
  NearestRoadInfo,
  RedFlagItem,
  RedFlagKind,
} from '../types';
import { haversineMeters } from '../geo';
import { fetchWithTimeout } from './fetch-safe';

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
}

export interface OsmSiteContext {
  nearestBuildingName: string | null;
  nearestBuildingType: string | null;
  nearestBuildingLevels: string | null;
  nearestBuildingDistanceMeters: number | null;
  nearbyBuildingCount: number;
  landuseLabels: string[];
  naturalLabels: string[];
  hasSensitiveLanduse: boolean;
}

const LANDUSE_LABELS: Record<string, string> = {
  residential: 'Permukiman',
  commercial: 'Komersial / Jasa',
  retail: 'Perdagangan / Ritel',
  industrial: 'Kawasan Industri',
  farmland: 'Pertanian / Sawah',
  farmyard: 'Lahan Pertanian',
  orchard: 'Perkebunan / Kebun',
  meadow: 'Lahan Terbuka / Padang Rumput',
  forest: 'Hutan / Pepohonan',
  grass: 'Ruang Terbuka Hijau / Rumput',
  cemetery: 'Area Pemakaman',
  construction: 'Area Konstruksi',
  military: 'Kawasan Militer',
  allotments: 'Lahan Garapan',
  basin: 'Kolam Retensi / Cekungan Air',
  reservoir: 'Waduk / Badan Air',
  brownfield: 'Lahan Bekas Bangunan',
  greenfield: 'Lahan Kosong Belum Terbangun',
};

const NATURAL_LABELS: Record<string, string> = {
  water: 'Badan Air',
  wetland: 'Lahan Basah / Rawa',
  wood: 'Kawasan Hutan / Pepohonan',
  scrub: 'Semak Belukar',
  grassland: 'Padang Rumput',
  beach: 'Pesisir / Pantai',
  sand: 'Area Pasir',
};

const BUILDING_TYPE_LABELS: Record<string, string> = {
  house: 'Rumah Tinggal',
  residential: 'Bangunan Hunian',
  apartments: 'Apartemen / Hunian Vertikal',
  commercial: 'Bangunan Komersial',
  retail: 'Bangunan Ritel / Toko',
  office: 'Perkantoran',
  industrial: 'Bangunan Industri / Gudang',
  warehouse: 'Gudang',
  school: 'Bangunan Sekolah',
  mosque: 'Masjid / Tempat Ibadah',
  church: 'Gereja / Tempat Ibadah',
  hospital: 'Fasilitas Kesehatan',
  public: 'Bangunan Publik',
  yes: 'Bangunan Terbangun',
};

const OVERPASS_PRIMARY_RACE = [
  process.env.OVERPASS_API_URL || 'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const OVERPASS_FALLBACK = 'https://overpass.kumi.systems/api/interpreter';

const HIGHWAY_LABELS: Record<string, string> = {
  motorway: 'Jalan Tol',
  trunk: 'Jalan Nasional / Arteri Primer',
  primary: 'Jalan Arteri / Utama',
  secondary: 'Jalan Kolektor Sekunder',
  tertiary: 'Jalan Lokal Utama',
  residential: 'Jalan Lingkungan / Perumahan',
  unclassified: 'Jalan Lokal',
  living_street: 'Jalan Pemukiman Sempit',
  service: 'Jalan Akses / Gang',
  footway: 'Jalan Setapak',
  path: 'Jalur Setapak',
};

function getElementCoord(el: OverpassElement): { lat: number; lng: number } | null {
  if (typeof el.lat === 'number' && typeof el.lon === 'number') {
    return { lat: el.lat, lng: el.lon };
  }
  if (el.center && typeof el.center.lat === 'number' && typeof el.center.lon === 'number') {
    return { lat: el.center.lat, lng: el.center.lon };
  }
  return null;
}

function classifyRedFlag(
  tags: Record<string, string>,
  distanceMeters: number
): {
  kind: RedFlagKind;
  label: string;
  severity: 'bahaya' | 'waspada' | 'info';
  thresholdNote: string;
} | null {
  if (tags.power === 'line' || tags.power === 'tower') {
    const severity = distanceMeters < 200 ? 'bahaya' : distanceMeters < 400 ? 'waspada' : 'info';
    return {
      kind: 'sutet',
      label: 'Jaringan SUTET / Saluran Tegangan Tinggi',
      severity,
      thresholdNote: 'Batas waspada < 200 m',
    };
  }
  if (tags.landuse === 'landfill' || tags.amenity === 'waste_disposal') {
    const severity = distanceMeters < 500 ? 'bahaya' : 'waspada';
    return {
      kind: 'tpa',
      label: 'TPA / Tempat Pembuangan Sampah',
      severity,
      thresholdNote: 'Batas waspada < 500 m',
    };
  }
  if (tags.railway === 'rail') {
    const severity = distanceMeters < 200 ? 'bahaya' : distanceMeters < 400 ? 'waspada' : 'info';
    return {
      kind: 'rel',
      label: 'Jalur Rel Kereta Api',
      severity,
      thresholdNote: 'Batas waspada < 200 m',
    };
  }
  if (tags.highway === 'motorway') {
    const severity = distanceMeters < 150 ? 'waspada' : 'info';
    return {
      kind: 'tol',
      label: 'Jalan Tol (Kebisingan Lalu Lintas)',
      severity,
      thresholdNote: 'Perhatikan kebisingan < 150 m',
    };
  }
  if (tags.landuse === 'industrial') {
    const severity = distanceMeters < 500 ? 'bahaya' : 'waspada';
    return {
      kind: 'industri',
      label: 'Kawasan Industri / Pabrik',
      severity,
      thresholdNote: 'Batas waspada < 500 m',
    };
  }
  if (tags.landuse === 'cemetery' || tags.amenity === 'grave_yard') {
    const severity = distanceMeters < 200 ? 'waspada' : 'info';
    return {
      kind: 'pemakaman',
      label: 'Area Pemakaman',
      severity,
      thresholdNote: 'Terdeteksi dalam radius < 200 m',
    };
  }
  if (tags.waterway === 'river') {
    const severity = distanceMeters < 150 ? 'waspada' : 'info';
    return {
      kind: 'sungai',
      label: 'Aliran Sungai (Perhatikan Sempadan & Banjir)',
      severity,
      thresholdNote: 'Perhatikan sempadan sungai < 150 m',
    };
  }
  return null;
}

function classifyFacility(
  tags: Record<string, string>
): { category: FacilityCategory; label: string } | null {
  if (
    tags.amenity === 'hospital' ||
    tags.amenity === 'clinic' ||
    tags.amenity === 'doctors' ||
    tags.healthcare === 'hospital' ||
    tags.healthcare === 'clinic'
  ) {
    return {
      category: 'kesehatan',
      label: tags.amenity === 'hospital' ? 'Rumah Sakit' : 'Klinik / Puskesmas',
    };
  }
  if (
    tags.amenity === 'school' ||
    tags.amenity === 'university' ||
    tags.amenity === 'college' ||
    tags.amenity === 'kindergarten'
  ) {
    return { category: 'pendidikan', label: 'Sekolah / Pendidikan' };
  }
  if (
    tags.shop === 'supermarket' ||
    tags.shop === 'convenience' ||
    tags.amenity === 'marketplace'
  ) {
    return {
      category: 'belanja',
      label: tags.amenity === 'marketplace' ? 'Pasar' : 'Minimarket / Supermarket',
    };
  }
  if (
    tags.railway === 'station' ||
    tags.railway === 'halt' ||
    tags.station === 'subway' ||
    tags.station === 'light_rail' ||
    tags.station === 'train'
  ) {
    const railLabel =
      tags.station === 'subway'
        ? 'Stasiun MRT / Bawah Tanah'
        : tags.station === 'light_rail'
          ? 'Stasiun LRT'
          : tags.railway === 'halt'
            ? 'Halte Kereta / KRL'
            : 'Stasiun Kereta / KRL';
    return { category: 'kereta', label: railLabel };
  }
  if (
    tags.amenity === 'bus_station' ||
    tags.public_transport === 'station' ||
    tags.highway === 'bus_stop'
  ) {
    return { category: 'transportasi', label: 'Terminal / Halte Bus' };
  }
  if (tags.amenity === 'place_of_worship') {
    return { category: 'ibadah', label: 'Tempat Ibadah' };
  }
  return null;
}

function parseWidthMeters(raw?: string): number | null {
  if (!raw) return null;
  const match = raw.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 && val < 100 ? val : null;
}

async function queryOverpassEndpoint(
  endpoint: string,
  query: string,
  timeoutMs: number
): Promise<OverpassElement[]> {
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: `data=${encodeURIComponent(query)}`,
    },
    timeoutMs
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) {
    throw new Error('Non-JSON Overpass response');
  }
  const json = (await res.json()) as OverpassResponse;
  if (json.remark && /timed out|runtime error|too many/i.test(json.remark)) {
    throw new Error(json.remark);
  }
  if (!Array.isArray(json.elements)) {
    throw new Error('Missing Overpass elements');
  }
  return json.elements;
}

export async function fetchOsmSurroundings(
  lat: number,
  lng: number,
  radiusMeters = 1000
): Promise<{
  status: 'ok' | 'unavailable';
  radiusMeters: number;
  redFlags: RedFlagItem[];
  facilities: FacilityItem[];
  nearestRoad: NearestRoadInfo | null;
  siteContext: OsmSiteContext | null;
}> {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const degLat = radiusMeters / 111_320;
  const degLng = radiusMeters / (111_320 * cosLat);
  const bbox = `${(lat - degLat).toFixed(5)},${(lng - degLng).toFixed(5)},${(lat + degLat).toFixed(5)},${(lng + degLng).toFixed(5)}`;
  const roadDeg = 140 / 111_320;
  const roadBbox = `${(lat - roadDeg).toFixed(5)},${(lng - roadDeg / cosLat).toFixed(5)},${(lat + roadDeg).toFixed(5)},${(lng + roadDeg / cosLat).toFixed(5)}`;
  const siteDeg = 45 / 111_320;
  const siteBbox = `${(lat - siteDeg).toFixed(5)},${(lng - siteDeg / cosLat).toFixed(5)},${(lat + siteDeg).toFixed(5)},${(lng + siteDeg / cosLat).toFixed(5)}`;
  const landuseDeg = 160 / 111_320;
  const landuseBbox = `${(lat - landuseDeg).toFixed(5)},${(lng - landuseDeg / cosLat).toFixed(5)},${(lat + landuseDeg).toFixed(5)},${(lng + landuseDeg / cosLat).toFixed(5)}`;

  const query = `
[out:json][timeout:6];
(
  nwr(${bbox})["power"="line"];
  nwr(${bbox})["landuse"~"^(landfill|industrial|cemetery)$"];
  nwr(${bbox})["amenity"~"^(waste_disposal|grave_yard|hospital|clinic|school|university|marketplace|bus_station|place_of_worship)$"];
  nwr(${bbox})["railway"~"^(rail|station|halt)$"];
  nwr(${bbox})["station"~"^(subway|light_rail|train)$"];
  way(${bbox})["highway"="motorway"];
  way(${bbox})["waterway"="river"];
  nwr(${bbox})["shop"~"^(supermarket|convenience)$"];
  node(${bbox})["highway"="bus_stop"];
  way(${roadBbox})["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street|service|trunk)$"];
  way(${siteBbox})["building"];
  nwr(${landuseBbox})["landuse"];
  nwr(${landuseBbox})["natural"~"^(water|wetland|wood|grassland|scrub|beach|sand)$"];
);
out center tags 220;
`.trim();

  let elements: OverpassElement[] | null = null;

  const uniquePrimary = Array.from(new Set(OVERPASS_PRIMARY_RACE));
  try {
    elements = await Promise.any(
      uniquePrimary.map((endpoint) => queryOverpassEndpoint(endpoint, query, 7000))
    );
  } catch {
    // Jika semua mirror utama gagal/timeout, coba mirror cadangan sekali lagi
    try {
      const fallbackElements = await queryOverpassEndpoint(OVERPASS_FALLBACK, query, 5500);
      if (fallbackElements.length > 0) {
        elements = fallbackElements;
      }
    } catch {
      elements = null;
    }
  }

  if (!elements) {
    return {
      status: 'unavailable',
      radiusMeters,
      redFlags: [],
      facilities: [],
      nearestRoad: null,
      siteContext: null,
    };
  }

  // Ambil red flag terdekat per jenis agar panel ringkas dan tidak duplikat
  const nearestRedFlagByKind = new Map<RedFlagKind, RedFlagItem>();
  const facilitiesByCategory = new Map<FacilityCategory, FacilityItem[]>();
  let nearestRoadCandidate: { distance: number; info: NearestRoadInfo } | null = null;
  let nearestBuilding: {
    distance: number;
    name: string | null;
    type: string;
    levels: string | null;
  } | null = null;
  let nearbyBuildingCount = 0;
  const landuseSet = new Set<string>();
  const naturalSet = new Set<string>();
  let hasSensitiveLanduse = false;

  for (const el of elements) {
    const tags = el.tags;
    if (!tags) continue;
    const coord = getElementCoord(el);
    if (!coord) continue;
    const distanceMeters = haversineMeters(lat, lng, coord.lat, coord.lng);
    if (distanceMeters > radiusMeters) continue;

    if (el.type === 'way' && tags.building && distanceMeters <= 65) {
      nearbyBuildingCount += 1;
      const typeLabel =
        BUILDING_TYPE_LABELS[tags.building] ??
        (tags.amenity === 'place_of_worship' ? 'Tempat Ibadah' : 'Bangunan Terbangun');
      if (!nearestBuilding || distanceMeters < nearestBuilding.distance) {
        nearestBuilding = {
          distance: distanceMeters,
          name: tags.name ?? null,
          type: typeLabel,
          levels: tags['building:levels'] ?? null,
        };
      }
    }

    if (tags.landuse && distanceMeters <= 220) {
      const label = LANDUSE_LABELS[tags.landuse];
      if (label) landuseSet.add(label);
      if (['farmland', 'forest', 'cemetery', 'landfill', 'basin', 'reservoir', 'military'].includes(tags.landuse)) {
        hasSensitiveLanduse = true;
      }
    }

    if (tags.natural && distanceMeters <= 220) {
      const label = NATURAL_LABELS[tags.natural];
      if (label) naturalSet.add(label);
      if (['water', 'wetland', 'wood'].includes(tags.natural)) {
        hasSensitiveLanduse = true;
      }
    }

    if (el.type === 'way' && tags.highway && distanceMeters <= 180 && tags.highway !== 'motorway') {
      const classLabel = HIGHWAY_LABELS[tags.highway] ?? `Jalan (${tags.highway})`;
      if (!nearestRoadCandidate || distanceMeters < nearestRoadCandidate.distance) {
        nearestRoadCandidate = {
          distance: distanceMeters,
          info: {
            name: tags.name ?? null,
            highwayClass: tags.highway,
            classLabel,
            widthMeters: parseWidthMeters(tags.width),
            surface: tags.surface ?? null,
          },
        };
      }
    }

    const rf = classifyRedFlag(tags, distanceMeters);
    if (rf) {
      const existing = nearestRedFlagByKind.get(rf.kind);
      if (!existing || distanceMeters < existing.distanceMeters) {
        nearestRedFlagByKind.set(rf.kind, {
          id: `rf-${el.type}-${el.id}`,
          kind: rf.kind,
          label: rf.label,
          name: tags.name ?? null,
          distanceMeters,
          severity: rf.severity,
          thresholdNote: rf.thresholdNote,
          lat: coord.lat,
          lng: coord.lng,
        });
      }
    }

    const fac = classifyFacility(tags);
    if (fac) {
      const list = facilitiesByCategory.get(fac.category) ?? [];
      list.push({
        id: `fac-${el.type}-${el.id}`,
        category: fac.category,
        label: fac.label,
        name: tags.name || fac.label,
        distanceMeters,
        lat: coord.lat,
        lng: coord.lng,
      });
      facilitiesByCategory.set(fac.category, list);
    }
  }

  const severityOrder = { bahaya: 0, waspada: 1, info: 2 };
  const redFlags = Array.from(nearestRedFlagByKind.values()).sort(
    (a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      a.distanceMeters - b.distanceMeters
  );

  // Ambil maks 2 fasilitas terdekat per kategori
  const facilities: FacilityItem[] = [];
  for (const list of facilitiesByCategory.values()) {
    list.sort((a, b) => a.distanceMeters - b.distanceMeters);
    facilities.push(...list.slice(0, 2));
  }
  facilities.sort((a, b) => a.distanceMeters - b.distanceMeters);

  const siteContext: OsmSiteContext = {
    nearestBuildingName: nearestBuilding?.name ?? null,
    nearestBuildingType: nearestBuilding?.type ?? null,
    nearestBuildingLevels: nearestBuilding?.levels ?? null,
    nearestBuildingDistanceMeters: nearestBuilding?.distance ?? null,
    nearbyBuildingCount,
    landuseLabels: Array.from(landuseSet).slice(0, 3),
    naturalLabels: Array.from(naturalSet).slice(0, 2),
    hasSensitiveLanduse,
  };

  return {
    status: 'ok',
    radiusMeters,
    redFlags,
    facilities: facilities.slice(0, 12),
    nearestRoad: nearestRoadCandidate?.info ?? null,
    siteContext,
  };
}
