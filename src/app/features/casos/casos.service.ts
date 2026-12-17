import { Injectable } from '@angular/core';
import { supabase } from '../../core/supabase';
import { Avance, Caso, ESTADOS_FINALES, EstadoCaso } from '../../models';

/** Caso con el nombre del inspector asignado (join). */
export type CasoConInspector = Caso & { inspector: { nombre: string } | null };

export type CasoConAvances = CasoConInspector & {
  avances: Pick<Avance, 'fecha' | 'tipo' | 'descripcion' | 'porcentaje'>[];
};

export type CasoDatos = Pick<
  Caso,
  | 'titulo' | 'descripcion' | 'tipo' | 'prioridad' | 'estado'
  | 'estudiante_nombre' | 'curso' | 'profesor_jefe' | 'apoderado_nombre' | 'apoderado_telefono'
  | 'inspector_id' | 'fecha_limite' | 'fecha_cierre'
>;

@Injectable({ providedIn: 'root' })
export class CasosService {
  async listar(): Promise<CasoConInspector[]> {
    const { data, error } = await supabase
      .from('casos')
      // casos tiene dos FK a inspectores; se indica cuál usar.
      .select('*, inspector:inspectores!casos_inspector_id_fkey(nombre)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as CasoConInspector[];
  }

  /** Casos con sus avances (más recientes primero), para el tablero del dashboard. */
  async listarConAvances(): Promise<CasoConAvances[]> {
    const { data, error } = await supabase
      .from('casos')
      .select(
        '*, inspector:inspectores!casos_inspector_id_fkey(nombre), ' +
        'avances(fecha, tipo, descripcion, porcentaje)',
      )
      .order('created_at', { ascending: false })
      .order('fecha', { referencedTable: 'avances', ascending: false });
    if (error) throw error;
    return data as unknown as CasoConAvances[];
  }

  async obtener(id: string): Promise<CasoConInspector | null> {
    const { data, error } = await supabase
      .from('casos')
      .select('*, inspector:inspectores!casos_inspector_id_fkey(nombre)')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data as CasoConInspector | null;
  }

  async cambiarEstado(id: string, estado: EstadoCaso): Promise<void> {
    const fecha_cierre = ESTADOS_FINALES.includes(estado) ? new Date().toISOString() : null;
    const { error } = await supabase.from('casos').update({ estado, fecha_cierre }).eq('id', id);
    if (error) throw error;
  }

  async crear(datos: CasoDatos): Promise<void> {
    const { error } = await supabase.from('casos').insert(datos);
    if (error) throw error;
  }

  async actualizar(id: string, datos: CasoDatos): Promise<void> {
    const { error } = await supabase.from('casos').update(datos).eq('id', id);
    if (error) throw error;
  }
}
