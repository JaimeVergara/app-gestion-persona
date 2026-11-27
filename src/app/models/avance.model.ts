export type TipoAvance =
  | 'nota'
  | 'llamada'
  | 'citacion_apoderado'
  | 'entrevista'
  | 'reunion'
  | 'cambio_estado'
  | 'otro';

/** Registro en la bitácora de un caso. */
export interface Avance {
  id: string;
  caso_id: string;
  autor_id: string;
  tipo: TipoAvance;
  descripcion: string;
  porcentaje?: number | null; // 0-100, avance estimado del caso
  fecha: string; // fecha en que ocurrió la acción
  created_at: string;
}
