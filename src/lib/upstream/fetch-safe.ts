import net from 'node:net';

export const DEFAULT_USER_AGENT =
  process.env.CEKLAHAN_USER_AGENT ||
  'CekLahan/0.1 (Open-Source Indonesia WebGIS; https://github.com/Davinsry/CekLahan)';

export const UPSTREAM_TIMEOUT_MS = 8000;

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipType = net.isIP(lower);
  if (ipType === 4) {
    const parts = lower.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (ipType === 6) {
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    ) {
      return true;
    }
  }

  return false;
}

export interface ProxyUrlValidation {
  ok: boolean;
  url?: URL;
  reason?: string;
}

// Validasi domain allowlist dari /registry untuk mencegah SSRF.
export function validateProxyUrl(
  rawUrl: string,
  allowedHosts: Set<string>
): ProxyUrlValidation {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'Format URL tidak valid.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Hanya protokol HTTP/HTTPS yang diizinkan.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'URL dengan kredensial tidak diizinkan.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrBlockedHostname(host)) {
    return { ok: false, reason: 'Alamat host internal atau privat ditolak.' };
  }

  if (!allowedHosts.has(host)) {
    return { ok: false, reason: `Domain "${host}" tidak terdaftar di /registry.` };
  }

  return { ok: true, url: parsed };
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(init.headers);
  if (!headers.has('User-Agent')) {
    headers.set('User-Agent', DEFAULT_USER_AGENT);
  }

  try {
    return await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timer);
  }
}

// Tolak redirect ke host di luar allowlist /registry.
export async function fetchAllowlistedProxy(
  targetUrl: string,
  allowedHosts: Set<string>,
  timeoutMs = UPSTREAM_TIMEOUT_MS
): Promise<Response> {
  const initialCheck = validateProxyUrl(targetUrl, allowedHosts);
  if (!initialCheck.ok || !initialCheck.url) {
    throw new Error(initialCheck.reason || 'URL tidak diizinkan.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = initialCheck.url.toString();
    for (let hops = 0; hops < 3; hops += 1) {
      const res = await fetch(currentUrl, {
        headers: { 'User-Agent': DEFAULT_USER_AGENT },
        signal: controller.signal,
        redirect: 'manual',
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) return res;
        const resolved = new URL(loc, currentUrl).toString();
        const hopCheck = validateProxyUrl(resolved, allowedHosts);
        if (!hopCheck.ok) {
          throw new Error(`Redirect ke host tidak terdaftar ditolak.`);
        }
        currentUrl = resolved;
        continue;
      }

      return res;
    }

    throw new Error('Terlalu banyak pengalihan dari server sumber.');
  } finally {
    clearTimeout(timer);
  }
}
