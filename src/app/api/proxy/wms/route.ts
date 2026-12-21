import { NextResponse } from 'next/server';
import { getLayerById, loadRegistry } from '@/lib/registry-loader';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  fetchAllowlistedProxy,
  validateProxyUrl,
} from '@/lib/upstream/fetch-safe';
import type { NationalLayerConfig } from '@/lib/types';

function parseBbox(raw: string | null): string | null {
  if (!raw) return null;
  const parts = raw.split(',').map((s) => Number(s.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return parts.join(',');
}

function parseDimension(raw: string | null, fallback = 256): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(64, Math.min(512, Math.round(num)));
}

function buildLayerTileUrl(
  layer: NationalLayerConfig,
  bbox: string,
  width: number,
  height: number
): string {
  if (layer.type === 'arcgis' && layer.service_kind === 'ImageServer') {
    const params = new URLSearchParams({
      bbox,
      bboxSR: '3857',
      imageSR: '3857',
      size: `${width},${height}`,
      format: 'png32',
      transparent: 'true',
      f: 'image',
    });
    if (layer.raster_function) {
      params.set(
        'renderingRule',
        JSON.stringify({ rasterFunction: layer.raster_function })
      );
    }
    return `${layer.url}/exportImage?${params.toString()}`;
  }

  if (layer.type === 'arcgis') {
    const params = new URLSearchParams({
      bbox,
      bboxSR: '3857',
      imageSR: '3857',
      size: `${width},${height}`,
      format: 'png32',
      transparent: 'true',
      layers: `show:${layer.layer_name}`,
      f: 'image',
    });
    return `${layer.url}/export?${params.toString()}`;
  }

  const sep = layer.url.includes('?') ? '&' : '?';
  const params = new URLSearchParams({
    SERVICE: 'WMS',
    VERSION: '1.3.0',
    REQUEST: 'GetMap',
    LAYERS: layer.layer_name,
    STYLES: '',
    CRS: 'EPSG:3857',
    BBOX: bbox,
    WIDTH: String(width),
    HEIGHT: String(height),
    FORMAT: 'image/png',
    TRANSPARENT: 'true',
  });
  return `${layer.url}${sep}${params.toString()}`;
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit('proxy-wms', ip, 360, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Batas permintaan tile proxy tercapai. Tunggu sebentar.' },
      { status: 429 }
    );
  }

  const reg = loadRegistry();
  const { searchParams } = new URL(request.url);
  const layerId = searchParams.get('layerId');
  const rawUrl = searchParams.get('url');

  let targetUrl: string | null = null;
  let sourceName = 'Registry Layer';

  if (layerId) {
    const layer = getLayerById(layerId);
    if (!layer) {
      return NextResponse.json(
        { error: `Layer "${layerId}" tidak ditemukan di /registry.` },
        { status: 404 }
      );
    }
    const bbox = parseBbox(searchParams.get('bbox'));
    if (!bbox) {
      return NextResponse.json(
        { error: 'Parameter bbox wajib berformat minx,miny,maxx,maxy.' },
        { status: 400 }
      );
    }
    const width = parseDimension(searchParams.get('width'), 256);
    const height = parseDimension(searchParams.get('height'), 256);
    targetUrl = buildLayerTileUrl(layer, bbox, width, height);
    sourceName = layer.attribution;
  } else if (rawUrl) {
    const check = validateProxyUrl(rawUrl, reg.allowedProxyHosts);
    if (!check.ok || !check.url) {
      return NextResponse.json(
        { error: check.reason || 'Domain URL tidak terdaftar pada allowlist /registry.' },
        { status: 403 }
      );
    }
    targetUrl = check.url.toString();
    sourceName = check.url.hostname;
  } else {
    return NextResponse.json(
      { error: 'Sertakan parameter layerId + bbox atau url yang terdaftar di /registry.' },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetchAllowlistedProxy(
      targetUrl,
      reg.allowedProxyHosts,
      8000
    );

    if (!upstream.ok) {
      return NextResponse.json(
        {
          status: 'unavailable',
          source: sourceName,
          error: `Server sumber merespons HTTP ${upstream.status}.`,
        },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/')) {
      return NextResponse.json(
        {
          status: 'unavailable',
          source: sourceName,
          error: 'Server sumber tidak mengembalikan gambar tile yang valid.',
        },
        { status: 502 }
      );
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json(
      {
        status: 'unavailable',
        source: sourceName,
        error: 'Gagal memuat tile dari server instansi sumber (timeout atau gangguan jaringan).',
      },
      { status: 504 }
    );
  }
}
