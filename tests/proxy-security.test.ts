import { describe, expect, it } from 'vitest';
import { validateProxyUrl } from '@/lib/upstream/fetch-safe';
import { loadRegistry } from '@/lib/registry-loader';

describe('WMS/ArcGIS proxy SSRF protection', () => {
  const { allowedProxyHosts } = loadRegistry(true);

  it('allows URLs whose host is registered in /registry', () => {
    const ok = validateProxyUrl(
      'https://gis.bnpb.go.id/server/rest/services/inarisk/layer_bahaya_banjir/ImageServer/exportImage',
      allowedProxyHosts
    );
    expect(ok.ok).toBe(true);
  });

  it('blocks non-registry domains to prevent open proxy abuse', () => {
    const res = validateProxyUrl('https://evil.example.com/steal', allowedProxyHosts);
    expect(res.ok).toBe(false);
  });

  it('blocks loopback, private networks, metadata endpoints, and non-HTTP protocols', () => {
    const spoofedAllowlist = new Set([
      ...allowedProxyHosts,
      '127.0.0.1',
      'localhost',
      '169.254.169.254',
      '10.0.0.1',
    ]);

    expect(validateProxyUrl('http://127.0.0.1:6379/', spoofedAllowlist).ok).toBe(false);
    expect(validateProxyUrl('http://localhost:3000/api/health', spoofedAllowlist).ok).toBe(false);
    expect(validateProxyUrl('http://169.254.169.254/latest/meta-data/', spoofedAllowlist).ok).toBe(false);
    expect(validateProxyUrl('http://10.0.0.1/admin', spoofedAllowlist).ok).toBe(false);
    expect(validateProxyUrl('file:///etc/passwd', allowedProxyHosts).ok).toBe(false);
    expect(
      validateProxyUrl('https://user:pass@gis.bnpb.go.id/service', allowedProxyHosts).ok
    ).toBe(false);
  });
});
