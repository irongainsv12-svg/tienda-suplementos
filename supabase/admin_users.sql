-- ============================================================================
-- IronGain SV — Control de acceso y administración de usuarios del panel /admin
-- Copia y pega TODO este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: puedes ejecutarlo varias veces sin perder datos.
--
-- NOTA: Ejecuta este script en el SQL Editor de Supabase y asegúrate de
-- habilitar Google OAuth (Authentication > Providers > Google) y agregar
-- https://irongainsv.vercel.app/admin en Authentication > URL Configuration
-- > Redirect URLs para que el botón "Continuar con Google" funcione.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. Tabla de usuarios autorizados del panel
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  id              uuid primary key default gen_random_uuid(),
  email           text not null unique check (email = lower(trim(email)) and char_length(email) between 3 and 254),
  full_name       text check (full_name is null or char_length(full_name) <= 120),
  role            text not null default 'editor' check (role in ('owner', 'admin', 'editor')),
  status          text not null default 'invited' check (status in ('invited', 'active', 'disabled')),
  created_at      timestamptz not null default now(),
  last_sign_in_at timestamptz
);

create index if not exists admin_users_email_idx on public.admin_users (email);
create index if not exists admin_users_role_status_idx on public.admin_users (role, status);

-- ---------------------------------------------------------------------------
-- 2. Trigger de normalización y protección del propietario (owner)
-- ---------------------------------------------------------------------------
create or replace function public.admin_users_before_write()
returns trigger language plpgsql as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    new.email := lower(trim(new.email));
    if new.full_name is not null then
      new.full_name := nullif(trim(new.full_name), '');
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.email <> old.email then
      raise exception 'No se puede modificar el correo de un usuario.';
    end if;
    if old.role = 'owner' and (new.role <> 'owner' or new.status = 'disabled') then
      raise exception 'La cuenta owner está protegida y no puede cambiar de rol ni desactivarse.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    if old.role = 'owner' then
      raise exception 'La cuenta owner está protegida y no puede eliminarse.';
    end if;
    return old;
  end if;

  return new;
end $$;

drop trigger if exists admin_users_guard on public.admin_users;
create trigger admin_users_guard
  before insert or update or delete on public.admin_users
  for each row execute function public.admin_users_before_write();

-- ---------------------------------------------------------------------------
-- 3. Semilla inicial: propietario principal
-- ---------------------------------------------------------------------------
insert into public.admin_users (email, full_name, role, status)
values ('herberthbarrientos30@gmail.com', 'Propietario', 'owner', 'active')
on conflict (email) do nothing;

-- ---------------------------------------------------------------------------
-- 4. Funciones auxiliares SECURITY DEFINER (evitan recursión en políticas RLS)
-- ---------------------------------------------------------------------------
create or replace function public.current_user_email()
returns text
language sql
stable
as $$
  select lower(trim(coalesce(auth.jwt() ->> 'email', '')));
$$;

create or replace function public.is_admin_panel_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.role() = 'authenticated'
    and exists (
      select 1
      from public.admin_users u
      where u.email = public.current_user_email()
        and u.status in ('active', 'invited')
    );
$$;

create or replace function public.current_admin_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.role
  from public.admin_users u
  where auth.role() = 'authenticated'
    and u.email = public.current_user_email()
    and u.status in ('active', 'invited')
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- 5. Row Level Security en public.admin_users
-- ---------------------------------------------------------------------------
alter table public.admin_users enable row level security;

drop policy if exists "admin_users_select" on public.admin_users;
create policy "admin_users_select" on public.admin_users
  for select to authenticated
  using (public.is_admin_panel_user());

drop policy if exists "admin_users_insert" on public.admin_users;
create policy "admin_users_insert" on public.admin_users
  for insert to authenticated
  with check (
    public.current_admin_role() in ('owner', 'admin')
    and role in ('admin', 'editor')
  );

-- Permite que cualquier usuario invitado/activo (incluido editor) active su
-- propia fila, complete full_name y actualice last_sign_in_at, sin poder
-- escalar rol ni desactivarse.
drop policy if exists "admin_users_self_activate" on public.admin_users;
create policy "admin_users_self_activate" on public.admin_users
  for update to authenticated
  using (
    public.is_admin_panel_user()
    and email = public.current_user_email()
  )
  with check (
    email = public.current_user_email()
    and role = public.current_admin_role()
    and status = 'active'
  );

-- Solo owner/admin pueden gestionar roles y estado de otros usuarios (no owner).
drop policy if exists "admin_users_manage_update" on public.admin_users;
create policy "admin_users_manage_update" on public.admin_users
  for update to authenticated
  using (
    public.current_admin_role() in ('owner', 'admin')
    and role <> 'owner'
    and email <> public.current_user_email()
  )
  with check (
    public.current_admin_role() in ('owner', 'admin')
    and role in ('admin', 'editor')
    and email <> public.current_user_email()
  );

drop policy if exists "admin_users_delete" on public.admin_users;
create policy "admin_users_delete" on public.admin_users
  for delete to authenticated
  using (
    public.current_admin_role() in ('owner', 'admin')
    and role <> 'owner'
    and email <> public.current_user_email()
  );

-- Permisos de tabla y funciones
revoke all on public.admin_users from anon;
grant select, insert, update, delete on public.admin_users to authenticated;
grant execute on function public.current_user_email(), public.is_admin_panel_user(), public.current_admin_role() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Endurecimiento de políticas RLS existentes (solo lista blanca autorizada)
--    Mantiene intactas todas las políticas de lectura/inserción pública (anon).
-- ---------------------------------------------------------------------------
do $$
begin
  -- products
  if to_regclass('public.products') is not null then
    drop policy if exists "products_auth_read" on public.products;
    create policy "products_auth_read" on public.products
      for select to authenticated using (public.is_admin_panel_user());

    drop policy if exists "products_auth_insert" on public.products;
    create policy "products_auth_insert" on public.products
      for insert to authenticated with check (public.is_admin_panel_user());

    drop policy if exists "products_auth_update" on public.products;
    create policy "products_auth_update" on public.products
      for update to authenticated
      using (public.is_admin_panel_user())
      with check (public.is_admin_panel_user());

    drop policy if exists "products_auth_delete" on public.products;
    create policy "products_auth_delete" on public.products
      for delete to authenticated using (public.is_admin_panel_user());
  end if;

  -- gym_plans
  if to_regclass('public.gym_plans') is not null then
    drop policy if exists "gym_plans_auth_read" on public.gym_plans;
    create policy "gym_plans_auth_read" on public.gym_plans
      for select to authenticated using (public.is_admin_panel_user());

    drop policy if exists "gym_plans_auth_insert" on public.gym_plans;
    create policy "gym_plans_auth_insert" on public.gym_plans
      for insert to authenticated with check (public.is_admin_panel_user());

    drop policy if exists "gym_plans_auth_update" on public.gym_plans;
    create policy "gym_plans_auth_update" on public.gym_plans
      for update to authenticated
      using (public.is_admin_panel_user())
      with check (public.is_admin_panel_user());

    drop policy if exists "gym_plans_auth_delete" on public.gym_plans;
    create policy "gym_plans_auth_delete" on public.gym_plans
      for delete to authenticated using (public.is_admin_panel_user());
  end if;

  -- site_settings
  if to_regclass('public.site_settings') is not null then
    drop policy if exists "site_settings_auth_insert" on public.site_settings;
    create policy "site_settings_auth_insert" on public.site_settings
      for insert to authenticated with check (public.is_admin_panel_user());

    drop policy if exists "site_settings_auth_update" on public.site_settings;
    create policy "site_settings_auth_update" on public.site_settings
      for update to authenticated
      using (public.is_admin_panel_user())
      with check (public.is_admin_panel_user());

    drop policy if exists "site_settings_auth_delete" on public.site_settings;
    create policy "site_settings_auth_delete" on public.site_settings
      for delete to authenticated using (public.is_admin_panel_user());
  end if;

  -- catalog_sections
  if to_regclass('public.catalog_sections') is not null then
    drop policy if exists "catalog_sections_auth_read" on public.catalog_sections;
    create policy "catalog_sections_auth_read" on public.catalog_sections
      for select to authenticated using (public.is_admin_panel_user());

    drop policy if exists "catalog_sections_auth_insert" on public.catalog_sections;
    create policy "catalog_sections_auth_insert" on public.catalog_sections
      for insert to authenticated with check (public.is_admin_panel_user());

    drop policy if exists "catalog_sections_auth_update" on public.catalog_sections;
    create policy "catalog_sections_auth_update" on public.catalog_sections
      for update to authenticated
      using (public.is_admin_panel_user())
      with check (public.is_admin_panel_user());

    drop policy if exists "catalog_sections_auth_delete" on public.catalog_sections;
    create policy "catalog_sections_auth_delete" on public.catalog_sections
      for delete to authenticated using (public.is_admin_panel_user());
  end if;

  -- analytics_events
  if to_regclass('public.analytics_events') is not null then
    drop policy if exists "analytics_auth_select" on public.analytics_events;
    create policy "analytics_auth_select" on public.analytics_events
      for select to authenticated using (public.is_admin_panel_user());
  end if;

  -- visitor_locations
  if to_regclass('public.visitor_locations') is not null then
    drop policy if exists "visitor_locations_auth_select" on public.visitor_locations;
    create policy "visitor_locations_auth_select" on public.visitor_locations
      for select to authenticated using (public.is_admin_panel_user());
  end if;

  -- storage.objects (bucket store-images)
  if to_regclass('storage.objects') is not null then
    drop policy if exists "store_images_auth_insert" on storage.objects;
    create policy "store_images_auth_insert" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'store-images' and public.is_admin_panel_user());

    drop policy if exists "store_images_auth_update" on storage.objects;
    create policy "store_images_auth_update" on storage.objects
      for update to authenticated
      using (bucket_id = 'store-images' and public.is_admin_panel_user())
      with check (bucket_id = 'store-images' and public.is_admin_panel_user());

    drop policy if exists "store_images_auth_delete" on storage.objects;
    create policy "store_images_auth_delete" on storage.objects
      for delete to authenticated
      using (bucket_id = 'store-images' and public.is_admin_panel_user());
  end if;
end $$;
