import React from 'react';
import { loadRegistry } from '@/lib/registry-loader';
import { loadCommunityNotesWithSupabase } from '@/lib/supabase-data';
import { CekLahanApp } from '@/components/CekLahanApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const reg = loadRegistry();
  const communityNotes = await loadCommunityNotesWithSupabase(reg.communityNotes);
  const githubRepoUrl =
    process.env.NEXT_PUBLIC_GITHUB_REPO_URL ||
    'https://github.com/Davinsry/CekLahan';

  return (
    <CekLahanApp
      initialLayers={reg.nationalLayers}
      initialCommunityNotes={communityNotes}
      githubRepoUrl={githubRepoUrl}
    />
  );
}
