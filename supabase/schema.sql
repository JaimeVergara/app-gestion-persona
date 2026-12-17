-- =====================================================================
-- Gestión de casos de inspectoría — esquema inicial
-- Pegar completo en Supabase → SQL Editor → Run.
-- ANTES de ejecutar: cambia el nombre y correo del administrador (al final).
-- =====================================================================

-- ---------- Tablas ----------

create table public.inspectores (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  email       text not null unique
              check (email = lower(email) and email like '%@graciaypazeduca.cl'),
  telefono    text,
  rol         text not null default 'inspector' check (rol in ('admin', 'inspector')),
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Funciones de apoyo (security definer para evitar recursión en RLS)
create or replace function public.mi_inspector_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from inspectores
  where email = lower(auth.jwt() ->> 'email') and activo
$$;

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from inspectores
    where email = lower(auth.jwt() ->> 'email') and activo and rol = 'admin'
  )
$$;

create table public.casos (
  id                  uuid primary key default gen_random_uuid(),
  folio               bigint generated always as identity unique,
  titulo              text not null,
  descripcion         text not null default '',
  tipo                text not null
                      check (tipo in ('conducta', 'citacion_apoderado', 'convivencia', 'asistencia', 'otro')),
  prioridad           text not null default 'media'
                      check (prioridad in ('baja', 'media', 'alta', 'urgente')),
  estado              text not null default 'nuevo'
                      check (estado in ('nuevo', 'en_proceso', 'en_seguimiento', 'resuelto', 'cerrado')),
  estudiante_nombre   text not null,
  curso               text not null,
  profesor_jefe       text,
  apoderado_nombre    text,
  apoderado_telefono  text,
  inspector_id        uuid references public.inspectores (id),
  creado_por          uuid not null default public.mi_inspector_id() references public.inspectores (id),
  fecha_limite        date,
  fecha_cierre        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index on public.casos (inspector_id);
create index on public.casos (estado);

create table public.avances (
  id           uuid primary key default gen_random_uuid(),
  caso_id      uuid not null references public.casos (id) on delete cascade,
  autor_id     uuid not null default public.mi_inspector_id() references public.inspectores (id),
  tipo         text not null
               check (tipo in ('nota', 'llamada', 'citacion_apoderado', 'entrevista', 'reunion', 'cambio_estado', 'otro')),
  descripcion  text not null,
  porcentaje   int check (porcentaje between 0 and 100),
  fecha        timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index on public.avances (caso_id);

-- updated_at automático en casos
create or replace function public.tocar_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger casos_updated_at before update on public.casos
for each row execute function public.tocar_updated_at();

-- ---------- Seguridad (RLS) ----------
-- Solo entran correos registrados y activos en "inspectores".
-- Inspector: ve y edita los casos asignados a él o creados por él.
-- Admin: ve y edita todo.

alter table public.inspectores enable row level security;
alter table public.casos       enable row level security;
alter table public.avances     enable row level security;

-- inspectores
create policy "ver inspectores" on public.inspectores for select to authenticated
  using (public.mi_inspector_id() is not null);
create policy "admin gestiona inspectores" on public.inspectores for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- casos
create policy "ver casos" on public.casos for select to authenticated
  using (public.es_admin()
         or inspector_id = public.mi_inspector_id()
         or creado_por  = public.mi_inspector_id());
create policy "crear casos" on public.casos for insert to authenticated
  with check (public.es_admin()  -- solo el admin crea casos
              and creado_por = public.mi_inspector_id());
create policy "editar casos" on public.casos for update to authenticated
  using (public.es_admin()
         or inspector_id = public.mi_inspector_id()
         or creado_por  = public.mi_inspector_id());
create policy "admin borra casos" on public.casos for delete to authenticated
  using (public.es_admin());

-- avances (el subselect a casos ya respeta las reglas de casos)
create policy "ver avances" on public.avances for select to authenticated
  using (exists (select 1 from public.casos c where c.id = caso_id));
create policy "crear avances" on public.avances for insert to authenticated
  with check (autor_id = public.mi_inspector_id()
              and exists (select 1 from public.casos c where c.id = caso_id));
create policy "editar avances propios" on public.avances for update to authenticated
  using (autor_id = public.mi_inspector_id() or public.es_admin());
create policy "borrar avances" on public.avances for delete to authenticated
  using (autor_id = public.mi_inspector_id() or public.es_admin());

-- ---------- Permisos ----------
-- Los proyectos nuevos de Supabase no dan acceso automático a las tablas.
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.inspectores, public.casos, public.avances
  to authenticated;
grant execute on function public.mi_inspector_id(), public.es_admin() to authenticated;


-- ---------- Regla: inspectores solo cambian el estado ----------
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


-- ---------- Regla: casos cerrados no se modifican ----------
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

-- ---------- Primer administrador ----------
-- CAMBIA nombre y correo por los tuyos (correo en minúsculas).
insert into public.inspectores (nombre, email, rol)
values ('TU NOMBRE', 'tu.correo@graciaypazeduca.cl', 'admin');
