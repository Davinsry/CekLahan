import { NextResponse } from 'next/server';
import { cacheGet, cacheSet, CACHE_TTL_SECONDS } from '@/lib/cache';
import { parseGitHubRepoSlug } from '@/lib/github';
import { fetchWithTimeout } from '@/lib/upstream/fetch-safe';

interface GitHubStarsPayload {
  repo: string;
  stars: number | null;
  status: 'ok' | 'not_found' | 'unavailable';
}

const DEFAULT_REPO_URL = 'https://github.com/Davinsry/CekLahan';
const MISS_TTL_SECONDS = 600;

export async function GET() {
  const repoUrl =
    process.env.NEXT_PUBLIC_GITHUB_REPO_URL ||
    process.env.GITHUB_REPO_URL ||
    DEFAULT_REPO_URL;

  const slug = parseGitHubRepoSlug(repoUrl);
  if (!slug) {
    return NextResponse.json<GitHubStarsPayload>(
      { repo: '', stars: null, status: 'unavailable' },
      { headers: { 'Cache-Control': 'public, max-age=300' } }
    );
  }

  const cacheKey = `ceklahan:github:stars:${slug.toLowerCase()}`;
  const cached = await cacheGet<GitHubStarsPayload>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    });
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${slug}`,
      { headers },
      5000
    );

    if (res.status === 404) {
      const payload: GitHubStarsPayload = {
        repo: slug,
        stars: null,
        status: 'not_found',
      };
      await cacheSet(cacheKey, payload, MISS_TTL_SECONDS);
      return NextResponse.json(payload, {
        headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' },
      });
    }

    if (!res.ok) {
      const payload: GitHubStarsPayload = {
        repo: slug,
        stars: null,
        status: 'unavailable',
      };
      await cacheSet(cacheKey, payload, MISS_TTL_SECONDS);
      return NextResponse.json(payload, {
        headers: { 'Cache-Control': 'public, max-age=120' },
      });
    }

    const body = (await res.json()) as { stargazers_count?: unknown };
    const count =
      typeof body.stargazers_count === 'number' && Number.isFinite(body.stargazers_count)
        ? Math.max(0, Math.floor(body.stargazers_count))
        : null;

    const payload: GitHubStarsPayload = {
      repo: slug,
      stars: count,
      status: count !== null ? 'ok' : 'unavailable',
    };

    await cacheSet(
      cacheKey,
      payload,
      count !== null ? CACHE_TTL_SECONDS.GITHUB_STARS : MISS_TTL_SECONDS
    );

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' },
    });
  } catch {
    const payload: GitHubStarsPayload = {
      repo: slug,
      stars: null,
      status: 'unavailable',
    };
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=60' },
    });
  }
}
