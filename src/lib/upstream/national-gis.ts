import type {
  HazardMetric,
  NationalLayerConfig,
  RegionalLayerConfig,
  RiskLevel,
} from '../types';
import { loadRegistry } from '../registry-loader';
import { fetchWithTimeout } from './fetch-safe';

interface ArcGisImageIdentifyResponse {
  value?: string | number;
  error?: { code?: number; message?: string };
}

interface ArcGisMapIdentifyResponse {
  results?: Array<{
    layerId?: number;
    layerName?: string;
    value?: string;
    attributes?: Record<string, string | number | null>;
  }>;
  error?: { code?: number; message?: string };
}

function classifyInariskIndex(rawValue: string | number | undefined): {
  level: RiskLevel;
  numericValue: number | null;
  detail: string;
} {
  if (rawValue === undefined || rawValue === null) {
    return {
      level: 'tidak_tersedia',
      numericValue: null,
      detail: 'Nilai piksel tidak tersedia pada titik ini.',
    };
  }

  const strVal = String(rawValue).trim();
  if (strVal === '' || strVal.toLowerCase() === 'nodata') {
    return {
      level: 'rendah',
      numericValue: 0,
      detail: 'Di luar poligon zona bahaya terpetakan (NoData / sangat rendah).',
    };
  }

  const num = Number(strVal);
  if (!Number.isFinite(num)) {
    return {
      level: 'tidak_tersedia',
      numericValue: null,
      detail: `Respon indeks tidak numerik (${strVal}).`,
    };
  }

  const rounded = Math.round(num * 100) / 100;
  if (num <= 0.33) {
    return {
      level: 'rendah',
      numericValue: rounded,
      detail: `Indeks bahaya ${rounded.toFixed(2)} (kelas Rendah).`,
    };
  }
  if (num <= 0.66) {
    return {
      level: 'sedang',
      numericValue: rounded,
      detail: `Indeks bahaya ${rounded.toFixed(2)} (kelas Sedang).`,
    };
  }
  return {
    level: 'tinggi',
    numericValue: rounded,
    detail: `Indeks bahaya ${rounded.toFixed(2)} (kelas Tinggi).`,
  };
}

function classifyIndonesianTextLevel(text: string): RiskLevel {
  const lower = text.toLowerCase();
  if (lower.includes('sangat rendah') || lower.includes('rendah') || lower.includes('aman')) {
    return 'rendah';
  }
  if (lower.includes('tinggi') || lower.includes('rawan') || lower.includes('aktif')) {
    return 'tinggi';
  }
  if (lower.includes('menengah') || lower.includes('sedang')) {
    return 'sedang';
  }
  return 'sedang';
}

function cleanAttr(val: string | number | null | undefined): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'tidak ada' || s === '-') {
    return null;
  }
  return s;
}

function formatMapServerFeature(
  layer: NationalLayerConfig,
  attrs: Record<string, string | number | null>,
  fallbackValue?: string
): { level: RiskLevel; detail: string } {
  // Jangan tampilkan nama pemilik, NIK, atau NIB dari atribut persil BPN.
  if (layer.inspect_key === 'bidang_tanah' && ('TIPEHAK' in attrs || 'LUASPETA' in attrs)) {
    const tipeHak = cleanAttr(attrs['TIPEHAK']);
    const luasRaw = Number(attrs['LUASPETA'] ?? attrs['LUASTERTUL']);
    const kantah = cleanAttr(attrs['KANTAH']);
    const luasText =
      Number.isFinite(luasRaw) && luasRaw > 0
        ? `luas peta sekitar ${Math.round(luasRaw).toLocaleString('id-ID')} m2`
        : null;

    const isUnregistered = !tipeHak || tipeHak.toLowerCase() === 'kosong';
    const parts: string[] = [];
    parts.push(
      isUnregistered
        ? 'Bidang terpetakan tanpa status hak terdaftar (Kosong)'
        : `Status hak terpetakan: ${tipeHak}`
    );
    if (luasText) parts.push(luasText);
    if (kantah) parts.push(`Kantah ${kantah}`);

    return {
      level: isUnregistered ? 'sedang' : 'rendah',
      detail: `${parts.join(', ')}.`,
    };
  }

  if (layer.inspect_key === 'lsd_diy') {
    const nama =
      cleanAttr(attrs['LSD']) ??
      cleanAttr(attrs['KETERANGAN']) ??
      cleanAttr(attrs['Nama Objek']) ??
      'Lahan Sawah Dilindungi';
    return {
      level: 'tinggi',
      detail: `Termasuk zona ${nama}. Alih fungsi lahan sawah dilindungi dibatasi peraturan tata ruang.`,
    };
  }

  if (layer.inspect_key === 'tanah_desa_diy') {
    const ket =
      cleanAttr(attrs['KETERANGAN']) ??
      cleanAttr(attrs['JENIS']) ??
      cleanAttr(attrs['NAMOBJ']) ??
      'Tanah Kas Desa';
    return {
      level: 'tinggi',
      detail: `Terdeteksi zona ${ket} (Tanah Kas Desa DIY). Status kepemilikan khusus, tidak dapat diperjualbelikan bebas.`,
    };
  }

  if (layer.category === 'tata_ruang') {
    const namaZona =
      cleanAttr(attrs['Nama Zona']) ??
      cleanAttr(attrs['NAMZON_1']) ??
      cleanAttr(attrs['Nama Objek']) ??
      cleanAttr(attrs['NAMOBJ']) ??
      cleanAttr(attrs['ZONA']) ??
      fallbackValue ??
      'Terpetakan';
    const subZona = cleanAttr(attrs['Nama Sub-Zona']);
    const kodeSub =
      cleanAttr(attrs['Kode Sub-Zona']) ??
      cleanAttr(attrs['Kode Zona']) ??
      cleanAttr(attrs['Kode Kawasan']);
    const jenisPola = cleanAttr(attrs['Jenis Rencana Pola Ruang']);
    const kdb = cleanAttr(attrs['KDB']);
    const klb = cleanAttr(attrs['KLB']);

    const title =
      subZona && subZona.toLowerCase() !== namaZona.toLowerCase()
        ? `${namaZona} (${subZona}${kodeSub ? `, ${kodeSub}` : ''})`
        : `${namaZona}${kodeSub ? ` (${kodeSub})` : ''}`;

    const extras: string[] = [];
    if (jenisPola && !/^[0-9]+$/.test(jenisPola)) extras.push(jenisPola);
    if (kdb && kdb !== '0') extras.push(`KDB ${kdb}%`);
    if (klb && klb !== '0') extras.push(`KLB ${klb}`);

    const lowerCombined = `${namaZona} ${subZona ?? ''} ${jenisPola ?? ''}`.toLowerCase();
    let level: RiskLevel = 'rendah';
    if (
      lowerCombined.includes('lindung') ||
      lowerCombined.includes('badan air') ||
      lowerCombined.includes('sempadan') ||
      lowerCombined.includes('konservasi') ||
      lowerCombined.includes('hutan')
    ) {
      level = 'tinggi';
    } else if (
      lowerCombined.includes('badan jalan') ||
      lowerCombined.includes('terbuka hijau') ||
      lowerCombined.includes('rth') ||
      lowerCombined.includes('pertanian')
    ) {
      level = 'sedang';
    }

    return {
      level,
      detail: extras.length > 0 ? `${title} | ${extras.join(', ')}.` : `${title}.`,
    };
  }

  const descriptiveText = String(
    attrs['Nama Objek Spasial'] ??
      attrs['unsur'] ??
      attrs['UNSUR'] ??
      attrs['NAMOBJ'] ??
      attrs['KETERANGAN'] ??
      attrs['KELAS'] ??
      attrs['ZONA'] ??
      fallbackValue ??
      'Terpetakan'
  ).trim();

  const year = cleanAttr(attrs['tahun'] ?? attrs['TAHUN']);
  return {
    level: classifyIndonesianTextLevel(descriptiveText),
    detail: year ? `${descriptiveText} (data tahun ${year}).` : `${descriptiveText}.`,
  };
}

async function fetchJsonWithRetry<T>(
  endpoint: string,
  timeoutMs = 5500,
  retries = 1
): Promise<{ ok: true; data: T } | { ok: false; status?: number; timedOut: boolean }> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithTimeout(endpoint, {}, timeoutMs);
      if (res.ok) {
        const data = (await res.json()) as T;
        return { ok: true, data };
      }
      if (res.status < 500 || attempt === retries) {
        return { ok: false, status: res.status, timedOut: false };
      }
    } catch {
      if (attempt === retries) {
        return { ok: false, timedOut: true };
      }
    }
  }
  return { ok: false, timedOut: true };
}

async function inspectImageServer(
  layer: NationalLayerConfig,
  lat: number,
  lng: number
): Promise<HazardMetric> {
  const geometry = encodeURIComponent(
    JSON.stringify({ x: lng, y: lat, spatialReference: { wkid: 4326 } })
  );
  const endpoint = `${layer.url}/identify?geometry=${geometry}&geometryType=esriGeometryPoint&returnGeometry=false&f=json`;

  const result = await fetchJsonWithRetry<ArcGisImageIdentifyResponse>(endpoint, 5500, 1);
  if (!result.ok) {
    return unavailableMetric(
      layer,
      result.status
        ? `Server sumber merespons HTTP ${result.status}.`
        : 'Server instansi sumber timeout atau sedang sibuk.'
    );
  }

  if (result.data.error) {
    return unavailableMetric(layer, 'Layanan raster sumber mengembalikan gangguan sementara.');
  }

  const parsed = classifyInariskIndex(result.data.value);
  return {
    key: layer.inspect_key ?? layer.id,
    label: layer.name,
    level: parsed.level,
    numericValue: parsed.numericValue,
    detail: parsed.detail,
    source: layer.attribution,
    sourceUrl: layer.portal_url ?? layer.url,
    serviceUrl: layer.url,
    status: 'ok',
  };
}

async function inspectMapServer(
  layer: NationalLayerConfig,
  lat: number,
  lng: number
): Promise<HazardMetric> {
  const delta = layer.category === 'pertanahan' || layer.category === 'tata_ruang' ? 0.005 : 0.05;
  const extent = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`;
  const endpoint =
    `${layer.url}/identify?geometry=${lng},${lat}&geometryType=esriGeometryPoint&sr=4326` +
    `&layers=all&tolerance=3&mapExtent=${extent}&imageDisplay=400,400,96&returnGeometry=false&f=json`;

  const result = await fetchJsonWithRetry<ArcGisMapIdentifyResponse>(endpoint, 5500, 1);
  if (!result.ok) {
    return unavailableMetric(
      layer,
      result.status
        ? `Server sumber merespons HTTP ${result.status}.`
        : 'Server instansi sumber timeout atau sedang sibuk.'
    );
  }

  if (result.data.error) {
    const isGistaru = layer.id === 'gistaru-pola-ruang';
    return unavailableMetric(
      layer,
      isGistaru
        ? 'Portal nasional GISTARU ATR/BPN membatasi akses REST publik langsung. Klik Portal untuk cek RDTR/RTRW resmi.'
        : 'Endpoint layanan spasial sumber tidak tersedia saat ini.'
    );
  }

  const first = result.data.results?.[0];
  if (!first) {
    if (layer.inspect_key === 'patahan_aktif') {
      return {
        key: layer.inspect_key,
        label: layer.name,
        level: 'rendah',
        numericValue: null,
        detail: 'Tidak terdeteksi garis patahan aktif tepat pada titik ini (skala peta 1:50.000).',
        source: layer.attribution,
        sourceUrl: layer.portal_url ?? layer.url,
        serviceUrl: layer.url,
        status: 'ok',
      };
    }
    if (layer.inspect_key === 'lsd_diy') {
      return {
        key: layer.inspect_key,
        label: layer.name,
        level: 'rendah',
        numericValue: null,
        detail: 'Di luar poligon Lahan Sawah Dilindungi (LSD) DIY.',
        source: layer.attribution,
        sourceUrl: layer.portal_url ?? layer.url,
        serviceUrl: layer.url,
        status: 'ok',
      };
    }
    if (layer.inspect_key === 'tanah_desa_diy') {
      return {
        key: layer.inspect_key,
        label: layer.name,
        level: 'rendah',
        numericValue: null,
        detail: 'Di luar poligon Tanah Kas Desa (TKD) terpetakan di Geoportal DIY.',
        source: layer.attribution,
        sourceUrl: layer.portal_url ?? layer.url,
        serviceUrl: layer.url,
        status: 'ok',
      };
    }
    return {
      key: layer.inspect_key ?? layer.id,
      label: layer.name,
      level: 'tidak_tersedia',
      numericValue: null,
      detail: 'Tidak ada atribut spasial terpetakan tepat pada koordinat ini.',
      source: layer.attribution,
      sourceUrl: layer.portal_url ?? layer.url,
      serviceUrl: layer.url,
      status: 'ok',
    };
  }

  const formatted = formatMapServerFeature(
    layer,
    first.attributes ?? {},
    first.value ?? first.layerName
  );

  return {
    key: layer.inspect_key ?? layer.id,
    label: layer.name,
    level: formatted.level,
    numericValue: null,
    detail: formatted.detail,
    source: layer.attribution,
    sourceUrl: layer.portal_url ?? layer.url,
    serviceUrl: layer.url,
    status: 'ok',
  };
}

async function inspectWmsGetFeatureInfo(
  layer: NationalLayerConfig,
  lat: number,
  lng: number
): Promise<HazardMetric> {
  const delta = 0.001;
  const bbox = `${lat - delta},${lng - delta},${lat + delta},${lng + delta}`;
  const sep = layer.url.includes('?') ? '&' : '?';
  const endpoint =
    `${layer.url}${sep}SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo` +
    `&LAYERS=${encodeURIComponent(layer.layer_name)}&QUERY_LAYERS=${encodeURIComponent(layer.layer_name)}` +
    `&CRS=EPSG:4326&BBOX=${bbox}&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=application/json`;

  try {
    const res = await fetchWithTimeout(endpoint, {}, 5000);
    if (!res.ok) {
      return unavailableMetric(
        layer,
        'Portal nasional BHUMI ATR/BPN membatasi akses WMS publik langsung di wilayah ini. Klik Portal untuk cek bidang resmi.'
      );
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) {
      return unavailableMetric(
        layer,
        'Server WMS mengembalikan format non-JSON. Gunakan tautan Portal resmi untuk pengecekan detail.'
      );
    }

    const json = (await res.json()) as {
      features?: Array<{ properties?: Record<string, unknown> }>;
    };
    const feature = json.features?.[0];
    if (!feature?.properties) {
      return {
        key: layer.inspect_key ?? layer.id,
        label: layer.name,
        level: 'tidak_tersedia',
        numericValue: null,
        detail: 'Belum ditemukan bidang terpetakan pada koordinat ini.',
        source: layer.attribution,
        sourceUrl: layer.portal_url ?? layer.url,
        serviceUrl: layer.url,
        status: 'ok',
      };
    }

    const props = feature.properties;
    const summaryParts = Object.entries(props)
      .filter(([k, v]) => v !== null && v !== '' && !/nik|nib|nama_pemilik|owner/i.test(k))
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${String(v)}`);

    return {
      key: layer.inspect_key ?? layer.id,
      label: layer.name,
      level: 'rendah',
      numericValue: null,
      detail:
        summaryParts.length > 0
          ? summaryParts.join(', ')
          : 'Bidang terdeteksi pada layanan WMS publik.',
      source: layer.attribution,
      sourceUrl: layer.portal_url ?? layer.url,
      serviceUrl: layer.url,
      status: 'ok',
    };
  } catch {
    return unavailableMetric(
      layer,
      'Portal nasional BHUMI ATR/BPN membatasi akses WMS publik langsung di wilayah ini. Klik Portal untuk cek bidang resmi.'
    );
  }
}

function unavailableMetric(layer: NationalLayerConfig, reason: string): HazardMetric {
  return {
    key: layer.inspect_key ?? layer.id,
    label: layer.name,
    level: 'tidak_tersedia',
    numericValue: null,
    detail: reason,
    source: layer.attribution,
    sourceUrl: layer.portal_url ?? layer.url,
    serviceUrl: layer.url,
    status: 'unavailable',
  };
}

function inspectLayerByType(
  layer: NationalLayerConfig,
  lat: number,
  lng: number
): Promise<HazardMetric> {
  if (layer.type === 'arcgis' && layer.service_kind === 'ImageServer') {
    return inspectImageServer(layer, lat, lng);
  }
  if (layer.type === 'arcgis') {
    return inspectMapServer(layer, lat, lng);
  }
  if (layer.type === 'wms') {
    return inspectWmsGetFeatureInfo(layer, lat, lng);
  }
  return Promise.resolve(
    unavailableMetric(layer, 'Tipe layer belum mendukung inspeksi titik otomatis.')
  );
}

function toInspectableNationalConfig(layer: RegionalLayerConfig): NationalLayerConfig {
  return {
    id: layer.id,
    name: layer.name,
    category: layer.category ?? 'tata_ruang',
    type: layer.type,
    service_kind: layer.service_kind,
    url: layer.url,
    layer_name: layer.layer_name,
    attribution: layer.attribution,
    portal_url: layer.portal_url ?? undefined,
    default_opacity: layer.default_opacity,
    inspect_key: layer.inspect_key,
  };
}

export async function inspectNationalSpatialLayers(
  lat: number,
  lng: number,
  regionLayers: RegionalLayerConfig[] = []
): Promise<{
  disasters: HazardMetric[];
  geology: HazardMetric[];
  landAndZoning: HazardMetric[];
}> {
  const reg = loadRegistry();
  const nationalInspectable = reg.nationalLayers.filter((l) => Boolean(l.inspect_key));

  // Jika daerah memiliki endpoint publik resmi (mis. RDTR DKI, Persil BPN DKI, RTRW DIY),
  // prioritaskan endpoint daerah tersebut untuk inspect_key yang sama.
  const regionalByKey = new Map<string, NationalLayerConfig>();
  const extraRegional: NationalLayerConfig[] = [];

  for (const rl of regionLayers) {
    if (!rl.inspect_key) continue;
    const converted = toInspectableNationalConfig(rl);
    const overridesNational = nationalInspectable.some((nl) => nl.inspect_key === rl.inspect_key);
    if (overridesNational) {
      regionalByKey.set(rl.inspect_key, converted);
    } else {
      extraRegional.push(converted);
    }
  }

  const layersToQuery: NationalLayerConfig[] = [
    ...nationalInspectable.map((nl) => regionalByKey.get(nl.inspect_key ?? '') ?? nl),
    ...extraRegional,
  ];

  const results = await Promise.all(
    layersToQuery.map((layer) => inspectLayerByType(layer, lat, lng))
  );

  const disasters: HazardMetric[] = [];
  const geology: HazardMetric[] = [];
  const landAndZoning: HazardMetric[] = [];

  results.forEach((metric, index) => {
    const category = layersToQuery[index]?.category;
    if (category === 'bencana') {
      disasters.push(metric);
    } else if (category === 'geologi') {
      geology.push(metric);
    } else {
      landAndZoning.push(metric);
    }
  });

  return { disasters, geology, landAndZoning };
}
