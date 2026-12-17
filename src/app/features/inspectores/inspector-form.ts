import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { Inspector } from '../../models';
import { environment } from '../../../environments/environment';
import { InspectoresService } from './inspectores.service';

/** Diálogo para crear (sin data) o editar (con data) un inspector. */
@Component({
  selector: 'app-inspector-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatSlideToggleModule, MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ inspector ? 'Editar' : 'Nuevo' }} inspector</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <mat-form-field>
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Correo</mat-label>
          <input matInput formControlName="email" [placeholder]="'nombre@' + dominio" />
          @if (form.controls.email.hasError('pattern')) {
            <mat-error>Debe ser un correo &#64;{{ dominio }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Teléfono</mat-label>
          <input matInput formControlName="telefono" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Rol</mat-label>
          <mat-select formControlName="rol">
            <mat-option value="inspector">Inspector</mat-option>
            <mat-option value="admin">Administrador</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-slide-toggle formControlName="activo">Activo</mat-slide-toggle>
        @if (error()) { <p class="error">{{ error() }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos { display: flex; flex-direction: column; min-width: min(400px, 80vw); }
    .error { color: light-dark(#b3261e, #fca5a5); }
  `,
})
export class InspectorForm {
  protected readonly inspector = inject<Inspector | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly servicio = inject(InspectoresService);
  private readonly ref = inject(MatDialogRef<InspectorForm>);
  protected readonly dominio = environment.dominioPermitido;
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: [this.inspector?.nombre ?? '', Validators.required],
    email: [
      this.inspector?.email ?? '',
      [Validators.required, Validators.pattern(`^[^@\\s]+@${this.dominio.replace(/\./g, '\\.')}$`)],
    ],
    telefono: [this.inspector?.telefono ?? ''],
    rol: [this.inspector?.rol ?? ('inspector' as const)],
    activo: [this.inspector?.activo ?? true],
  });

  protected async guardar(): Promise<void> {
    this.guardando.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    const datos = { ...v, email: v.email.trim().toLowerCase(), telefono: v.telefono || null };
    try {
      if (this.inspector) await this.servicio.actualizar(this.inspector.id, datos);
      else await this.servicio.crear(datos);
      this.ref.close(true);
    } catch (e: any) {
      console.error(e);
      this.error.set(e?.code === '23505'
        ? 'Ese correo ya está registrado.'
        : `No se pudo guardar: ${e?.message ?? e}`);
    } finally {
      this.guardando.set(false);
    }
  }
}
