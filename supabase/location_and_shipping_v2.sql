-- ============================================================================
-- IronGain SV — Envío por producto y analíticas de ubicación de visitantes
-- Copia y pega este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: no modifica ni borra datos existentes.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Costo de envío específico por producto fuera de Santa Ana (opcional)
alter table public.products
  add column if not exists shipping_fee_outside numeric(10,2)
  check (shipping_fee_outside is null or shipping_fee_outside >= 0);

-- 2. Tabla de ubicaciones de visitantes para analíticas
create table if not exists public.visitor_locations (
  id         uuid primary key default gen_random_uuid(),
  department text not null check (char_length(department) between 1 and 80),
  source     text not null check (source in ('gps', 'manual', 'geo_ip')),
  created_at timestamptz not null default now()
);

create index if not exists visitor_locations_dept_idx on public.visitor_locations (department, created_at desc);

alter table public.visitor_locations enable row level security;

drop policy if exists "visitor_locations_public_insert" on public.visitor_locations;
create policy "visitor_locations_public_insert" on public.visitor_locations
  for insert with check (true);

drop policy if exists "visitor_locations_auth_select" on public.visitor_locations;
create policy "visitor_locations_auth_select" on public.visitor_locations
  for select using (auth.role() = 'authenticated');

grant insert on public.visitor_locations to anon, authenticated;
grant select on public.visitor_locations to authenticated;
