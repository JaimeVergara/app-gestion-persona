export type TipoCaso =
  | 'conducta'
  | 'citacion_apoderado'
  | 'convivencia'
  | 'asistencia'
  | 'otro';

export type PrioridadCaso = 'baja' | 'media' | 'alta' | 'urgente';

export type EstadoCaso =
  | 'nuevo'
  | 'en_proceso'
  | 'en_seguimiento'
  | 'resuelto'
  | 'cerrado';

export interface Caso {
  id: string;
  folio: number;
  titulo: string;
  descripcion: string;
  tipo: TipoCaso;
  prioridad: PrioridadCaso;
  estado: EstadoCaso;
  estudiante_nombre: string;
  curso: string;
  profesor_jefe?: string | null;
  apoderado_nombre?: string | null;
  apoderado_telefono?: string | null;
  inspector_id: string | null; // inspector asignado
  creado_por: string;
  fecha_limite?: string | null;
  fecha_cierre?: string | null;
  created_at: string;
  updated_at: string;
}
