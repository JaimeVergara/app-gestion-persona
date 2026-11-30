-- Un inspector (no admin) solo puede cambiar el estado de un caso.
-- Cualquier otro cambio en sus datos se rechaza, aunque se llame directo a Supabase.
-- No aplica a cambios hechos desde el panel de Supabase (sin usuario de la app).
create or replace function public.validar_edicion_caso()
returns trigger language plpgsql as $$
declare
  permitidos text[] := array['estado', 'fecha_cierre', 'updated_at'];
begin
  if auth.uid() is not null
     and not public.es_admin()
     and (to_jsonb(new) - permitidos) is distinct from (to_jsonb(old) - permitidos)
  then
    raise exception 'Solo el administrador puede modificar los datos del caso'
      using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists casos_validar_edicion on public.casos;
create trigger casos_validar_edicion before update on public.casos
for each row execute function public.validar_edicion_caso();
