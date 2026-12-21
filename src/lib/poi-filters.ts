import type { PoiCategoryId } from './types';

export interface PoiLegendMeta {
  id: PoiCategoryId;
  label: string;
  color: string;
  bg: string;
  shape: 'crescent' | 'cross' | 'cap' | 'bag' | 'bus' | 'tree' | 'wave';
  classes: string[];
}

export const POI_LEGEND_ITEMS: PoiLegendMeta[] = [
  {
    id: 'masjid',
    label: 'Masjid / Tempat Ibadah',
    color: '#5D4037',
    bg: '#FFFFFF',
    shape: 'crescent',
    classes: ['place_of_worship'],
  },
  {
    id: 'kesehatan',
    label: 'Rumah Sakit / Klinik',
    color: '#C62828',
    bg: '#FFFFFF',
    shape: 'cross',
    classes: ['hospital', 'doctors', 'dentist', 'pharmacy'],
  },
  {
    id: 'pendidikan',
    label: 'Sekolah / Kampus',
    color: '#5D4037',
    bg: '#FFFFFF',
    shape: 'cap',
    classes: ['school', 'college', 'library'],
  },
  {
    id: 'belanja',
    label: 'Pasar / Toko / Kuliner',
    color: '#D97706',
    bg: '#FFFFFF',
    shape: 'bag',
    classes: [
      'shop',
      'grocery',
      'alcohol_shop',
      'clothing_store',
      'fast_food',
      'cafe',
      'bar',
      'ice_cream',
      'lodging',
      'bank',
    ],
  },
  {
    id: 'transport',
    label: 'Halte / Stasiun / Parkir',
    color: '#FFFFFF',
    bg: '#2563EB',
    shape: 'bus',
    classes: ['bus', 'rail', 'railway', 'aerialway', 'ferry', 'parking', 'fuel', 'airport'],
  },
  {
    id: 'taman',
    label: 'Taman / Ruang Terbuka',
    color: '#2E7D32',
    bg: '#FFFFFF',
    shape: 'tree',
    classes: ['park', 'cemetery', 'campsite', 'zoo', 'pitch', 'swimming_pool', 'attraction', 'museum', 'monument', 'castle'],
  },
  {
    id: 'sungai',
    label: 'Sungai / Perairan',
    color: '#3488D6',
    bg: '#0F253A',
    shape: 'wave',
    classes: ['river', 'stream', 'canal', 'lake', 'reservoir', 'pond'],
  },
];

export const ALL_POI_CATEGORIES: PoiCategoryId[] = POI_LEGEND_ITEMS.map((i) => i.id);

export const DEFAULT_ENABLED_POI_CATEGORIES: Record<PoiCategoryId, boolean> = {
  masjid: true,
  kesehatan: true,
  pendidikan: true,
  belanja: true,
  transport: true,
  taman: true,
  sungai: true,
};

export function getAllowedPoiClasses(enabled: Record<PoiCategoryId, boolean>): string[] {
  const classes: string[] = [];
  for (const item of POI_LEGEND_ITEMS) {
    if (item.id === 'sungai') continue;
    if (enabled[item.id]) classes.push(...item.classes);
  }
  return classes;
}

export function areAllPoiCategoriesEnabled(enabled: Record<PoiCategoryId, boolean>): boolean {
  return POI_LEGEND_ITEMS.every((i) => enabled[i.id]);
}
