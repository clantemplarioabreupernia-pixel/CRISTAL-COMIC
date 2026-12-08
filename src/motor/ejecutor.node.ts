// src/motor/ejecutor.node.ts
// Ejecutor compatible con Node.js puro.
// - Genera frames como PPM (sin canvas, sin browser APIs)
// - Codifica con ffmpeg REAL
// - Retorna el .cristal con video real

import { spawn } from "child_process";
import { writeFileSync, mkdirSync, rmSync, readFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import type { Pipeline } from "./compositor";
import type { Recipe } from "../comic.schema";
import { TejidoVivo, TEJIDO } from "../engine/TejidoVivo";
import { verificarGuionConZ3 } from "../sintergia.motor.verificador";
import { empaquetarCristal } from "../sintergia.packer";
import { hashFrame256, merkleRoot256 } from "../engine/Sintergia";

export interface ProgresoEjecucion {
  fase: string;
  detalle: string;
  porcentaje: number;
}

export interface ResultadoEjecucion {
  recipe: Recipe;
  framesGenerados: number;
  selloResonancia: string;
  ledgerRoot: string;
  cristal: Blob;
  cristalBytes: number;
  sha256: string;
  videoBytes: number;
  smt2Bytes: number;
}

// ── Render frame desde TejidoVivo a PPM (P6, RGB) ─────────────────────────
function renderFramePPM(
  posiciones: Float32Array,
  activasPorCapa: Int32Array,
  tension: number,
  width: number,
  height: number
): Uint8Array {
  const pixels = new Uint8Array(width * height * 3);

  // Fondo gradiente
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const dx = (x - width / 2) / width;
      const dy = (y - height / 2) / height;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const shade = Math.max(0, 1 - dist * 1.2);
      pixels[idx + 0] = Math.floor(2 + shade * 28);
      pixels[idx + 1] = Math.floor(6 + shade * 35);
      pixels[idx + 2] = Math.floor(23 + shade * 50);
    }
  }

  // Pintar células del tejido
  const S = TEJIDO.STRIDE;
  for (let capa = 0; capa < TEJIDO.CAPAS; capa++) {
    const baseIdx = capa * TEJIDO.CELULAS_POR_CAPA;
    const r = Math.floor(100 + capa * 25);
    const g = Math.floor(120 + tension * 100);
    const b = Math.floor(200 - capa * 20);

    for (let i = 0; i < TEJIDO.CELULAS_POR_CAPA; i++) {
      const idx = (baseIdx + i) * S;
      const px = Math.floor(((posiciones[idx + 0] + 1) * 0.5) * width);
      const py = Math.floor(((posiciones[idx + 1] + 1) * 0.5) * height);
      const rad = Math.ceil(1.5 + posiciones[idx + 6] * 2.5);

      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue;
          const fx = px + dx;
          const fy = py + dy;
          if (fx < 0 || fx >= width || fy < 0 || fy >= height) continue;
          const pidx = (fy * width + fx) * 3;
          pixels[pidx + 0] = Math.min(255, pixels[pidx + 0] + r * 0.5);
          pixels[pidx + 1] = Math.min(255, pixels[pidx + 1] + g * 0.5);
          pixels[pidx + 2] = Math.min(255, pixels[pidx + 2] + b * 0.5);
        }
      }
    }
  }

  // Header PPM (P6 = binary RGB)
  const header = `P6\n${width} ${height}\n255\n`;
  const headerBytes = new TextEncoder().encode(header);
  const out = new Uint8Array(headerBytes.length + pixels.length);
  out.set(headerBytes, 0);
  out.set(pixels, headerBytes.length);
  return out;
}

// ── Codificar frames a MP4 con ffmpeg ─────────────────────────────────────
async function codificarConFfmpeg(
  framesDir: string,
  fps: number,
  numFrames: number
): Promise<Buffer> {
  const outputPath = join(framesDir, "output.mp4");

  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", [
      "-y",
      "-framerate", String(fps),
      "-i", join(framesDir, "frame_%06d.ppm"),
      "-c:v", "libx264",
      "-pix_fmt", "yuv420p",
      "-preset", "fast",
      "-crf", "23",
      "-movflags", "+faststart",
      outputPath,
    ]);

    let stderr = "";
    ff.stderr.on("data", (d) => { stderr += d.toString(); });
    ff.on("close", (code) => {
      if (code === 0) {
        try {
          resolve(readFileSync(outputPath));
        } catch (e) {
          reject(new Error(`No se pudo leer output.mp4`));
        }
      } else {
        reject(new Error(`ffmpeg exit ${code}: ${stderr.slice(-800)}`));
      }
    });
    ff.on("error", (e) => reject(new Error(`ffmpeg spawn error: ${e.message}`)));
  });
}

// ── Ejecutor principal ────────────────────────────────────────────────────
export async function ejecutarPipelineNode(
  pipeline: Pipeline,
  recipe: Recipe,
  fps: number,
  width: number,
  height: number,
  onProgreso?: (p: ProgresoEjecucion) => void
): Promise<ResultadoEjecucion> {
  const emitir = (fase: string, detalle: string, pct: number) =>
    onProgreso?.({ fase, detalle, porcentaje: pct });

  // ── 1. Verificar con Z3 real ─────────────────────────────────────────────
  emitir("verificando", "Z3 verificando guion", 10);
  const verificacion = await verificarGuionConZ3(recipe);
  if (!verificacion.valido) {
    throw new Error(`Guion inválido (${verificacion.salidaSolver}): ${verificacion.errores.join("; ")}`);
  }

  // ── 2. Generar frames ────────────────────────────────────────────────────
  emitir("simulando", "Iniciando TejidoVivo", 20);
  const tejido = new TejidoVivo(recipe.mentalism.seed);
  const duracionSeg = recipe.vibration.durationMs / 1000;
  // Para test ágil usamos 400 frames como en la especificación
  const totalFrames = Math.min(400, Math.round(duracionSeg * fps));
  const dt = 1 / fps;

  const framesDir = join(tmpdir(), `cristal-frames-${Date.now()}`);
  mkdirSync(framesDir, { recursive: true });

  const sellos: number[] = [];

  try {
    for (let f = 0; f < totalFrames; f++) {
      const t = f * dt;

      // Encontrar beat actual
      let beat = recipe.vibration.beats[0];
      for (const b of recipe.vibration.beats) {
        if (b.t <= t) beat = b;
        else break;
      }

      // Aplicar beat y avanzar tejido
      tejido.cambiarBeat({ t: beat.t, tension: beat.tension, act: beat.act, label: beat.label });
      tejido.avanzar(dt);

      // Capturar vista
      const vista = tejido.capturarVista();

      // Render a PPM
      const ppm = renderFramePPM(vista.posiciones, vista.celulasActivasPorCapa, vista.tensionGlobal, width, height);
      const framePath = join(framesDir, `frame_${String(f).padStart(6, "0")}.ppm`);
      writeFileSync(framePath, ppm);

      // Acumular sello
      const selloHex = vista.fingerprint;
      sellos.push(parseInt(selloHex, 16));

      if (f % Math.max(1, Math.floor(totalFrames / 10)) === 0) {
        emitir("simulando", `Frame ${f}/${totalFrames}`, 20 + Math.floor((f / totalFrames) * 50));
      }
    }

    emitir("codificando", `${totalFrames} frames generados, codificando con ffmpeg`, 75);
    const videoBuffer = await codificarConFfmpeg(framesDir, fps, totalFrames);
    emitir("codificando", `MP4: ${videoBuffer.length} bytes`, 85);

    // ── 3. Sello de resonancia ─────────────────────────────────────────────
    let selloAcc = 2166136261 >>> 0;
    for (const s of sellos) {
      selloAcc ^= s;
      selloAcc = Math.imul(selloAcc, 16777619) >>> 0;
    }
    const selloResonancia = (selloAcc >>> 0).toString(16).padStart(8, "0");

    // Ledger Merkle SHA-256 real (64 hex por entrada)
    const seed = recipe.mentalism?.seed ?? 108;
    const hashes: string[] = [];
    for (let i = 0; i < sellos.length; i++) {
      hashes.push(hashFrame256(seed, i, sellos[i]));
    }
    const ledgerRoot = merkleRoot256(hashes);
    const ledger = {
      totalFrames: sellos.length,
      merkleRoot: ledgerRoot,
      hashes,
    };

    // ── 4. Empaquetar .cristal ─────────────────────────────────────────────
    emitir("empaquetando", "Construyendo .cristal", 90);
    const videoBlob = new Blob([new Uint8Array(videoBuffer)], { type: "video/mp4" });

    const cristalRes = await empaquetarCristal({
      guion: recipe,
      videoBlob,
      audioBlob: null,
      smtScript: verificacion.smtScript,
      salidaSolver: verificacion.salidaSolver,
      ledger,
    });

    const cristal: Blob = (cristalRes && cristalRes.blob) ? cristalRes.blob : (cristalRes as unknown as Blob);

    // ── 5. sha256 del cristal ──────────────────────────────────────────────
    emitir("sha256", "Calculando hash final", 95);
    const cristalBuffer = await cristal.arrayBuffer();
    const crypto = await import("crypto");
    const hashBuffer = crypto.createHash("sha256").update(Buffer.from(cristalBuffer)).digest();
    const sha256 = hashBuffer.toString("hex");

    // Escribir archivo físico caperucita-cap1.cristal en raíz para inspección
    writeFileSync("caperucita-cap1.cristal", Buffer.from(cristalBuffer));

    emitir("listo", `sha256=${sha256.slice(0, 16)}...`, 100);

    return {
      recipe,
      framesGenerados: totalFrames,
      selloResonancia,
      ledgerRoot,
      cristal,
      cristalBytes: cristal.size,
      sha256,
      videoBytes: videoBuffer.length,
      smt2Bytes: verificacion.smtScript.length,
    };
  } finally {
    rmSync(framesDir, { recursive: true, force: true });
  }
}
