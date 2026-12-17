-- Agrega el profesor jefe al caso.
-- (El curso se sigue guardando en "curso" como texto, ej: "7°B Básica".)
alter table public.casos add column if not exists profesor_jefe text;
