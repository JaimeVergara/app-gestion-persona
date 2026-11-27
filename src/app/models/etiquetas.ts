import { EstadoCaso, PrioridadCaso, TipoCaso } from './caso.model';

/** Textos para mostrar en pantalla cada valor guardado en la base de datos. */
export const TIPOS_CASO: Record<TipoCaso, string> = {
  conducta: 'Conducta',
  citacion_apoderado: 'Citación de apoderado',
  convivencia: 'Convivencia escolar',
  asistencia: 'Asistencia',
  otro: 'Otro',
};

export const PRIORIDADES: Record<PrioridadCaso, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
  urgente: 'Urgente',
};

export const ESTADOS_CASO: Record<EstadoCaso, string> = {
  nuevo: 'Nuevo',
  en_proceso: 'En proceso',
  en_seguimiento: 'En seguimiento',
  resuelto: 'Resuelto',
  cerrado: 'Cerrado',
};

export const ESTADOS_FINALES: EstadoCaso[] = ['resuelto', 'cerrado'];

/** Convierte un Record en lista [{valor, texto}] para usar en selects. */
export const opciones = <K extends string>(r: Record<K, string>) =>
  (Object.keys(r) as K[]).map(valor => ({ valor, texto: r[valor] }));
