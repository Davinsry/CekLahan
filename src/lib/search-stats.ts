import type { SearchStatItem } from './types';

const STORAGE_KEY = 'ceklahan-search-stats';
const MAX_LOCAL_ITEMS = 40;

export function normalizeAreaKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/^(kelurahan|desa|kecamatan|kota administrasi|kota|kabupaten|provinsi)\s+/i, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 64);
}

export function cleanAreaDisplayLabel(label: string): string {
  const first = label.split(',')[0]?.trim() || label.trim();
  return first.slice(0, 60);
}

export function loadLocalSearchStats(): SearchStatItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SearchStatItem =>
          Boolean(item) &&
          typeof (item as SearchStatItem).areaKey === 'string' &&
          typeof (item as SearchStatItem).label === 'string' &&
          typeof (item as SearchStatItem).count === 'number'
      )
      .sort((a, b) => b.count - a.count);
  } catch {
    return [];
  }
}

export function recordLocalSearchStat(rawLabel: string): SearchStatItem[] {
  const label = cleanAreaDisplayLabel(rawLabel);
  const areaKey = normalizeAreaKey(label);
  if (!areaKey || areaKey.length < 2) return loadLocalSearchStats();

  const current = loadLocalSearchStats();
  const idx = current.findIndex((i) => i.areaKey === areaKey);
  if (idx >= 0) {
    current[idx] = { ...current[idx], count: current[idx].count + 1 };
  } else {
    current.push({ areaKey, label, count: 1 });
  }

  const next = current
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_LOCAL_ITEMS);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      return next;
    }
  }
  return next;
}

export function clearLocalSearchStats(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}
