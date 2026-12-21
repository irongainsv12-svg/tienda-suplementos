-- ============================================================================
-- IronGain SV — Secciones dinámicas del catálogo
-- Copia y pega este archivo en Supabase > SQL Editor > Run.
-- La tabla catalog_sections queda vacía intencionalmente para que puedas
-- crear tus secciones desde cero en /admin > Secciones del catálogo.
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.catalog_sections (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name        text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 400),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  show_in_nav boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists catalog_sections_order_idx on public.catalog_sections (sort_order, created_at);

alter table public.catalog_sections enable row level security;

drop policy if exists "catalog_sections_public_read" on public.catalog_sections;
create policy "catalog_sections_public_read" on public.catalog_sections
  for select using (is_active = true);

drop policy if exists "catalog_sections_auth_read" on public.catalog_sections;
create policy "catalog_sections_auth_read" on public.catalog_sections
  for select using (auth.role() = 'authenticated');

drop policy if exists "catalog_sections_auth_insert" on public.catalog_sections;
create policy "catalog_sections_auth_insert" on public.catalog_sections
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "catalog_sections_auth_update" on public.catalog_sections;
create policy "catalog_sections_auth_update" on public.catalog_sections
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "catalog_sections_auth_delete" on public.catalog_sections;
create policy "catalog_sections_auth_delete" on public.catalog_sections
  for delete using (auth.role() = 'authenticated');

grant select on public.catalog_sections to anon, authenticated;
grant insert, update, delete on public.catalog_sections to authenticated;

-- Asegura columnas section_slug y specs en products sin afectar datos previos
alter table public.products
  add column if not exists section_slug text,
  add column if not exists specs jsonb not null default '{}'::jsonb;

create index if not exists products_section_slug_idx on public.products (section_slug);
