import fs from 'node:fs';
import path from 'node:path';

interface LayerItem {
  id: string;
  name: string;
  type: 'wms' | 'arcgis' | 'geojson';
  url: string;
}

interface NationalFile {
  provider: string;
  layers: LayerItem[];
}

const ROOT = process.cwd();
const NATIONAL_DIR = path.join(ROOT, 'registry', 'national');

async function probeLayer(layer: LayerItem): Promise<{ id: string; ok: boolean; status: number | string; ms: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  let targetUrl = layer.url;
  if (layer.type === 'arcgis') {
    targetUrl = `${layer.url}?f=json`;
  } else if (layer.type === 'wms') {
    const sep = layer.url.includes('?') ? '&' : '?';
    targetUrl = `${layer.url}${sep}SERVICE=WMS&REQUEST=GetCapabilities`;
  }

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CekLahan-HealthCheck/0.1 (+https://github.com/Davinsry/CekLahan)' },
    });
    return { id: layer.id, ok: res.ok, status: res.status, ms: Date.now() - start };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return { id: layer.id, ok: false, status: message, ms: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  const files = fs.readdirSync(NATIONAL_DIR).filter((f) => f.endsWith('.json')).sort();
  const layers: LayerItem[] = [];

  for (const file of files) {
    const parsed = JSON.parse(fs.readFileSync(path.join(NATIONAL_DIR, file), 'utf-8')) as NationalFile;
    layers.push(...parsed.layers);
  }

  const results = await Promise.all(layers.map((layer) => probeLayer(layer)));
  let passed = 0;

  for (const r of results) {
    if (r.ok) passed += 1;
    console.log(`${r.ok ? 'UP  ' : 'DOWN'} [${r.status}] (${r.ms}ms) ${r.id}`);
  }

  console.log(`\nRingkasan Health Check: ${passed}/${results.length} endpoint nasional aktif.`);
  if (process.env.STRICT_HEALTH === 'true' && passed < results.length) {
    process.exit(1);
  }
}

main();
