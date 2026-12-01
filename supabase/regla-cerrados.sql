-- Casos cerrados: nadie modifica sus datos ni su bitácora.
-- El admin solo puede reabrirlo (cambiar el estado). Se permite registrar el
-- "cambio de estado" en la bitácora para dejar constancia del cierre/reapertura.
-- No aplica a cambios hechos desde el panel de Supabase (sin usuario de la app).

create or replace function public.validar_edicion_caso()
returns trigger language plpgsql as $$
declare
  permitidos text[] := array['estado', 'fecha_cierre', 'updated_at'];
  solo_estado boolean := (to_jsonb(new) - permitidos) is not distinct from (to_jsonb(old) - permitidos);
begin
  if auth.uid() is null then
    return new;
  end if;

  if old.estado = 'cerrado' and not (public.es_admin() and solo_estado) then
    raise exception 'El caso está cerrado y no se puede modificar' using errcode = '42501';
  end if;

  if not public.es_admin() and not solo_estado then
    raise exception 'Solo el administrador puede modificar los datos del caso' using errcode = '42501';
  end if;

  return new;
end $$;

create or replace function public.validar_avance_caso_cerrado()
returns trigger language plpgsql as $$
declare
  v_caso_id uuid := coalesce(new.caso_id, old.caso_id);
begin
  if auth.uid() is not null
     and exists (select 1 from public.casos where id = v_caso_id and estado = 'cerrado')
     and not (tg_op = 'INSERT' and new.tipo = 'cambio_estado')
  then
    raise exception 'El caso está cerrado: su bitácora no se puede modificar' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists avances_caso_cerrado on public.avances;
create trigger avances_caso_cerrado before insert or update or delete on public.avances
for each row execute function public.validar_avance_caso_cerrado();
