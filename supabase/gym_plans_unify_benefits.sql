-- ============================================================================
-- IronGain SV — Unificar beneficios de gym_plans
-- Limpia las viñetas repetidas en los planes existentes porque los beneficios
-- comunes ahora se muestran en la franja general "Todos los planes incluyen".
-- ============================================================================

update public.gym_plans
set features = '{}'::text[]
where group_name in ('General', 'Estudiantes', 'Grupal');

update public.gym_plans set description = 'Acceso completo durante todo el mes.' where group_name = 'General' and name = 'Plan Mensual';
update public.gym_plans set description = 'Acceso completo durante 15 días continuos.' where group_name = 'General' and name = 'Plan Quincenal';
update public.gym_plans set description = 'Acceso completo durante 7 días continuos.' where group_name = 'General' and name = 'Plan Semanal';
update public.gym_plans set description = 'Pase de un día con acceso completo.' where group_name = 'General' and name = 'Plan Diario';

update public.gym_plans set description = 'Tarifa preferencial mensual para estudiantes.' where group_name = 'Estudiantes' and name = 'Plan Mensual';
update public.gym_plans set description = 'Tarifa preferencial por 15 días para estudiantes.' where group_name = 'Estudiantes' and name = 'Plan Quincenal';
update public.gym_plans set description = 'Tarifa preferencial por 7 días para estudiantes.' where group_name = 'Estudiantes' and name = 'Plan Semanal';
update public.gym_plans set description = 'Pase de un día con acceso completo.' where group_name = 'Estudiantes' and name = 'Plan Diario';

update public.gym_plans set description = 'Tarifa mensual de $18.00 por persona.' where group_name = 'Grupal' and name = 'Mensualidad Grupo de 4';
