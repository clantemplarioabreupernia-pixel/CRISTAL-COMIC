/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Biblioteca de Recetas Canónicas de Universo Omega
 */

import { Recipe, EJEMPLO_CAPERUCITA } from '../comic.schema';

export const RECIPE_PRESETS: Record<string, Recipe> = {
  'caperucita-cap-01': EJEMPLO_CAPERUCITA,

  'austro-reloj-dimensional': {
    version: 1,
    id: 'austro-reloj-dimensional',
    mentalism: { seed: 42949, generator: 'xorshift32' },
    correspondence: {
      requires: ['beats.length > 0', 'fps === 60', 'seed > 0'],
      ensures: ['video.duration === durationMs', 'fingerprint === sha256(recipe)', 'decay === exp(-2*k*t)'],
      lerpDomain: [0, 1],
    },
    vibration: {
      durationMs: 240000,
      fps: 60,
      beats: [
        { t: 0, tension: 0.15, act: 1, label: 'sincronización inicial' },
        { t: 40, tension: 0.35, act: 1, label: 'oscilación del péndulo' },
        { t: 90, tension: 0.6, act: 2, label: 'anomalía de fase' },
        { t: 140, tension: 0.95, act: 2, label: 'colapso del horizonte cronal' },
        { t: 190, tension: 0.5, act: 3, label: 'estabilización de austro' },
        { t: 240, tension: 0.1, act: 3, label: 'reposo cuántico' },
      ],
    },
    polarity: {
      states: { tiempo_directo: true, singularidad_activa: false, espejo_cronal: true },
    },
    rhythm: {
      tensionCurve: 'sine',
      dissipationK: 0.015,
      decay: 'exp(-2*k*t)',
    },
    causeEffect: {
      tracks: [
        {
          id: 'cam',
          type: 'camera',
          keyframes: [
            { t: 0, v: [0, 1, 8] },
            { t: 140, v: [0.8, -0.4, 4] },
            { t: 240, v: [0, 0, 6] },
          ],
        },
        {
          id: 'physics',
          type: 'physics',
          keyframes: [
            { t: 0, v: { elasticity: 0.8 } },
            { t: 140, v: { elasticity: 1.5 } },
            { t: 240, v: { elasticity: 0.5 } },
          ],
        },
      ],
      cues: [
        { t: 90, track: 'physics', action: 'set', value: 'onda_choque' },
        { t: 140, track: 'cam', action: 'set', value: [1.2, 0.5, 3] },
        { t: 190, track: 'cam', action: 'emit', value: 'pulso_calma' },
      ],
    },
    gender: {
      generator: 'xorshift32',
      container: { type: 'Float32Array', stride: 7, length: 20480 },
    },
    unity: {
      fingerprint: 'sha256:pendiente',
      ledgerEntry: 'ledger:austro-omega-773',
      snapshotAt: [0, 40, 90, 140, 190, 240],
    },
    dimensioning: {
      inputType: 'mixed',
      layers: [
        { id: 'vacio_cuantico', depth: 0.05, physics: 'rigid', material: 'matte', triangleBudget: 1500 },
        { id: 'anillos_engranaje', depth: 0.35, physics: 'viscoelastic', material: 'cauchy-glass', triangleBudget: 5500 },
        { id: 'filamentos_luz', depth: 0.65, physics: 'viscoelastic', material: 'emissive', triangleBudget: 3200 },
        { id: 'prisma_frontal', depth: 0.95, physics: 'rigid', material: 'cauchy-glass', triangleBudget: 1000 },
      ],
    },
    ambient: {
      type: 'abstract',
      seed: 42949,
      params: { gridDensity: 0.8, dispersionIndex: 1.62, auraRadius: 2.4 },
    },
    agents: {
      omega1: {
        systemInstruction: 'Supervisa el bucle temporal del relato y modula el arco de tensión climática.',
        model: 'gemini',
        fallback: true,
      },
      arquitecto: {
        systemInstruction: 'Construye la topología del reloj dimensional con prismas Cauchy y deformación elástica.',
        model: 'gemini',
        fallback: true,
      },
      protocoloL2: {
        systemInstruction: 'Comprueba el determinismo absoluto del péndulo temporal y firma el bloque en el ledger.',
        model: 'gemini',
        fallback: true,
      },
    },
    output: {
      videoFile: 'reloj_dimensional.mp4',
      fps: 60,
      durationMs: 240000,
      hasDepth: true,
    },
    universo: 'ciencia-ficcion-futuro',
    adn: {
      cauchy: true,
      z3: true,
      determinismo: true,
      agentes: true,
      auditoria: true,
    },
  },

  'documental-cristal-cauchy': {
    version: 1,
    id: 'documental-cristal-cauchy',
    mentalism: { seed: 99182, generator: 'xorshift32' },
    correspondence: {
      requires: ['beats.length > 0', 'fps === 60', 'seed > 0'],
      ensures: ['video.duration === durationMs', 'fingerprint === sha256(recipe)', 'decay === exp(-2*k*t)'],
      lerpDomain: [0, 1],
    },
    vibration: {
      durationMs: 180000,
      fps: 60,
      beats: [
        { t: 0, tension: 0.1, act: 1, label: 'proemio: espectro visible' },
        { t: 30, tension: 0.3, act: 1, label: 'ecuación de dispersión' },
        { t: 80, tension: 0.65, act: 2, label: 'fracción cromática extrema' },
        { t: 110, tension: 0.88, act: 2, label: 'resonancia en el cristal' },
        { t: 150, tension: 0.45, act: 3, label: 'síntesis de luz blanca' },
        { t: 180, tension: 0.08, act: 3, label: 'epílogo' },
      ],
    },
    polarity: {
      states: { refraccion_activa: true, aberracion_cromatica: true, modo_laboratorio: true },
    },
    rhythm: {
      tensionCurve: 'ease-in-out',
      dissipationK: 0.025,
      decay: 'exp(-2*k*t)',
    },
    causeEffect: {
      tracks: [
        {
          id: 'cam',
          type: 'camera',
          keyframes: [
            { t: 0, v: [0, 0, 9] },
            { t: 110, v: [-0.6, 0.3, 5] },
            { t: 180, v: [0, 0, 7] },
          ],
        },
      ],
      cues: [
        { t: 30, track: 'cam', action: 'set', value: [0, 0, 8] },
        { t: 110, track: 'cam', action: 'set', value: [-0.6, 0.3, 5] },
      ],
    },
    gender: {
      generator: 'xorshift32',
      container: { type: 'Float32Array', stride: 7, length: 12288 },
    },
    unity: {
      fingerprint: 'sha256:pendiente',
      ledgerEntry: 'ledger:cauchy-doc-401',
      snapshotAt: [0, 30, 80, 110, 150, 180],
    },
    dimensioning: {
      inputType: 'text',
      layers: [
        { id: 'red_reticular', depth: 0.1, physics: 'rigid', material: 'matte', triangleBudget: 1200 },
        { id: 'bloque_cristal', depth: 0.5, physics: 'viscoelastic', material: 'cauchy-glass', triangleBudget: 6000 },
        { id: 'haces_espectrales', depth: 0.8, physics: 'viscoelastic', material: 'emissive', triangleBudget: 2500 },
      ],
    },
    ambient: {
      type: 'moon',
      seed: 99182,
      params: { lum: 0.7, dispersionB: 0.0042, tint: '#818cf8' },
    },
    agents: {
      omega1: {
        systemInstruction: 'Estructuración didáctica y puntos de revelación.',
        model: 'gemini',
        fallback: true,
      },
      arquitecto: {
        systemInstruction: 'Configura las constantes ópticas de Cauchy A=1.5046 y B=0.00420.',
        model: 'gemini',
        fallback: true,
      },
      protocoloL2: {
        systemInstruction: 'Verifica los márgenes espectrales con Z3.',
        model: 'gemini',
        fallback: true,
      },
    },
    output: {
      videoFile: 'documental_cauchy.mp4',
      fps: 60,
      durationMs: 180000,
      hasDepth: true,
    },
    universo: 'documental-dimensional',
    adn: {
      cauchy: true,
      z3: true,
      determinismo: true,
      agentes: true,
      auditoria: true,
    },
  },

  'teatro-sombras-prime': {
    version: 1,
    id: 'teatro-sombras-prime',
    mentalism: { seed: 77215, generator: 'xorshift32' },
    correspondence: {
      requires: ['beats.length > 0', 'fps === 60', 'seed > 0'],
      ensures: ['video.duration === durationMs', 'fingerprint === sha256(recipe)', 'decay === exp(-2*k*t)'],
      lerpDomain: [0, 1],
    },
    vibration: {
      durationMs: 270000,
      fps: 60,
      beats: [
        { t: 0, tension: 0.2, act: 1, label: 'apertura del telón' },
        { t: 50, tension: 0.45, act: 1, label: 'diálogo en claroscuro' },
        { t: 120, tension: 0.75, act: 2, label: 'confrontación de máscaras' },
        { t: 170, tension: 0.92, act: 2, label: 'catarsis y fractura' },
        { t: 220, tension: 0.6, act: 3, label: 'revelación final' },
        { t: 270, tension: 0.15, act: 3, label: 'caída del telón' },
      ],
    },
    polarity: {
      states: { telon_abierto: true, foco_cenital: true, ecos_visibles: false },
    },
    rhythm: {
      tensionCurve: 'ease-out',
      dissipationK: 0.018,
      decay: 'exp(-2*k*t)',
    },
    causeEffect: {
      tracks: [
        {
          id: 'cam',
          type: 'camera',
          keyframes: [
            { t: 0, v: [0, 0, 10] },
            { t: 170, v: [0.2, -0.3, 4] },
            { t: 270, v: [0, 0, 9] },
          ],
        },
      ],
      cues: [
        { t: 50, track: 'cam', action: 'set', value: [0, 0, 7] },
        { t: 170, track: 'cam', action: 'set', value: [0.2, -0.3, 4] },
      ],
    },
    gender: {
      generator: 'xorshift32',
      container: { type: 'Float32Array', stride: 7, length: 18432 },
    },
    unity: {
      fingerprint: 'sha256:pendiente',
      ledgerEntry: 'ledger:prime-teatro-088',
      snapshotAt: [0, 50, 120, 170, 220, 270],
    },
    dimensioning: {
      inputType: 'mixed',
      layers: [
        { id: 'telon_fondo', depth: 0.0, physics: 'rigid', material: 'matte', triangleBudget: 1800 },
        { id: 'proscenio_cristal', depth: 0.4, physics: 'viscoelastic', material: 'cauchy-glass', triangleBudget: 4200 },
        { id: 'actores_luz', depth: 0.7, physics: 'viscoelastic', material: 'emissive', triangleBudget: 3500 },
        { id: 'candelabro_frontal', depth: 1.0, physics: 'rigid', material: 'emissive', triangleBudget: 800 },
      ],
    },
    ambient: {
      type: 'town',
      seed: 77215,
      params: { lanternGlow: 0.85, haze: 0.4, stageDepth: 1.2 },
    },
    agents: {
      omega1: {
        systemInstruction: 'Modula la cadencia de la tragedia clásica y el pico de catarsis en el acto 2.',
        model: 'gemini',
        fallback: true,
      },
      arquitecto: {
        systemInstruction: 'Diseña las sombras chinescas y la dispersión Cauchy de los reflectores.',
        model: 'gemini',
        fallback: true,
      },
      protocoloL2: {
        systemInstruction: 'Certifica los tiempos de cambio de escena y la consistencia hermética.',
        model: 'gemini',
        fallback: true,
      },
    },
    output: {
      videoFile: 'prime_time_sombras.mp4',
      fps: 60,
      durationMs: 270000,
      hasDepth: true,
    },
    universo: 'prime-time-teatro',
    adn: {
      cauchy: true,
      z3: true,
      determinismo: true,
      agentes: true,
      auditoria: true,
    },
  },
};
