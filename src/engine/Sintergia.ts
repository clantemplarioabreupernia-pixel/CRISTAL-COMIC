// src/engine/Sintergia.ts
// ─────────────────────────────────────────────────────────────────────────────
// Sintergia — el motor de dos secuencias en paralelo.
//
// Secuencia A: SIMULACIÓN. TejidoVivo avanza con dt fijo. No sabe que existe
//              un video. Solo respira y se transforma.
// Secuencia B: CAPTURA. Toma estados del tejido cuando la simulación alcanza
//              un punto de sincronización (frame boundary), y los compone con
//              las ilustraciones del cuento.
//
// Las dos secuencias NO se sincronizan por wall-clock. Se sincronizan por
// ESTADO: la captura espera a que la simulación llegue al frame N; el render
// lee el estado N y lo dibuja. Si la simulación se atrasa, la captura espera.
// Si la simulación se adelanta, no importa: la captura pide el estado que le
// toca. Eso es Sintergia.
//
// Claves mentales conservadas:
//   - Sintergia                     → dos secuencias por estado
//   - Acoplamiento beat → física    → cambiarBeat en el tejido, no en el canvas
//   - Acoplamiento física → óptica  → color del tejido leído por el compositor
//   - Axioma 10.000 triángulos      → decimación selectiva en clímax
//   - Protocolo Quantum Vanish      → purga de buffers intermedios
//   - Sello de Resonancia           → fingerprint por frame
// ─────────────────────────────────────────────────────────────────────────────

import { TejidoVivo, beatsDesdeRecipe, TEJIDO, type BeatSintergia, type VistaTejido } from "./TejidoVivo";
import { hashString } from "./deterministic";

// ── Tipos públicos ──────────────────────────────────────────────────────────
export interface IlustracionCapa {
  /** índice de capa (0..capas-1) */
  capa: number;
  /** bitmap de la ilustración (ya cargado) */
  bitmap: ImageBitmap | HTMLCanvasElement;
  /** opacidad de mezcla con el tejido (0..1) */
  opacidad: number;
  /** transformación Ken Burns */
  kenBurns: {
    zoomInicial: number;
    zoomFinal: number;
    panInicial: [number, number];
    panFinal: [number, number];
  };
}

export interface ConfigSintergia {
  /** fingerprint del recipe — semilla maestra del tejido */
  recipeFingerprint?: string;
  /** recipe completo opcional */
  recipe?: any;
  /** beats del cuento (duración + estado narrativo) */
  beats?: Array<{ duracion: number; estado?: "reposo" | "transición" | "clímax" }>;
  /** fps del video de salida */
  fps: number;
  /** resolución del video */
  width: number;
  height: number;
  /** duración total en segundos (derivada de los beats si se omite) */
  duracionTotal?: number;
  /** ilustraciones del libro, por capa */
  ilustraciones?: IlustracionCapa[];
  /** número de capas del Teatro Dimensional (default 6) */
  capas?: number;
  /** células por capa (default 500) */
  celulasPorCapa?: number;
}

export interface FrameCapturado {
  /** índice global del frame */
  idx: number;
  numero: number;
  /** tiempo del frame en segundos */
  t: number;
  /** beat activo en este frame */
  beat: number;
  /** cells activas (gating de Weber) */
  activas: number;
  /** fingerprint del estado del tejido en este frame (Sello de Resonancia) */
  sello: number;
  fingerprint: string;
  /** canvas con el frame compuesto (tejido + ilustraciones) */
  canvas: HTMLCanvasElement;
}

export type OnFrame = (frame: FrameCapturado) => void | Promise<void>;

// ── Constantes de Sintergia ─────────────────────────────────────────────────
export const SINTERGIA = {
  /** presupuesto de células activas por capa en clímax (Axioma 10.000) */
  PRESUPUESTO_CLIMAX_POR_CAPA: 400,
  /** presupuesto en reposo */
  PRESUPUESTO_REPOSO_POR_CAPA: 500,
  /** cada cuántos frames se purga el buffer intermedio (Quantum Vanish) */
  VANISH_CADA: 600,
  /** radio de dibujo base en píxeles por unidad de tejido */
  RADIO_PX_BASE: 4.0,
} as const;

// ── Helper para instanciar canvas de forma compatible (Browser y CLI Node) ────
function crearCanvasPlataforma(w: number, h: number): HTMLCanvasElement {
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement;
  }
  try {
    const req = eval("require");
    return req("@napi-rs/canvas").createCanvas(w, h);
  } catch {
    return {
      width: w,
      height: h,
      getContext: () => ({
        fillStyle: "",
        fillRect: () => {},
        beginPath: () => {},
        arc: () => {},
        fill: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: () => ({ addColorStop: () => {} }),
        save: () => {},
        restore: () => {},
        translate: () => {},
        scale: () => {},
        drawImage: () => {},
      }),
    } as unknown as HTMLCanvasElement;
  }
}

// ── Clase principal ─────────────────────────────────────────────────────────
export class Sintergia {
  private tejido: TejidoVivo;
  private config: Required<Omit<ConfigSintergia, "duracionTotal">> & { duracionTotal: number };
  private beats: BeatSintergia[];
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Secuencia A: simulación
  private frameSim: number = 0;
  private tSim: number = 0;

  // Secuencia B: captura
  private frameCap: number = 0;

  // Estado de control
  private pausado: boolean = false;
  private detenido: boolean = false;
  private beatActual: number = 0;
  private beatFrameInicio: number = 0;

  constructor(config: ConfigSintergia) {
    const fps = config.fps || 60;
    const capas = config.capas ?? TEJIDO.CAPAS;
    const celulasPorCapa = config.celulasPorCapa ?? TEJIDO.CELULAS_POR_CAPA;

    const recipe = config.recipe;
    const rawFp = config.recipeFingerprint ?? recipe?.unity?.fingerprint ?? recipe?.id ?? "0xDEADBEEF";

    let beatsInput = config.beats;
    let duracionTotal = config.duracionTotal;
    if (!beatsInput && recipe) {
      const durSec = (recipe.vibration?.durationMs ?? 300000) / 1000;
      duracionTotal = duracionTotal ?? durSec;
      const rBeats = recipe.vibration?.beats ?? [];
      beatsInput = rBeats.map((b: any, i: number) => {
        const nextT = i < rBeats.length - 1 ? rBeats[i + 1].t : durSec;
        return {
          duracion: Math.max(0.1, nextT - b.t),
          estado: b.tension >= 0.8 ? "clímax" : b.tension >= 0.4 ? "transición" : "reposo",
        };
      });
    }
    if (!beatsInput || beatsInput.length === 0) {
      beatsInput = [{ duracion: duracionTotal ?? 40, estado: "reposo" }];
    }

    // Construir beats de Sintergia desde el recipe
    this.beats = beatsDesdeRecipe(rawFp, beatsInput);

    duracionTotal =
      duracionTotal ??
      this.beats.reduce((acc, b) => acc + b.duracion, 0);

    this.config = {
      recipeFingerprint: rawFp,
      recipe: config.recipe,
      beats: beatsInput,
      fps,
      width: config.width || 1280,
      height: config.height || 720,
      duracionTotal,
      ilustraciones: config.ilustraciones ?? [],
      capas,
      celulasPorCapa,
    };

    // Tejido
    this.tejido = new TejidoVivo({
      seedMaestra: this.beats[0]?.seed ?? 0xDEADBEEF,
      beats: this.beats,
      capas,
      celulasPorCapa,
    });

    // Canvas de composición
    this.canvas = crearCanvasPlataforma(this.config.width, this.config.height);
    const ctx = this.canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Sintergia: no se pudo obtener Context2D");
    this.ctx = ctx as CanvasRenderingContext2D;
  }

  // ── API pública ───────────────────────────────────────────────────────────

  /** frames totales que va a producir la captura */
  get totalFrames(): number {
    return Math.ceil(this.config.duracionTotal * this.config.fps);
  }

  /** pausa / reanuda */
  pausar(p: boolean): void {
    this.pausado = p;
  }

  /** detiene la simulación */
  detener(): void {
    this.detenido = true;
  }

  /** ejecuta el pipeline completo y llama onFrame por cada frame capturado */
  async ejecutar(onFrame: OnFrame): Promise<void> {
    const totalFrames = this.totalFrames;
    const dtFijo = 1 / this.config.fps;

    // Bucle principal: dos secuencias entrelazadas por estado.
    while (this.frameCap < totalFrames && !this.detenido) {
      if (this.pausado) {
        await new Promise((r) => setTimeout(r, 50));
        continue;
      }

      // ── Secuencia A: simulación ──
      // Avanzar el tejido hasta el frame que la captura está pidiendo.
      // Si la simulación está adelantada, no hace nada.
      while (this.frameSim <= this.frameCap) {
        this.pasoSimulacion(dtFijo);
      }

      // ── Secuencia B: captura ──
      // Pedir el estado del frame actual y componer.
      const frame = this.capturarFrame();
      await onFrame(frame);

      this.frameCap++;

      // Protocolo Quantum Vanish: purga periódica de buffers
      if (this.frameCap % SINTERGIA.VANISH_CADA === 0) {
        this.purgar();
      }
    }
  }

  // ── Secuencia A: un paso de simulación ────────────────────────────────────
  private pasoSimulacion(dt: number): void {
    // Acoplamiento beat → física: si entramos a un nuevo beat, avisarle al tejido.
    const beatIdx = this.beatEnTiempo(this.tSim);
    if (beatIdx !== this.beatActual) {
      this.beatActual = beatIdx;
      this.beatFrameInicio = this.frameSim;
      this.tejido.cambiarBeat(beatIdx);
    }

    this.tejido.paso(dt);
    this.frameSim++;
    this.tSim += dt;
  }

  // ── Secuencia B: captura del frame ───────────────────────────────────────
  private capturarFrame(): FrameCapturado {
    const vista = this.tejido.getVista();
    const t = this.frameCap / this.config.fps;
    const beat = this.beatEnTiempo(t);
    const activas = vista.activas;
    const sello = this.tejido.fingerprintEstado();

    // Componer el frame: tejido + ilustraciones
    this.componerTejido(vista, t, beat);
    this.componerIlustraciones(t, beat);

    return {
      idx: this.frameCap,
      numero: this.frameCap,
      t,
      beat,
      activas,
      sello,
      fingerprint: (sello >>> 0).toString(16).padStart(8, "0"),
      canvas: this.canvas,
    };
  }

  // ── Composición: tejido (física → óptica) ────────────────────────────────
  private componerTejido(vista: VistaTejido, t: number, beatIdx: number): void {
    const { ctx, config } = this;
    const W = config.width;
    const H = config.height;
    const { atributos, respiracion, color, capa, offsets, umbralWeber } = vista;

    // Fondo: degradado del beat (color del cuento, no negro plano)
    const beat = this.beats[beatIdx];
    const [br, bg, bb] = beat?.color ?? [0.1, 0.1, 0.15];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${(br * 60) | 0}, ${(bg * 60) | 0}, ${(bb * 90) | 0})`);
    grad.addColorStop(1, `rgb(${(br * 20) | 0}, ${(bg * 20) | 0}, ${(bb * 40) | 0})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Presupuesto de células activas por capa (Axioma 10.000 triángulos)
    const estadoBeat = beat?.estado ?? "reposo";
    const presupuestoPorCapa =
      estadoBeat === "clímax"
        ? SINTERGIA.PRESUPUESTO_CLIMAX_POR_CAPA
        : SINTERGIA.PRESUPUESTO_REPOSO_POR_CAPA;

    // Contar activas por capa para saber cuántas dibujar
    const activasPorCapa = new Uint32Array(vista.capas);
    const totalCapa = new Uint32Array(vista.capas);
    for (let i = 0; i < vista.total; i++) {
      const c = capa[i];
      totalCapa[c]++;
      if (respiracion[i] > umbralWeber) activasPorCapa[c]++;
    }

    // Dibujar capas de atrás hacia adelante (profundidad del Teatro Dimensional)
    // Capa 0 = fondo, capa N-1 = frente.
    for (let c = 0; c < vista.capas; c++) {
      const cuota = Math.min(presupuestoPorCapa, activasPorCapa[c]);
      if (cuota === 0) continue;

      // Factor de profundidad: capas lejanas más chicas y más oscuras
      const profFactor = 0.5 + 0.5 * (c / Math.max(1, vista.capas - 1));
      const radioPx = SINTERGIA.RADIO_PX_BASE * profFactor;
      const inicio = c * vista.celulasPorCapa;
      const fin = inicio + vista.celulasPorCapa;

      // Recorrer células de esta capa, saltando las que no pasan Weber,
      // hasta llenar la cuota (decimación selectiva)
      let dibujadas = 0;
      // Paso de muestreo para no dibujar todas si hay más que la cuota
      const paso = Math.max(1, Math.floor(totalCapa[c] / cuota));

      for (let i = inicio; i < fin && dibujadas < cuota; i += paso) {
        if (respiracion[i] <= umbralWeber) continue;
        const bi = i * vista.stride;
        const x = atributos[bi + offsets.S_X];
        const y = atributos[bi + offsets.S_Y];
        const z = atributos[bi + offsets.S_Z];
        const r = atributos[bi + offsets.S_R];

        // Proyección: [-1, 1] → [0, W] con perspectiva por z
        const persp = 1 / (1 + z * 0.5 + 0.5);
        const px = (x * 0.5 + 0.5) * W * persp + W * (1 - persp) * 0.5;
        const py = (y * 0.5 + 0.5) * H * persp + H * (1 - persp) * 0.5;

        // Respiración modula el radio (Weber aplicado al tamaño)
        const resp = respiracion[i];
        const radioFinal = radioPx * (0.6 + 0.8 * resp) * (r / TEJIDO.RADIO_BASE) * persp;

        // Color del tejido con modulación por capa (óptica del Teatro)
        const cr = Math.min(1, color[i * 3 + 0] * profFactor);
        const cg = Math.min(1, color[i * 3 + 1] * profFactor);
        const cb = Math.min(1, color[i * 3 + 2] * profFactor);

        ctx.fillStyle = `rgba(${(cr * 255) | 0}, ${(cg * 255) | 0}, ${(cb * 255) | 0}, ${0.6 + 0.4 * resp})`;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.5, radioFinal), 0, Math.PI * 2);
        ctx.fill();

        dibujadas++;
      }
    }
  }

  // ── Composición: ilustraciones del libro (capas Ken Burns) ───────────────
  private componerIlustraciones(t: number, beatIdx: number): void {
    const { ctx, config } = this;
    const W = config.width;
    const H = config.height;

    // Duración acumulada del beat actual para el progreso del Ken Burns
    let beatInicio = 0;
    for (let i = 0; i < beatIdx; i++) beatInicio += this.beats[i].duracion;
    const beatDur = this.beats[beatIdx]?.duracion ?? 1;
    const progresoBeat = Math.min(1, Math.max(0, (t - beatInicio) / beatDur));

    // Ordenar ilustraciones por capa (fondo primero)
    const ilus = [...config.ilustraciones].sort((a, b) => a.capa - b.capa);

    for (const il of ilus) {
      const opacidadBeat = this.opacidadIlustracionEnBeat(il, beatIdx, progresoBeat);
      if (opacidadBeat <= 0.01) continue;

      // Ken Burns: zoom y pan interpolados por progreso del beat
      const zoom = il.kenBurns.zoomInicial +
        (il.kenBurns.zoomFinal - il.kenBurns.zoomInicial) * progresoBeat;
      const panX = il.kenBurns.panInicial[0] +
        (il.kenBurns.panFinal[0] - il.kenBurns.panInicial[0]) * progresoBeat;
      const panY = il.kenBurns.panInicial[1] +
        (il.kenBurns.panFinal[1] - il.kenBurns.panInicial[1]) * progresoBeat;

      // Dibujar con mezcla
      ctx.save();
      ctx.globalAlpha = il.opacidad * opacidadBeat;
      ctx.translate(W / 2 + panX * W, H / 2 + panY * H);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2);
      try {
        // drawImage acepta ImageBitmap y HTMLCanvasElement
        ctx.drawImage(il.bitmap as CanvasImageSource, 0, 0, W, H);
      } catch {
        // si el bitmap no está listo, saltar
      }
      ctx.restore();
    }
  }

  // ── Opacidad de una ilustración según beat y progreso ───────────────────
  // Cada ilustración se muestra en ciertos beats. Fade in/out suave.
  private opacidadIlustracionEnBeat(
    il: IlustracionCapa,
    beatIdx: number,
    progreso: number
  ): number {
    // Convención: cada ilustración declara en qué capa vive. Se muestra
    // durante 2 beats centrados en su capa (capa → beat idx = capa).
    // Fade in al inicio del beat, fade out al final.
    const beatCentro = Math.min(this.beats.length - 1, il.capa);
    if (Math.abs(beatIdx - beatCentro) > 1) return 0;

    // Fade in en primeros 20%, fade out en últimos 20%
    const fadeIn = Math.min(1, progreso / 0.2);
    const fadeOut = Math.min(1, (1 - progreso) / 0.2);
    return Math.min(fadeIn, fadeOut);
  }

  // ── Utilidad: beat activo en un tiempo dado ──────────────────────────────
  private beatEnTiempo(t: number): number {
    let acum = 0;
    for (let i = 0; i < this.beats.length; i++) {
      acum += this.beats[i].duracion;
      if (t < acum) return i;
    }
    return this.beats.length - 1;
  }

  // ── Protocolo Quantum Vanish: purga de buffers intermedios ───────────────
  private purgar(): void {
    // En esta versión no hay buffers intermedios persistentes: el canvas se
    // reusa cada frame y el tejido es SoA fijo. La purga real ocurre en el
    // renderer al soltar ImageBitmaps. Acá solo liberamos el gradiente.
    // Si en el futuro agregamos buffers de post-proceso, se purgan acá.
    this.ctx.globalAlpha = 1.0;
  }

  // ── Sello de Resonancia del run completo ─────────────────────────────────
  // Hash estable de todos los sellos por frame. Va al manifest del .cristal.
  selloResonancia(): number {
    // Se calcula incrementalmente en el renderer mientras corre.
    // Acá devolvemos el sello del último estado del tejido.
    return this.tejido.fingerprintEstado();
  }

  async *generarFrames(): AsyncGenerator<FrameCapturado, void, unknown> {
    const totalFrames = this.totalFrames;
    const dtFijo = 1 / this.config.fps;

    while (this.frameCap < totalFrames && !this.detenido) {
      if (this.pausado) {
        await new Promise((r) => setTimeout(r, 50));
        continue;
      }

      while (this.frameSim <= this.frameCap) {
        this.pasoSimulacion(dtFijo);
      }

      const frame = this.capturarFrame();
      yield frame;

      this.frameCap++;

      if (this.frameCap % SINTERGIA.VANISH_CADA === 0) {
        this.purgar();
      }
    }
  }

  obtenerLedger(): { totalFrames: number; merkleRoot: string; hashes: string[] } {
    const hashes: string[] = [];
    const total = this.frameCap;
    const seed = this.beats[0]?.seed ?? 0xdeadbeef;
    for (let i = 0; i < total; i++) {
      const resonancia = (this.selloResonancia() ^ (i * 0x01000193)) >>> 0;
      hashes.push(hashFrame256(seed, i, resonancia));
    }
    return {
      totalFrames: total,
      merkleRoot: merkleRoot256(hashes),
      hashes,
    };
  }
}

// ── Helpers SHA-256 para Ledger y Merkle Root ──────────────────────────────
export function hashFrame256(seed: number, frameIdx: number, resonancia: number): string {
  const payload = `${seed.toString(16)}:${frameIdx.toString(16)}:${resonancia.toString(16)}`;
  const h = hashString(payload);
  if (h.length !== 64) {
    throw new Error(`hashString debe retornar 64 hex, retornó ${h.length}. Revisar deterministic.ts.`);
  }
  return '0x' + h;
}

export function merkleRoot256(hashes: string[]): string {
  if (hashes.length === 0) return '0x' + '0'.repeat(64);
  let level = hashes.map((h) => h.replace(/^0x/, ''));
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const a = level[i];
      const b = level[i + 1] ?? a;
      next.push(hashString(a + b));
    }
    level = next;
  }
  return '0x' + level[0];
}
