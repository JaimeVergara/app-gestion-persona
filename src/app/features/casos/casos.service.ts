import { Injectable } from '@angular/core';
import { supabase } from '../../core/supabase';
import { Caso } from '../../models';

/** Caso con el nombre del inspector asignado (join). */
export type CasoConInspector = Caso & { inspector: { nombre: string } | null };

export type CasoDatos = Pick<
  Caso,
  | 'titulo' | 'descripcion' | 'tipo' | 'prioridad' | 'estado'
  | 'estudiante_nombre' | 'curso' | 'apoderado_nombre' | 'apoderado_telefono'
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

  async crear(datos: CasoDatos): Promise<void> {
    const { error } = await supabase.from('casos').insert(datos);
    if (error) throw error;
  }

  async actualizar(id: string, datos: CasoDatos): Promise<void> {
    const { error } = await supabase.from('casos').update(datos).eq('id', id);
    if (error) throw error;
  }
}
