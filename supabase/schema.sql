-- Metricia Cloud Sync Schema (Supabase Postgres + Strict RLS)
-- Paste this into Supabase Dashboard -> SQL Editor -> New query -> Run.

create table if not exists public.metricia_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null check (pg_column_size(payload) < 32768),
  updated_at timestamptz not null default now()
);

create table if not exists public.metricia_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  payload jsonb not null check (pg_column_size(payload) < 65536),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table if not exists public.metricia_checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  waist_cm double precision not null check (waist_cm >= 30 and waist_cm <= 250),
  photos_taken boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table if not exists public.metricia_custom_foods (
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  payload jsonb not null check (pg_column_size(payload) < 16384),
  updated_at timestamptz not null default now(),
  primary key (user_id, name)
);

-- Enable Row Level Security (mandatory so users can only access their own rows)
alter table public.metricia_profiles enable row level security;
alter table public.metricia_logs enable row level security;
alter table public.metricia_checkins enable row level security;
alter table public.metricia_custom_foods enable row level security;

-- Drop & recreate policies safely so this script is re-runnable
drop policy if exists "profiles_owner_all" on public.metricia_profiles;
create policy "profiles_owner_all"
  on public.metricia_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "logs_owner_all" on public.metricia_logs;
create policy "logs_owner_all"
  on public.metricia_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "checkins_owner_all" on public.metricia_checkins;
create policy "checkins_owner_all"
  on public.metricia_checkins
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "custom_foods_owner_all" on public.metricia_custom_foods;
create policy "custom_foods_owner_all"
  on public.metricia_custom_foods
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
