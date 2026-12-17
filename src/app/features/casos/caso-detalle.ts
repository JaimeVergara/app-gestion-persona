import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';
import {
  ESTADOS_CASO, ESTADOS_FINALES, EstadoCaso, Inspector, PRIORIDADES, TIPOS_CASO, TipoAvance, opciones,
} from '../../models';
import { InspectoresService } from '../inspectores/inspectores.service';
import { AuthService } from '../../core/auth/auth.service';
import { CasoConInspector, CasosService } from './casos.service';
import { AvanceConAutor, AvancesService } from './avances.service';
import { CasoForm, CasoFormData } from './caso-form';

const TIPOS_AVANCE: Record<TipoAvance, { texto: string; icono: string }> = {
  nota: { texto: 'Nota', icono: 'sticky_note_2' },
  llamada: { texto: 'Llamada', icono: 'call' },
  citacion_apoderado: { texto: 'Citación de apoderado', icono: 'event' },
  entrevista: { texto: 'Entrevista', icono: 'record_voice_over' },
  reunion: { texto: 'Reunión', icono: 'groups' },
  cambio_estado: { texto: 'Cambio de estado', icono: 'sync_alt' },
  otro: { texto: 'Otro', icono: 'more_horiz' },
};

/** Fecha y hora local actual en formato de <input type="datetime-local">. */
const ahoraLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

@Component({
  selector: 'app-caso-detalle',
  imports: [
    DatePipe, RouterLink, ReactiveFormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressBarModule,
  ],
  template: `
    <a mat-button class="volver" routerLink="/casos"><mat-icon>arrow_back</mat-icon> Volver a casos</a>

    @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
    @if (error()) { <p class="error">{{ error() }}</p> }

    @if (caso(); as c) {
      <div class="encabezado-pagina">
        <div>
          <h1>#{{ c.folio }} · {{ c.titulo }}</h1>
          <div class="pills">
            <span class="pill" [class]="'e-' + c.estado">{{ textoEstado[c.estado] }}</span>
            <span class="pill" [class]="'p-' + c.prioridad">{{ textoPrioridad[c.prioridad] }}</span>
          </div>
        </div>
        @if (esAdmin() && c.estado !== 'cerrado') {
          <button mat-stroked-button (click)="editar(c)"><mat-icon>edit</mat-icon> Editar</button>
        }
      </div>

      @if (c.estado === 'cerrado') {
        <div class="aviso-cerrado">
          <mat-icon>lock</mat-icon>
          <span>
            Este caso está <strong>cerrado</strong> y no se puede modificar.
            @if (esAdmin()) { Como administrador, puedes reabrirlo cambiando el estado. }
          </span>
        </div>
      }

      <div class="columnas">
        <section class="col-bitacora">
      <h2>Bitácora</h2>
      @if (avances().length === 0) { <p>Aún no hay avances registrados.</p> }
      <ul class="linea-tiempo">
        @for (a of avances(); track a.id) {
          <li>
            <mat-icon class="icono">{{ iconoAvance(a.tipo) }}</mat-icon>
            <div class="entrada">
              <div class="meta">
                <strong>{{ textoAvance(a.tipo) }}</strong>
                · {{ a.fecha | date: 'dd-MM-yyyy HH:mm' }}
                · {{ a.autor?.nombre ?? '—' }}
                @if (a.porcentaje !== null) { · {{ a.porcentaje }}% }
              </div>
              <p>{{ a.descripcion }}</p>
            </div>
          </li>
        }
      </ul>
        </section>

        <section class="col-principal">
      <mat-card class="bloque">
        <mat-card-content>
          <div class="datos">
            <div class="ancho"><span>Estudiante</span>{{ c.estudiante_nombre }} ({{ c.curso }})</div>
            <div><span>Profesor jefe</span>{{ c.profesor_jefe || '—' }}</div>
            <div><span>Tipo</span>{{ textoTipo[c.tipo] }}</div>
            <div><span>Prioridad</span>{{ textoPrioridad[c.prioridad] }}</div>
            <div><span>Inspector</span>{{ c.inspector?.nombre ?? 'Sin asignar' }}</div>
            <div class="ancho"><span>Apoderado</span>{{ c.apoderado_nombre || '—' }} {{ c.apoderado_telefono ? '· ' + c.apoderado_telefono : '' }}</div>
            <div><span>Fecha límite</span>{{ c.fecha_limite ? (c.fecha_limite | date: 'dd-MM-yyyy') : '—' }}</div>
            <div><span>Abierto</span>{{ c.created_at | date: 'dd-MM-yyyy' }}</div>
            @if (c.fecha_cierre) { <div><span>Cerrado</span>{{ c.fecha_cierre | date: 'dd-MM-yyyy' }}</div> }
          </div>
          @if (c.descripcion) { <p class="descripcion">{{ c.descripcion }}</p> }

          <div class="estado">
            <mat-form-field subscriptSizing="dynamic">
              <mat-label>Estado</mat-label>
              <mat-select [value]="c.estado" (selectionChange)="cambiarEstado(c, $event.value)"
                          [disabled]="guardando() || (c.estado === 'cerrado' && !esAdmin())">
                @for (o of estados; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <div class="progreso">
              <span>Avance: {{ porcentaje() }}%</span>
              <mat-progress-bar mode="determinate" [value]="porcentaje()" />
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      @if (c.estado !== 'cerrado') {
      <mat-card class="bloque">
        <mat-card-header><mat-card-title>Registrar avance</mat-card-title></mat-card-header>
        <mat-card-content>
          <form [formGroup]="form" (ngSubmit)="agregarAvance(c)" class="form-avance">
            <mat-form-field>
              <mat-label>Tipo</mat-label>
              <mat-select formControlName="tipo">
                @for (o of tiposAvance; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Fecha y hora</mat-label>
              <input matInput type="datetime-local" formControlName="fecha" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>% de avance</mat-label>
              <mat-select formControlName="porcentaje">
                <mat-option [value]="null">Sin indicar</mat-option>
                @for (p of porcentajes; track p) { <mat-option [value]="p">{{ p }}%</mat-option> }
              </mat-select>
            </mat-form-field>
            <mat-form-field class="completo">
              <mat-label>¿Qué se hizo?</mat-label>
              <textarea matInput formControlName="descripcion" rows="3"></textarea>
            </mat-form-field>
            <div class="completo acciones">
              <button mat-flat-button type="submit" [disabled]="form.invalid || guardando()">Agregar avance</button>
            </div>
          </form>
        </mat-card-content>
      </mat-card>
      }
        </section>
      </div>
    }
  `,
  styles: `
    .volver { margin: 0 0 12px -12px; }
    .aviso-cerrado {
      display: flex; align-items: flex-start; gap: 10px; margin-bottom: 20px; padding: 12px 16px;
      border-radius: 14px; background: light-dark(#eef0f3, rgb(148 163 184 / 0.18)); color: light-dark(#475569, #cbd5e1); font-size: 0.9rem;
    }
    .aviso-cerrado mat-icon { flex-shrink: 0; }
    .pills { display: flex; gap: 6px; margin-top: 8px; }
    .bloque { margin-bottom: 20px; }
    .bloque mat-card-content { padding: 20px; }
    .bloque mat-card-header + mat-card-content { padding-top: 12px; }
    .datos { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
    .datos span { display: block; font-size: 0.72rem; font-weight: 600; text-transform: uppercase;
                  letter-spacing: 0.04em; color: var(--mat-sys-on-surface-variant); margin-bottom: 2px; }
    .descripcion { white-space: pre-wrap; margin: 20px 0 0; padding: 14px 16px; border-radius: 12px; background: var(--fondo-app); }
    .estado { display: flex; align-items: center; gap: 16px 24px; flex-wrap: wrap; margin-top: 20px; }
    .progreso { flex: 1 1 200px; display: grid; gap: 6px; font-size: 0.85rem; }
    .form-avance { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 12px; }
    .completo { grid-column: 1 / -1; }
    .acciones { display: flex; justify-content: flex-end; margin-top: 4px; }
    h2 { margin: 0 0 16px; }
    .columnas { display: grid; grid-template-columns: minmax(300px, 2fr) 3fr; gap: 24px; align-items: start; }
    .col-bitacora { position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow-y: auto; padding: 4px; }
    .col-principal { min-width: 0; }
    @media (max-width: 1000px) {
      .columnas { grid-template-columns: 1fr; }
      .col-bitacora { order: 2; position: static; max-height: none; overflow: visible; }
    }
    .linea-tiempo { list-style: none; padding: 0; margin: 0 0 0 18px; border-left: 2px solid color-mix(in srgb, var(--mat-sys-on-surface) 10%, transparent); }
    .linea-tiempo li { display: flex; gap: 12px; padding-bottom: 16px; margin-left: -19px; }
    .icono {
      flex: none; width: 20px; height: 20px; font-size: 20px; padding: 8px; box-sizing: content-box;
      border-radius: 50%; background: var(--mat-sys-primary-container); color: var(--mat-sys-on-primary-container);
    }
    .entrada { flex: 1; min-width: 0; padding: 12px 16px; border-radius: 14px; background: var(--mat-sys-surface); box-shadow: var(--sombra); }
    .meta { font-size: 0.8rem; color: var(--mat-sys-on-surface-variant); }
    .meta strong { color: var(--mat-sys-on-surface); }
    .linea-tiempo p { margin: 6px 0 0; white-space: pre-wrap; }

    @media (max-width: 600px) {
      h1 { font-size: 1.3rem; }
      .encabezado-pagina > button { width: 100%; }
      .bloque mat-card-content { padding: 16px; }
      .estado mat-form-field { width: 100%; }
      .datos { grid-template-columns: 1fr 1fr; gap: 12px 16px; }
      .datos .ancho { grid-column: 1 / -1; }
      .datos > div { overflow-wrap: anywhere; }
      .form-avance { grid-template-columns: 1fr; }
      .acciones button { width: 100%; }
      .entrada { padding: 10px 12px; }
    }
    .error { color: light-dark(#b3261e, #fca5a5); }
  `,
})
export class CasoDetalle {
  /** Viene de la ruta casos/:id */
  readonly id = input.required<string>();

  private readonly casosService = inject(CasosService);
  private readonly avancesService = inject(AvancesService);
  private readonly inspectoresService = inject(InspectoresService);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);

  protected readonly caso = signal<CasoConInspector | null>(null);
  protected readonly avances = signal<AvanceConAutor[]>([]);
  private readonly inspectores = signal<Inspector[]>([]);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly estados = opciones(ESTADOS_CASO);
  /** 10, 20, ..., 100 */
  protected readonly porcentajes = Array.from({ length: 10 }, (_, i) => (i + 1) * 10);
  protected readonly tiposAvance = (Object.keys(TIPOS_AVANCE) as TipoAvance[])
    .filter(t => t !== 'cambio_estado')
    .map(valor => ({ valor, texto: TIPOS_AVANCE[valor].texto }));
  protected readonly textoTipo: Record<string, string> = TIPOS_CASO;
  protected readonly textoPrioridad: Record<string, string> = PRIORIDADES;
  protected readonly textoEstado: Record<string, string> = ESTADOS_CASO;

  protected readonly esAdmin = this.auth.esAdmin;

  /** % del avance más reciente que lo indique; 100 si el caso está finalizado. */
  protected readonly porcentaje = computed(() => {
    const c = this.caso();
    if (c && ESTADOS_FINALES.includes(c.estado)) return 100;
    return this.avances().find(a => a.porcentaje !== null)?.porcentaje ?? 0;
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    tipo: ['nota' as TipoAvance, Validators.required],
    fecha: [ahoraLocal(), Validators.required],
    porcentaje: [null as number | null],
    descripcion: ['', Validators.required],
  });

  ngOnInit(): void {
    void this.cargar();
  }

  protected textoAvance(t: string) { return TIPOS_AVANCE[t as TipoAvance]?.texto ?? t; }
  protected iconoAvance(t: string) { return TIPOS_AVANCE[t as TipoAvance]?.icono ?? 'circle'; }

  protected async agregarAvance(c: CasoConInspector): Promise<void> {
    const v = this.form.getRawValue();
    await this.ejecutar(async () => {
      await this.avancesService.crear({
        caso_id: c.id,
        tipo: v.tipo,
        descripcion: v.descripcion.trim(),
        porcentaje: v.porcentaje,
        fecha: new Date(v.fecha).toISOString(),
      });
      this.form.reset({ tipo: 'nota', fecha: ahoraLocal(), porcentaje: null, descripcion: '' });
    });
  }

  /** Cambia el estado y lo deja anotado en la bitácora. */
  protected async cambiarEstado(c: CasoConInspector, estado: EstadoCaso): Promise<void> {
    if (estado === c.estado) return;
    await this.ejecutar(async () => {
      await this.casosService.cambiarEstado(c.id, estado);
      await this.avancesService.crear({
        caso_id: c.id,
        tipo: 'cambio_estado',
        descripcion: `${ESTADOS_CASO[c.estado]} → ${ESTADOS_CASO[estado]}`,
        porcentaje: ESTADOS_FINALES.includes(estado) ? 100 : null,
        fecha: new Date().toISOString(),
      });
    });
  }

  protected editar(c: CasoConInspector): void {
    const data: CasoFormData = {
      caso: c,
      inspectores: this.inspectores(),
      esAdmin: this.auth.esAdmin(),
    };
    this.dialog
      .open(CasoForm, { data, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe(guardado => guardado && this.cargar());
  }

  /** Ejecuta una acción de guardado, muestra errores y recarga la ficha. */
  private async ejecutar(accion: () => Promise<void>): Promise<void> {
    this.guardando.set(true);
    this.error.set(null);
    try {
      await accion();
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudo guardar: ${e?.message ?? e}`);
    } finally {
      this.guardando.set(false);
    }
    await this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      const [caso, avances, inspectores] = await Promise.all([
        this.casosService.obtener(this.id()),
        this.avancesService.listar(this.id()),
        this.inspectoresService.listar(),
      ]);
      if (!caso) this.error.set('El caso no existe o no tienes acceso a él.');
      this.caso.set(caso);
      this.avances.set(avances);
      this.inspectores.set(inspectores);
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudo cargar el caso: ${e?.message ?? e}`);
    } finally {
      this.cargando.set(false);
    }
  }
}
