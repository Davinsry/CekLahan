import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { cleanAreaDisplayLabel, normalizeAreaKey } from '@/lib/search-stats';
import { getSupabasePublicClient } from '@/lib/supabase';
import type { SearchStatItem } from '@/lib/types';

const PostBodySchema = z.object({
  label: z.string().trim().min(2).max(120),
});

export async function GET() {
  const supabase = getSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json<{ items: SearchStatItem[]; source: 'unavailable' }>({
      items: [],
      source: 'unavailable',
    });
  }

  try {
    const { data, error } = await supabase
      .from('search_stats')
      .select('area_key,display_label,hit_count')
      .order('hit_count', { ascending: false })
      .limit(10);

    if (error || !data) {
      return NextResponse.json<{ items: SearchStatItem[]; source: 'unavailable' }>({
        items: [],
        source: 'unavailable',
      });
    }

    const items: SearchStatItem[] = data.map((row) => ({
      areaKey: String(row.area_key),
      label: String(row.display_label),
      count: Number(row.hit_count) || 0,
    }));

    return NextResponse.json(
      { items, source: 'supabase' },
      { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } }
    );
  } catch {
    return NextResponse.json<{ items: SearchStatItem[]; source: 'unavailable' }>({
      items: [],
      source: 'unavailable',
    });
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit('search-stats', ip, 25, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const parsed = PostBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const displayLabel = cleanAreaDisplayLabel(parsed.data.label);
  const areaKey = normalizeAreaKey(displayLabel);
  if (areaKey.length < 2) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const supabase = getSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, source: 'unavailable' });
  }

  try {
    const { error } = await supabase.rpc('increment_search_stat', {
      p_area_key: areaKey,
      p_display_label: displayLabel,
    });
    if (error) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
