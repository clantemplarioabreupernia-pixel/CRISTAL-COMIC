// scripts/diagnostico.ts
// Script de diagnóstico en Node.js que ejecuta la renderización de prueba
// y reporta los logs exactos requeridos por el agente de Cristal Cómics.

import { createCanvas } from '@napi-rs/canvas';
import { EJEMPLO_CAPERUCITA } from '../src/comic.schema';
import { renderFrame, FrameRenderContext, TeatroState } from '../src/comic.renderer';
import fs from 'fs';
import path from 'path';

async function runDiagnostic() {
  console.log('=== INICIO DIAGNÓSTICO CRISTAL CÓMICS ===');
  const width = 640;
  const height = 360;
  const fps = 30;
  const durationSec = 60; // 60 segundos
  const totalFrames = durationSec * fps; // 1800 frames

  console.log(`Configuración: ${width}x${height} @ ${fps}fps, duración=${durationSec}s (${totalFrames} frames)`);

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const state = new TeatroState(EJEMPLO_CAPERUCITA.gender.container.length, EJEMPLO_CAPERUCITA.mentalism.seed);

  const rc: FrameRenderContext = {
    width,
    height,
    recipe: EJEMPLO_CAPERUCITA,
    state,
  };

  // 1. Probar renderFrame en frame 0
  console.log('\n--- PASO 1: Prueba de renderFrame ---');
  renderFrame(ctx as any, 0, rc);
  console.log('[render] frame 0 canvas size=', canvas.width, canvas.height);

  // 2. Probar generación de PNG blob / buffer
  console.log('\n--- PASO 2: Prueba de imagen y blob size ---');
  const pngBuffer = canvas.toBuffer('image/png');
  const blob = new Blob([new Uint8Array(pngBuffer)], { type: 'image/png' });
  console.log('[imageBitmapToBlob] blob size=', blob.size);

  // 3. Probar envío al backend /api/render con una muestra de frames y audio sintetizado
  console.log('\n--- PASO 3: Prueba de backend /api/render y ffmpeg ---');
  const testSampleFrames = 30; // 1 segundo de muestra para test rápido de endpoint
  const formData = new FormData();
  formData.append('fps', String(fps));
  formData.append('crf', '18');
  formData.append('preset', 'medium');

  // Sintetizar WAV dummy de 1s
  const sampleRate = 48000;
  const wavBytes = 44 + sampleRate * 2 * 2;
  const wavBuf = Buffer.alloc(wavBytes);
  wavBuf.write('RIFF', 0);
  wavBuf.writeUInt32LE(wavBytes - 8, 4);
  wavBuf.write('WAVE', 8);
  wavBuf.write('fmt ', 12);
  wavBuf.writeUInt32LE(16, 16);
  wavBuf.writeUInt16LE(1, 20); // PCM
  wavBuf.writeUInt16LE(2, 22); // Stereo
  wavBuf.writeUInt32LE(sampleRate, 24);
  wavBuf.writeUInt32LE(sampleRate * 4, 28);
  wavBuf.writeUInt16LE(4, 32);
  wavBuf.writeUInt16LE(16, 34);
  wavBuf.write('data', 36);
  wavBuf.writeUInt32LE(sampleRate * 4, 40);
  const audioBlob = new Blob([new Uint8Array(wavBuf)], { type: 'audio/wav' });
  formData.append('audio', audioBlob, 'audio.wav');

  for (let f = 0; f < testSampleFrames; f++) {
    const t = f * (1 / fps);
    state.simulateTo(t, EJEMPLO_CAPERUCITA.rhythm.dissipationK);
    renderFrame(ctx as any, t, rc);
    const framePng = canvas.toBuffer('image/png');
    formData.append('frames', new Blob([new Uint8Array(framePng)], { type: 'image/png' }), `frame_${String(f).padStart(6, '0')}.png`);
  }

  console.log(`Enviando ${testSampleFrames} frames y audio.wav a http://localhost:3000/api/render...`);
  const response = await fetch('http://localhost:3000/api/render', {
    method: 'POST',
    body: formData,
  });

  console.log('Respuesta backend status:', response.status);
  if (response.ok) {
    const videoResBlob = await response.blob();
    console.log('Video MP4 recibido con éxito del backend, tamaño:', (videoResBlob.size / 1024 / 1024).toFixed(2), 'MB');
  } else {
    const text = await response.text();
    console.error('Error del backend:', text);
  }

  console.log('=== FIN DIAGNÓSTICO ===');
}

runDiagnostic().catch(console.error);
