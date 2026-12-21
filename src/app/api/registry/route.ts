import { NextResponse } from 'next/server';
import { loadRegistry } from '@/lib/registry-loader';

export async function GET() {
  const reg = loadRegistry();

  return NextResponse.json(
    {
      nationalLayers: reg.nationalLayers,
      regionsCount: reg.regions.length,
      defaultRegion: reg.defaultRegion,
      communityNotes: reg.communityNotes,
      githubRepoUrl:
        process.env.NEXT_PUBLIC_GITHUB_REPO_URL ||
        'https://github.com/Davinsry/CekLahan',
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=300',
      },
    }
  );
}
