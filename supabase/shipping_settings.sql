-- ============================================================================
-- IronGain SV — Configuración de envío fuera de Santa Ana
-- Copia y pega este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: no modifica ni borra datos existentes.
-- ============================================================================

alter table public.site_settings
  add column if not exists outside_santa_ana_fee numeric(10,2) not null default 0
    check (outside_santa_ana_fee >= 0),
  add column if not exists shipping_note text not null
    default 'Envíos fuera de Santa Ana tienen un costo adicional fijo.';
