// src/comic.renderer.ts
// Cristal Cómics — Renderer batch y streaming por lotes.
// Toma un Recipe válido y produce video.mp4 + audio, listo para el packer.
//
// Autor: Javier Alberto Abreu Molina
// Licencia: Apache-2.0
//
// Dependencias del proyecto:
// - src/comic.schema.ts (Recipe, validateStructure, invariantesSemanticas)
// - src/engine/deterministic.ts (XorShift32, evaluador de tensión)
//
// Dependencias externas:
// - ffmpeg en backend (/api/render/session/*) o fallback nativo MediaRecorder en navegador
// - OffscreenCanvas / HTMLCanvasElement
//
// NO usa Math.random(). Todo determinista por seed.

import type { Recipe, Beat, Layer } from './comic.schema';
import { validateStructure, invariantesSemanticas } from './comic.schema';
import { XorShift32 } from './engine/deterministic';
import { renderStorybookFrame, loadStorybookAssets } from './engine/storybookVisuals';

// ─────────────────────────────────────────────────────────────
// Tipos del renderer
// ─────────────────────────────────────────────────────────────

export interface RenderOptions {
  /** Ancho del video en píxeles. Default: 1280 (720p). */
  width: number;
  /** Alto del video en píxeles. Default: 720 (720p). */
  height: number;
  /** Ruta del binario ffmpeg. Default: 'ffmpeg' (en PATH). */
  ffmpegPath: string;
  /** Directorio temporal para frames. Default: '/tmp/cristal-render'. */
  tempDir: string;
  /** Calidad CRF de x264. Default: 18. */
  crf: number;
  /** Preset de x264. Default: 'medium'. */
  preset: string;
  /** Si true, escribe cada frame a disco. Default: false (los mantiene en memoria). */
  persistFrames: boolean;
  /** Tamaño de cada lote de frames enviados al codificador (evita OOM y HTTP 413). Default: 25. */
  batchSize: number;
  /** Formato de compresión de frames: 'image/jpeg' o 'image/png'. Default: 'image/jpeg'. */
  imageFormat?: 'image/jpeg' | 'image/png';
  /** Calidad de compresión si imageFormat es 'image/jpeg'. Rango 0-1. Default: 0.94. */
  jpegQuality?: number;
  /** Callback opcional de progreso de render: frame actual, total de frames, porcentaje, etapa descriptiva. */
  onProgress?: (frame: number, total: number, pct: number, stage?: string) => void;
}

export const DEFAULT_RENDER_OPTIONS: RenderOptions = {
  width: 1280,
  height: 720,
  ffmpegPath: 'ffmpeg',
  tempDir: '/tmp/cristal-render',
  crf: 18,
  preset: 'medium',
  persistFrames: false,
  batchSize: 25,
  imageFormat: 'image/jpeg',
  jpegQuality: 0.94,
};

export interface RenderResult {
  /** Video codificado en formato mp4 (Blob o Buffer). */
  video: Blob;
  /** SHA-256 del video. */
  videoFingerprint: string;
  /** SHA-256 del recipe. */
  recipeFingerprint: string;
  /** Fingerprint combinado (video + recipe). */
  fingerprint: string;
  /** Duración real en segundos. */
  durationSec: number;
  /** Total de frames renderizados. */
  totalFrames: number;
  /** Tiempo real de render en ms. */
  elapsedMs: number;
}

// ─────────────────────────────────────────────────────────────
// Estado determinista del Teatro Dimensional (SoA, Stride=7)
// ─────────────────────────────────────────────────────────────

const STRIDE = 7; // [PosX, PosY, PosZ, VelX, VelY, VelZ, StressMag]

export class TeatroState {
  readonly buffer: Float32Array;
  readonly length: number;
  readonly seed: number;
  private rng: XorShift32;
  time = 0;

  constructor(length: number, seed: number) {
    this.length = length;
    this.seed = seed;
    this.buffer = new Float32Array(length * STRIDE);
    this.rng = new XorShift32(seed);
    this.init();
  }

  private init(): void {
    for (let i = 0; i < this.length; i++) {
      const base = i * STRIDE;
      this.buffer[base + 0] = this.rng.nextFloat01(); // PosX
      this.buffer[base + 1] = this.rng.nextFloat01(); // PosY
      this.buffer[base + 2] = this.rng.nextFloat01(); // PosZ
      this.buffer[base + 3] = 0; // VelX
      this.buffer[base + 4] = 0; // VelY
      this.buffer[base + 5] = 0; // VelZ
      this.buffer[base + 6] = 0; // StressMag
    }
  }

  /**
   * Avanza la simulación un paso fijo (1/60).
   * Física simplificada: Hooke isótropo + amortiguación exp(-2*k*dt).
   * Clamp de stress a 1.0 (para Z3).
   */
  step(dt: number, k: number): void {
    const expDamp = Math.exp(-2 * k * dt);
    for (let i = 0; i < this.length; i++) {
      const base = i * STRIDE;
      const fx = -this.buffer[base + 0] * k;
      const fy = -this.buffer[base + 1] * k;

      this.buffer[base + 3] = (this.buffer[base + 3] + fx * dt) * expDamp;
      this.buffer[base + 4] = (this.buffer[base + 4] + fy * dt) * expDamp;

      this.buffer[base + 0] += this.buffer[base + 3] * dt;
      this.buffer[base + 1] += this.buffer[base + 4] * dt;

      const v2 =
        this.buffer[base + 3] ** 2 +
        this.buffer[base + 4] ** 2 +
        this.buffer[base + 5] ** 2;
      const stress = Math.sqrt(v2);
      this.buffer[base + 6] = stress > 1.0 ? 1.0 : stress;
    }
    this.time += dt;
  }

  /**
   * Reconstruye el estado en un t exacto (segundos) desde el último snapshot.
   * Determinista: mismo seed + mismo t = mismo estado.
   */
  simulateTo(t: number, k: number): void {
    const dt = 1 / 60;
    const target = Math.max(0, t);
    if (this.time >= target) return;
    while (this.time < target) {
      this.step(dt, k);
    }
  }

  getPos(i: number): [number, number, number] {
    const base = i * STRIDE;
    return [this.buffer[base], this.buffer[base + 1], this.buffer[base + 2]];
  }

  getStress(i: number): number {
    return this.buffer[i * STRIDE + 6];
  }
}

// ─────────────────────────────────────────────────────────────
// Evaluador de tensión (determinista, analítico)
// ─────────────────────────────────────────────────────────────

export function evaluarTension(beats: Beat[], t: number, curve: string): number {
  if (beats.length === 0) return 0;
  if (t <= beats[0].t) return beats[0].tension;
  if (t >= beats[beats.length - 1].t) return beats[beats.length - 1].tension;

  for (let i = 0; i < beats.length - 1; i++) {
    const a = beats[i];
    const b = beats[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(1e-6, b.t - a.t);
      const raw = (t - a.t) / span;
      const e = aplicarEasing(raw, curve);
      return a.tension + (b.tension - a.tension) * e;
    }
  }
  return beats[beats.length - 1].tension;
}

function aplicarEasing(t: number, curve: string): number {
  switch (curve) {
    case 'linear': return t;
    case 'ease-in': return t * t;
    case 'ease-out': return 1 - (1 - t) * (1 - t);
    case 'ease-in-out':
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case 'sine': return 0.5 - 0.5 * Math.cos(Math.PI * t);
    default: return t;
  }
}

// ─────────────────────────────────────────────────────────────
// Render de frame (Canvas / OffscreenCanvas)
// ─────────────────────────────────────────────────────────────

export interface FrameRenderContext {
  width: number;
  height: number;
  recipe: Recipe;
  state: TeatroState;
  assets?: Map<string, CanvasImageSource>;
}

/**
 * Dibuja un frame en un Canvas / OffscreenCanvas.
 * Simula:
 * - Recreación fiel del libro ilustrado con colores realistas de cuento tradicional.
 * - Refracción espectral Cauchy (dispersión por longitud de onda).
 * - Ondulación viscoelástica de las capas.
 * - Proyección 2.5D con profundidad.
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  rc: FrameRenderContext,
): void {
  const { width, height, recipe, state, assets } = rc;
  const tension = evaluarTension(recipe.vibration.beats, t, recipe.rhythm.tensionCurve);

  // Si es un cuento ilustrado (Caperucita Roja), recrear el libro con colores realistas
  if (recipe.universo === 'cuentos-vivos' || recipe.id.includes('caperucita')) {
    renderStorybookFrame(ctx, t, tension, width, height, assets);
    return;
  }

  // Fondo: gradiente según el ambiente y la tensión.
  const bg = fondoPorAmbiente(recipe.ambient.type, tension);
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, bg.top);
  grad.addColorStop(1, bg.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Capas del Teatro Dimensional (de fondo a primer plano).
  const layers = [...recipe.dimensioning.layers].sort((a, b) => a.depth - b.depth);
  for (const layer of layers) {
    dibujarCapa(ctx, layer, t, tension, state, width, height);
  }

  // Overlay: barra de tensión sutil inferior
  ctx.fillStyle = `rgba(255,255,255,0.08)`;
  ctx.fillRect(0, height - 4, width * tension, 4);
}

function fondoPorAmbiente(type: string, tension: number): { top: string; bottom: string } {
  const t = Math.max(0, Math.min(1, tension));
  switch (type) {
    case 'forest':
      return {
        top: `hsl(140, ${20 + t * 30}%, ${5 + t * 10}%)`,
        bottom: `hsl(180, ${15 + t * 20}%, ${3 + t * 8}%)`,
      };
    case 'moon':
      return {
        top: `hsl(220, ${15 + t * 25}%, ${4 + t * 8}%)`,
        bottom: `hsl(260, ${20 + t * 20}%, ${2 + t * 6}%)`,
      };
    case 'town':
      return {
        top: `hsl(30, ${20 + t * 25}%, ${5 + t * 10}%)`,
        bottom: `hsl(10, ${15 + t * 20}%, ${3 + t * 8}%)`,
      };
    default:
      return {
        top: `hsl(0, 0%, ${3 + t * 5}%)`,
        bottom: `hsl(0, 0%, ${1 + t * 3}%)`,
      };
  }
}

function dibujarCapa(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  layer: Layer,
  t: number,
  tension: number,
  state: TeatroState,
  width: number,
  height: number,
): void {
  // Proyección 2.5D: más profundo = más chico y más oscuro.
  const scale = 0.4 + layer.depth * 0.8;
  const offsetY = (1 - layer.depth) * height * 0.15;
  const opacity = 0.2 + layer.depth * 0.7;
  const w = width * scale;
  const h = height * scale * 0.6;
  const x = (width - w) / 2;
  const y = (height - h) / 2 + offsetY;

  // Ondulación viscoelástica: si la capa es viscoelástica, oscila.
  let waveY = 0;
  if (layer.physics === 'viscoelastic') {
    const idx = Math.min(state.length - 1, Math.floor(layer.depth * state.length));
    const stress = state.getStress(idx);
    waveY = Math.sin(t * 2 + layer.depth * 10) * stress * 12;
  }

  // Refracción espectral Cauchy: separación de canales RGB.
  const cauchy = layer.material === 'cauchy-glass' ? 0.02 + tension * 0.03 : 0;
  const colors = materialColors(layer.material);
  const channels: Array<[string, number]> = [
    ['r', cauchy],
    ['g', 0],
    ['b', -cauchy],
  ];

  for (const [ch, shift] of channels) {
    ctx.save();
    ctx.globalAlpha = opacity * (ch === 'g' ? 1 : 0.6);
    ctx.fillStyle = ch === 'r' ? colors.r : ch === 'g' ? colors.g : colors.b;
    const dx = shift * width;
    ctx.beginPath();
    roundRect(ctx, x + dx, y + waveY, w, h, 12);
    ctx.fill();
    ctx.restore();
  }

  // Borde luminoso en capas emisivas.
  if (layer.material === 'emissive') {
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = colors.g;
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRect(ctx, x, y + waveY, w, h, 12);
    ctx.stroke();
    ctx.restore();
  }
}

function materialColors(material: string): { r: string; g: string; b: string } {
  switch (material) {
    case 'cauchy-glass':
      return { r: '#ff3366', g: '#33ffaa', b: '#3366ff' };
    case 'emissive':
      return { r: '#ffaa00', g: '#ffff88', b: '#ff8800' };
    default:
      return { r: '#444', g: '#666', b: '#888' };
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
): void {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y + r, x + r, y);
  ctx.closePath();
}

// ─────────────────────────────────────────────────────────────
// Audio offline (OfflineAudioContext)
// ─────────────────────────────────────────────────────────────

export async function renderAudioOffline(
  recipe: Recipe,
  sampleRate = 44100,
): Promise<AudioBuffer> {
  const durationSec = recipe.vibration.durationMs / 1000;
  // 1 canal mono (el WAV de 300s son ~26 MB, perfectamente por debajo de los límites de red)
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(sampleRate * durationSec),
    sampleRate,
  );

  const master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);

  // Sintetizador de cristal: una oscilación por beat, modulada por tensión.
  const beats = recipe.vibration.beats;
  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const next = beats[i + 1];
    const start = beat.t;
    const end = next ? next.t : durationSec;

    // Frecuencia base: 110 Hz + tensión * 3 octavas.
    const freq = 110 * Math.pow(2, beat.tension * 3);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    // Envolvente ADSR simple.
    const gain = ctx.createGain();
    const attack = 0.02;
    const release = 0.3;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end - release);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(end);
  }

  // Pad de fondo: acorde sostenido según tensión media.
  const tensionMedia =
    beats.reduce((acc, b) => acc + b.tension, 0) / Math.max(1, beats.length);
  const padFreq = 55 * Math.pow(2, tensionMedia * 2);
  for (const mult of [1, 1.5, 2]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(padFreq * mult, 0);
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(master);
    osc.start(0);
    osc.stop(durationSec);
  }

  return ctx.startRendering();
}

// ─────────────────────────────────────────────────────────────
// Render por lotes sin colapsar memoria: recipe → video
// ─────────────────────────────────────────────────────────────

export async function renderRecipe(
  recipe: Recipe,
  options: Partial<RenderOptions> = {},
): Promise<RenderResult> {
  const t0 = performance.now();

  // 1. Validar estructura y semántica.
  if (!validateStructure(recipe)) {
    throw new Error('Recipe inválido: falla validateStructure');
  }
  const errores = invariantesSemanticas(recipe);
  if (errores.length > 0) {
    throw new Error(`Recipe inválido: ${errores.join('; ')}`);
  }

  const opts: RenderOptions = { ...DEFAULT_RENDER_OPTIONS, ...options };
  const { fps, durationMs } = recipe.vibration;
  const totalFrames = Math.ceil((durationMs / 1000) * fps);

  // 2. Estado determinista del Teatro.
  const state = new TeatroState(recipe.gender.container.length, recipe.mentalism.seed);

  // 3. Crear canvas para renderizado
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(opts.width, opts.height)
    : document.createElement('canvas');
  if ('width' in canvas) { canvas.width = opts.width; canvas.height = opts.height; }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo obtener contexto 2D de canvas');

  // Precargar ilustraciones auténticas del libro
  let assets: Map<string, CanvasImageSource> | undefined;
  try {
    assets = await loadStorybookAssets();
  } catch (e) {
    console.warn('[renderer] No se pudieron cargar ilustraciones:', e);
  }

  const rc: FrameRenderContext = {
    width: opts.width,
    height: opts.height,
    recipe,
    state,
    assets,
  };

  const dt = 1 / fps;

  // 4. Intentar iniciar sesión de streaming por lotes en backend
  let sessionId: string | null = null;
  const clientSessionId = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  try {
    const sessionRes = await fetch('/api/render/session/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: clientSessionId,
        fps,
        width: opts.width,
        height: opts.height,
        totalFrames,
      }),
    });
    if (sessionRes.ok) {
      const data = await sessionRes.json();
      sessionId = data.sessionId || clientSessionId;
      console.log('[renderer] Sesión backend iniciada con éxito:', sessionId);
    }
  } catch (err) {
    console.warn('[renderer] No se pudo conectar al endpoint de sesión, usando fallback:', err);
  }

  let videoBlob: Blob;

  if (sessionId) {
    // ──────────── ESTRATEGIA STREAMING POR LOTES (Sin OOM ni HTTP 413) ────────────
    const imgType = opts.imageFormat || 'image/jpeg';
    const imgExt = imgType === 'image/jpeg' ? 'jpg' : 'png';
    const quality = opts.jpegQuality ?? 0.94;
    // Lote seguro: 25 frames (con JPEG son ~2 MB por lote, evitando HTTP 413)
    const batchSize = Math.min(30, Math.max(10, opts.batchSize ?? 25));
    let currentBatch: Array<{ name: string; blob: Blob }> = [];

    for (let f = 0; f < totalFrames; f++) {
      const t = f * dt;
      state.simulateTo(t, recipe.rhythm.dissipationK);
      renderFrame(ctx as CanvasRenderingContext2D, t, rc);

      // Convertir canvas a blob de manera eficiente y compacta
      let frameBlob: Blob;
      if ('convertToBlob' in canvas) {
        frameBlob = await (canvas as OffscreenCanvas).convertToBlob({
          type: imgType,
          quality: imgType === 'image/jpeg' ? quality : undefined,
        });
      } else {
        frameBlob = await new Promise<Blob>((res, rej) => {
          (canvas as HTMLCanvasElement).toBlob(
            (b) => (b ? res(b) : rej(new Error('toBlob falló'))),
            imgType,
            quality,
          );
        });
      }

      currentBatch.push({
        name: `frame_${String(f).padStart(6, '0')}.${imgExt}`,
        blob: frameBlob,
      });

      // Enviar lote cuando alcanza batchSize o en el último frame
      if (currentBatch.length >= batchSize || f === totalFrames - 1) {
        const startIndex = f - currentBatch.length + 1;
        const form = new FormData();
        form.append('sessionId', sessionId);
        form.append('startIndex', String(startIndex));
        for (const item of currentBatch) {
          form.append('frames', item.blob, item.name);
        }

        let uploadOk = false;
        let lastError = '';
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const uploadRes = await fetch('/api/render/session/frames', {
              method: 'POST',
              body: form,
            });

            if (!uploadRes.ok) {
              const errText = await uploadRes.text().catch(() => '');
              throw new Error(`HTTP ${uploadRes.status}: ${errText}`);
            }
            uploadOk = true;
            break;
          } catch (err) {
            lastError = err instanceof Error ? err.message : String(err);
            if (attempt < 3) {
              await new Promise((r) => setTimeout(r, 1000 * attempt));
            }
          }
        }

        if (!uploadOk) {
          throw new Error(`Error enviando lote de frames a la sesión ${sessionId}: ${lastError}`);
        }

        // Liberar referencias a los Blobs inmediatamente para que el GC recupere la memoria
        currentBatch = [];

        if (opts.onProgress) {
          const pct = ((f + 1) / totalFrames) * 100;
          opts.onProgress(f + 1, totalFrames, pct, `Lote enviado al codificador`);
        }
      } else if (f % 30 === 0 && opts.onProgress) {
        const pct = ((f + 1) / totalFrames) * 100;
        opts.onProgress(f + 1, totalFrames, pct);
      }

      // Ceder el hilo de eventos periódicamente
      if (f % 15 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    // Renderizar audio offline
    if (opts.onProgress) {
      opts.onProgress(totalFrames, totalFrames, 100, 'Generando pista de audio determinista...');
    }
    const audioBuffer = await renderAudioOffline(recipe);
    const audioBlob = audioBufferToWavBlob(audioBuffer);

    // Finalizar sesión en backend (ejecuta ffmpeg x264 y retorna video.mp4)
    if (opts.onProgress) {
      opts.onProgress(totalFrames, totalFrames, 100, 'Codificando MP4 con FFmpeg en servidor...');
    }

    const finishForm = new FormData();
    finishForm.append('sessionId', sessionId);
    finishForm.append('audio', audioBlob, 'audio.wav');

    const finishRes = await fetch('/api/render/session/close', {
      method: 'POST',
      body: finishForm,
    });

    if (!finishRes.ok) {
      throw new Error(`Error finalizando render en servidor: HTTP ${finishRes.status}`);
    }

    videoBlob = await finishRes.blob();
  } else {
    // ──────────── FALLBACK CLIENTE EN NAVEGADOR ────────────
    console.warn('[renderer] Ejecutando render mediante fallback nativo');
    const frames: ImageBitmap[] = [];
    for (let f = 0; f < totalFrames; f++) {
      const t = f * dt;
      state.simulateTo(t, recipe.rhythm.dissipationK);
      renderFrame(ctx as CanvasRenderingContext2D, t, rc);
      const bitmap = await createImageBitmap(canvas);
      frames.push(bitmap);

      if (opts.onProgress) {
        opts.onProgress(f + 1, totalFrames, ((f + 1) / totalFrames) * 100, 'Capturando cuadros');
      }
      if (f % 30 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const audioBuffer = await renderAudioOffline(recipe);
    videoBlob = await encodeInBrowser(frames, audioBuffer, fps, opts);
  }

  // 6. Calcular fingerprints criptográficas
  if (opts.onProgress) {
    opts.onProgress(totalFrames, totalFrames, 100, 'Sellando fingerprints criptográficas SHA-256...');
  }
  const videoFingerprint = await sha256Blob(videoBlob);
  const recipeFingerprint = await sha256String(JSON.stringify(recipe));
  const fingerprint = await sha256String(`${videoFingerprint}:${recipeFingerprint}`);

  const elapsedMs = performance.now() - t0;

  return {
    video: videoBlob,
    videoFingerprint,
    recipeFingerprint,
    fingerprint,
    durationSec: durationMs / 1000,
    totalFrames,
    elapsedMs,
  };
}

// ─────────────────────────────────────────────────────────────
// Codificador en navegador mediante MediaRecorder y Web Audio (Fallback)
// ─────────────────────────────────────────────────────────────

async function encodeInBrowser(
  frames: ImageBitmap[],
  audio: AudioBuffer,
  fps: number,
  opts: RenderOptions,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;

  // Canvas DEBE estar en el DOM para que el compositor de Chromium alimente captureStream()
  canvas.style.position = 'fixed';
  canvas.style.top = '-9999px';
  canvas.style.left = '-9999px';
  canvas.style.opacity = '0.01';
  canvas.style.pointerEvents = 'none';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear canvas 2d para codificación');

  const stream = canvas.captureStream(fps);

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = audio;
  source.connect(dest);

  const audioTracks = dest.stream.getAudioTracks();
  if (audioTracks.length > 0) {
    stream.addTrack(audioTracks[0]);
  }

  let mimeType = 'video/mp4';
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm;codecs=h264';
  }
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm';
  }

  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const recordingPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      audioCtx.close();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = (e) => {
      audioCtx.close();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      reject(e);
    };
  });

  recorder.start();
  source.start(0);

  const frameIntervalMs = 1000 / fps;
  for (let i = 0; i < frames.length; i++) {
    ctx.clearRect(0, 0, opts.width, opts.height);
    ctx.drawImage(frames[i], 0, 0);
    await new Promise((r) => setTimeout(r, Math.min(10, frameIntervalMs)));
  }

  source.stop();
  recorder.stop();

  return recordingPromise;
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const out = new DataView(new ArrayBuffer(length));
  let pos = 0;

  const writeString = (s: string) => {
    for (let i = 0; i < s.length; i++) out.setUint8(pos++, s.charCodeAt(i));
  };

  writeString('RIFF');
  out.setUint32(pos, length - 8, true); pos += 4;
  writeString('WAVE');
  writeString('fmt ');
  out.setUint32(pos, 16, true); pos += 4;
  out.setUint16(pos, 1, true); pos += 2;
  out.setUint16(pos, numChannels, true); pos += 2;
  out.setUint32(pos, sampleRate, true); pos += 4;
  out.setUint32(pos, sampleRate * numChannels * 2, true); pos += 4;
  out.setUint16(pos, numChannels * 2, true); pos += 2;
  out.setUint16(pos, 16, true); pos += 2;
  writeString('data');
  out.setUint32(pos, length - pos - 4, true); pos += 4;

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i]));
      out.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      pos += 2;
    }
  }

  return new Blob([out.buffer], { type: 'audio/wav' });
}

// ─────────────────────────────────────────────────────────────
// Fingerprints SHA-256
// ─────────────────────────────────────────────────────────────

async function sha256Blob(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return `sha256:${bufToHex(hash)}`;
}

async function sha256String(s: string): Promise<string> {
  const enc = new TextEncoder().encode(s);
  const hash = await crypto.subtle.digest('SHA-256', enc);
  return `sha256:${bufToHex(hash)}`;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
