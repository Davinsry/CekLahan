import type { WaybackRelease } from '../types';
import { fetchWithTimeout } from './fetch-safe';

const WAYBACK_CONFIG_URL =
  'https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json';

interface RawWaybackEntry {
  itemTitle?: string;
  itemURL?: string;
  releaseNum?: number;
}

const FALLBACK_RELEASES: WaybackRelease[] = [
  {
    releaseNum: 10,
    date: '2014-02-20',
    year: 2014,
    title: 'World Imagery (Wayback 2014-02-20)',
    tileUrl:
      'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10/{z}/{y}/{x}',
  },
  {
    releaseNum: 11135,
    date: '2017-01-11',
    year: 2017,
    title: 'World Imagery (Wayback 2017-01-11)',
    tileUrl:
      'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/11135/{z}/{y}/{x}',
  },
  {
    releaseNum: 23001,
    date: '2020-01-08',
    year: 2020,
    title: 'World Imagery (Wayback 2020-01-08)',
    tileUrl:
      'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/23001/{z}/{y}/{x}',
  },
  {
    releaseNum: 45134,
    date: '2023-01-11',
    year: 2023,
    title: 'World Imagery (Wayback 2023-01-11)',
    tileUrl:
      'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/45134/{z}/{y}/{x}',
  },
];

function normalizeTileUrl(rawUrl: string, releaseNum: number): string {
  const replaced = rawUrl
    .replace('{level}', '{z}')
    .replace('{row}', '{y}')
    .replace('{col}', '{x}');
  if (replaced.includes('{z}') && replaced.includes('{y}') && replaced.includes('{x}')) {
    return replaced;
  }
  return `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${releaseNum}/{z}/{y}/{x}`;
}

export async function fetchWaybackReleases(): Promise<{
  status: 'ok' | 'fallback';
  releases: WaybackRelease[];
}> {
  try {
    const res = await fetchWithTimeout(WAYBACK_CONFIG_URL, {}, 7000);
    if (!res.ok) {
      return { status: 'fallback', releases: FALLBACK_RELEASES };
    }

    const raw = (await res.json()) as Record<string, RawWaybackEntry>;
    const byYear = new Map<number, WaybackRelease>();

    for (const [key, entry] of Object.entries(raw)) {
      const releaseNum = Number(entry.releaseNum ?? key);
      if (!Number.isFinite(releaseNum)) continue;
      const title = entry.itemTitle ?? '';
      const dateMatch = title.match(/(\d{4}-\d{2}-\d{2})/);
      if (!dateMatch) continue;

      const date = dateMatch[1];
      const year = Number(date.slice(0, 4));
      const candidate: WaybackRelease = {
        releaseNum,
        date,
        year,
        title,
        tileUrl: normalizeTileUrl(entry.itemURL ?? '', releaseNum),
      };

      // Simpan rilis terbaru pada setiap tahun agar slider rapi & tidak membingungkan
      const existing = byYear.get(year);
      if (!existing || candidate.date > existing.date) {
        byYear.set(year, candidate);
      }
    }

    const releases = Array.from(byYear.values()).sort((a, b) => a.date.localeCompare(b.date));
    if (releases.length === 0) {
      return { status: 'fallback', releases: FALLBACK_RELEASES };
    }

    return { status: 'ok', releases };
  } catch {
    return { status: 'fallback', releases: FALLBACK_RELEASES };
  }
}
