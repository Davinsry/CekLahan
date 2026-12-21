import { afterEach, describe, expect, it } from 'vitest';
import { cacheGet, cacheSet, clearMemoryCache } from '../src/lib/cache';
import {
  isSupabaseAdminConfigured,
  isSupabasePublicConfigured,
} from '../src/lib/supabase';
import { loadCommunityNotesWithSupabase } from '../src/lib/supabase-data';
import type { CommunityNoteItem } from '../src/lib/types';

describe('supabase helpers & cache fallback', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    clearMemoryCache();
  });

  it('melaporkan belum terkonfigurasi bila env Supabase kosong', () => {
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(isSupabasePublicConfigured()).toBe(false);
    expect(isSupabaseAdminConfigured()).toBe(false);
  });

  it('tetap menyimpan dan membaca cache melalui fallback in-memory', async () => {
    delete process.env.REDIS_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    await cacheSet('ceklahan:test:item', { ok: true, count: 3 }, 60);
    const hit = await cacheGet<{ ok: boolean; count: number }>('ceklahan:test:item');
    expect(hit).toEqual({ ok: true, count: 3 });
  });

  it('mengembalikan catatan lokal apa adanya bila Supabase tidak dikonfigurasi', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const sample: CommunityNoteItem[] = [
      {
        id: 'note-1',
        category: 'Banjir Lokal',
        title: 'Genangan saat hujan deras',
        summary: 'Surut dalam 2 jam.',
        reported_at: '2026-12-01',
        record_status: 'terverifikasi-komunitas',
        lat: -6.2,
        lng: 106.8,
      },
    ];

    const notes = await loadCommunityNotesWithSupabase(sample);
    expect(notes).toEqual(sample);
  });
});
