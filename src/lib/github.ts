const GITHUB_SLUG_RE = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/;

export function parseGitHubRepoSlug(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') return null;

  const trimmed = parsed.pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const slug = `${parts[0]}/${parts[1]}`;
  return GITHUB_SLUG_RE.test(slug) ? slug : null;
}

export function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}m`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  }
  return String(Math.floor(count));
}
