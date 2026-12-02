-- Showing Day — Supabase schema
-- Run this once in Supabase → SQL Editor (or `supabase db push`).
--
-- Access model:
--   * The browser never talks to Supabase directly.
--   * Server routes use the service_role key, which bypasses RLS.
--   * RLS is enabled and explicit deny policies block anon/authenticated access,
--     so a leaked anon key still cannot read or write either table.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Weather cache: one row per city, 30-minute TTL enforced by the app.
-- ---------------------------------------------------------------------------
create table if not exists public.weather_cache (
  city_id text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint weather_cache_city_check check (
    city_id in ('toronto', 'mississauga', 'brampton', 'vaughan', 'oakville', 'milton')
  ),
  constraint weather_cache_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint weather_cache_expiry_check check (expires_at > fetched_at)
);

create index if not exists weather_cache_expires_at_idx
  on public.weather_cache (expires_at);

-- ---------------------------------------------------------------------------
-- Saved showings. booked_* is the forecast snapshot taken at booking time;
-- comparing it with the current forecast is what powers the "turned bad" flag.
-- ---------------------------------------------------------------------------
create table if not exists public.showings (
  id uuid primary key default gen_random_uuid(),
  property_address text not null,
  city_id text not null,
  showing_date date not null,
  slot_start_hour smallint not null,
  agent_name text not null,
  booked_score smallint,
  booked_rating text,
  booked_reason text,
  booked_weather jsonb,
  created_at timestamptz not null default now(),
  constraint showings_address_check check (
    char_length(btrim(property_address)) between 3 and 200
  ),
  constraint showings_agent_check check (
    char_length(btrim(agent_name)) between 1 and 80
  ),
  constraint showings_city_check check (
    city_id in ('toronto', 'mississauga', 'brampton', 'vaughan', 'oakville', 'milton')
  ),
  constraint showings_slot_check check (
    slot_start_hour in (10, 12, 14, 16)
  ),
  constraint showings_score_check check (
    booked_score is null or booked_score between 0 and 100
  ),
  constraint showings_rating_check check (
    booked_rating is null
    or booked_rating in ('great', 'good', 'fair', 'poor')
  ),
  constraint showings_weather_object_check check (
    booked_weather is null or jsonb_typeof(booked_weather) = 'object'
  )
);

create index if not exists showings_upcoming_idx
  on public.showings (showing_date, slot_start_hour);

-- ---------------------------------------------------------------------------
-- Row-level security: deny by default. No login is required for this task,
-- and every read/write goes through server routes using the service role.
-- ---------------------------------------------------------------------------
alter table public.weather_cache enable row level security;
alter table public.showings enable row level security;

drop policy if exists "weather_cache_no_anon_read" on public.weather_cache;
drop policy if exists "weather_cache_no_anon_write" on public.weather_cache;
drop policy if exists "showings_no_anon_read" on public.showings;
drop policy if exists "showings_no_anon_write" on public.showings;

create policy "weather_cache_no_anon_read"
  on public.weather_cache
  for select
  to anon, authenticated
  using (false);

create policy "weather_cache_no_anon_write"
  on public.weather_cache
  for all
  to anon, authenticated
  using (false)
  with check (false);

create policy "showings_no_anon_read"
  on public.showings
  for select
  to anon, authenticated
  using (false);

create policy "showings_no_anon_write"
  on public.showings
  for all
  to anon, authenticated
  using (false)
  with check (false);

revoke all on table public.weather_cache from anon, authenticated;
revoke all on table public.showings from anon, authenticated;

grant all on table public.weather_cache to service_role;
grant all on table public.showings to service_role;

comment on table public.weather_cache is
  'Normalized Open-Meteo forecast per city. Read/written only by server routes.';
comment on table public.showings is
  'Team showings with the forecast snapshot captured at booking time.';
