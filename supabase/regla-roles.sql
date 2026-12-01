-- Solo el administrador puede crear casos nuevos.
-- (Los inspectores trabajan dentro de los casos que tienen asignados.)
drop policy if exists "crear casos" on public.casos;
create policy "crear casos" on public.casos for insert to authenticated
  with check (public.es_admin() and creado_por = public.mi_inspector_id());
