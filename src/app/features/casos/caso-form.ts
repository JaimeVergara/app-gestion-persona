import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import {
  Caso, ESTADOS_CASO, ESTADOS_FINALES, EstadoCaso, Inspector, PRIORIDADES, PrioridadCaso,
  TIPOS_CASO, TipoCaso, opciones,
} from '../../models';
import { CasosService } from './casos.service';

export interface CasoFormData {
  caso: Caso | null;
  inspectores: Inspector[];
}

/** Diálogo para crear o editar un caso. */
@Component({
  selector: 'app-caso-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ caso ? 'Editar caso #' + caso.folio : 'Nuevo caso' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content>
        <div class="grilla">
          <mat-form-field class="completo">
            <mat-label>Título</mat-label>
            <input matInput formControlName="titulo" />
          </mat-form-field>
          <mat-form-field class="completo">
            <mat-label>Descripción</mat-label>
            <textarea matInput formControlName="descripcion" rows="3"></textarea>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Estudiante</mat-label>
            <input matInput formControlName="estudiante_nombre" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Curso</mat-label>
            <input matInput formControlName="curso" placeholder="Ej: 7°B" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Apoderado</mat-label>
            <input matInput formControlName="apoderado_nombre" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Teléfono apoderado</mat-label>
            <input matInput formControlName="apoderado_telefono" />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Tipo</mat-label>
            <mat-select formControlName="tipo">
              @for (o of tipos; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Prioridad</mat-label>
            <mat-select formControlName="prioridad">
              @for (o of prioridades; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Estado</mat-label>
            <mat-select formControlName="estado">
              @for (o of estados; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Inspector asignado</mat-label>
            <mat-select formControlName="inspector_id">
              <mat-option [value]="null">Sin asignar</mat-option>
              @for (i of inspectoresActivos; track i.id) { <mat-option [value]="i.id">{{ i.nombre }}</mat-option> }
            </mat-select>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Fecha límite</mat-label>
            <input matInput type="date" formControlName="fecha_limite" />
          </mat-form-field>
        </div>
        @if (error()) { <p class="error">{{ error() }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .grilla { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
    .completo { grid-column: 1 / -1; }
    @media (max-width: 600px) { .grilla { grid-template-columns: 1fr; } }
    .error { color: #b3261e; }
  `,
})
export class CasoForm {
  private readonly data = inject<CasoFormData>(MAT_DIALOG_DATA);
  private readonly servicio = inject(CasosService);
  private readonly ref = inject(MatDialogRef<CasoForm>);

  protected readonly caso = this.data.caso;
  // Activos, más el asignado actual aunque esté inactivo (para no perderlo al editar).
  protected readonly inspectoresActivos = this.data.inspectores.filter(
    i => i.activo || i.id === this.caso?.inspector_id,
  );
  protected readonly tipos = opciones(TIPOS_CASO);
  protected readonly prioridades = opciones(PRIORIDADES);
  protected readonly estados = opciones(ESTADOS_CASO);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    titulo: [this.caso?.titulo ?? '', Validators.required],
    descripcion: [this.caso?.descripcion ?? ''],
    estudiante_nombre: [this.caso?.estudiante_nombre ?? '', Validators.required],
    curso: [this.caso?.curso ?? '', Validators.required],
    apoderado_nombre: [this.caso?.apoderado_nombre ?? ''],
    apoderado_telefono: [this.caso?.apoderado_telefono ?? ''],
    tipo: [this.caso?.tipo ?? ('conducta' as TipoCaso), Validators.required],
    prioridad: [this.caso?.prioridad ?? ('media' as PrioridadCaso)],
    estado: [this.caso?.estado ?? ('nuevo' as EstadoCaso)],
    inspector_id: [this.caso?.inspector_id ?? (null as string | null)],
    fecha_limite: [this.caso?.fecha_limite ?? ''],
  });

  protected async guardar(): Promise<void> {
    this.guardando.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    const finalizado = ESTADOS_FINALES.includes(v.estado);
    const datos = {
      ...v,
      apoderado_nombre: v.apoderado_nombre || null,
      apoderado_telefono: v.apoderado_telefono || null,
      fecha_limite: v.fecha_limite || null,
      // Guarda la fecha de cierre al pasar a resuelto/cerrado; la limpia si se reabre.
      fecha_cierre: finalizado ? (this.caso?.fecha_cierre ?? new Date().toISOString()) : null,
    };
    try {
      if (this.caso) await this.servicio.actualizar(this.caso.id, datos);
      else await this.servicio.crear(datos);
      this.ref.close(true);
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudo guardar: ${e?.message ?? e}`);
    } finally {
      this.guardando.set(false);
    }
  }
}
