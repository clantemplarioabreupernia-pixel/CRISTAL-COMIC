// src/sintergia.motor.ts
// ─────────────────────────────────────────────────────────────────────────────
// Motor Sintergia (Q-Omega embebido)
//
// Fachada que une:
//   - TejidoVivo       (la materia)
//   - Sintergia        (la coreografía y captura)
//   - léxico base      (el Guion como programa Q-Omega)
//   - verificador Z3   (SAT = renderizable, UNSAT = rechazado)
//   - empaquetador     (el .cristal con ledger + fichas + manifest)
// ─────────────────────────────────────────────────────────────────────────────

import { Sintergia } from "./engine/Sintergia";
import { TEJIDO } from "./engine/TejidoVivo";
import type { Recipe } from "./comic.schema";
import { empaquetarCristal, guionAQOmega, type SalidaPackSintergia } from "./sintergia.packer";
import { verificarGuion, extraerBeats, type ResultadoVerificacion } from "./sintergia.motor.verificador";
import { lexear, validarLexico } from "./sintergia.motor.lexico";

export interface OpcionesMotorSintergia {
  guion: any;
  ilustraciones: Array<{
    capa: number;
    bitmap: ImageBitmap | HTMLCanvasElement;
    opacidad: number;
  }>;
  fps: number;
  width: number;
  height: number;
  audio?: Blob | null;
  onProgreso?: (p: ProgresoMotor) => void;
  signal?: AbortSignal;
}

export interface ProgresoMotor {
  fase:
    | "verificando"
    | "preparando"
    | "simulando"
    | "enviando"
    | "codificando"
    | "empaquetando"
    | "listo"
    | "error";
  framesEnviados: number;
  framesTotales: number;
  selloResonancia: number;
  msTranscurridos: number;
}

export interface ResultadoMotor {
  mp4: Blob;
  cristal: Blob;
  sha256Cristal: string;
  selloResonancia: number;
  duracionSeg: number;
  framesTotales: number;
  verificacion: ResultadoVerificacion;
  ledger: Array<{ idx: number; sello: number; sha256: string }>;
}

const LOTE_SIZE = 25;
const BACKEND = "/api/render";

export async function ejecutarMotorSintergia(
  opts: OpcionesMotorSintergia
): Promise<ResultadoMotor> {
  const t0 = performance.now();
  const { guion, ilustraciones, fps, width, height, audio, onProgreso, signal } = opts;

  const emitir = (p: Partial<ProgresoMotor> & { fase: ProgresoMotor["fase"] }) => {
    onProgreso?.({
      framesEnviados: p.framesEnviados ?? 0,
      framesTotales: p.framesTotales ?? 0,
      selloResonancia: p.selloResonancia ?? 0,
      msTranscurridos: performance.now() - t0,
      fase: p.fase,
    });
  };

  // ── Normalización de beats de guion ──
  const duracionTotalCalculada = guion.vibration?.durationMs
    ? guion.vibration.durationMs / 1000
    : (Array.isArray(guion.beats)
        ? guion.beats.reduce((a: number, b: any) => a + Number(b.duracion ?? 0), 0)
        : 300);

  const beatsNorm = extraerBeats(guion, duracionTotalCalculada);
  const duracionSeg = beatsNorm.reduce((a, b) => a + b.duracion, 0);

  // ── Fase 0: verificar el Guion con Z3 ──
  emitir({ fase: "verificando" });
  const verificacion = await verificarGuion(guion, duracionSeg);
  if (!verificacion.renderizable) {
    emitir({ fase: "error" });
    throw new Error(
      `Guion no renderizable (${verificacion.status}):\n${verificacion.errores.join("\n")}`
    );
  }

  // ── Fase 1: verificar el léxico del Guion ──
  const qomegaTexto = guionAQOmega(guion, { fps, width, height, duracionSeg });
  const tokens = lexear(qomegaTexto);
  const erroresLex = validarLexico(tokens);
  if (erroresLex.length > 0) {
    emitir({ fase: "error" });
    throw new Error(`Errores léxicos en Guion Q-Omega:\n${erroresLex.join("\n")}`);
  }

  // ── Fase 2: preparar Sintergia ──
  emitir({ fase: "preparando" });
  const sintergia = new Sintergia({
    recipeFingerprint: guion.fingerprint ?? guion.unity?.fingerprint ?? guion.id ?? "sintergia-caperucita",
    beats: beatsNorm.map((b) => ({
      duracion: b.duracion,
      estado: b.intensidad > 0.75 ? "clímax" : b.intensidad > 0.35 ? "transición" : "reposo",
    })),
    fps,
    width,
    height,
    duracionTotal: duracionSeg,
    ilustraciones: ilustraciones.map((il) => ({
      capa: il.capa,
      bitmap: il.bitmap,
      opacidad: il.opacidad,
      kenBurns: {
        zoomInicial: 1.0,
        zoomFinal: 1.08,
        panInicial: [0, 0] as [number, number],
        panFinal: [0.02, 0] as [number, number],
      },
    })),
  });

  const totalFrames = sintergia.totalFrames;

  // ── Abrir sesión en backend ──
  const sessionId = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const openRes = await fetch(`${BACKEND}/session/open`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId,
      fps,
      width,
      height,
      totalFrames,
    }),
    signal,
  });
  if (!openRes.ok) {
    throw new Error(`Open session falló: ${openRes.status} ${await openRes.text()}`);
  }

  // ── Fase 3: simulación + captura + envío por lotes ──
  emitir({ fase: "simulando", framesTotales: totalFrames });

  const ledger: Array<{ idx: number; sello: number; sha256: string }> = [];
  let loteActual: Array<{ idx: number; blob: Blob }> = [];
  let framesEnviados = 0;

  await sintergia.ejecutar(async (frame) => {
    if (signal?.aborted) throw new Error("Operación abortada por usuario");

    // Convertir canvas a Blob (JPEG para alta eficiencia de red y compatibilidad)
    let blob: Blob;
    if (typeof frame.canvas.toBlob === "function") {
      blob = await new Promise<Blob>((res, rej) => {
        frame.canvas.toBlob(
          (b) => (b ? res(b) : rej(new Error("toBlob falló"))),
          "image/jpeg",
          0.94
        );
      });
    } else if ("toBuffer" in frame.canvas) {
      const buf = (frame.canvas as any).toBuffer("image/jpeg");
      blob = new Blob([buf], { type: "image/jpeg" });
    } else {
      blob = new Blob([], { type: "image/jpeg" });
    }

    // SHA-256 del fotograma para el ledger
    const buf = await blob.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", buf);
    const sha256 = Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    ledger.push({ idx: frame.idx, sello: frame.sello, sha256 });
    loteActual.push({ idx: frame.idx, blob });

    // Cuando el lote está completo o es el último frame
    if (loteActual.length >= LOTE_SIZE || frame.idx === totalFrames - 1) {
      emitir({
        fase: "enviando",
        framesEnviados,
        framesTotales: totalFrames,
        selloResonancia: frame.sello,
      });

      const form = new FormData();
      form.append("sessionId", sessionId);
      form.append("startIndex", String(loteActual[0].idx));
      for (const item of loteActual) {
        form.append("frames", item.blob, `frame_${String(item.idx).padStart(6, "0")}.jpg`);
      }

      const framesRes = await fetch(`${BACKEND}/session/frames`, {
        method: "POST",
        body: form,
        signal,
      });

      if (!framesRes.ok) {
        throw new Error(`Envío de frames falló: ${framesRes.status} ${await framesRes.text()}`);
      }

      framesEnviados += loteActual.length;
      loteActual = [];

      emitir({
        fase: "simulando",
        framesEnviados,
        framesTotales: totalFrames,
        selloResonancia: frame.sello,
      });
    }
  });

  // ── Fase 4: codificación FFmpeg en backend ──
  emitir({ fase: "codificando", framesEnviados, framesTotales: totalFrames });

  const closeForm = new FormData();
  closeForm.append("sessionId", sessionId);
  if (audio) {
    closeForm.append("audio", audio, "audio.wav");
  }

  const closeRes = await fetch(`${BACKEND}/session/close`, {
    method: "POST",
    body: closeForm,
    signal,
  });

  if (!closeRes.ok) {
    throw new Error(`Cierre de sesión falló: ${closeRes.status} ${await closeRes.text()}`);
  }

  const mp4 = await closeRes.blob();

  // ── Fase 5: empaquetar .cristal ──
  emitir({ fase: "empaquetando" });
  const selloResonancia = sintergia.selloResonancia();

  const salidaPack = await empaquetarCristal({
    version: "cristal-v1",
    guion,
    mp4,
    audio: audio ?? null,
    fps,
    width,
    height,
    duracionSeg,
    framesTotales: totalFrames,
    selloResonancia,
    ledger,
    verificacionSmt2: verificacion.smt2,
    verificacionSalida: verificacion.status,
    fichas: {},
  });

  emitir({
    fase: "listo",
    framesEnviados: totalFrames,
    framesTotales: totalFrames,
    selloResonancia,
  });

  return {
    mp4,
    cristal: salidaPack.blob,
    sha256Cristal: salidaPack.sha256,
    selloResonancia,
    duracionSeg,
    framesTotales: totalFrames,
    verificacion,
    ledger,
  };
}
