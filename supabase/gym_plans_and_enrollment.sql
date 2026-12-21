-- ============================================================================
-- IronGain SV — Planes reales del gimnasio y costo de inscripción
-- Copia y pega este archivo en Supabase > SQL Editor > Run.
-- Es idempotente: agrega columnas sin borrar datos existentes.
-- ============================================================================

-- 1. Nuevas columnas en gym_plans
alter table public.gym_plans
  add column if not exists group_name text not null default 'General',
  add column if not exists enrollment_fee numeric(10,2) check (enrollment_fee is null or enrollment_fee >= 0);

-- 2. Nuevas columnas en site_settings
alter table public.site_settings
  add column if not exists enrollment_fee numeric(10,2) not null default 0 check (enrollment_fee >= 0),
  add column if not exists enrollment_fee_note text not null default 'Pago único para nuevos socios';

-- Asegura fila base de configuración
insert into public.site_settings (id, enrollment_fee, enrollment_fee_note)
values (1, 0, 'Pago único para nuevos socios')
on conflict (id) do nothing;

-- 3. Desactivar los planes de ejemplo iniciales si siguen intactos (opcional, no borra nada)
update public.gym_plans
set is_active = false
where (name = 'Pase diario' and price = 2.50)
   or (name = 'Semana' and price = 8.00)
   or (name = 'Mensualidad' and price = 25.00)
   or (name = 'Trimestral' and price = 65.00);

-- 4. Insertar planes reales (solo si no existen con el mismo nombre y grupo)
insert into public.gym_plans (group_name, name, price, period, description, features, is_featured, is_active, sort_order, enrollment_fee)
select v.group_name, v.name, v.price, v.period, v.description, v.features, v.is_featured, true, v.sort_order, null::numeric
from (values
  -- General (No Estudiantes)
  ('General', 'Plan Mensual', 22.00, 'por mes', 'Acceso completo todo el mes.', array['Zona de peso libre y máquinas', 'Área de cardio y spinning', 'Asesoría básica de rutina'], true, 1),
  ('General', 'Plan Quincenal', 13.00, 'por 15 días', 'Ideal para entrenar por quincena.', array['Acceso ilimitado por 15 días', 'Zona de peso libre y máquinas'], false, 2),
  ('General', 'Plan Semanal', 9.00, 'por 7 días', 'Entrena toda la semana sin compromiso.', array['Acceso ilimitado por 7 días', 'Zona de peso libre y máquinas'], false, 3),
  ('General', 'Plan Diario', 3.00, 'por día', 'Pase de un día completo.', array['Acceso a todas las áreas del gimnasio'], false, 4),

  -- Estudiantes
  ('Estudiantes', 'Plan Mensual', 18.00, 'por mes', 'Con promoción / carnet para estudiantes vigente.', array['Presentar carnet estudiantil vigente', 'Acceso ilimitado todo el mes', 'Asesoría básica de rutina'], true, 5),
  ('Estudiantes', 'Plan Quincenal', 11.00, 'por 15 días', 'Tarifa especial para estudiantes por quincena.', array['Presentar carnet estudiantil vigente', 'Acceso ilimitado por 15 días'], false, 6),
  ('Estudiantes', 'Plan Semanal', 7.00, 'por 7 días', 'Tarifa estudiantil por 7 días.', array['Presentar carnet estudiantil vigente', 'Acceso ilimitado por 7 días'], false, 7),
  ('Estudiantes', 'Plan Diario', 3.00, 'por día', 'Pase diario con acceso completo.', array['Acceso a todas las áreas del gimnasio'], false, 8),

  -- Grupal
  ('Grupal', 'Mensualidad Grupo de 4', 18.00, 'por persona / mes', 'Aplica al inscribirse en grupo de 4 personas.', array['$18.00 por persona al mes', 'Acceso ilimitado todo el mes', 'Asesoría básica de rutina'], true, 9)
) as v(group_name, name, price, period, description, features, is_featured, sort_order)
where not exists (
  select 1 from public.gym_plans gp
  where gp.group_name = v.group_name and gp.name = v.name
);
