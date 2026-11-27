-- Permisos para usuarios con sesión iniciada (rol "authenticated").
-- Las reglas RLS siguen decidiendo qué filas puede ver o cambiar cada uno.
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.inspectores, public.casos, public.avances
  to authenticated;
grant execute on function public.mi_inspector_id(), public.es_admin() to authenticated;
