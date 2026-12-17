import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatIconModule } from '@angular/material/icon';
import {
  ESTADOS_CASO, ESTADOS_FINALES, EstadoCaso, Inspector, PRIORIDADES, PrioridadCaso, TIPOS_CASO, opciones,
} from '../../models';
import { AuthService } from '../../core/auth/auth.service';
import { InspectoresService } from '../inspectores/inspectores.service';
import { CasoConAvances, CasosService } from '../casos/casos.service';

interface Barra { etiqueta: string; valor: number; clave?: string; }

type Vista = 'activos' | 'mios' | 'vencidos' | 'sin_movimiento' | 'sin_asignar';

/** Caso con datos calculados para el tablero. */
interface FilaTablero {
  caso: CasoConAvances;
  porcentaje: number;
  diasAbierto: number;
  diasParaVencer: number | null; // negativo = vencido
  ultimo: CasoConAvances['avances'][number] | null;
  diasSinMovimiento: number;
  finalizado: boolean;
}

/** Días sin movimiento a partir de los cuales un caso se marca como "estancado". */
const DIAS_ESTANCADO = 7;
const ORDEN_PRIORIDAD: Record<PrioridadCaso, number> = { urgente: 0, alta: 1, media: 2, baja: 3 };

/** Fecha local (YYYY-MM-DD), opcionalmente desplazada en días. */
const hoyISO = (masDias = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + masDias);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

/** Días enteros entre dos fechas (b - a), ignorando la hora. */
const diasEntre = (a: string | Date, b: string | Date) => {
  const fecha = (x: string | Date) => {
    const d = typeof x === 'string' && x.length === 10 ? new Date(x + 'T00:00:00') : new Date(x);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  return Math.round((fecha(b) - fecha(a)) / 86_400_000);
};

/** Cuenta elementos por clave y devuelve barras ordenadas de mayor a menor. */
const contar = (items: string[]): Barra[] => {
  const mapa = new Map<string, number>();
  for (const i of items) mapa.set(i, (mapa.get(i) ?? 0) + 1);
  return [...mapa].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor);
};

const iniciales = (nombre?: string | null) =>
  (nombre ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '—';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, MatCardModule, MatProgressBarModule, MatIconModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly casosService = inject(CasosService);
  private readonly inspectoresService = inject(InspectoresService);
  private readonly auth = inject(AuthService);

  protected readonly casos = signal<CasoConAvances[]>([]);
  private readonly inspectores = signal<Inspector[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly vista = signal<Vista>('activos');
  protected readonly texto = signal('');
  /** '' = todos los activos; o un estado específico (incluye resuelto/cerrado). */
  protected readonly estado = signal<EstadoCaso | ''>('');
  protected readonly estados = opciones(ESTADOS_CASO);
  /** '' = todos los inspectores; 'ninguno' = sin asignar; o el id de un inspector. */
  protected readonly inspector = signal('');
  protected readonly listaInspectores = computed(() =>
    [...this.inspectores()].sort((a, b) => a.nombre.localeCompare(b.nombre)));

  protected readonly textoEstado: Record<string, string> = ESTADOS_CASO;
  protected readonly textoPrioridad: Record<string, string> = PRIORIDADES;
  protected readonly diasEstancado = DIAS_ESTANCADO;
  protected readonly iniciales = iniciales;

  private readonly miId = computed(() => {
    const email = this.auth.usuario()?.email?.toLowerCase();
    return this.inspectores().find(i => i.email === email)?.id ?? null;
  });

  /** Todos los casos con sus datos calculados. */
  private readonly todas = computed<FilaTablero[]>(() => {
    const hoy = hoyISO();
    return this.casos().map(c => {
      const ultimo = c.avances[0] ?? null;
      const finalizado = ESTADOS_FINALES.includes(c.estado);
      return {
        caso: c,
        finalizado,
        porcentaje: finalizado ? 100 : (c.avances.find(a => a.porcentaje !== null)?.porcentaje ?? 0),
        // Un caso finalizado ya no "vence" ni se "estanca".
        diasAbierto: diasEntre(c.created_at, finalizado && c.fecha_cierre ? c.fecha_cierre : hoy),
        diasParaVencer: !finalizado && c.fecha_limite ? diasEntre(hoy, c.fecha_limite) : null,
        ultimo,
        diasSinMovimiento: finalizado ? 0 : diasEntre(ultimo?.fecha ?? c.created_at, hoy),
      };
    });
  });

  /** Casos activos (para indicadores y contadores). */
  private readonly filas = computed(() => this.todas().filter(x => !x.finalizado));

  /** Base del tablero según el selector de estado. */
  private readonly base = computed(() => {
    const e = this.estado();
    const i = this.inspector();
    const filas = e ? this.todas().filter(x => x.caso.estado === e) : this.filas();
    if (!i) return filas;
    return filas.filter(x => i === 'ninguno' ? !x.caso.inspector_id : x.caso.inspector_id === i);
  });

  private contarVistas(f: FilaTablero[]): Record<Vista, number> {
    return {
      activos: f.length,
      mios: f.filter(x => x.caso.inspector_id === this.miId()).length,
      vencidos: f.filter(x => x.diasParaVencer !== null && x.diasParaVencer < 0).length,
      sin_movimiento: f.filter(x => x.diasSinMovimiento >= DIAS_ESTANCADO).length,
      sin_asignar: f.filter(x => !x.caso.inspector_id).length,
    };
  }

  /** Indicadores de arriba: siempre sobre los casos activos. */
  protected readonly kpi = computed(() => this.contarVistas(this.filas()));
  /** Contadores de los filtros rápidos: sobre el estado elegido. */
  protected readonly conteo = computed(() => this.contarVistas(this.base()));

  protected readonly vistas: { id: Vista; texto: string }[] = [
    { id: 'activos', texto: 'Todos' },
    { id: 'mios', texto: 'Mis casos' },
    { id: 'vencidos', texto: 'Vencidos' },
    { id: 'sin_movimiento', texto: `Sin movimiento (+${DIAS_ESTANCADO} días)` },
    { id: 'sin_asignar', texto: 'Sin asignar' },
  ];

  /** Filas del tablero según la vista y la búsqueda, ordenadas por urgencia. */
  protected readonly tablero = computed(() => {
    const v = this.vista();
    const t = this.texto().trim().toLowerCase();
    return this.base()
      .filter(x =>
        v === 'activos' ||
        (v === 'mios' && x.caso.inspector_id === this.miId()) ||
        (v === 'vencidos' && x.diasParaVencer !== null && x.diasParaVencer < 0) ||
        (v === 'sin_movimiento' && x.diasSinMovimiento >= DIAS_ESTANCADO) ||
        (v === 'sin_asignar' && !x.caso.inspector_id))
      .filter(x => !t ||
        x.caso.estudiante_nombre.toLowerCase().includes(t) ||
        x.caso.titulo.toLowerCase().includes(t) ||
        (x.caso.inspector?.nombre ?? '').toLowerCase().includes(t) ||
        String(x.caso.folio) === t)
      .sort((a, b) =>
        Number(b.diasParaVencer !== null && b.diasParaVencer < 0) -
          Number(a.diasParaVencer !== null && a.diasParaVencer < 0) ||
        ORDEN_PRIORIDAD[a.caso.prioridad] - ORDEN_PRIORIDAD[b.caso.prioridad] ||
        (a.diasParaVencer ?? 9999) - (b.diasParaVencer ?? 9999));
  });

  protected readonly cerradosMes = computed(() => {
    const mes = hoyISO().slice(0, 7);
    return this.casos().filter(c => c.fecha_cierre?.startsWith(mes)).length;
  });

  protected readonly avancePromedio = computed(() => {
    const f = this.filas();
    return f.length ? Math.round(f.reduce((s, x) => s + x.porcentaje, 0) / f.length) : 0;
  });

  /** Barras por estado, en el orden del flujo; cada barra filtra el tablero. */
  protected readonly porEstado = computed<Barra[]>(() =>
    (Object.keys(ESTADOS_CASO) as EstadoCaso[])
      .map(clave => ({
        clave,
        etiqueta: ESTADOS_CASO[clave],
        valor: this.casos().filter(c => c.estado === clave).length,
      }))
      .filter(b => b.valor > 0));
  protected readonly porTipo = computed(() => contar(this.filas().map(x => TIPOS_CASO[x.caso.tipo])));
  protected readonly porInspector = computed(() =>
    contar(this.filas().map(x => x.caso.inspector?.nombre ?? 'Sin asignar')));

  constructor() {
    void this.cargar();
  }

  protected pct(valor: number, barras: Barra[]): number {
    const max = Math.max(...barras.map(b => b.valor), 1);
    return (valor / max) * 100;
  }

  /** Muestra en el tablero los casos de un estado (desde el selector o el gráfico). */
  protected verEstado(estado: string, panel?: HTMLElement): void {
    this.estado.set(estado as EstadoCaso | '');
    this.vista.set('activos');
    panel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Desde los indicadores: vuelve a los activos y aplica el filtro rápido. */
  protected verVista(v: Vista): void {
    this.estado.set('');
    this.vista.set(v);
  }

  /** Texto corto para la fecha límite: "vence hoy", "en 3 días", "vencido hace 2 días". */
  protected textoVence(f: FilaTablero): string {
    if (f.finalizado) {
      return f.caso.fecha_cierre
        ? `Cerrado el ${new Date(f.caso.fecha_cierre).toLocaleDateString('es-CL')}`
        : 'Finalizado';
    }
    const dias = f.diasParaVencer;
    if (dias === null) return 'Sin fecha límite';
    if (dias === 0) return 'Vence hoy';
    if (dias > 0) return `En ${dias} día${dias === 1 ? '' : 's'}`;
    return `Vencido hace ${-dias} día${dias === -1 ? '' : 's'}`;
  }

  protected textoHace(dias: number): string {
    return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
  }

  private async cargar(): Promise<void> {
    try {
      const [casos, inspectores] = await Promise.all([
        this.casosService.listarConAvances(),
        this.inspectoresService.listar(),
      ]);
      this.casos.set(casos);
      this.inspectores.set(inspectores);
    } catch (e: any) {
      console.error(e);
      this.error.set(`No se pudieron cargar los datos: ${e?.message ?? e}`);
    } finally {
      this.cargando.set(false);
    }
  }
}
