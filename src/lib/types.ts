export type RiskLevel = 'rendah' | 'sedang' | 'tinggi' | 'tidak_tersedia';
export type SourceStatus = 'ok' | 'unavailable';
export type LayerCategory = 'bencana' | 'geologi' | 'pertanahan' | 'tata_ruang' | 'lingkungan';

export interface LegendItem {
  label: string;
  color: string;
}

export interface NationalLayerConfig {
  id: string;
  name: string;
  category: LayerCategory;
  type: 'wms' | 'arcgis' | 'geojson';
  service_kind?: 'ImageServer' | 'MapServer' | 'wms' | 'geojson';
  url: string;
  layer_name: string;
  raster_function?: string | null;
  attribution: string;
  portal_url?: string;
  default_opacity: number;
  inspect_key?: string | null;
  description?: string;
  legend?: LegendItem[];
}

export interface NationalRegistryFile {
  provider: string;
  source_url: string;
  notes?: string;
  layers: NationalLayerConfig[];
}

export interface ApbdSummary {
  fiscal_year: number;
  total_revenue_idr: number;
  pad_idr: number;
  local_tax_idr: number;
  source_label: string;
  source_url: string;
}

export interface RegionalLayerConfig {
  id: string;
  name: string;
  category?: LayerCategory;
  type: 'wms' | 'arcgis' | 'geojson';
  service_kind?: 'ImageServer' | 'MapServer' | 'wms' | 'geojson';
  url: string;
  layer_name: string;
  attribution: string;
  portal_url?: string | null;
  inspect_key?: string | null;
  default_opacity: number;
}

export interface RegionConfig {
  code: string;
  name: string;
  province?: string | null;
  aliases?: string[];
  bbox?: [number, number, number, number] | null;
  bphtb_npoptkp: number;
  bphtb_npoptkp_waris?: number | null;
  bphtb_rate: number;
  bphtb_reference?: string | null;
  bapenda_pbb_url: string | null;
  bapenda_bphtb_url?: string | null;
  layers: RegionalLayerConfig[];
  apbd_summary: ApbdSummary | null;
}

export type CommunityNoteCategory =
  | 'Banjir Lokal'
  | 'Air Tanah'
  | 'ISP Fiber'
  | 'Keamanan/Kebisingan'
  | 'Akses Jalan';

export interface CommunityNoteProperties {
  id: string;
  category: CommunityNoteCategory;
  title: string;
  summary: string;
  reported_at: string;
  area_label?: string;
  record_status: 'contoh-skema' | 'terverifikasi-komunitas';
  source_pr?: string | null;
  author_id?: string | null;
  author_name?: string | null;
}

export interface CommunityNoteItem extends CommunityNoteProperties {
  lat: number;
  lng: number;
  distanceMeters?: number;
}

export interface HazardMetric {
  key: string;
  label: string;
  level: RiskLevel;
  numericValue: number | null;
  detail: string;
  source: string;
  sourceUrl: string;
  serviceUrl?: string | null;
  status: SourceStatus;
}

export interface EnvironmentData {
  elevationMeters: number | null;
  slopePercent: number | null;
  slopeDegrees: number | null;
  slopeLabel: string | null;
  aqi: number | null;
  aqiLabel: string | null;
  pm25: number | null;
  pm10: number | null;
  currentTempC: number | null;
  humidityPct: number | null;
  avgTemp30dC: number | null;
  avgDailyRain30dMm: number | null;
  elevationStatus: SourceStatus;
  airQualityStatus: SourceStatus;
  weatherStatus: SourceStatus;
}

export type RedFlagKind =
  | 'sutet'
  | 'tpa'
  | 'rel'
  | 'tol'
  | 'industri'
  | 'pemakaman'
  | 'sungai';

export interface RedFlagItem {
  id: string;
  kind: RedFlagKind;
  label: string;
  name: string | null;
  distanceMeters: number;
  severity: 'bahaya' | 'waspada' | 'info';
  thresholdNote: string;
  lat: number;
  lng: number;
}

export type FacilityCategory =
  | 'kereta'
  | 'kesehatan'
  | 'pendidikan'
  | 'belanja'
  | 'transportasi'
  | 'ibadah';

export type RiskDisplayMode = 'standard' | 'circle';

export type PoiCategoryId =
  | 'masjid'
  | 'kesehatan'
  | 'pendidikan'
  | 'belanja'
  | 'transport'
  | 'taman'
  | 'sungai';

export interface SearchStatItem {
  areaKey: string;
  label: string;
  count: number;
}

export interface FacilityItem {
  id: string;
  category: FacilityCategory;
  label: string;
  name: string;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface NearestRoadInfo {
  name: string | null;
  highwayClass: string;
  classLabel: string;
  widthMeters: number | null;
  surface: string | null;
}

export interface AdminAreaInfo {
  village: string | null;
  district: string | null;
  city: string | null;
  province: string | null;
  displayName: string;
  source: 'nominatim' | 'local_bbox' | 'unknown';
}

export interface InspectResponse {
  coordinates: {
    lat: number;
    lng: number;
    roundedLat: number;
    roundedLng: number;
  };
  cache: {
    spatialHit: boolean;
    weatherHit: boolean;
    key: string;
  };
  adminArea: AdminAreaInfo;
  region: {
    config: RegionConfig;
    isFallback: boolean;
    matchedBy: 'name' | 'bbox' | 'default';
  };
  disasters: HazardMetric[];
  geology: HazardMetric[];
  landAndZoning: HazardMetric[];
  environment: EnvironmentData;
  osm: {
    status: SourceStatus;
    radiusMeters: number;
    redFlags: RedFlagItem[];
    facilities: FacilityItem[];
    nearestRoad: NearestRoadInfo | null;
  };
  communityNotes: {
    radiusMeters: number;
    notes: CommunityNoteItem[];
  };
  checkedAt: string;
}

export interface ScoreWeights {
  bencana: number;
  lingkungan: number;
  aksesibilitas: number;
  fisik: number;
}

export interface SubScoreResult {
  key: keyof ScoreWeights;
  label: string;
  score: number | null;
  available: boolean;
  reason: string;
}

export interface CompatibilityScoreResult {
  total: number | null;
  verdict: string;
  tier: 'tinggi' | 'sedang' | 'rendah' | 'tidak_tersedia';
  subScores: SubScoreResult[];
  availableCount: number;
}

export interface WaybackRelease {
  releaseNum: number;
  date: string;
  year: number;
  title: string;
  tileUrl: string;
}
