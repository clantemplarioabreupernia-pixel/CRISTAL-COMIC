// src/comic.schema.ts
// Cristal Cómics — Contrato de datos de las 8 leyes.
// Autor: Javier Alberto Abreu Molina
// Licencia: Apache-2.0
//
// Si falta una sección, el validador rechaza. No hay excepción.
// No usa Math.random(). Todo determinista por seed.
// Cada sección = una ley hermética mapeada a primitiva de código.

export const VERSION = 1 as const;

// ─────────────────────────────────────────────────────────────
// Ley 1 — Mentalismo. Todo es mente. Primitiva: seed.
// ─────────────────────────────────────────────────────────────
export interface Mentalism {
  seed: number;              // entero, xorshift32
  generator: 'xorshift32';   // único generador permitido
}

// ─────────────────────────────────────────────────────────────
// Ley 2 — Correspondencia. Como arriba, como abajo. Primitiva: lerp.
// ─────────────────────────────────────────────────────────────
export interface Correspondence {
  requires: string[];              // precondiciones (para Z3)
  ensures: string[];               // postcondiciones (para Z3)
  lerpDomain: [number, number];    // dominio del lerp, ej [0, 1]
}

// ─────────────────────────────────────────────────────────────
// Ley 3 — Vibración. Nada está inmóvil. Primitiva: f(t).
// ─────────────────────────────────────────────────────────────
export interface Beat {
  t: number;                 // segundos desde el inicio
  tension: number;           // 0..1
  act: 1 | 2 | 3;            // acto narrativo
  label: string;             // descripción breve
}

export interface Vibration {
  durationMs: number;        // 300000 = 5 min
  fps: number;               // 60
  beats: Beat[];             // ordenados por t
}

// ─────────────────────────────────────────────────────────────
// Ley 4 — Polaridad. Todo es dual. Primitiva: boolean.
// ─────────────────────────────────────────────────────────────
export interface Polarity {
  states: Record<string, boolean>;  // ej { "bosque_visible": true }
}

// ─────────────────────────────────────────────────────────────
// Ley 5 — Ritmo. Todo fluye y refluye. Primitiva: sin/exp.
// ─────────────────────────────────────────────────────────────
export type TensionCurve = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'sine';

export interface Rhythm {
  tensionCurve: TensionCurve;
  dissipationK: number;       // ej 0.02
  decay: 'exp(-2*k*t)';       // fórmula corregida (aplica a v, no a E)
}

// ─────────────────────────────────────────────────────────────
// Ley 6 — Causa-Efecto. Toda causa tiene efecto. Primitiva: evaluate(t).
// ─────────────────────────────────────────────────────────────
export type TrackType = 'camera' | 'audio' | 'light' | 'physics' | 'panel';

export interface Keyframe {
  t: number;
  v: unknown;
}

export interface Track {
  id: string;
  type: TrackType;
  keyframes: Keyframe[];
}

export type CueAction = 'play' | 'pause' | 'set' | 'emit';

export interface Cue {
  t: number;
  track: string;             // id del track afectado
  action: CueAction;
  value: unknown;
}

export interface CauseEffect {
  tracks: Track[];
  cues: Cue[];
}

// ─────────────────────────────────────────────────────────────
// Ley 7 — Género. Masculino y femenino. Primitiva: RNG + buffer.
// ─────────────────────────────────────────────────────────────
export interface Gender {
  generator: 'xorshift32';
  container: {
    type: 'Float32Array';
    stride: 7;               // [PosX, PosY, PosZ, VelX, VelY, VelZ, StressMag]
    length: number;
  };
}

// ─────────────────────────────────────────────────────────────
// Ley 8 — Unidad. Todo es Uno. Primitiva: snapshot/fingerprint.
// ─────────────────────────────────────────────────────────────
export interface Unity {
  fingerprint: string;       // "sha256:..."
  ledgerEntry: string;       // id del ledger
  snapshotAt: number[];      // segundos donde se guarda snapshot
}

// ─────────────────────────────────────────────────────────────
// Teatro Dimensional — capas 2.5D con profundidad y física.
// ─────────────────────────────────────────────────────────────
export type LayerPhysics = 'viscoelastic' | 'rigid';
export type LayerMaterial = 'cauchy-glass' | 'matte' | 'emissive';

export interface Layer {
  id: string;
  depth: number;             // 0..1 (0 = fondo, 1 = primer plano)
  physics: LayerPhysics;
  material: LayerMaterial;
  triangleBudget: number;
}

export type InputType = 'text' | 'image' | 'video' | 'audio' | 'mixed';

export interface Dimensioning {
  inputType: InputType;
  layers: Layer[];
}

// ─────────────────────────────────────────────────────────────
// Ambiente procedural (bosque, luna, pueblo, abstracto).
// ─────────────────────────────────────────────────────────────
export type AmbientType = 'forest' | 'moon' | 'town' | 'abstract';

export interface Ambient {
  type: AmbientType;
  seed: number;
  params: Record<string, number | string | boolean>;
}

// ─────────────────────────────────────────────────────────────
// Los tres agentes. Mismo patrón AuraAgentConfig de Aether Core.
// ─────────────────────────────────────────────────────────────
export type AgentModel = 'gemini' | 'offline';

export interface AgentConfig {
  systemInstruction: string;
  model: AgentModel;
  fallback: boolean;
}

export interface Agents {
  omega1: AgentConfig;
  arquitecto: AgentConfig;
  protocoloL2: AgentConfig;
}

// ─────────────────────────────────────────────────────────────
// Output del render.
// ─────────────────────────────────────────────────────────────
export interface Output {
  videoFile: string;         // "video.mp4"
  fps: number;               // 60
  durationMs: number;        // 300000
  hasDepth: boolean;         // true si incluye video_depth.mp4
}

// ─────────────────────────────────────────────────────────────
// Universo Omega — a qué programa de Cristal TV pertenece.
// ─────────────────────────────────────────────────────────────
export type UniversoId =
  | 'buenos-dias-austro'
  | 'ciencia-para-todos'
  | 'cuentos-vivos'
  | 'noticiero-austro'
  | 'documental-dimensional'
  | 'historia-austro'
  | 'cine-clasico'
  | 'prime-time-teatro'
  | 'ciencia-ficcion-futuro'
  | 'repeticiones-fondo';

// ─────────────────────────────────────────────────────────────
// El recipe completo: las 8 leyes + dimensioning + ambient +
// agents + output + universo + adn.
// ─────────────────────────────────────────────────────────────
export interface Recipe {
  version: typeof VERSION;
  id: string;

  // Las 8 leyes (obligatorias)
  mentalism: Mentalism;
  correspondence: Correspondence;
  vibration: Vibration;
  polarity: Polarity;
  rhythm: Rhythm;
  causeEffect: CauseEffect;
  gender: Gender;
  unity: Unity;

  // Teatro Dimensional
  dimensioning: Dimensioning;
  ambient: Ambient;

  // Agentes
  agents: Agents;

  // Output
  output: Output;

  // Universo Omega (a qué programa pertenece)
  universo: UniversoId;

  // ADN compartido (qué piezas de Universo Omega usa)
  adn: {
    cauchy: boolean;
    z3: boolean;
    determinismo: boolean;
    agentes: boolean;
    auditoria: boolean;
  };
}

// ─────────────────────────────────────────────────────────────
// Invariantes de estructura. El validador las chequea antes de Z3.
// ─────────────────────────────────────────────────────────────
export function validateStructure(r: unknown): r is Recipe {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;

  const leyes = [
    'mentalism', 'correspondence', 'vibration', 'polarity',
    'rhythm', 'causeEffect', 'gender', 'unity',
  ];
  for (const ley of leyes) {
    if (!(ley in o)) return false;
  }

  if (o.version !== VERSION) return false;
  if (typeof o.id !== 'string' || o.id.length === 0) return false;

  const mentalism = o.mentalism as Mentalism | undefined;
  if (mentalism?.generator !== 'xorshift32') return false;
  if (typeof mentalism?.seed !== 'number') return false;

  const gender = o.gender as Gender | undefined;
  if (gender?.container?.stride !== 7) return false;
  if (gender?.container?.type !== 'Float32Array') return false;

  const vibration = o.vibration as Vibration | undefined;
  if (!vibration || vibration.fps <= 0 || vibration.durationMs <= 0) return false;
  if (!Array.isArray(vibration.beats) || vibration.beats.length === 0) return false;

  const unity = o.unity as Unity | undefined;
  if (typeof unity?.fingerprint !== 'string') return false;
  if (!Array.isArray(unity?.snapshotAt)) return false;

  const output = o.output as Output | undefined;
  if (typeof output?.videoFile !== 'string') return false;
  if (output?.fps !== vibration.fps) return false;
  if (output?.durationMs !== vibration.durationMs) return false;

  if (typeof o.universo !== 'string') return false;
  if (!o.adn || typeof o.adn !== 'object') return false;

  return true;
}

// ─────────────────────────────────────────────────────────────
// Invariantes semánticas. Las chequea Z3 en comic.validator.ts.
// ─────────────────────────────────────────────────────────────
export function invariantesSemanticas(r: Recipe): string[] {
  const errores: string[] = [];
  const dur = r.vibration.durationMs / 1000;
  const beats = r.vibration.beats;

  if (!beats || beats.length === 0) {
    errores.push('beats vacío');
    return errores;
  }

  if (beats[0].t < 0) errores.push('beat inicial antes de t=0');
  if (beats[beats.length - 1].t > dur) errores.push('beat final después de duración');

  for (let i = 1; i < beats.length; i++) {
    if (beats[i].t < beats[i - 1].t) errores.push(`beats desordenados en i=${i}`);
    if (beats[i].tension < 0 || beats[i].tension > 1) {
      errores.push(`tensión fuera de [0,1] en i=${i}`);
    }
  }

  if (r.unity.snapshotAt.some((s) => s < 0 || s > dur)) {
    errores.push('snapshot fuera de duración');
  }

  if (r.dimensioning.layers.length === 0) {
    errores.push('sin capas en dimensioning');
  }

  for (const layer of r.dimensioning.layers) {
    if (layer.depth < 0 || layer.depth > 1) {
      errores.push(`depth fuera de [0,1] en capa ${layer.id}`);
    }
    if (layer.triangleBudget <= 0) {
      errores.push(`triangleBudget inválido en capa ${layer.id}`);
    }
  }

  const hasPico = beats.some((b) => b.act === 2 && b.tension >= 0.8);
  if (!hasPico) errores.push('no hay pico en el acto 2 (debe tener tensión >= 0.8)');

  return errores;
}

// ─────────────────────────────────────────────────────────────
// Ejemplo mínimo válido: Caperucita cap 1 (Producción: 5 min, 60 fps).
// ─────────────────────────────────────────────────────────────
export const EJEMPLO_CAPERUCITA: Recipe = {
  version: VERSION,
  id: 'caperucita-cap-01',

  mentalism: { seed: 10457, generator: 'xorshift32' },

  correspondence: {
    requires: ['beats.length > 0', 'fps > 0', 'seed > 0'],
    ensures: ['video.duration === durationMs', 'fingerprint === sha256(recipe)', 'decay === exp(-2*k*t)'],
    lerpDomain: [0, 1],
  },

  vibration: {
    durationMs: 300000,
    fps: 60,
    beats: [
      { t: 0,   tension: 0.10, act: 1, label: 'La madre le da la canasta y le dice que no se aparte del camino.' },
      { t: 40,  tension: 0.25, act: 1, label: 'Caperucita entra al bosque, sola, con la caperuza roja.' },
      { t: 90,  tension: 0.40, act: 2, label: 'El lobo aparece en el sendero. Habla con dulzura.' },
      { t: 140, tension: 0.55, act: 2, label: 'El lobo la convence de recoger flores. Caperucita se aparta del camino.' },
      { t: 180, tension: 0.95, act: 2, label: 'El lobo llega a la casa de la abuela. Se la traga. Se disfraza.' },
      { t: 220, tension: 0.85, act: 2, label: 'Caperucita llega. La puerta está abierta. Todo es extraño.' },
      { t: 260, tension: 0.90, act: 3, label: 'Los ojos, las orejas, las manos, la boca. El lobo salta.' },
      { t: 290, tension: 0.30, act: 3, label: 'El cazador abre la barriga. Salen vivas. Piedras. El lobo muere.' },
      { t: 300, tension: 0.10, act: 3, label: 'Caperucita promete no apartarse del camino.' },
    ],
  },

  polarity: {
    states: { sendero_visible: true, bosque_visible: true, casa_visible: true, peligro_lobo: false },
  },

  rhythm: {
    tensionCurve: 'ease-in-out',
    dissipationK: 0.02,
    decay: 'exp(-2*k*t)',
  },

  causeEffect: {
    tracks: [
      {
        id: 'cam',
        type: 'camera',
        keyframes: [
          { t: 0,   v: [0, 0, 10] },
          { t: 90,  v: [0.3, 0.1, 8] },
          { t: 180, v: [0.6, -0.2, 5] },
          { t: 260, v: [0.8, 0, 4] },
          { t: 300, v: [0, 0, 6] },
        ],
      },
      {
        id: 'music',
        type: 'audio',
        keyframes: [
          { t: 0,   v: 'cancion_camino' },
          { t: 90,  v: 'tema_lobo' },
          { t: 180, v: 'casa_silencio' },
          { t: 260, v: 'climax_salto' },
          { t: 290, v: 'triunfo_cazador' },
          { t: 300, v: 'moraleja_cierre' },
        ],
      },
    ],
    cues: [
      { t: 90,  track: 'cam', action: 'set', value: [0.3, 0.1, 8] },
      { t: 140, track: 'cam', action: 'set', value: 'flores_sendero' },
      { t: 180, track: 'cam', action: 'set', value: [1, 0, 4] },
      { t: 260, track: 'cam', action: 'emit', value: 'salto_lobo' },
      { t: 290, track: 'music', action: 'play', value: 'rescate_cazador' },
    ],
  },

  gender: {
    generator: 'xorshift32',
    container: { type: 'Float32Array', stride: 7, length: 16384 },
  },

  unity: {
    fingerprint: 'sha256:1637993af2a9e9e75486eb5ab6198ea6192a0e1fd1c01b1a43f6bccbadbece98',
    ledgerEntry: 'ledger:austro-grimm-001',
    snapshotAt: [0, 40, 90, 140, 180, 220, 260, 290, 300],
  },

  dimensioning: {
    inputType: 'mixed',
    layers: [
      { id: 'sendero',          depth: 0.10, physics: 'rigid',        material: 'matte',        triangleBudget: 2000 },
      { id: 'bosque_profundo', depth: 0.30, physics: 'viscoelastic', material: 'cauchy-glass', triangleBudget: 4500 },
      { id: 'casa_abuela',     depth: 0.50, physics: 'rigid',        material: 'matte',        triangleBudget: 2500 },
      { id: 'caperucita',      depth: 0.80, physics: 'viscoelastic', material: 'emissive',     triangleBudget: 3500 },
      { id: 'lobo',            depth: 0.85, physics: 'viscoelastic', material: 'cauchy-glass', triangleBudget: 3000 },
      { id: 'cazador',         depth: 0.90, physics: 'rigid',        material: 'matte',        triangleBudget: 1500 },
    ],
  },

  ambient: {
    type: 'forest',
    seed: 10457,
    params: {
      bosque_densidad: 0.8,
      luz_rayos: true,
      flores: 0.7,
      caperuza_rojo: '#B22222',
      lobo_pelaje: '#3A3A3A',
      casa_madera: '#5C4033',
    },
  },

  agents: {
    omega1: {
      systemInstruction: 'Eres OMEGA-1. Recibes el cuento de Caperucita Roja de los Grimm. Extraes los beats narrativos con su tensión, su acto, y una descripción de la imagen que corresponde a cada beat. No inventas. Sigues el cuento.',
      model: 'gemini',
      fallback: true,
    },
    arquitecto: {
      systemInstruction: 'Eres El Arquitecto. Recibes los beats. Construyes las capas del Teatro Dimensional: profundidad, física, material, presupuesto de triángulos. Cada capa corresponde a un elemento del cuento: el sendero, el bosque, la casa, Caperucita, el lobo, el cazador. Asignas colores y texturas del cuento.',
      model: 'gemini',
      fallback: true,
    },
    protocoloL2: {
      systemInstruction: 'Eres Protocolo L2. Verificas que los beats caben en la duración, que el pico está en el acto 2, que el final resuelve, que los snapshots están dentro de la duración. Si algo falla, rechazas.',
      model: 'gemini',
      fallback: true,
    },
  },

  output: {
    videoFile: 'video.mp4',
    fps: 60,
    durationMs: 300000,
    hasDepth: true,
  },

  universo: 'cuentos-vivos',

  adn: {
    cauchy: true,
    z3: true,
    determinismo: true,
    agentes: true,
    auditoria: true,
  },
};

export function validarRecipeBasico(r: Recipe): string[] {
  const errores: string[] = [];
  if (!validateStructure(r)) {
    errores.push("Falla validación estructural básica del Recipe");
  }
  errores.push(...invariantesSemanticas(r));
  return errores;
}
