import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { TemaService } from '../tema/tema.service';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { map } from 'rxjs';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-layout',
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive,
    MatSidenavModule, MatIconModule, MatButtonModule,
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly tema = inject(TemaService);

  /** Iniciales del correo para el avatar (ej. juan.perez@… → JP). */
  protected readonly iniciales = computed(() => {
    const usuario = (this.auth.usuario()?.email ?? '').split('@')[0];
    return usuario.split(/[._-]/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';
  });

  protected async salir(): Promise<void> {
    await this.auth.logout();
    this.router.navigate(['/login']);
  }

  protected readonly esMovil = toSignal(
    inject(BreakpointObserver).observe(Breakpoints.Handset).pipe(map(r => r.matches)),
    { initialValue: false },
  );

  private readonly todoMenu = [
    { ruta: '/dashboard', icono: 'dashboard', texto: 'Dashboard' },
    { ruta: '/casos', icono: 'folder_open', texto: 'Casos' },
    { ruta: '/inspectores', icono: 'badge', texto: 'Inspectores', soloAdmin: true },
  ];

  /** Los inspectores solo ven Dashboard y Casos; el admin ve todo. */
  protected readonly menu = computed(() =>
    this.todoMenu.filter(item => !item.soloAdmin || this.auth.esAdmin()));
}
