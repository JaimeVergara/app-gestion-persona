import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatIconModule } from '@angular/material/icon';
import { ESTADOS_CASO, ESTADOS_FINALES, TIPOS_CASO } from '../../models';
import { CasoConInspector, CasosService } from '../casos/casos.service';

interface Barra { etiqueta: string; valor: number; }

/** Fecha local (YYYY-MM-DD), opcionalmente desplazada en días. */
const hoyISO = (masDias = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + masDias);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

/** Cuenta elementos por clave y devuelve barras ordenadas de mayor a menor. */
const contar = (items: string[]): Barra[] => {
  const mapa = new Map<string, number>();
  for (const i of items) mapa.set(i, (mapa.get(i) ?? 0) + 1);
  return [...mapa].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor);
};

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, MatCardModule, MatProgressBarModule, MatIconModule],
  template: `
    <h1>Dashboard</h1>
    @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
    @if (error()) { <p class="error">{{ error() }}</p> }

    @if (!cargando() && !error()) {
      <div class="indicadores">
        <a class="indicador azul" routerLink="/casos">
          <mat-icon>folder_open</mat-icon>
          <span class="numero">{{ activos().length }}</span>
          <span class="texto">Casos activos</span>
        </a>
        <div class="indicador rojo" [class.alerta]="vencidos().length">
          <mat-icon>event_busy</mat-icon>
          <span class="numero">{{ vencidos().length }}</span>
          <span class="texto">Vencidos</span>
        </div>
        <div class="indicador naranjo" [class.alerta]="urgentes()">
          <mat-icon>priority_high</mat-icon>
          <span class="numero">{{ urgentes() }}</span>
          <span class="texto">Urgentes o alta prioridad</span>
        </div>
        <div class="indicador verde">
          <mat-icon>task_alt</mat-icon>
          <span class="numero">{{ cerradosMes() }}</span>
          <span class="texto">Resueltos este mes</span>
        </div>
      </div>

      <div class="grilla">
        <mat-card>
          <mat-card-header><mat-card-title>Casos por estado</mat-card-title></mat-card-header>
          <mat-card-content>
            @for (b of porEstado(); track b.etiqueta) {
              <div class="barra"><span>{{ b.etiqueta }}</span>
                <div class="pista"><div class="relleno" [style.width.%]="pct(b.valor, porEstado())"></div></div>
                <strong>{{ b.valor }}</strong></div>
            } @empty { <p>Sin casos.</p> }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-header><mat-card-title>Activos por tipo</mat-card-title></mat-card-header>
          <mat-card-content>
            @for (b of porTipo(); track b.etiqueta) {
              <div class="barra"><span>{{ b.etiqueta }}</span>
                <div class="pista"><div class="relleno" [style.width.%]="pct(b.valor, porTipo())"></div></div>
                <strong>{{ b.valor }}</strong></div>
            } @empty { <p>Sin casos activos.</p> }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-header><mat-card-title>Carga por inspector (activos)</mat-card-title></mat-card-header>
          <mat-card-content>
            @for (b of porInspector(); track b.etiqueta) {
              <div class="barra"><span>{{ b.etiqueta }}</span>
                <div class="pista"><div class="relleno" [style.width.%]="pct(b.valor, porInspector())"></div></div>
                <strong>{{ b.valor }}</strong></div>
            } @empty { <p>Sin casos activos.</p> }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-header><mat-card-title>Vencidos y próximos a vencer</mat-card-title></mat-card-header>
          <mat-card-content>
            @for (c of porVencer(); track c.id) {
              <a class="caso" [routerLink]="['/casos', c.id]">
                <span [class.vencido]="c.fecha_limite! < hoy">{{ c.fecha_limite | date: 'dd-MM' }}</span>
                #{{ c.folio }} · {{ c.estudiante_nombre }} — {{ c.titulo }}
              </a>
            } @empty { <p>No hay casos con fecha límite en los próximos 7 días.</p> }
          </mat-card-content>
        </mat-card>
      </div>
    }
  `,
  styles: `
    .indicadores { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
    .indicador {
      display: flex; flex-direction: column; gap: 6px;
      padding: 20px; border-radius: var(--radio);
      background: var(--mat-sys-surface); box-shadow: var(--sombra);
      color: inherit; text-decoration: none;
    }
    .indicador mat-icon {
      width: 24px; height: 24px; padding: 8px; box-sizing: content-box;
      border-radius: 12px; margin-bottom: 6px;
    }
    .azul mat-icon { background: #e6f0ff; color: #1d4ed8; }
    .rojo mat-icon { background: #fde8e8; color: #b3261e; }
    .naranjo mat-icon { background: #fff1e0; color: #b45309; }
    .verde mat-icon { background: #e7f6ec; color: #1e7b3c; }
    .indicador .numero { font-size: 2rem; font-weight: 700; line-height: 1; letter-spacing: -0.02em; }
    .indicador .texto { font-size: 0.85rem; color: var(--mat-sys-on-surface-variant); }
    .indicador.alerta .numero { color: #b3261e; }
    .grilla { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
    .grilla mat-card-content { padding-top: 12px; }
    @media (max-width: 900px) { .indicadores { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 600px) {
      .indicadores { gap: 12px; margin-bottom: 16px; }
      .indicador { padding: 16px; }
      .indicador .numero { font-size: 1.6rem; }
      .grilla { grid-template-columns: 1fr; gap: 12px; }
      .barra { grid-template-columns: 110px 1fr 28px; }
    }
    .barra { display: grid; grid-template-columns: 140px 1fr 32px; align-items: center; gap: 8px; margin: 6px 0; }
    .barra span { font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pista { background: rgba(0, 0, 0, 0.06); border-radius: 4px; height: 10px; }
    .relleno { background: var(--mat-sys-primary, #1976d2); height: 100%; border-radius: 4px; }
    .barra strong { text-align: right; }
    .caso { display: block; padding: 6px 0; color: inherit; text-decoration: none; font-size: 0.9rem; }
    .caso span { display: inline-block; width: 48px; font-weight: 500; }
    .vencido, .error { color: #b3261e; }
  `,
})
export class Dashboard {
  private readonly casosService = inject(CasosService);

  protected readonly casos = signal<CasoConInspector[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly hoy = hoyISO();

  protected readonly activos = computed(() =>
    this.casos().filter(c => !ESTADOS_FINALES.includes(c.estado)));

  protected readonly vencidos = computed(() =>
    this.activos().filter(c => c.fecha_limite && c.fecha_limite < this.hoy));

  protected readonly urgentes = computed(() =>
    this.activos().filter(c => c.prioridad === 'urgente' || c.prioridad === 'alta').length);

  protected readonly cerradosMes = computed(() => {
    const mes = this.hoy.slice(0, 7);
    return this.casos().filter(c => c.fecha_cierre?.startsWith(mes)).length;
  });

  protected readonly porEstado = computed(() =>
    contar(this.casos().map(c => ESTADOS_CASO[c.estado])));

  protected readonly porTipo = computed(() =>
    contar(this.activos().map(c => TIPOS_CASO[c.tipo])));

  protected readonly porInspector = computed(() =>
    contar(this.activos().map(c => c.inspector?.nombre ?? 'Sin asignar')));

  /** Activos con fecha límite vencida o dentro de los próximos 7 días. */
  protected readonly porVencer = computed(() => {
    const max = hoyISO(7);
    return this.activos()
      .filter(c => c.fecha_limite && c.fecha_limite <= max)
      .sort((a, b) => a.fecha_limite!.localeCompare(b.fecha_limite!))
      .slice(0, 10);
  });

  constructor() {
    void this.cargar();
  }

  protected pct(valor: number, barras: Barra[]): number {
    const max = Math.max(...barras.map(b => b.valor), 1);
    return (valor / max) * 100;
  }

  private async cargar(): Promise<void> {
    try {
      this.casos.set(await this.casosService.listar());
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudieron cargar los datos: ${e?.message ?? e}`);
    } finally {
      this.cargando.set(false);
    }
  }
}
