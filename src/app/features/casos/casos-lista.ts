import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';
import {
  ESTADOS_CASO, ESTADOS_FINALES, Inspector, PRIORIDADES, TIPOS_CASO, opciones,
} from '../../models';
import { InspectoresService } from '../inspectores/inspectores.service';
import { AuthService } from '../../core/auth/auth.service';
import { CasoConInspector, CasosService } from './casos.service';
import { CasoForm, CasoFormData } from './caso-form';

@Component({
  selector: 'app-casos-lista',
  imports: [
    DatePipe, RouterLink, MatTableModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatProgressBarModule,
  ],
  template: `
    <div class="encabezado-pagina">
      <h1>Casos</h1>
      @if (esAdmin()) {
        <button mat-flat-button (click)="abrir()"><mat-icon>add</mat-icon> Nuevo caso</button>
      }
    </div>

    <div class="filtros compacto">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Buscar estudiante o título</mat-label>
        <input matInput (input)="texto.set($any($event.target).value)" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Estado</mat-label>
        <mat-select [value]="estado()" (selectionChange)="estado.set($event.value)">
          <mat-option value="activos">Activos</mat-option>
          <mat-option value="">Todos</mat-option>
          @for (o of estados; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Tipo</mat-label>
        <mat-select [value]="tipo()" (selectionChange)="tipo.set($event.value)">
          <mat-option value="">Todos</mat-option>
          @for (o of tipos; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Inspector</mat-label>
        <mat-select [value]="inspector()" (selectionChange)="inspector.set($event.value)">
          <mat-option value="">Todos</mat-option>
          <mat-option value="sin">Sin asignar</mat-option>
          @for (i of inspectores(); track i.id) { <mat-option [value]="i.id">{{ i.nombre }}</mat-option> }
        </mat-select>
      </mat-form-field>
    </div>

    @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
    @if (error()) { <p class="error">{{ error() }}</p> }

    @if (!cargando() && filtrados().length === 0) {
      <p>No hay casos que mostrar.</p>
    } @else {
      <div class="tabla">
        <table mat-table [dataSource]="filtrados()">
          <ng-container matColumnDef="folio">
            <th mat-header-cell *matHeaderCellDef>#</th>
            <td mat-cell *matCellDef="let c">{{ c.folio }}</td>
          </ng-container>
          <ng-container matColumnDef="estudiante">
            <th mat-header-cell *matHeaderCellDef>Estudiante</th>
            <td mat-cell *matCellDef="let c">{{ c.estudiante_nombre }} <small>({{ c.curso }})</small></td>
          </ng-container>
          <ng-container matColumnDef="titulo">
            <th mat-header-cell *matHeaderCellDef>Título</th>
            <td mat-cell *matCellDef="let c">{{ c.titulo }}</td>
          </ng-container>
          <ng-container matColumnDef="tipo">
            <th mat-header-cell *matHeaderCellDef>Tipo</th>
            <td mat-cell *matCellDef="let c">{{ textoTipo[c.tipo] }}</td>
          </ng-container>
          <ng-container matColumnDef="prioridad">
            <th mat-header-cell *matHeaderCellDef>Prioridad</th>
            <td mat-cell *matCellDef="let c">
              <span class="pill" [class]="'p-' + c.prioridad">{{ textoPrioridad[c.prioridad] }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="estado">
            <th mat-header-cell *matHeaderCellDef>Estado</th>
            <td mat-cell *matCellDef="let c">
              <span class="pill" [class]="'e-' + c.estado">{{ textoEstado[c.estado] }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="inspector">
            <th mat-header-cell *matHeaderCellDef>Inspector</th>
            <td mat-cell *matCellDef="let c">{{ c.inspector?.nombre ?? 'Sin asignar' }}</td>
          </ng-container>
          <ng-container matColumnDef="fecha_limite">
            <th mat-header-cell *matHeaderCellDef>Fecha límite</th>
            <td mat-cell *matCellDef="let c" [class.vencido]="vencido(c)">
              {{ c.fecha_limite ? (c.fecha_limite | date: 'dd-MM-yyyy') : '—' }}
            </td>
          </ng-container>
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let c">
              <button mat-icon-button (click)="abrir(c); $event.stopPropagation()" aria-label="Editar">
                <mat-icon>{{ c.estado === 'cerrado' ? 'visibility' : 'edit' }}</mat-icon>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columnas()"></tr>
          <tr mat-row *matRowDef="let fila; columns: columnas()" class="fila" [routerLink]="['/casos', fila.id]"></tr>
        </table>
      </div>

      <!-- En celular: tarjetas en vez de tabla -->
      <div class="tarjetas">
        @for (c of filtrados(); track c.id) {
          <a class="tarjeta-caso" [routerLink]="['/casos', c.id]">
            <div class="fila-sup">
              <span class="folio">#{{ c.folio }}</span>
              <span class="pill" [class]="'e-' + c.estado">{{ textoEstado[c.estado] }}</span>
              <span class="pill" [class]="'p-' + c.prioridad">{{ textoPrioridad[c.prioridad] }}</span>
              @if (esAdmin()) {
                <button mat-icon-button class="editar" (click)="abrir(c); $event.preventDefault(); $event.stopPropagation()"
                        aria-label="Editar"><mat-icon>{{ c.estado === 'cerrado' ? 'visibility' : 'edit' }}</mat-icon></button>
              }
            </div>
            <div class="titulo">{{ c.titulo }}</div>
            <div class="detalle">{{ c.estudiante_nombre }} · {{ c.curso }} · {{ textoTipo[c.tipo] }}</div>
            <div class="detalle">
              <mat-icon>person</mat-icon> {{ c.inspector?.nombre ?? 'Sin asignar' }}
              @if (c.fecha_limite) {
                <span [class.vencido]="vencido(c)"><mat-icon>event</mat-icon> {{ c.fecha_limite | date: 'dd-MM-yyyy' }}</span>
              }
            </div>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .filtros {
      display: grid;
      grid-template-columns: 2fr repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .fila { cursor: pointer; }
    .fila:hover { background: color-mix(in srgb, var(--mat-sys-on-surface) 3%, transparent); }
    .error, .vencido { color: light-dark(#b3261e, #fca5a5); font-weight: 500; }
    .tarjetas { display: none; }

    @media (max-width: 900px) {
      .filtros { grid-template-columns: 1fr 1fr; }
      .filtros mat-form-field:first-child { grid-column: 1 / -1; }
    }

    @media (max-width: 600px) {
      .tabla { display: none; }
      .tarjetas { display: flex; flex-direction: column; gap: 12px; }
      .tarjeta-caso {
        display: block; padding: 14px 16px;
        background: var(--mat-sys-surface); border-radius: var(--radio); box-shadow: var(--sombra);
        color: inherit; text-decoration: none;
      }
      .fila-sup { display: flex; align-items: center; gap: 6px; }
      .folio { font-weight: 700; margin-right: 2px; }
      .editar { margin-left: auto; margin-right: -8px; }
      .titulo { font-weight: 600; margin: 6px 0 4px; }
      .detalle {
        display: flex; align-items: center; flex-wrap: wrap; gap: 4px 12px;
        font-size: 0.82rem; color: var(--mat-sys-on-surface-variant); margin-top: 2px;
      }
      .detalle span { display: inline-flex; align-items: center; gap: 4px; }
      .detalle mat-icon { font-size: 16px; width: 16px; height: 16px; }
    }
  `,
})
export class CasosLista {
  private readonly casosService = inject(CasosService);
  private readonly inspectoresService = inject(InspectoresService);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);

  protected readonly casos = signal<CasoConInspector[]>([]);
  protected readonly inspectores = signal<Inspector[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  // Filtros
  protected readonly texto = signal('');
  protected readonly estado = signal('activos');
  protected readonly tipo = signal('');
  protected readonly inspector = signal('');

  protected readonly estados = opciones(ESTADOS_CASO);
  protected readonly tipos = opciones(TIPOS_CASO);
  // Record<string, string> porque en la tabla las filas llegan sin tipo.
  protected readonly textoTipo: Record<string, string> = TIPOS_CASO;
  protected readonly textoPrioridad: Record<string, string> = PRIORIDADES;
  protected readonly textoEstado: Record<string, string> = ESTADOS_CASO;
  /** Solo el admin crea y edita casos desde la lista; el inspector trabaja dentro de cada caso. */
  protected readonly esAdmin = this.auth.esAdmin;
  protected readonly columnas = computed(() => {
    const base = ['folio', 'estudiante', 'titulo', 'tipo', 'prioridad', 'estado', 'inspector', 'fecha_limite'];
    return this.esAdmin() ? [...base, 'acciones'] : base;
  });

  protected readonly filtrados = computed(() => {
    const t = this.texto().trim().toLowerCase();
    const est = this.estado();
    const tip = this.tipo();
    const insp = this.inspector();
    return this.casos().filter(c =>
      (!t || c.estudiante_nombre.toLowerCase().includes(t) || c.titulo.toLowerCase().includes(t)) &&
      (est === '' || (est === 'activos' ? !ESTADOS_FINALES.includes(c.estado) : c.estado === est)) &&
      (!tip || c.tipo === tip) &&
      (!insp || (insp === 'sin' ? !c.inspector_id : c.inspector_id === insp)),
    );
  });

  constructor() {
    void this.cargar();
  }

  protected vencido(c: CasoConInspector): boolean {
    const hoy = new Date().toISOString().slice(0, 10);
    return !!c.fecha_limite && c.fecha_limite < hoy && !ESTADOS_FINALES.includes(c.estado);
  }

  protected abrir(caso?: CasoConInspector): void {
    const data: CasoFormData = {
      caso: caso ?? null,
      inspectores: this.inspectores(),
      esAdmin: this.auth.esAdmin(),
    };
    this.dialog
      .open(CasoForm, { data, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe(guardado => guardado && this.cargar());
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const [casos, inspectores] = await Promise.all([
        this.casosService.listar(),
        this.inspectoresService.listar(),
      ]);
      this.casos.set(casos);
      this.inspectores.set(inspectores);
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudieron cargar los casos: ${e?.message ?? e}`);
    } finally {
      this.cargando.set(false);
    }
  }
}
