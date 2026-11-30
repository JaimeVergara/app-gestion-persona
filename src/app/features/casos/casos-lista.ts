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
import { InspectoresService, esAdminEn } from '../inspectores/inspectores.service';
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
    <div class="encabezado">
      <h1>Casos</h1>
      <button mat-flat-button (click)="abrir()"><mat-icon>add</mat-icon> Nuevo caso</button>
    </div>

    <div class="filtros">
      <mat-form-field>
        <mat-label>Buscar estudiante o título</mat-label>
        <input matInput (input)="texto.set($any($event.target).value)" />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Estado</mat-label>
        <mat-select [value]="estado()" (selectionChange)="estado.set($event.value)">
          <mat-option value="activos">Activos</mat-option>
          <mat-option value="">Todos</mat-option>
          @for (o of estados; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Tipo</mat-label>
        <mat-select [value]="tipo()" (selectionChange)="tipo.set($event.value)">
          <mat-option value="">Todos</mat-option>
          @for (o of tipos; track o.valor) { <mat-option [value]="o.valor">{{ o.texto }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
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
              <span class="etiqueta" [class]="'p-' + c.prioridad">{{ textoPrioridad[c.prioridad] }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="estado">
            <th mat-header-cell *matHeaderCellDef>Estado</th>
            <td mat-cell *matCellDef="let c">{{ textoEstado[c.estado] }}</td>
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
                <mat-icon>edit</mat-icon>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columnas"></tr>
          <tr mat-row *matRowDef="let fila; columns: columnas" class="fila" [routerLink]="['/casos', fila.id]"></tr>
        </table>
      </div>
    }
  `,
  styles: `
    .encabezado { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .filtros { display: flex; flex-wrap: wrap; gap: 12px; }
    .filtros mat-form-field { flex: 1 1 180px; }
    .tabla { overflow-x: auto; }
    .fila { cursor: pointer; }
    .fila:hover { background: rgba(0, 0, 0, 0.04); }
    .error, .vencido { color: #b3261e; font-weight: 500; }
    .etiqueta { padding: 2px 8px; border-radius: 12px; font-size: 0.8rem; }
    .p-baja { background: #e8f5e9; }
    .p-media { background: #e3f2fd; }
    .p-alta { background: #fff3e0; }
    .p-urgente { background: #ffebee; color: #b3261e; }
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
  protected readonly columnas = [
    'folio', 'estudiante', 'titulo', 'tipo', 'prioridad', 'estado', 'inspector', 'fecha_limite', 'acciones',
  ];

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
      esAdmin: esAdminEn(this.inspectores(), this.auth.usuario()?.email),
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
