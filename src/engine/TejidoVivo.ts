// src/engine/TejidoVivo.ts
// ─────────────────────────────────────────────────────────────────────────────
// TejidoVivo — el corazón de Sintergia.
//
// No dibuja. No sabe de píxeles. No conoce el cuento.
// Es matemática de materia: células con posición, volumen, cohesión y respiración.
// La historia la esculpe cambiando estados. El render la captura.
//
// Claves mentales conservadas:
//   - Bio-Quantum Pixel      → Célula (partícula viscoelástica con estado)
//   - Pauli Flat Array       → SoA con STRIDE=7 (ver abajo)
//   - Ley Némesis            → disipación viscoelástica con umbral de relajación
//   - Ley de Weber           → gating perceptual (respiración > umbral)
//   - Axioma 10.000 triáng.  → presupuesto de células activas por capa
//
// Determinismo total: xorshift32 sembrado por beat. Cero Math.random().
// ─────────────────────────────────────────────────────────────────────────────

import { xorshift32, hashString, hashString32 } from "./deterministic";

// ── Constantes de diseño ────────────────────────────────────────────────────
export const TEJIDO = {
  CAPAS: 6,
  CELULAS_POR_CAPA: 500,
  TOTAL_CELULAS: 6 * 500, // 3000
  VECINAS_K: 6,            // vecindad fija, no dinámica
  UMBRAL_WEBER: 0.15,      // gating: si respiración < esto, no se dibuja
  UMBRAL_RELAJACION: 0.02, // Ley Némesis: si |v| < esto, se considera en reposo
  DT: 1 / 60,              // paso fijo, independiente del wall-clock
  AMORTIGUAMIENTO: 0.92,   // disipación viscoelástica
  COHESION_BASE: 0.35,
  VOLUMEN_BASE: 0.55,
  RADIO_BASE: 0.06,        // en unidades normalizadas [-1, 1]
  STRIDE: 7,
} as const;

// ── SoA con STRIDE=7 (Pauli Flat Array) ─────────────────────────────────────
// Índices dentro del bloque de 7 floats por célula.
const S_X = 0, S_Y = 1, S_Z = 2, S_VX = 3, S_VY = 4, S_VZ = 5, S_R = 6;
const STRIDE = 7;

// ── Tipos públicos ──────────────────────────────────────────────────────────
export type EstadoNarrativo = "reposo" | "transición" | "clímax";

export interface BeatSintergia {
  /** índice del beat en el Recipe (0..N-1) */
  idx: number;
  /** duración del beat en segundos */
  duracion: number;
  /** estado narrativo que impone al tejido */
  estado: EstadoNarrativo;
  /** vector de desplazamiento global del tejido en este beat (unidades normalizadas) */
  desplazamiento?: [number, number, number];
  /** color dominante del beat (del cuento) */
  color?: [number, number, number];
  /** semilla del beat (xorshift32). Debe venir del fingerprint del recipe. */
  seed: number;
  /** nivel de tensión narrativa (0..1) */
  tension?: number;
}

export interface ConfigTejido {
  /** semilla maestra del tejido. hashString(fingerprint) & 0xFFFFFFFF */
  seedMaestra: number;
  /** beats narrativos en orden */
  beats: BeatSintergia[];
  /** número de capas (default TEJIDO.CAPAS) */
  capas?: number;
  /** células por capa (default TEJIDO.CELULAS_POR_CAPA) */
  celulasPorCapa?: number;
}

// ── Estado interno del tejido ───────────────────────────────────────────────
interface EstadoInterno {
  // SoA: posición (x,y,z), velocidad (vx,vy,vz), radio — 7 floats por célula
  atributos: Float32Array;      // length = total * STRIDE
  // SoA paralelo: cohesión, respiración, fase, capa
  cohesion: Float32Array;       // length = total
  respiracion: Float32Array;    // length = total
  fase: Float32Array;           // length = total (0..2π)
  capa: Uint8Array;             // length = total
  // Color: 3 floats por célula (r,g,b)
  color: Float32Array;          // length = total * 3
  // Vecindad fija: K vecinas por célula (índices enteros)
  vecinas: Uint32Array;         // length = total * K
  // Estado narrativo actual (por célula, para gating)
  estado: Uint8Array;           // 0=reposo, 1=transición, 2=clímax
  // Beat actual
  beatActual: number;
  // PRNG
  rng: () => number;
  total: number;
  capas: number;
  celulasPorCapa: number;
  // Contador de células activas (respiración > umbral) — para presupuesto
  activas: number;
}

const ESTADO_A_U8: Record<EstadoNarrativo, number> = {
  reposo: 0,
  transición: 1,
  clímax: 2,
};

// ── Clase principal ─────────────────────────────────────────────────────────
export class TejidoVivo {
  private s: EstadoInterno;
  private config: Required<ConfigTejido>;
  private tensionGlobal: number = 0.5;

  constructor(config: ConfigTejido | number) {
    let cfg: ConfigTejido;
    if (typeof config === "number") {
      cfg = {
        seedMaestra: config,
        beats: [{
          idx: 0,
          seed: config,
          duracion: 300,
          estado: "reposo",
          color: [0.1, 0.1, 0.15],
          tension: 0.1,
        }],
        capas: TEJIDO.CAPAS,
        celulasPorCapa: TEJIDO.CELULAS_POR_CAPA,
      };
    } else {
      cfg = config;
      if (!cfg.beats || cfg.beats.length === 0) {
        cfg.beats = [{
          idx: 0,
          seed: cfg.seedMaestra ?? 108,
          duracion: 300,
          estado: "reposo",
          color: [0.1, 0.1, 0.15],
          tension: 0.1,
        }];
      }
    }
    const capas = cfg.capas ?? TEJIDO.CAPAS;
    const celulasPorCapa = cfg.celulasPorCapa ?? TEJIDO.CELULAS_POR_CAPA;
    const total = capas * celulasPorCapa;

    this.config = {
      ...cfg,
      capas,
      celulasPorCapa,
    };

    // PRNG determinista sembrado por la semilla maestra
    const rng = xorshift32(cfg.seedMaestra >>> 0);

    const atributos = new Float32Array(total * STRIDE);
    const cohesion = new Float32Array(total);
    const respiracion = new Float32Array(total);
    const fase = new Float32Array(total);
    const capa = new Uint8Array(total);
    const color = new Float32Array(total * 3);
    const vecinas = new Uint32Array(total * TEJIDO.VECINAS_K);
    const estado = new Uint8Array(total);

    // Inicialización determinista de células
    let id = 0;
    for (let c = 0; c < capas; c++) {
      // Distribución en anillo dentro de la capa
      for (let i = 0; i < celulasPorCapa; i++) {
        const t = i / celulasPorCapa;
        const ang = t * Math.PI * 2;
        const radioAnillo = 0.35 + 0.55 * c / Math.max(1, capas - 1);
        const jitterX = (rng() - 0.5) * 0.08;
        const jitterY = (rng() - 0.5) * 0.08;
        const jitterZ = (rng() - 0.5) * 0.04;

        const base = id * STRIDE;
        atributos[base + S_X] = Math.cos(ang) * radioAnillo + jitterX;
        atributos[base + S_Y] = Math.sin(ang) * radioAnillo + jitterY;
        atributos[base + S_Z] = (c / Math.max(1, capas - 1) - 0.5) * 0.6 + jitterZ;
        atributos[base + S_VX] = 0;
        atributos[base + S_VY] = 0;
        atributos[base + S_VZ] = 0;
        atributos[base + S_R] = TEJIDO.RADIO_BASE * (0.7 + 0.6 * rng());

        cohesion[id] = TEJIDO.COHESION_BASE * (0.8 + 0.4 * rng());
        respiracion[id] = rng();
        fase[id] = rng() * Math.PI * 2;
        capa[id] = c;
        estado[id] = 0;

        // Color inicial: gris neutro hasta que el beat lo pinte
        color[id * 3 + 0] = 0.5;
        color[id * 3 + 1] = 0.5;
        color[id * 3 + 2] = 0.5;

        id++;
      }
    }

    // Vecindad fija: K más cercanas dentro de la misma capa.
    // Se computa una sola vez. Es O(n²) pero n=3000 y se hace una vez.
    this.construirVecindad(atributos, capa, vecinas, total, celulasPorCapa);

    this.s = {
      atributos,
      cohesion,
      respiracion,
      fase,
      capa,
      color,
      vecinas,
      estado,
      beatActual: 0,
      rng,
      total,
      capas,
      celulasPorCapa,
      activas: 0,
    };

    // Aplicar el primer beat
    this.aplicarBeat(0, 0);
  }

  // ── Construcción de vecindad fija ────────────────────────────────────────
  private construirVecindad(
    atributos: Float32Array,
    capa: Uint8Array,
    vecinas: Uint32Array,
    total: number,
    celulasPorCapa: number
  ): void {
    const K = TEJIDO.VECINAS_K;
    // Buffer temporal de distancias por capa
    for (let c = 0; c < total / celulasPorCapa; c++) {
      const inicio = c * celulasPorCapa;
      const fin = inicio + celulasPorCapa;
      // Para cada célula de la capa, buscar sus K más cercanas en la misma capa
      for (let i = inicio; i < fin; i++) {
        const bi = i * STRIDE;
        const xi = atributos[bi + S_X];
        const yi = atributos[bi + S_Y];
        const zi = atributos[bi + S_Z];

        // Mantener K mejores en arrays pequeños (insertion)
        const bestIdx = new Int32Array(K).fill(-1);
        const bestDist = new Float32Array(K).fill(Infinity);

        for (let j = inicio; j < fin; j++) {
          if (j === i) continue;
          const bj = j * STRIDE;
          const dx = atributos[bj + S_X] - xi;
          const dy = atributos[bj + S_Y] - yi;
          const dz = atributos[bj + S_Z] - zi;
          const d = dx * dx + dy * dy + dz * dz;

          // Insertar si entra en el top-K
          if (d < bestDist[K - 1]) {
            let pos = K - 1;
            while (pos > 0 && bestDist[pos - 1] > d) {
              bestDist[pos] = bestDist[pos - 1];
              bestIdx[pos] = bestIdx[pos - 1];
              pos--;
            }
            bestDist[pos] = d;
            bestIdx[pos] = j;
          }
        }

        const baseVec = i * K;
        for (let k = 0; k < K; k++) {
          vecinas[baseVec + k] = bestIdx[k] >= 0 ? bestIdx[k] : i;
        }
      }
    }
  }

  // ── Aplicar beat narrativo ───────────────────────────────────────────────
  // Esto es el acoplamiento beat → física. El beat no dibuja: cambia estado.
  private aplicarBeat(beatIdx: number, _frameLocal: number): void {
    const beat = this.config.beats[beatIdx];
    if (!beat) return;

    const { atributos, cohesion, color, estado, total } = this.s;
    const estadoU8 = ESTADO_A_U8[beat.estado];

    // Factores por estado narrativo
    let factorCohesion = 1.0;
    let factorVolumen = 1.0;
    let factorDispersion = 0.0;
    if (beat.estado === "transición") {
      factorCohesion = 0.75;
      factorVolumen = 1.15;
      factorDispersion = 0.02;
    } else if (beat.estado === "clímax") {
      factorCohesion = 0.5;
      factorVolumen = 1.35;
      factorDispersion = 0.05;
    }

    // RNG local del beat: sembrado por beat.seed, NO por el rng global.
    // Así cada beat pinta el tejido de forma reproducible e independiente.
    const rngBeat = xorshift32((beat.seed ^ (beatIdx * 0x9E3779B1)) >>> 0);

    for (let i = 0; i < total; i++) {
      cohesion[i] = TEJIDO.COHESION_BASE * factorCohesion * (0.85 + 0.3 * rngBeat());
      // Volumen: modula el radio
      const bi = i * STRIDE;
      atributos[bi + S_R] = TEJIDO.RADIO_BASE * factorVolumen * (0.7 + 0.6 * rngBeat());
      // Desplazamiento global del beat (todos en la misma dirección)
      const desp = beat.desplazamiento ?? [0, 0, 0];
      const col = beat.color ?? [0.1, 0.1, 0.15];
      atributos[bi + S_VX] += desp[0] * factorDispersion;
      atributos[bi + S_VY] += desp[1] * factorDispersion;
      atributos[bi + S_VZ] += desp[2] * factorDispersion;
      // Color del beat, con variación por célula
      const varColor = 0.85 + 0.3 * rngBeat();
      color[i * 3 + 0] = Math.min(1, col[0] * varColor);
      color[i * 3 + 1] = Math.min(1, col[1] * varColor);
      color[i * 3 + 2] = Math.min(1, col[2] * varColor);
      // Estado narrativo por célula
      estado[i] = estadoU8;
      // Re-sembrar fase de respiración en transición/clímax
      if (beat.estado !== "reposo") {
        this.s.fase[i] = rngBeat() * Math.PI * 2;
      }
    }

    this.s.beatActual = beatIdx;
  }

  // ── Avanzar un paso de simulación ─────────────────────────────────────────
  // dt fijo (TEJIDO.DT). Llamar 60 veces por segundo de video.
  // Devuelve el número de células activas (respiración > umbral).
  paso(dt: number = TEJIDO.DT): number {
    const {
      atributos, cohesion, respiracion, fase, vecinas,
      capa, total, celulasPorCapa, rng,
    } = this.s;
    const K = TEJIDO.VECINAS_K;
    const dtClamp = Math.min(dt, 1 / 30); // no permitir pasos gigantes
    let activas = 0;

    // ── 1) Física: cohesión + volumen + disipación (Ley Némesis) ──
    for (let i = 0; i < total; i++) {
      const bi = i * STRIDE;
      const px = atributos[bi + S_X];
      const py = atributos[bi + S_Y];
      const pz = atributos[bi + S_Z];
      const vx = atributos[bi + S_VX];
      const vy = atributos[bi + S_VY];
      const vz = atributos[bi + S_VZ];
      const r = atributos[bi + S_R];

      // Centroide de las K vecinas
      let cx = 0, cy = 0, cz = 0;
      const baseVec = i * K;
      for (let k = 0; k < K; k++) {
        const j = vecinas[baseVec + k] * STRIDE;
        cx += atributos[j + S_X];
        cy += atributos[j + S_Y];
        cz += atributos[j + S_Z];
      }
      cx /= K; cy /= K; cz /= K;

      // Fuerza de cohesión hacia el centroide
      const coh = cohesion[i];
      const fx = (cx - px) * coh;
      const fy = (cy - py) * coh;
      const fz = (cz - pz) * coh;

      // Fuerza de volumen: repulsión suave del centroide (mantiene forma)
      const distC = Math.hypot(px - cx, py - cy, pz - cz) + 1e-6;
      const vol = (r * 4) / distC;
      const vfx = (px - cx) / distC * vol;
      const vfy = (py - cy) / distC * vol;
      const vfz = (pz - cz) / distC * vol;

      // Integración semi-implícita de Euler
      let nvx = (vx + (fx + vfx) * dtClamp) * TEJIDO.AMORTIGUAMIENTO;
      let nvy = (vy + (fy + vfy) * dtClamp) * TEJIDO.AMORTIGUAMIENTO;
      let nvz = (vz + (fz + vfz) * dtClamp) * TEJIDO.AMORTIGUAMIENTO;

      // Ley Némesis: si la velocidad cae por debajo del umbral, se relaja a 0
      // (evita jitter numérico en reposo)
      const speed2 = nvx * nvx + nvy * nvy + nvz * nvz;
      if (speed2 < TEJIDO.UMBRAL_RELAJACION * TEJIDO.UMBRAL_RELAJACION) {
        nvx = 0; nvy = 0; nvz = 0;
      }

      atributos[bi + S_VX] = nvx;
      atributos[bi + S_VY] = nvy;
      atributos[bi + S_VZ] = nvz;
      atributos[bi + S_X] = px + nvx * dtClamp;
      atributos[bi + S_Y] = py + nvy * dtClamp;
      atributos[bi + S_Z] = pz + nvz * dtClamp;
    }

    // ── 2) Respiración: oscilador por célula, gating de Weber ──
    // Usamos una fase que avanza con dt y una frecuencia que depende de la capa
    // (capas internas respiran más lento, capas externas más rápido — efecto de
    // profundidad del Teatro Dimensional).
    for (let i = 0; i < total; i++) {
      const c = capa[i];
      const freq = 0.4 + 0.15 * c; // rad/s
      fase[i] += freq * dtClamp;
      if (fase[i] > Math.PI * 2) fase[i] -= Math.PI * 2;
      // Respiración = 0.5 + 0.5*sin(fase). Va de 0 a 1.
      const resp = 0.5 + 0.5 * Math.sin(fase[i]);
      respiracion[i] = resp;
      if (resp > TEJIDO.UMBRAL_WEBER) activas++;
    }

    // Guardar PRNG (no se usa todavía en paso, pero queda consistente)
    void rng;

    this.s.activas = activas;
    return activas;
  }

  avanzar(dt: number = TEJIDO.DT): void {
    this.paso(dt);
  }

  // ── Cambiar de beat (llamado por Sintergia o ejecutor) ────────────────────
  cambiarBeat(beat: any): void {
    if (typeof beat === "number") {
      if (beat < 0 || beat >= this.config.beats.length) return;
      if (beat === this.s.beatActual) return;
      this.aplicarBeat(beat, 0);
    } else if (beat && typeof beat === "object") {
      this.tensionGlobal = Math.max(0, Math.min(1, beat.tension ?? 0.5));
      const estado = (beat.tension ?? 0) >= 0.8 ? "clímax" : (beat.tension ?? 0) >= 0.4 ? "transición" : "reposo";
      if (this.config.beats.length > 0) {
        this.config.beats[0].estado = estado;
        this.config.beats[0].tension = this.tensionGlobal;
        this.aplicarBeat(0, 0);
      }
    }
  }

  capturarVista(): {
    posiciones: Float32Array;
    celulasActivasPorCapa: Int32Array;
    tensionGlobal: number;
    fingerprint: string;
    activas: number;
  } {
    const activasPorCapa = new Int32Array(this.s.capas);
    for (let i = 0; i < this.s.total; i++) {
      if (this.s.respiracion[i] > TEJIDO.UMBRAL_WEBER) {
        activasPorCapa[this.s.capa[i]]++;
      }
    }
    const fpNum = this.fingerprintEstado();
    const fp = (fpNum >>> 0).toString(16).padStart(8, "0");
    return {
      posiciones: this.s.atributos,
      celulasActivasPorCapa: activasPorCapa,
      tensionGlobal: this.tensionGlobal,
      fingerprint: fp,
      activas: this.s.activas,
    };
  }

  // ── Lectura (para el renderer) ────────────────────────────────────────────
  // Devuelve una vista de solo lectura del estado. El renderer NO muta.
  getVista(): VistaTejido {
    return {
      total: this.s.total,
      capas: this.s.capas,
      celulasPorCapa: this.s.celulasPorCapa,
      atributos: this.s.atributos,
      cohesion: this.s.cohesion,
      respiracion: this.s.respiracion,
      capa: this.s.capa,
      color: this.s.color,
      estado: this.s.estado,
      activas: this.s.activas,
      beatActual: this.s.beatActual,
      stride: STRIDE,
      offsets: { S_X, S_Y, S_Z, S_VX, S_VY, S_VZ, S_R },
      umbralWeber: TEJIDO.UMBRAL_WEBER,
    };
  }

  // ── Fingerprint del estado (para SHA-256 del .cristal) ───────────────────
  // No es criptográfico, es un hash estable del estado actual. El pipeline
  // completo hashea esto con SHA-256 al empaquetar.
  fingerprintEstado(): number {
    const { atributos, cohesion, respiracion, total } = this.s;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < total; i++) {
      const bi = i * STRIDE;
      // Mezclar posición y radio con FNV-1a
      h ^= (atributos[bi + S_X] * 1000) | 0; h = Math.imul(h, 16777619) >>> 0;
      h ^= (atributos[bi + S_Y] * 1000) | 0; h = Math.imul(h, 16777619) >>> 0;
      h ^= (atributos[bi + S_Z] * 1000) | 0; h = Math.imul(h, 16777619) >>> 0;
      h ^= (atributos[bi + S_R] * 1000) | 0; h = Math.imul(h, 16777619) >>> 0;
      h ^= (cohesion[i] * 1000) | 0;         h = Math.imul(h, 16777619) >>> 0;
      h ^= (respiracion[i] * 1000) | 0;      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
}

// ── Vista de solo lectura para el renderer ──────────────────────────────────
export interface VistaTejido {
  total: number;
  capas: number;
  celulasPorCapa: number;
  atributos: Float32Array;
  cohesion: Float32Array;
  respiracion: Float32Array;
  capa: Uint8Array;
  color: Float32Array;
  estado: Uint8Array;
  activas: number;
  beatActual: number;
  stride: number;
  offsets: {
    S_X: number; S_Y: number; S_Z: number;
    S_VX: number; S_VY: number; S_VZ: number; S_R: number;
  };
  umbralWeber: number;
}

// ── Helper: construir beats desde el Recipe compilado ───────────────────────
// El Recipe tiene beats con duración, pero no color/desplazamiento narrativo.
// Esto los deriva del fingerprint del recipe. Determinista.
export function beatsDesdeRecipe(
  recipeFingerprint: string,
  beats: Array<{ duracion: number; estado?: EstadoNarrativo }>
): BeatSintergia[] {
  const seedMaestra = hashString32(recipeFingerprint) >>> 0;
  const rng = xorshift32(seedMaestra);

  return beats.map((b, idx) => {
    const seedBeat = (seedMaestra ^ (idx * 0x9E3779B1)) >>> 0;
    const rngBeat = xorshift32(seedBeat);
    // Color derivado: paleta del cuento (carmesí, musgo, terracota, cielo)
    const paleta: [number, number, number][] = [
      [0.73, 0.11, 0.11], // rojo carmesí #b91c1c
      [0.18, 0.28, 0.13], // verde musgo #2d4722
      [0.80, 0.45, 0.25], // terracota
      [0.62, 0.75, 0.85], // cielo diáfano
    ];
    const color = paleta[Math.floor(rngBeat() * paleta.length)];
    // Desplazamiento: deriva suave del beat
    const desp: [number, number, number] = [
      (rngBeat() - 0.5) * 0.4,
      (rngBeat() - 0.5) * 0.4,
      (rngBeat() - 0.5) * 0.2,
    ];
    void rng;
    return {
      idx,
      duracion: b.duracion,
      estado: b.estado ?? "reposo",
      desplazamiento: desp,
      color,
      seed: seedBeat,
    };
  });
}
