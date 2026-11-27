import { Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [MatCardModule, MatButtonModule],
  template: `
    <div class="fondo">
      <mat-card class="tarjeta">
        <mat-card-header>
          <mat-card-title>Gestión de casos</mat-card-title>
          <mat-card-subtitle>Inspectoría</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <p>Ingresa con tu cuenta institucional de Google.</p>
          @if (auth.error()) {
            <p class="error">{{ auth.error() }}</p>
          }
        </mat-card-content>
        <mat-card-actions>
          <button mat-flat-button (click)="auth.loginConGoogle()">Ingresar con Google</button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: `
    .fondo { min-height: 100vh; display: grid; place-items: center; padding: 16px; }
    .tarjeta { max-width: 380px; width: 100%; }
    .error { color: #b3261e; }
  `,
})
export class Login {
  protected readonly auth = inject(AuthService);

  constructor() {
    const router = inject(Router);
    // Al volver de Google con sesión válida, entra a la app.
    effect(() => {
      if (this.auth.usuario()) router.navigate(['/dashboard']);
    });
  }
}
