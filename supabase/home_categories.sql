-- ============================================================================
-- IronGain SV — categorías configurables de la página principal
-- Copia y pega este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: no modifica ni borra filas existentes.
-- ============================================================================

alter table public.site_settings
  add column if not exists home_categories jsonb default null
  check (home_categories is null or jsonb_typeof(home_categories) = 'array');
