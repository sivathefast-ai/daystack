-- ============================================================================
-- Utility Hub — Supabase Schema & Row Level Security (RLS)
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. Optional profile metadata table (linked to auth.users)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile"
  on public.user_profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles
  for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Per-user, per-utility synced workspace state (Finance, Fitness, To-Do & Notes)
create table if not exists public.user_module_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  module text not null check (module in ('finance', 'fitness', 'todo', 'notes')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, module)
);

create index if not exists idx_user_module_states_user_module
  on public.user_module_states (user_id, module);

alter table public.user_module_states enable row level security;

drop policy if exists "Users can read own module states" on public.user_module_states;
create policy "Users can read own module states"
  on public.user_module_states
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own module states" on public.user_module_states;
create policy "Users can insert own module states"
  on public.user_module_states
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own module states" on public.user_module_states;
create policy "Users can update own module states"
  on public.user_module_states
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own module states" on public.user_module_states;
create policy "Users can delete own module states"
  on public.user_module_states
  for delete
  using (auth.uid() = user_id);
