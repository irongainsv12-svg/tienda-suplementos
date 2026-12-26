-- IronGain SV: Dos listas de precios por producto (Santa Ana vs Departamental)
-- y envío por defecto en $0.00 (Gratis).

alter table public.products
  add column if not exists price_outside numeric(10,2);

alter table public.site_settings
  alter column outside_santa_ana_fee set default 0;
