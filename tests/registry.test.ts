import { describe, expect, it } from 'vitest';
import { findCommunityNotesNear, getLayerById, loadRegistry } from '@/lib/registry-loader';
import { matchRegionFromRegistry } from '@/lib/region-matcher';

describe('declarative /registry loader & regional matcher', () => {
  it('loads all 4 national GIS sources and builds proxy allowlist dynamically', () => {
    const reg = loadRegistry(true);
    expect(reg.nationalLayers.length).toBeGreaterThanOrEqual(8);
    expect(getLayerById('inarisk-banjir')?.attribution).toContain('InaRISK');
    expect(getLayerById('esdm-gerakan-tanah')?.attribution).toContain('ESDM');
    expect(getLayerById('bhumi-bidang-tanah')).not.toBeNull();
    expect(getLayerById('gistaru-pola-ruang')).not.toBeNull();
    expect(reg.allowedProxyHosts.has('gis.bnpb.go.id')).toBe(true);
    expect(reg.allowedProxyHosts.has('geoportal.esdm.go.id')).toBe(true);
  });

  it('matches DKI Jakarta with Rp250 juta NPOPTKP and official Bapenda link', () => {
    const byName = matchRegionFromRegistry(-6.2088, 106.8456, ['Jakarta Pusat', 'DKI Jakarta']);
    expect(byName.isFallback).toBe(false);
    expect(byName.config.code).toBe('31');
    expect(byName.config.bphtb_npoptkp).toBe(250_000_000);
    expect(byName.config.bapenda_pbb_url).toBe('https://pajakonline.jakarta.go.id/');

    // Also matches via bbox when Nominatim name is absent
    const byBbox = matchRegionFromRegistry(-6.2088, 106.8456, []);
    expect(byBbox.isFallback).toBe(false);
    expect(byBbox.matchedBy).toBe('bbox');
    expect(byBbox.config.code).toBe('31');
  });

  it('falls back to _default.json (Rp80 juta, 5%) for unregistered cities', () => {
    const fallback = matchRegionFromRegistry(-2.5916, 140.669, ['Kota Jayapura', 'Papua']);
    expect(fallback.isFallback).toBe(true);
    expect(fallback.matchedBy).toBe('default');
    expect(fallback.config.bphtb_npoptkp).toBe(80_000_000);
    expect(fallback.config.bphtb_rate).toBe(0.05);
    expect(fallback.config.bapenda_pbb_url).toBeNull();
  });

  it('keeps community notes registry free of placeholder entries and filters safely by radius', () => {
    const reg = loadRegistry(true);
    const hasSample = reg.communityNotes.some((n) => n.record_status === 'contoh-skema');
    expect(hasSample).toBe(false);

    const farAway = findCommunityNotesNear(-2.5916, 140.669, 2000);
    expect(farAway.length).toBe(0);
  });
});
