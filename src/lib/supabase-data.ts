import type { CommunityNoteItem } from './types';
import { getSupabasePublicClient } from './supabase';

const NOTES_CACHE_MS = 5 * 60_000;
let cachedNotes: { items: CommunityNoteItem[]; expiresAt: number } | null = null;

interface CommunityNoteRow {
  id: string;
  category: CommunityNoteItem['category'];
  title: string;
  summary: string;
  reported_at: string;
  area_label: string | null;
  lat: number;
  lng: number;
  record_status: CommunityNoteItem['record_status'];
  source_pr: string | null;
  author_id: string | null;
  author_name: string | null;
}

export function clearCommunityNotesCache(): void {
  cachedNotes = null;
}

// Gabungkan catatan dari Supabase (jika dikonfigurasi) dengan fallback GeoJSON lokal tanpa duplikasi ID.
export async function loadCommunityNotesWithSupabase(
  localNotes: CommunityNoteItem[]
): Promise<CommunityNoteItem[]> {
  const client = getSupabasePublicClient();
  if (!client) return localNotes;

  if (cachedNotes && Date.now() < cachedNotes.expiresAt) {
    return mergeNotes(localNotes, cachedNotes.items);
  }

  try {
    const { data, error } = await client
      .from('community_notes')
      .select('id,category,title,summary,reported_at,area_label,lat,lng,record_status,source_pr,author_id,author_name')
      .eq('record_status', 'terverifikasi-komunitas')
      .order('reported_at', { ascending: false })
      .limit(500);

    if (error || !data) {
      return localNotes;
    }

    const remoteNotes: CommunityNoteItem[] = (data as CommunityNoteRow[]).map((row) => ({
      id: row.id,
      category: row.category,
      title: row.title,
      summary: row.summary,
      reported_at: row.reported_at,
      area_label: row.area_label ?? undefined,
      lat: row.lat,
      lng: row.lng,
      record_status: row.record_status,
      source_pr: row.source_pr,
      author_id: row.author_id,
      author_name: row.author_name,
    }));

    cachedNotes = { items: remoteNotes, expiresAt: Date.now() + NOTES_CACHE_MS };
    return mergeNotes(localNotes, remoteNotes);
  } catch {
    return localNotes;
  }
}

function mergeNotes(
  localNotes: CommunityNoteItem[],
  remoteNotes: CommunityNoteItem[]
): CommunityNoteItem[] {
  const byId = new Map<string, CommunityNoteItem>();
  for (const note of localNotes) {
    byId.set(note.id, note);
  }
  for (const note of remoteNotes) {
    byId.set(note.id, note);
  }
  return Array.from(byId.values());
}
