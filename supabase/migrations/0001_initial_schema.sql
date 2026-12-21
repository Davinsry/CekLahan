-- CekLahan initial database schema for Supabase (PostgreSQL).
-- Public reads never expose PII (no NIK, owner names, phone numbers, or certificate IDs).

create table if not exists public.spatial_cache (
  key text primary key,
  value jsonb not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists spatial_cache_expires_at_idx
  on public.spatial_cache (expires_at);

alter table public.spatial_cache enable row level security;

create or replace function public.prune_expired_spatial_cache()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.spatial_cache
  where expires_at <= now();
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.prune_expired_spatial_cache() from public, anon, authenticated;

create table if not exists public.regional_configs (
  code text primary key,
  name text not null,
  province text,
  aliases jsonb not null default '[]'::jsonb,
  bbox double precision[],
  bphtb_npoptkp bigint not null check (bphtb_npoptkp >= 0),
  bphtb_npoptkp_waris bigint check (bphtb_npoptkp_waris is null or bphtb_npoptkp_waris >= 0),
  bphtb_rate double precision not null check (bphtb_rate >= 0 and bphtb_rate <= 1),
  bphtb_reference text,
  bapenda_pbb_url text,
  bapenda_bphtb_url text,
  layers jsonb not null default '[]'::jsonb,
  apbd_summary jsonb,
  updated_at timestamptz not null default now()
);

alter table public.regional_configs enable row level security;

drop policy if exists "Public read regional_configs" on public.regional_configs;
create policy "Public read regional_configs"
  on public.regional_configs
  for select
  to anon, authenticated
  using (true);

create table if not exists public.community_notes (
  id text primary key,
  category text not null check (
    category in ('Banjir Lokal', 'Air Tanah', 'ISP Fiber', 'Keamanan/Kebisingan', 'Akses Jalan')
  ),
  title text not null,
  summary text not null,
  reported_at date not null default current_date,
  area_label text,
  lat double precision not null check (lat >= -11.5 and lat <= 6.5),
  lng double precision not null check (lng >= 94.5 and lng <= 141.5),
  record_status text not null default 'terverifikasi-komunitas' check (
    record_status in ('contoh-skema', 'terverifikasi-komunitas')
  ),
  source_pr text,
  created_at timestamptz not null default now()
);

create index if not exists community_notes_lat_lng_idx
  on public.community_notes (lat, lng);

alter table public.community_notes enable row level security;

drop policy if exists "Public read verified community_notes" on public.community_notes;
create policy "Public read verified community_notes"
  on public.community_notes
  for select
  to anon, authenticated
  using (record_status = 'terverifikasi-komunitas');
