export type Rol = 'admin' | 'inspector';

export interface Inspector {
  id: string;
  nombre: string;
  email: string; // cuenta @graciaypazeduca.cl
  telefono?: string | null;
  rol: Rol;
  activo: boolean;
  created_at: string;
}
