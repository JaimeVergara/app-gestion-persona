import { Injectable, effect, signal } from '@angular/core';

export type Tema = 'claro' | 'oscuro';
const CLAVE = 'tema';

/** Modo claro / oscuro. Se recuerda en este navegador; si no hay elección, sigue al sistema. */
@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly tema = signal<Tema>(this.inicial());

  constructor() {
    effect(() => {
      const t = this.tema();
      document.documentElement.classList.toggle('oscuro', t === 'oscuro');
      try { localStorage.setItem(CLAVE, t); } catch { /* sin almacenamiento: no pasa nada */ }
    });
  }

  alternar(): void {
    this.tema.update(t => (t === 'oscuro' ? 'claro' : 'oscuro'));
  }

  private inicial(): Tema {
    try {
      const guardado = localStorage.getItem(CLAVE);
      if (guardado === 'claro' || guardado === 'oscuro') return guardado;
    } catch { /* ignorar */ }
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  }
}
