import { NextResponse } from 'next/server';
import { loadRegistry } from '@/lib/registry-loader';
import {
  isSupabaseAdminConfigured,
  isSupabasePublicConfigured,
} from '@/lib/supabase';

export async function GET() {
  const reg = loadRegistry();
  return NextResponse.json({
    status: 'ok',
    service: 'ceklahan',
    registry: {
      nationalLayers: reg.nationalLayers.length,
      regions: reg.regions.length,
      communityNotes: reg.communityNotes.length,
      allowedProxyHosts: reg.allowedProxyHosts.size,
    },
    supabaseConfigured: isSupabaseAdminConfigured() || isSupabasePublicConfigured(),
    redisConfigured: Boolean(process.env.REDIS_URL),
    timestamp: new Date().toISOString(),
  });
}
