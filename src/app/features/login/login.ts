import { Component, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/auth/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  imports: [MatIconModule],
  template: `
    <div class="pantalla">
      <section class="lado-marca">
        <div class="marca">
          <div class="logo"><mat-icon>shield_person</mat-icon></div>
          <span>Inspectoría</span>
        </div>

        <div class="mensaje">
          <h1>Cada caso, con su historia completa.</h1>
          <p>Registra, asigna y da seguimiento a los casos del colegio en un solo lugar.</p>
          <ul>
            <li><mat-icon>folder_open</mat-icon> Casos de conducta, convivencia y citaciones</li>
            <li><mat-icon>timeline</mat-icon> Bitácora de avances de cada caso</li>
            <li><mat-icon>insights</mat-icon> Panel con vencimientos y carga de trabajo</li>
          </ul>
        </div>
      </section>

      <section class="lado-form">
        <div class="tarjeta">
          <div class="logo movil"><mat-icon>shield_person</mat-icon></div>
          <h2>Bienvenido</h2>
          <p class="sub">Ingresa con tu cuenta institucional <strong>&#64;{{ dominio }}</strong></p>

          <button class="google" (click)="ingresar()" [disabled]="cargando()">
            <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
            </svg>
            {{ cargando() ? 'Redirigiendo…' : 'Continuar con Google' }}
          </button>

          @if (auth.error()) {
            <p class="error"><mat-icon>error</mat-icon> {{ auth.error() }}</p>
          }

          <p class="ayuda">¿No puedes entrar? Pide al administrador que registre tu correo.</p>
        </div>
      </section>
    </div>
  `,
  styles: `
    :host { display: block; }
    .pantalla { min-height: 100vh; display: grid; grid-template-columns: 1.1fr 1fr; }

    .lado-marca {
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 48px;
      color: #fff;
      background: var(--degradado);
    }
    /* Círculos decorativos */
    .lado-marca::before, .lado-marca::after {
      content: '';
      position: absolute;
      border-radius: 50%;
      background: rgb(255 255 255 / 0.08);
    }
    .lado-marca::before { width: 420px; height: 420px; right: -140px; top: -120px; }
    .lado-marca::after { width: 300px; height: 300px; left: -100px; bottom: -120px; }

    .marca { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 1.1rem; position: relative; }
    .marca .logo { background: rgb(255 255 255 / 0.18); }
    .logo {
      width: 44px; height: 44px; border-radius: 14px;
      display: grid; place-items: center; color: #fff; background: var(--degradado);
    }

    .mensaje { position: relative; max-width: 460px; }
    .mensaje h1 { font-size: 2.4rem; line-height: 1.15; letter-spacing: -0.03em; margin: 0 0 16px; }
    .mensaje p { font-size: 1.05rem; opacity: 0.85; margin: 0 0 28px; }
    .mensaje ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
    .mensaje li { display: flex; align-items: center; gap: 12px; opacity: 0.95; }
    .mensaje li mat-icon {
      background: rgb(255 255 255 / 0.15); border-radius: 10px; padding: 6px;
      width: 24px; height: 24px; box-sizing: content-box;
    }
    .pie { position: relative; opacity: 0.7; }

    .lado-form { display: grid; place-items: center; padding: 24px; background: var(--fondo-app); }
    .tarjeta {
      width: 100%; max-width: 380px; padding: 40px 28px; box-sizing: border-box;
      background: var(--mat-sys-surface); border-radius: 24px; box-shadow: var(--sombra);
      text-align: center;
    }
    .tarjeta .logo.movil { display: none; margin: 0 auto 16px; }
    .tarjeta h2 { font-size: 1.6rem; font-weight: 700; margin: 0 0 8px; letter-spacing: -0.02em; }
    .sub { color: var(--mat-sys-on-surface-variant); margin: 0 0 28px; }

    .google {
      width: 100%;
      display: flex; align-items: center; justify-content: center; gap: 12px;
      padding: 12px 16px;
      font: inherit; font-weight: 600; font-size: 0.95rem;
      color: #1f2937; background: #fff;
      border: 1px solid #dadce0; border-radius: 999px;
      cursor: pointer;
      transition: background 0.15s, box-shadow 0.15s;
    }
    .google:hover:not(:disabled) { background: #f8fafc; box-shadow: 0 2px 8px color-mix(in srgb, var(--mat-sys-on-surface) 8%, transparent); }
    .google:disabled { opacity: 0.7; cursor: progress; }

    .error {
      display: flex; align-items: center; gap: 8px; justify-content: center;
      margin: 16px 0 0; padding: 10px 12px; border-radius: 12px;
      color: light-dark(#b3261e, #fca5a5); background: light-dark(#fdecea, rgb(239 68 68 / 0.2)); font-size: 0.85rem;
    }
    .error mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .ayuda { margin: 24px 0 0; font-size: 0.8rem; color: var(--mat-sys-on-surface-variant); }

    @media (max-width: 860px) {
      .pantalla { grid-template-columns: 1fr; }
      .lado-marca { display: none; }
      .tarjeta .logo.movil { display: grid; }
    }
  `,
})
export class Login {
  protected readonly auth = inject(AuthService);
  protected readonly dominio = environment.dominioPermitido;
  protected readonly cargando = signal(false);

  constructor() {
    const router = inject(Router);
    // Al volver de Google con sesión válida, entra a la app.
    effect(() => {
      if (this.auth.usuario()) router.navigate(['/dashboard']);
    });
  }

  protected async ingresar(): Promise<void> {
    this.cargando.set(true);
    await this.auth.loginConGoogle();
  }
}
