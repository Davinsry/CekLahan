import type { HazardMetric } from './types';

export interface PortalLocationLink {
  href: string;
  supportsCoordinateDeepLink: boolean;
  hint: string;
}

const ARCGIS_SERVICE_PATTERN = /\/rest\/services\/.+\/(?:ImageServer|MapServer)\/?$/i;

const FALLBACK_ARCGIS_SERVICES: Record<string, { url: string; level: number }> = {
  banjir: {
    url: 'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_banjir/ImageServer',
    level: 15,
  },
  gempa: {
    url: 'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_gempabumi/ImageServer',
    level: 15,
  },
  longsor: {
    url: 'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_tanah_longsor/ImageServer',
    level: 15,
  },
  tsunami: {
    url: 'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_tsunami/ImageServer',
    level: 15,
  },
  likuefaksi: {
    url: 'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_likuefaksi/ImageServer',
    level: 15,
  },
  gerakan_tanah: {
    url: 'https://geoportal.esdm.go.id/gis4/rest/services/BGV_GT/Zona_Kerentanan_Gerakan_Tanah/MapServer',
    level: 14,
  },
  patahan_aktif: {
    url: 'https://geoportal.esdm.go.id/gis4/rest/services/BGS_PM/Patahan_Aktif_Skala_Besar/MapServer',
    level: 14,
  },
};

const PUBLIC_ARCGIS_VIEWER_HOSTS = new Set([
  'gis.bnpb.go.id',
  'geoportal.esdm.go.id',
  'geoportal.jogjaprov.go.id',
  'jakartasatu.jakarta.go.id',
  'tataruang.jakarta.go.id',
]);

export function formatCoordinatePair(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

function safeHostname(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function buildArcGisMapViewerUrl(
  viewerBaseUrl: string,
  serviceUrl: string | null,
  lat: number,
  lng: number,
  level: number,
  title: string
): string {
  const latStr = lat.toFixed(5);
  const lngStr = lng.toFixed(5);
  const cleanTitle = title.replace(/[,;]+/g, ' ').trim() || 'Titik CekLahan';
  const parts: string[] = [];

  if (serviceUrl && ARCGIS_SERVICE_PATTERN.test(serviceUrl)) {
    parts.push(`url=${encodeURIComponent(serviceUrl)}`);
  }
  // ArcGIS Map Viewer membutuhkan koma literal di dalam nilai center= dan marker=.
  parts.push(`center=${lngStr},${latStr}`);
  parts.push(`level=${level}`);
  parts.push(`marker=${lngStr},${latStr},4326,${encodeURIComponent(cleanTitle)}`);

  return `${viewerBaseUrl}?${parts.join('&')}`;
}

export function buildPortalLocationUrl(
  metric: Pick<HazardMetric, 'key' | 'label' | 'source' | 'sourceUrl' | 'serviceUrl'>,
  lat: number,
  lng: number
): PortalLocationLink {
  const latStr = lat.toFixed(5);
  const lngStr = lng.toFixed(5);
  const coordText = formatCoordinatePair(lat, lng);
  const sourceHost = safeHostname(metric.sourceUrl);

  if (sourceHost === 'bhumi.atrbpn.go.id') {
    return {
      href: `https://bhumi.atrbpn.go.id/peta?lat=${latStr}&lon=${lngStr}&zoom=17&recenter=1`,
      supportsCoordinateDeepLink: true,
      hint: `Buka peta BHUMI ATR/BPN langsung pada koordinat ${coordText}`,
    };
  }

  if (sourceHost === 'geoportal.jogjaprov.go.id') {
    const serviceUrl =
      metric.serviceUrl && ARCGIS_SERVICE_PATTERN.test(metric.serviceUrl)
        ? metric.serviceUrl
        : null;
    return {
      href: buildArcGisMapViewerUrl(
        'https://geoportal.jogjaprov.go.id/portal/apps/mapviewer/index.html',
        serviceUrl,
        lat,
        lng,
        16,
        metric.label
      ),
      supportsCoordinateDeepLink: true,
      hint: `Buka peta Geoportal DIY langsung pada koordinat ${coordText}`,
    };
  }

  if (sourceHost === 'jakartasatu.jakarta.go.id') {
    const serviceUrl =
      metric.serviceUrl && ARCGIS_SERVICE_PATTERN.test(metric.serviceUrl)
        ? metric.serviceUrl
        : null;
    return {
      href: buildArcGisMapViewerUrl(
        'https://jakartasatu.jakarta.go.id/portal/apps/mapviewer/index.html',
        serviceUrl,
        lat,
        lng,
        16,
        metric.label
      ),
      supportsCoordinateDeepLink: true,
      hint: `Buka peta Jakarta Satu langsung pada koordinat ${coordText}`,
    };
  }

  const fallback = FALLBACK_ARCGIS_SERVICES[metric.key];
  const candidateService =
    metric.serviceUrl &&
    ARCGIS_SERVICE_PATTERN.test(metric.serviceUrl) &&
    PUBLIC_ARCGIS_VIEWER_HOSTS.has(safeHostname(metric.serviceUrl) ?? '')
      ? metric.serviceUrl
      : fallback && (sourceHost === 'inarisk.bnpb.go.id' || sourceHost === 'geoportal.esdm.go.id')
        ? fallback.url
        : null;

  if (candidateService) {
    const isEsdm = safeHostname(candidateService) === 'geoportal.esdm.go.id';
    const level = fallback?.level ?? (isEsdm ? 14 : 15);
    return {
      href: buildArcGisMapViewerUrl(
        'https://www.arcgis.com/apps/mapviewer/index.html',
        candidateService,
        lat,
        lng,
        level,
        metric.label
      ),
      supportsCoordinateDeepLink: true,
      hint: `Buka layer ${metric.label} langsung pada koordinat ${coordText}`,
    };
  }

  return {
    href: metric.sourceUrl,
    supportsCoordinateDeepLink: false,
    hint: `Buka ${metric.source} (koordinat ${coordText} disalin otomatis saat diklik)`,
  };
}
