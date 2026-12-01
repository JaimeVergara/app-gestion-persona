import { Injectable, computed, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import { environment } from '../../../environments/environment';
import { Inspector } from '../../models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly sesion = signal<Session | null>(null);
  readonly usuario = computed(() => this.sesion()?.user ?? null);
  readonly error = signal<string | null>(null);

  /** Registro del usuario en "inspectores" (rol, activo…); null si no está registrado. */
  readonly perfil = signal<Inspector | null>(null);
  readonly esAdmin = computed(() => this.perfil()?.rol === 'admin' && !!this.perfil()?.activo);

  /** Se resuelve cuando ya se sabe si hay sesión (la usa el guard). */
  readonly listo: Promise<void>;

  private perfilDe: string | null = null;
  private cargaPerfil: Promise<void> | null = null;

  /** Carga el perfil del usuario actual (una vez por correo). La llaman los guards. */
  cargarPerfil(): Promise<void> {
    const email = this.usuario()?.email?.toLowerCase() ?? null;
    if (!email) {
      this.perfil.set(null);
      return Promise.resolve();
    }
    if (this.perfilDe !== email || !this.cargaPerfil) {
      this.perfilDe = email;
      this.cargaPerfil = Promise.resolve(
        supabase.from('inspectores').select('*').eq('email', email).maybeSingle(),
      ).then(({ data }) => this.perfil.set((data as Inspector | null) ?? null));
    }
    return this.cargaPerfil;
  }

  constructor() {
    this.listo = supabase.auth.getSession().then(({ data }) => this.aplicar(data.session));
    supabase.auth.onAuthStateChange((_evento, sesion) => this.aplicar(sesion));
  }

  async loginConGoogle(): Promise<void> {
    this.error.set(null);
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // baseURI incluye la subcarpeta (ej. GitHub Pages: /app-gestion-persona/).
        redirectTo: document.baseURI,
        // Sugiere a Google mostrar solo cuentas del dominio del colegio.
        queryParams: { hd: environment.dominioPermitido, prompt: 'select_account' },
      },
    });
  }

  async logout(): Promise<void> {
    await supabase.auth.signOut();
  }

  private aplicar(sesion: Session | null): void {
    const email = sesion?.user.email ?? '';
    if (sesion && !email.endsWith('@' + environment.dominioPermitido)) {
      // Cuenta de otro dominio: se rechaza. (La protección real de datos va en RLS.)
      this.error.set(`Solo se permiten cuentas @${environment.dominioPermitido}`);
      this.sesion.set(null);
      void supabase.auth.signOut();
      return;
    }
    if (!sesion) {
      this.perfil.set(null);
      this.perfilDe = null;
      this.cargaPerfil = null;
    }
    this.sesion.set(sesion);
  }
}
