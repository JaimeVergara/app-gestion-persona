import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatRadioModule } from '@angular/material/radio';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Caso, ESTADOS_CASO, ESTADOS_FINALES, EstadoCaso, Inspector, PRIORIDADES, PrioridadCaso,
  TIPOS_CASO, TipoCaso, opciones,
} from '../../models';
import { CasosService } from './casos.service';
import { AvancesService } from './avances.service';

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Lee un curso guardado como "7°B Básica" para rellenar el formulario. */
function leerCurso(curso: string | undefined) {
  const m = /^(\d+)\s*°?\s*([A-Za-z])\s*(Básica|Media)?/i.exec(curso ?? '');
  return {
    nivel: (m?.[3] && /media/i.test(m[3]) ? 'Media' : 'Básica') as 'Básica' | 'Media',
    grado: m ? Number(m[1]) : (null as number | null),
    letra: m ? m[2].toUpperCase() : '',
  };
}

export interface CasoFormData {
  caso: Caso | null;
  inspectores: Inspector[];
  /** El admin puede editar todos los datos; un inspector solo estado y observaciones. */
  esAdmin: boolean;
}

/** Diálogo para crear o editar un caso. */
@Component({
  selector: 'app-caso-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatRadioModule,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ !caso ? 'Nuevo caso' : (soloLectura ? 'Caso #' : 'Editar caso #') + caso.folio }}
    </h2>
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
          <div class="curso">
            <mat-radio-group formControlName="nivel" aria-label="Nivel" class="nivel">
              <mat-radio-button value="Básica">Básica</mat-radio-button>
              <mat-radio-button value="Media">Media</mat-radio-button>
            </mat-radio-group>
            <mat-form-field>
              <mat-label>Grado</mat-label>
              <mat-select formControlName="grado">
                @for (g of grados(); track g) { <mat-option [value]="g">{{ g }}°</mat-option> }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Letra</mat-label>
              <mat-select formControlName="letra">
                @for (l of letras; track l) { <mat-option [value]="l">{{ l }}</mat-option> }
              </mat-select>
            </mat-form-field>
          </div>
          <mat-form-field class="completo">
            <mat-label>Profesor jefe</mat-label>
            <input matInput formControlName="profesor_jefe" />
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

          @if (cerrado) {
            <p class="aviso completo">
              🔒 Este caso está cerrado y no se puede modificar.
              @if (esAdmin) { Como administrador, puedes reabrirlo cambiando el estado. }
            </p>
          } @else if (caso) {
            <mat-form-field class="completo">
              <mat-label>Observaciones</mat-label>
              <textarea matInput formControlName="observacion" rows="3"
                        placeholder="Se agregan a la bitácora del caso"></textarea>
              @if (soloLectura) {
                <mat-hint>Solo puedes cambiar el estado y agregar observaciones.</mat-hint>
              }
            </mat-form-field>
          }
        </div>
        @if (error()) { <p class="error">{{ error() }}</p> }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ cerrado && !esAdmin ? 'Cerrar' : 'Cancelar' }}</button>
        @if (!cerrado || esAdmin) {
          <button mat-flat-button type="submit" [disabled]="form.invalid || guardando() || sinCambios()">
            {{ cerrado ? 'Reabrir caso' : 'Guardar' }}
          </button>
        }
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .grilla { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
    .completo { grid-column: 1 / -1; }
    .curso { display: grid; grid-template-columns: auto 1fr 1fr; column-gap: 12px; align-items: start; }
    .nivel { display: flex; flex-direction: column; margin-top: -4px; }
    @media (max-width: 600px) { .grilla { grid-template-columns: 1fr; } }
    .error { color: light-dark(#b3261e, #fca5a5); }
    .aviso { margin: 0 0 8px; padding: 10px 14px; border-radius: 12px; background: light-dark(#eef0f3, rgb(148 163 184 / 0.18)); color: light-dark(#475569, #cbd5e1); font-size: 0.85rem; }
  `,
})
export class CasoForm {
  private readonly data = inject<CasoFormData>(MAT_DIALOG_DATA);
  private readonly servicio = inject(CasosService);
  private readonly ref = inject(MatDialogRef<CasoForm>);

  private readonly avancesService = inject(AvancesService);

  protected readonly caso = this.data.caso;
  private readonly cursoInicial = leerCurso(this.caso?.curso);
  /** Un caso cerrado no se modifica (el admin solo puede reabrirlo cambiando el estado). */
  protected readonly cerrado = this.caso?.estado === 'cerrado';
  protected readonly esAdmin = this.data.esAdmin;
  /** Un inspector que edita un caso existente no puede cambiar sus datos. */
  protected readonly soloLectura = !!this.caso && (!this.data.esAdmin || this.cerrado);
  // Activos, más el asignado actual aunque esté inactivo (para no perderlo al editar).
  protected readonly inspectoresActivos = this.data.inspectores.filter(
    i => i.activo || i.id === this.caso?.inspector_id,
  );
  protected readonly tipos = opciones(TIPOS_CASO);
  protected readonly prioridades = opciones(PRIORIDADES);
  protected readonly estados = opciones(ESTADOS_CASO);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly letras = LETRAS;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    titulo: [this.caso?.titulo ?? '', Validators.required],
    descripcion: [this.caso?.descripcion ?? ''],
    estudiante_nombre: [this.caso?.estudiante_nombre ?? '', Validators.required],
    nivel: [this.cursoInicial.nivel, Validators.required],
    grado: [this.cursoInicial.grado, Validators.required],
    letra: [this.cursoInicial.letra, Validators.required],
    profesor_jefe: [this.caso?.profesor_jefe ?? ''],
    apoderado_nombre: [this.caso?.apoderado_nombre ?? ''],
    apoderado_telefono: [this.caso?.apoderado_telefono ?? ''],
    tipo: [this.caso?.tipo ?? ('conducta' as TipoCaso), Validators.required],
    prioridad: [this.caso?.prioridad ?? ('media' as PrioridadCaso)],
    estado: [this.caso?.estado ?? ('nuevo' as EstadoCaso)],
    inspector_id: [this.caso?.inspector_id ?? (null as string | null)],
    fecha_limite: [this.caso?.fecha_limite ?? ''],
    observacion: [''],
  });

  private readonly nivel = toSignal(this.form.controls.nivel.valueChanges, { initialValue: this.form.controls.nivel.value });
  /** Básica: 1° a 8°; Media: 1° a 4°. */
  protected readonly grados = computed(() => this.nivel() === 'Media' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6, 7, 8]);

  constructor() {
    // Si se cambia a Media y el grado queda fuera de rango, se limpia.
    this.form.controls.nivel.valueChanges.subscribe(n => {
      const g = this.form.controls.grado.value;
      if (n === 'Media' && g !== null && g > 4) this.form.controls.grado.setValue(null);
    });
    if (this.cerrado) {
      for (const [nombre, control] of Object.entries(this.form.controls)) {
        if (!(this.esAdmin && nombre === 'estado')) control.disable();
      }
    } else if (this.soloLectura) {
      for (const [nombre, control] of Object.entries(this.form.controls)) {
        if (nombre !== 'estado' && nombre !== 'observacion') control.disable();
      }
    }
  }

  /** Para un inspector, no hay nada que guardar si no cambió el estado ni escribió algo. */
  protected sinCambios(): boolean {
    const v = this.form.getRawValue();
    return this.soloLectura && v.estado === this.caso?.estado && !v.observacion.trim();
  }

  protected async guardar(): Promise<void> {
    this.guardando.set(true);
    this.error.set(null);
    const { observacion, nivel, grado, letra, ...v } = this.form.getRawValue();
    const finalizado = ESTADOS_FINALES.includes(v.estado);
    const datos = {
      ...v,
      curso: `${grado}°${letra} ${nivel}`,
      profesor_jefe: v.profesor_jefe.trim() || null,
      apoderado_nombre: v.apoderado_nombre || null,
      apoderado_telefono: v.apoderado_telefono || null,
      fecha_limite: v.fecha_limite || null,
      // Guarda la fecha de cierre al pasar a resuelto/cerrado; la limpia si se reabre.
      fecha_cierre: finalizado ? (this.caso?.fecha_cierre ?? new Date().toISOString()) : null,
    };
    try {
      const c = this.caso;
      if (!c) {
        await this.servicio.crear(datos);
      } else {
        if (this.soloLectura) {
          if (v.estado !== c.estado) await this.servicio.cambiarEstado(c.id, v.estado);
        } else {
          await this.servicio.actualizar(c.id, datos);
        }
        // Todo cambio de estado y observación queda en la bitácora.
        const ahora = new Date().toISOString();
        if (observacion.trim()) {
          // Va antes del cambio de estado: un caso ya cerrado no acepta avances nuevos.
          await this.avancesService.crear({
            caso_id: c.id,
            tipo: 'nota',
            descripcion: observacion.trim(),
            porcentaje: null,
            fecha: ahora,
          });
        }
        if (v.estado !== c.estado) {
          await this.avancesService.crear({
            caso_id: c.id,
            tipo: 'cambio_estado',
            descripcion: `${ESTADOS_CASO[c.estado]} → ${ESTADOS_CASO[v.estado]}`,
            porcentaje: finalizado ? 100 : null,
            fecha: ahora,
          });
        }
      }
      this.ref.close(true);
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudo guardar: ${e?.message ?? e}`);
    } finally {
      this.guardando.set(false);
    }
  }
}
