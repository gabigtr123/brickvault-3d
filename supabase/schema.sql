-- ============================================================================
-- BrickVault 3D — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Rulează acest script în Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Seturi LEGO deținute de utilizator
create table if not exists public.owned_sets (
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
  quantity integer not null default 1 check (quantity >= 0),
  added_at timestamptz not null default now(),
  custom_set jsonb,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, code)
);

-- 2. Piese libere din depozit
create table if not exists public.loose_parts (
  user_id uuid not null references auth.users (id) on delete cascade,
  part_key text not null,
  part_id text not null,
  color_id integer not null,
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, part_key)
);

-- 3. Creații 3D (MOC) salvate în Studio
create table if not exists public.mocs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  description text not null default '',
  baseplate_size integer not null default 16,
  bricks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, id)
);

-- 4. Preferințe aplicație sincronizate
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  default_baseplate_size integer not null default 16,
  updated_at timestamptz not null default now()
);

-- Indexuri utile pentru sincronizare rapidă
create index if not exists idx_owned_sets_user_updated on public.owned_sets (user_id, updated_at desc);
create index if not exists idx_loose_parts_user_updated on public.loose_parts (user_id, updated_at desc);
create index if not exists idx_mocs_user_updated on public.mocs (user_id, updated_at desc);

-- ============================================================================
-- Row Level Security (RLS): fiecare utilizator își accesează strict datele sale
-- ============================================================================
alter table public.owned_sets enable row level security;
alter table public.loose_parts enable row level security;
alter table public.mocs enable row level security;
alter table public.user_settings enable row level security;

-- owned_sets policies
drop policy if exists "owned_sets_own_all" on public.owned_sets;
create policy "owned_sets_own_all"
  on public.owned_sets
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- loose_parts policies
drop policy if exists "loose_parts_own_all" on public.loose_parts;
create policy "loose_parts_own_all"
  on public.loose_parts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- mocs policies
drop policy if exists "mocs_own_all" on public.mocs;
create policy "mocs_own_all"
  on public.mocs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- user_settings policies
drop policy if exists "user_settings_own_all" on public.user_settings;
create policy "user_settings_own_all"
  on public.user_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
