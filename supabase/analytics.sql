-- ============================================================================
-- IronGain SV — módulo de analíticas y Google Analytics 4
-- Copia y pega este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: puedes ejecutarlo sin borrar datos existentes.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tabla de eventos anónimos
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id           uuid primary key default gen_random_uuid(),
  event_type   text not null check (event_type in ('page_view', 'product_view', 'add_to_cart', 'whatsapp_click')),
  session_id   text not null check (char_length(session_id) between 4 and 80),
  is_returning boolean not null default false,
  path         text not null default '/' check (char_length(path) <= 200),
  device_type  text not null default 'desktop' check (device_type in ('mobile', 'desktop')),
  product_id   text check (product_id is null or char_length(product_id) <= 80),
  product_name text check (product_name is null or char_length(product_name) <= 160),
  meta         jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object'),
  created_at   timestamptz not null default now()
);

create index if not exists analytics_events_created_idx on public.analytics_events (created_at desc);
create index if not exists analytics_events_type_idx on public.analytics_events (event_type, created_at desc);
create index if not exists analytics_events_session_idx on public.analytics_events (session_id);

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
alter table public.analytics_events enable row level security;

-- Visitantes anónimos y autenticados pueden registrar eventos (INSERT)
drop policy if exists "analytics_public_insert" on public.analytics_events;
create policy "analytics_public_insert" on public.analytics_events
  for insert with check (true);

-- Solo el administrador autenticado puede leer los eventos (SELECT)
drop policy if exists "analytics_auth_select" on public.analytics_events;
create policy "analytics_auth_select" on public.analytics_events
  for select using (auth.role() = 'authenticated');

grant insert on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;

-- ---------------------------------------------------------------------------
-- Campo opcional para Google Analytics 4 (GA4) en site_settings
-- ---------------------------------------------------------------------------
alter table public.site_settings
  add column if not exists ga4_id text not null default ''
  check (ga4_id = '' or ga4_id ~ '^G-[A-Z0-9]{6,15}$');
