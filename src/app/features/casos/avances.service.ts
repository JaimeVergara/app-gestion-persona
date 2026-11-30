import { Injectable } from '@angular/core';
import { supabase } from '../../core/supabase';
import { Avance } from '../../models';

/** Avance con el nombre de quien lo escribió (join). */
export type AvanceConAutor = Avance & { autor: { nombre: string } | null };

export type AvanceDatos = Pick<Avance, 'caso_id' | 'tipo' | 'descripcion' | 'porcentaje' | 'fecha'>;

@Injectable({ providedIn: 'root' })
export class AvancesService {
  async listar(casoId: string): Promise<AvanceConAutor[]> {
    const { data, error } = await supabase
      .from('avances')
      .select('*, autor:inspectores!avances_autor_id_fkey(nombre)')
      .eq('caso_id', casoId)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as AvanceConAutor[];
  }

  /** autor_id lo completa la base de datos con el usuario actual. */
  async crear(datos: AvanceDatos): Promise<void> {
    const { error } = await supabase.from('avances').insert(datos);
    if (error) throw error;
  }
}
