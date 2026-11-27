import { Component, computed, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Inspector } from '../../models';
import { AuthService } from '../../core/auth/auth.service';
import { InspectoresService } from './inspectores.service';
import { InspectorForm } from './inspector-form';

@Component({
  selector: 'app-inspectores-lista',
  imports: [MatTableModule, MatButtonModule, MatIconModule, MatChipsModule, MatProgressBarModule],
  template: `
    <div class="encabezado">
      <h1>Inspectores</h1>
      @if (esAdmin()) {
        <button mat-flat-button (click)="abrir()"><mat-icon>add</mat-icon> Agregar</button>
      }
    </div>

    @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
    @if (error()) { <p class="error">{{ error() }}</p> }
    @if (!cargando() && !error() && inspectores().length === 0) {
      <p>Tu cuenta no está registrada como inspector. Pide al administrador que te agregue.</p>
    }

    @if (inspectores().length) {
      <div class="tabla">
        <table mat-table [dataSource]="inspectores()">
          <ng-container matColumnDef="nombre">
            <th mat-header-cell *matHeaderCellDef>Nombre</th>
            <td mat-cell *matCellDef="let i">{{ i.nombre }}</td>
          </ng-container>
          <ng-container matColumnDef="email">
            <th mat-header-cell *matHeaderCellDef>Correo</th>
            <td mat-cell *matCellDef="let i">{{ i.email }}</td>
          </ng-container>
          <ng-container matColumnDef="telefono">
            <th mat-header-cell *matHeaderCellDef>Teléfono</th>
            <td mat-cell *matCellDef="let i">{{ i.telefono || '—' }}</td>
          </ng-container>
          <ng-container matColumnDef="rol">
            <th mat-header-cell *matHeaderCellDef>Rol</th>
            <td mat-cell *matCellDef="let i">{{ i.rol === 'admin' ? 'Administrador' : 'Inspector' }}</td>
          </ng-container>
          <ng-container matColumnDef="activo">
            <th mat-header-cell *matHeaderCellDef>Estado</th>
            <td mat-cell *matCellDef="let i">
              <mat-chip [disabled]="!i.activo">{{ i.activo ? 'Activo' : 'Inactivo' }}</mat-chip>
            </td>
          </ng-container>
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let i">
              <button mat-icon-button (click)="abrir(i)" aria-label="Editar"><mat-icon>edit</mat-icon></button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columnas()"></tr>
          <tr mat-row *matRowDef="let fila; columns: columnas()"></tr>
        </table>
      </div>
    }
  `,
  styles: `
    .encabezado { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .tabla { overflow-x: auto; }
    .error { color: #b3261e; }
  `,
})
export class InspectoresLista {
  private readonly servicio = inject(InspectoresService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  protected readonly inspectores = signal<Inspector[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly esAdmin = computed(() => {
    const email = this.auth.usuario()?.email?.toLowerCase();
    return this.inspectores().some(i => i.email === email && i.rol === 'admin' && i.activo);
  });

  protected readonly columnas = computed(() => {
    const base = ['nombre', 'email', 'telefono', 'rol', 'activo'];
    return this.esAdmin() ? [...base, 'acciones'] : base;
  });

  constructor() {
    void this.cargar();
  }

  protected abrir(inspector?: Inspector): void {
    this.dialog
      .open(InspectorForm, { data: inspector ?? null })
      .afterClosed()
      .subscribe(guardado => guardado && this.cargar());
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      this.inspectores.set(await this.servicio.listar());
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudo cargar la lista de inspectores: ${e?.message ?? e}`);
    } finally {
      this.cargando.set(false);
    }
  }
}
