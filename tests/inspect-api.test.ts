import { describe, expect, it } from 'vitest';
import { GET as inspectGet } from '@/app/api/inspect/route';
import { GET as proxyWmsGet } from '@/app/api/proxy/wms/route';
import { GET as healthGet } from '@/app/api/health/route';

describe('API route contracts & boundary guards', () => {
  it('GET /api/health returns healthy registry counts', async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('ok');
    expect(json.registry.nationalLayers).toBeGreaterThanOrEqual(8);
  });

  it('GET /api/inspect rejects coordinates outside Indonesia with 400', async () => {
    const req = new Request('http://localhost:3000/api/inspect?lat=48.8566&lng=2.3522');
    const res = await inspectGet(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain('Indonesia');
  });

  it('GET /api/inspect rejects invalid query parameters with 400', async () => {
    const req = new Request('http://localhost:3000/api/inspect?lat=abc&lng=106.8');
    const res = await inspectGet(req);
    expect(res.status).toBe(400);
  });

  it('GET /api/proxy/wms rejects non-allowlisted domain with 403', async () => {
    const req = new Request(
      'http://localhost:3000/api/proxy/wms?url=https%3A%2F%2Fexample.com%2Fwms'
    );
    const res = await proxyWmsGet(req);
    expect(res.status).toBe(403);
  });

  it('GET /api/proxy/wms rejects unknown layerId with 404', async () => {
    const req = new Request(
      'http://localhost:3000/api/proxy/wms?layerId=nonexistent-layer&bbox=0,0,1,1'
    );
    const res = await proxyWmsGet(req);
    expect(res.status).toBe(404);
  });
});
