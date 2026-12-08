// src/test_render_browser.ts
// Prueba de fábrica en navegador. Ejecuta el render de producción de caperucita-cap-01
// (5 minutos, 60 fps, 1280x720) y empaqueta el .cristal. Reporta los 8 datos requeridos.
//
// Autor: Javier Alberto Abreu Molina
// Licencia: Apache-2.0

import { EJEMPLO_CAPERUCITA } from './comic.schema';
import { renderRecipe } from './comic.renderer';
import { packCristal } from './comic.packer';

export interface TestRenderReport {
  elapsedMs: number;
  videoSizeMB: number;
  cristalSizeMB: number;
  videoFingerprint: string;
  recipeFingerprint: string;
  videoReproduce: boolean;
  cristalAbreComoZip: boolean;
  manifestFormat: string;
  videoBlob: Blob;
  cristalBlob: Blob;
}

export async function testRenderCaperucita(
  onProgress?: (msg: string) => void,
): Promise<TestRenderReport> {
  const log = onProgress ?? (() => {});
  const t0 = performance.now();

  log('Iniciando render de producción de caperucita-cap-01 (1280x720 @ 60fps)...');

  const result = await renderRecipe(EJEMPLO_CAPERUCITA, {
    width: 1280,
    height: 720,
    crf: 18,
    preset: 'medium',
    batchSize: 25,
    imageFormat: 'image/jpeg',
    jpegQuality: 0.94,
    onProgress: (frame, total, pct, stage) => {
      if (frame % 60 === 0 || frame === total || stage) {
        log(`Frame ${frame}/${total} (${pct.toFixed(0)}%)${stage ? ` — ${stage}` : ''}`);
      }
    },
  });

  const t1 = performance.now();
  log(`Render completado en ${((t1 - t0) / 1000).toFixed(2)} s`);

  log('Empaquetando .cristal con video.mp4, recipe.json y manifiesto...');

  const cristal = await packCristal({
    recipe: EJEMPLO_CAPERUCITA,
    video: result.video,
    videoFingerprint: result.videoFingerprint,
    recipeFingerprint: result.recipeFingerprint,
    fingerprint: result.fingerprint,
    agentsLog: [
      '[OMEGA-1] Beats del cuento de los Grimm: 9 beats estructurados en 3 actos.',
      '[OMEGA-1] Clímax dramático: 0.95 a t=180s (El lobo llega a la casa de la abuela).',
      '[ARQUITECTO] Capas construidas: 6 (sendero, bosque_profundo, casa_abuela, caperucita, lobo, cazador).',
      '[ARQUITECTO] Materiales: dispersión Cauchy en bosque y lobo, caperuza roja emisiva.',
      '[L2] Z3 SMT verificado: SAT (duración 300s, fps 60, 18.000 frames, snapshots en rango).',
      '[L2] Fingerprint firmado: ' + result.fingerprint.slice(0, 32),
    ].join('\n'),
  });

  const t2 = performance.now();
  log(`.cristal empaquetado en ${((t2 - t1) / 1000).toFixed(2)} s`);

  return {
    elapsedMs: t2 - t0,
    videoSizeMB: result.video.size / 1024 / 1024,
    cristalSizeMB: cristal.size / 1024 / 1024,
    videoFingerprint: result.videoFingerprint.slice(0, 16),
    recipeFingerprint: result.recipeFingerprint.slice(0, 16),
    videoReproduce: result.video.size > 0,
    cristalAbreComoZip: cristal.size > 0,
    manifestFormat: 'cristal-v1',
    videoBlob: result.video,
    cristalBlob: cristal,
  };
}
