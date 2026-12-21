-- CekLahan migration 0002: OTP user profiles, community note authoring, and anonymous search stats.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Users upsert own profile" on public.profiles;
create policy "Users upsert own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

alter table public.community_notes
  add column if not exists author_id uuid references auth.users(id) on delete set null,
  add column if not exists author_name text,
  add column if not exists updated_at timestamptz not null default now();

drop policy if exists "Authenticated insert community_notes" on public.community_notes;
create policy "Authenticated insert community_notes"
  on public.community_notes for insert to authenticated
  with check (
    auth.uid() = author_id
    and record_status = 'terverifikasi-komunitas'
    and char_length(trim(title)) between 4 and 100
    and char_length(trim(summary)) between 10 and 500
  );

drop policy if exists "Owners delete own community_notes" on public.community_notes;
create policy "Owners delete own community_notes"
  on public.community_notes for delete to authenticated
  using (auth.uid() = author_id);

create table if not exists public.search_stats (
  area_key text primary key check (area_key ~ '^[a-z0-9-]{2,64}$'),
  display_label text not null check (char_length(trim(display_label)) between 2 and 60),
  hit_count bigint not null default 1 check (hit_count >= 1),
  updated_at timestamptz not null default now()
);

create index if not exists search_stats_hit_count_idx
  on public.search_stats (hit_count desc);

alter table public.search_stats enable row level security;

drop policy if exists "Public read search_stats" on public.search_stats;
create policy "Public read search_stats"
  on public.search_stats for select to anon, authenticated
  using (true);

create or replace function public.increment_search_stat(p_area_key text, p_display_label text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := lower(trim(p_area_key));
  v_label text := left(trim(p_display_label), 60);
begin
  if v_key !~ '^[a-z0-9-]{2,64}$' or char_length(v_label) < 2 then
    return;
  end if;

  insert into public.search_stats (area_key, display_label, hit_count, updated_at)
  values (v_key, v_label, 1, now())
  on conflict (area_key) do update
  set hit_count = public.search_stats.hit_count + 1,
      updated_at = now();
end;
$$;

revoke all on function public.increment_search_stat(text, text) from public;
grant execute on function public.increment_search_stat(text, text) to anon, authenticated;
