-- ============================================================================
-- IronGain SV — esquema de Supabase
-- Copia y pega TODO este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: puedes ejecutarlo de nuevo sin perder datos.
--
-- IMPORTANTE (seguridad): las políticas de escritura permiten a cualquier usuario
-- AUTENTICADO. Por eso, en Authentication > Providers > Email desactiva
-- "Allow new users to sign up" y crea tu usuario administrador manualmente en
-- Authentication > Users. Así solo tú puedes editar la tienda.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name             text not null check (char_length(name) between 1 and 120),
  brand            text not null check (char_length(brand) between 1 and 60),
  type             text not null check (type in ('supplement', 'machine')),
  category         text not null check (char_length(category) between 1 and 60),
  price            numeric(10,2) not null check (price >= 0),
  compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price > price),
  stock            integer not null default 0 check (stock >= 0),
  is_featured      boolean not null default false,
  is_active        boolean not null default true,
  description      text not null default '' check (char_length(description) <= 4000),
  specs            jsonb not null default '{}'::jsonb check (jsonb_typeof(specs) = 'object'),
  -- variants: [{ "name": "Blue Raspberry", "price": 39.99, "stock": 8 }]  (price y stock opcionales)
  variants         jsonb not null default '[]'::jsonb check (jsonb_typeof(variants) = 'array'),
  images           text[] not null default '{}',
  created_at       timestamptz not null default now()
);

create index if not exists products_type_active_idx on public.products (type, is_active);
create index if not exists products_category_idx on public.products (category);

create table if not exists public.gym_plans (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 80),
  price        numeric(10,2) not null check (price >= 0),
  period       text not null default 'por mes',
  description  text not null default '',
  features     text[] not null default '{}',
  is_featured  boolean not null default false,
  is_active    boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);

-- Una sola fila (id = 1)
create table if not exists public.site_settings (
  id                int primary key default 1 check (id = 1),
  whatsapp_number   text not null default '50376505440' check (whatsapp_number ~ '^[0-9]{8,15}$'),
  announcement_text text not null default 'ENVÍOS A TODO EL SALVADOR • RETIRO EN SANTA ANA • PEDIDOS AL 7650-5440',
  -- schedule: [{ "days": "Lunes a viernes", "hours": "5:00 a.m. - 9:00 p.m." }]
  schedule          jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule) = 'array'),
  address           text not null default 'Santa Ana, El Salvador',
  instagram_url     text not null default 'https://www.instagram.com/iron_gainsv/',
  maps_url          text not null default 'https://www.google.com/maps/search/?api=1&query=IronGain+SV+Santa+Ana+El+Salvador',
  shipping_info     text not null default 'Enviamos a los 14 departamentos de El Salvador. Santa Ana y zonas cercanas: entrega o retiro en tienda. Resto del país: envío por correo o encomienda, el costo se confirma por WhatsApp según destino.',
  updated_at        timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists site_settings_touch on public.site_settings;
create trigger site_settings_touch before update on public.site_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.products      enable row level security;
alter table public.gym_plans     enable row level security;
alter table public.site_settings enable row level security;

-- Lectura pública: solo registros activos
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (is_active = true);

drop policy if exists "gym_plans_public_read" on public.gym_plans;
create policy "gym_plans_public_read" on public.gym_plans
  for select using (is_active = true);

drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read" on public.site_settings
  for select using (true);

-- Administración: solo usuarios autenticados (ven también los ocultos)
drop policy if exists "products_auth_read" on public.products;
create policy "products_auth_read" on public.products
  for select using (auth.role() = 'authenticated');
drop policy if exists "products_auth_insert" on public.products;
create policy "products_auth_insert" on public.products
  for insert with check (auth.role() = 'authenticated');
drop policy if exists "products_auth_update" on public.products;
create policy "products_auth_update" on public.products
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
drop policy if exists "products_auth_delete" on public.products;
create policy "products_auth_delete" on public.products
  for delete using (auth.role() = 'authenticated');

drop policy if exists "gym_plans_auth_read" on public.gym_plans;
create policy "gym_plans_auth_read" on public.gym_plans
  for select using (auth.role() = 'authenticated');
drop policy if exists "gym_plans_auth_insert" on public.gym_plans;
create policy "gym_plans_auth_insert" on public.gym_plans
  for insert with check (auth.role() = 'authenticated');
drop policy if exists "gym_plans_auth_update" on public.gym_plans;
create policy "gym_plans_auth_update" on public.gym_plans
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
drop policy if exists "gym_plans_auth_delete" on public.gym_plans;
create policy "gym_plans_auth_delete" on public.gym_plans
  for delete using (auth.role() = 'authenticated');

drop policy if exists "site_settings_auth_insert" on public.site_settings;
create policy "site_settings_auth_insert" on public.site_settings
  for insert with check (auth.role() = 'authenticated');
drop policy if exists "site_settings_auth_update" on public.site_settings;
create policy "site_settings_auth_update" on public.site_settings
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
drop policy if exists "site_settings_auth_delete" on public.site_settings;
create policy "site_settings_auth_delete" on public.site_settings
  for delete using (auth.role() = 'authenticated');

-- Permisos de tabla (RLS filtra filas; esto define qué rol puede intentar qué)
grant select on public.products, public.gym_plans, public.site_settings to anon, authenticated;
grant insert, update, delete on public.products, public.gym_plans, public.site_settings to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: bucket público de imágenes
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-images', 'store-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

drop policy if exists "store_images_public_read" on storage.objects;
create policy "store_images_public_read" on storage.objects
  for select using (bucket_id = 'store-images');

drop policy if exists "store_images_auth_insert" on storage.objects;
create policy "store_images_auth_insert" on storage.objects
  for insert with check (bucket_id = 'store-images' and auth.role() = 'authenticated');

drop policy if exists "store_images_auth_update" on storage.objects;
create policy "store_images_auth_update" on storage.objects
  for update using (bucket_id = 'store-images' and auth.role() = 'authenticated')
  with check (bucket_id = 'store-images' and auth.role() = 'authenticated');

drop policy if exists "store_images_auth_delete" on storage.objects;
create policy "store_images_auth_delete" on storage.objects
  for delete using (bucket_id = 'store-images' and auth.role() = 'authenticated');

-- ---------------------------------------------------------------------------
-- Datos iniciales (opcionales; edítalos o bórralos desde /admin)
-- ---------------------------------------------------------------------------
insert into public.site_settings (id, schedule) values (
  1,
  '[{"days":"Lunes a viernes","hours":"5:00 a.m. - 9:00 p.m."},{"days":"Sábado","hours":"6:00 a.m. - 6:00 p.m."},{"days":"Domingo","hours":"8:00 a.m. - 12:00 m.d."}]'::jsonb
) on conflict (id) do nothing;

insert into public.gym_plans (name, price, period, description, features, is_featured, sort_order)
select * from (values
  ('Pase diario', 2.50, 'por día', 'Entrena un día sin compromiso.', array['Acceso a toda el área de pesas'], false, 1),
  ('Semana', 8.00, 'por 7 días', 'Ideal para probar el gimnasio.', array['Acceso ilimitado por 7 días'], false, 2),
  ('Mensualidad', 25.00, 'por mes', 'El plan más elegido.', array['Acceso ilimitado todo el mes', 'Asesoría básica de rutina'], true, 3),
  ('Trimestral', 65.00, 'por 3 meses', 'Paga tres meses y ahorra.', array['Acceso ilimitado por 3 meses', 'Asesoría básica de rutina'], false, 4)
) as v(name, price, period, description, features, is_featured, sort_order)
where not exists (select 1 from public.gym_plans);

insert into public.products (slug, name, brand, type, category, price, compare_at_price, stock, is_featured, description, specs, variants, images)
select * from (values
  ('maquina-4-estaciones-matrix', 'Máquina 4 Estaciones', 'Matrix', 'machine', 'Multiestaciones', 5500.00, null::numeric, 2, true,
   E'Multiestación de cuatro puestos para entrenar el cuerpo completo.\n- Cuatro usuarios a la vez\n- Estructura de acero de uso comercial',
   '{"Estaciones":"4","Grupos musculares":"Pecho, espalda, hombros, brazos, piernas","Condición":"Nuevo"}'::jsonb,
   '[]'::jsonb, array['/img/multigym.jpg']),
  ('nutrex-creatine-monohydrate', 'Creatine Monohydrate', 'Nutrex', 'supplement', 'Creatina', 24.99, null::numeric, 30, true,
   E'Creatina monohidratada micronizada.\n- 5 g por porción\n- Sin sabor',
   '{"Porciones":"60 (300 g)","Dosis sugerida":"5 g al día"}'::jsonb,
   '[{"name":"Unflavored 300 g","price":24.99,"stock":20},{"name":"Unflavored 500 g","price":36.99,"stock":10}]'::jsonb, array['/img/jar-green.jpg'])
) as v(slug, name, brand, type, category, price, compare_at_price, stock, is_featured, description, specs, variants, images)
where not exists (select 1 from public.products);
