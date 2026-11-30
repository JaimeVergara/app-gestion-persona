import { Injectable } from '@angular/core';
import { supabase } from '../../core/supabase';
import { Inspector } from '../../models';

export type InspectorDatos = Pick<Inspector, 'nombre' | 'email' | 'telefono' | 'rol' | 'activo'>;

/** true si el correo corresponde a un administrador activo de la lista. */
export const esAdminEn = (inspectores: Inspector[], email?: string | null): boolean =>
  !!email && inspectores.some(i => i.email === email.toLowerCase() && i.rol === 'admin' && i.activo);

@Injectable({ providedIn: 'root' })
export class InspectoresService {
  async listar(): Promise<Inspector[]> {
    const { data, error } = await supabase.from('inspectores').select('*').order('nombre');
    if (error) throw error;
    return data;
  }

  async crear(datos: InspectorDatos): Promise<void> {
    const { error } = await supabase.from('inspectores').insert(datos);
    if (error) throw error;
  }

  async actualizar(id: string, datos: InspectorDatos): Promise<void> {
    const { error } = await supabase.from('inspectores').update(datos).eq('id', id);
    if (error) throw error;
  }
}
