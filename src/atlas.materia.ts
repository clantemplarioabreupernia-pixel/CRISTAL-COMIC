// src/atlas.materia.ts
// ─────────────────────────────────────────────────────────────────────────────
// Atlas de Materia — vocabulario de comportamiento para Sintergia
//
// Cada material declara 12 parámetros agrupados en 4 familias:
//   FÍSICA     (TejidoVivo):     cohesión, volumen, amortiguamiento, frecuencia, rigidez
//   ÓPTICA     (Sintergia):      colorBase, colorSecundario, textura, refracción
//   NARRATIVA  (acoplamiento):   respuestaViento, respuestaClimax, respuestaReposo
//   Z3         (restricciones):  cohesión/volumen/respiración en rango
//
// Los materiales son las claves mentales de Caperucita. Cada uno es una entrada
// del diccionario del método Sintergia. Un tercero no aprende TejidoVivo:
// aprende "capa_roja_lana".
// ─────────────────────────────────────────────────────────────────────────────

export type Textura =
  | "lana" | "pelo" | "madera" | "piel" | "tierra"
  | "cielo" | "tela" | "vidrio" | "hoja" | "mimbre";

export interface MaterialAtlas {
  id: string;
  nombre: string;
  claveMental: string;

  // FÍSICA
  cohesion: number;        // 0..1
  volumen: number;         // 0..1
  amortiguamiento: number; // 0..1
  frecuenciaRespiracion: number; // Hz
  rigidez: number;         // 0..1

  // ÓPTICA
  colorBase: [number, number, number];       // 0..1
  colorSecundario: [number, number, number]; // 0..1
  textura: Textura;
  refraccion: number;      // 0..1

  // NARRATIVA
  respuestaViento: number;  // 0..1
  respuestaClimax: number;  // 0..1
  respuestaReposo: number;  // 0..1

  // Z3
  restricciones: {
    cohesionMin: number;
    cohesionMax: number;
    volumenMin: number;
    volumenMax: number;
    respiracionMin: number;
    respiracionMax: number;
  };
}

// ── Paleta de Caperucita (del libro ilustrado, Grimm) ──────────────────────
const CARMESI:    [number, number, number] = [0.72, 0.11, 0.11]; // #b91c1c
const MUSGO:      [number, number, number] = [0.18, 0.28, 0.13]; // #2d4722
const TERRACOTA:  [number, number, number] = [0.80, 0.45, 0.25];
const CIELO:      [number, number, number] = [0.62, 0.75, 0.85];
const PIEL:       [number, number, number] = [0.92, 0.78, 0.68];
const CASTANO:    [number, number, number] = [0.35, 0.20, 0.12];
const GRIS_LOBO:  [number, number, number] = [0.38, 0.38, 0.42];
const BLANCO:     [number, number, number] = [0.95, 0.95, 0.92];
const AMBAR:      [number, number, number] = [0.85, 0.65, 0.15];
const VERDE_HOJA: [number, number, number] = [0.28, 0.45, 0.18];
const MARRON_TR:  [number, number, number] = [0.30, 0.20, 0.12];

// ── Atlas de los 15 materiales ─────────────────────────────────────────────
export const ATLAS_MATERIA: Record<string, MaterialAtlas> = {
  capa_roja_lana: {
    id: "capa_roja_lana",
    nombre: "La capa que la abuela tejió",
    claveMental: "La capa que la abuela tejió",
    cohesion: 0.70, volumen: 0.55, amortiguamiento: 0.88,
    frecuenciaRespiracion: 0.35, rigidez: 0.40,
    colorBase: CARMESI, colorSecundario: [0.55, 0.08, 0.08],
    textura: "lana", refraccion: 0.15,
    respuestaViento: 0.65, respuestaClimax: 0.55, respuestaReposo: 0.30,
    restricciones: {
      cohesionMin: 0.50, cohesionMax: 0.85,
      volumenMin: 0.35, volumenMax: 0.75,
      respiracionMin: 0.20, respiracionMax: 0.55,
    },
  },
  piel_nina: {
    id: "piel_nina", nombre: "Piel de niña", claveMental: "Piel de niña",
    cohesion: 0.85, volumen: 0.40, amortiguamiento: 0.92,
    frecuenciaRespiracion: 0.55, rigidez: 0.70,
    colorBase: PIEL, colorSecundario: [0.85, 0.65, 0.55],
    textura: "piel", refraccion: 0.25,
    respuestaViento: 0.10, respuestaClimax: 0.30, respuestaReposo: 0.15,
    restricciones: {
      cohesionMin: 0.75, cohesionMax: 0.95,
      volumenMin: 0.30, volumenMax: 0.55,
      respiracionMin: 0.40, respiracionMax: 0.70,
    },
  },
  pelo_castano: {
    id: "pelo_castano", nombre: "Pelo castaño", claveMental: "Pelo castaño",
    cohesion: 0.45, volumen: 0.50, amortiguamiento: 0.90,
    frecuenciaRespiracion: 0.30, rigidez: 0.20,
    colorBase: CASTANO, colorSecundario: [0.45, 0.28, 0.18],
    textura: "pelo", refraccion: 0.30,
    respuestaViento: 0.80, respuestaClimax: 0.60, respuestaReposo: 0.20,
    restricciones: {
      cohesionMin: 0.30, cohesionMax: 0.60,
      volumenMin: 0.35, volumenMax: 0.65,
      respiracionMin: 0.15, respiracionMax: 0.45,
    },
  },
  pelaje_lobo: {
    id: "pelaje_lobo", nombre: "Pelaje del lobo", claveMental: "El lobo del bosque",
    cohesion: 0.30, volumen: 0.70, amortiguamiento: 0.85,
    frecuenciaRespiracion: 0.75, rigidez: 0.15,
    colorBase: GRIS_LOBO, colorSecundario: [0.25, 0.25, 0.30],
    textura: "pelo", refraccion: 0.20,
    respuestaViento: 0.90, respuestaClimax: 0.95, respuestaReposo: 0.10,
    restricciones: {
      cohesionMin: 0.15, cohesionMax: 0.45,
      volumenMin: 0.50, volumenMax: 0.90,
      respiracionMin: 0.55, respiracionMax: 0.95,
    },
  },
  ojo_lobo: {
    id: "ojo_lobo", nombre: "Ojo de lobo", claveMental: "Ojo que ve en la oscuridad",
    cohesion: 0.95, volumen: 0.20, amortiguamiento: 0.95,
    frecuenciaRespiracion: 1.20, rigidez: 0.90,
    colorBase: AMBAR, colorSecundario: [0.60, 0.15, 0.05],
    textura: "vidrio", refraccion: 0.85,
    respuestaViento: 0.00, respuestaClimax: 0.40, respuestaReposo: 0.05,
    restricciones: {
      cohesionMin: 0.90, cohesionMax: 1.00,
      volumenMin: 0.10, volumenMax: 0.30,
      respiracionMin: 1.00, respiracionMax: 1.50,
    },
  },
  dientes_lobo: {
    id: "dientes_lobo", nombre: "Dientes del lobo", claveMental: "Dientes blancos",
    cohesion: 0.98, volumen: 0.15, amortiguamiento: 0.98,
    frecuenciaRespiracion: 0.10, rigidez: 0.98,
    colorBase: BLANCO, colorSecundario: [0.85, 0.85, 0.80],
    textura: "vidrio", refraccion: 0.60,
    respuestaViento: 0.00, respuestaClimax: 0.10, respuestaReposo: 0.00,
    restricciones: {
      cohesionMin: 0.95, cohesionMax: 1.00,
      volumenMin: 0.10, volumenMax: 0.20,
      respiracionMin: 0.00, respiracionMax: 0.20,
    },
  },
  vestido_abuela: {
    id: "vestido_abuela", nombre: "Vestido de la abuela", claveMental: "La abuela en la cama",
    cohesion: 0.60, volumen: 0.45, amortiguamiento: 0.90,
    frecuenciaRespiracion: 0.25, rigidez: 0.35,
    colorBase: [0.55, 0.45, 0.60], colorSecundario: [0.40, 0.30, 0.45],
    textura: "tela", refraccion: 0.10,
    respuestaViento: 0.20, respuestaClimax: 0.30, respuestaReposo: 0.40,
    restricciones: {
      cohesionMin: 0.45, cohesionMax: 0.75,
      volumenMin: 0.30, volumenMax: 0.60,
      respiracionMin: 0.10, respiracionMax: 0.40,
    },
  },
  madera_puerta: {
    id: "madera_puerta", nombre: "Madera de la puerta", claveMental: "La puerta de la casa",
    cohesion: 0.90, volumen: 0.35, amortiguamiento: 0.94,
    frecuenciaRespiracion: 0.05, rigidez: 0.85,
    colorBase: MARRON_TR, colorSecundario: [0.20, 0.12, 0.06],
    textura: "madera", refraccion: 0.05,
    respuestaViento: 0.05, respuestaClimax: 0.15, respuestaReposo: 0.05,
    restricciones: {
      cohesionMin: 0.80, cohesionMax: 0.98,
      volumenMin: 0.25, volumenMax: 0.45,
      respiracionMin: 0.00, respiracionMax: 0.15,
    },
  },
  tierra_bosque: {
    id: "tierra_bosque", nombre: "Tierra del bosque", claveMental: "El suelo que pisa",
    cohesion: 0.40, volumen: 0.60, amortiguamiento: 0.92,
    frecuenciaRespiracion: 0.02, rigidez: 0.30,
    colorBase: [0.28, 0.20, 0.12], colorSecundario: [0.18, 0.12, 0.08],
    textura: "tierra", refraccion: 0.02,
    respuestaViento: 0.00, respuestaClimax: 0.05, respuestaReposo: 0.02,
    restricciones: {
      cohesionMin: 0.25, cohesionMax: 0.55,
      volumenMin: 0.45, volumenMax: 0.75,
      respiracionMin: 0.00, respiracionMax: 0.10,
    },
  },
  hojas_arbol: {
    id: "hojas_arbol", nombre: "Hojas del árbol", claveMental: "Las hojas que susurran",
    cohesion: 0.35, volumen: 0.55, amortiguamiento: 0.88,
    frecuenciaRespiracion: 0.45, rigidez: 0.10,
    colorBase: VERDE_HOJA, colorSecundario: [0.15, 0.35, 0.10],
    textura: "hoja", refraccion: 0.20,
    respuestaViento: 0.95, respuestaClimax: 0.85, respuestaReposo: 0.15,
    restricciones: {
      cohesionMin: 0.20, cohesionMax: 0.50,
      volumenMin: 0.40, volumenMax: 0.70,
      respiracionMin: 0.30, respiracionMax: 0.60,
    },
  },
  tronco_arbol: {
    id: "tronco_arbol", nombre: "Tronco del árbol", claveMental: "El árbol que vigila",
    cohesion: 0.95, volumen: 0.30, amortiguamiento: 0.96,
    frecuenciaRespiracion: 0.03, rigidez: 0.95,
    colorBase: [0.22, 0.14, 0.08], colorSecundario: [0.15, 0.09, 0.05],
    textura: "madera", refraccion: 0.03,
    respuestaViento: 0.02, respuestaClimax: 0.08, respuestaReposo: 0.01,
    restricciones: {
      cohesionMin: 0.90, cohesionMax: 1.00,
      volumenMin: 0.20, volumenMax: 0.40,
      respiracionMin: 0.00, respiracionMax: 0.08,
    },
  },
  cielo_diafano: {
    id: "cielo_diafano", nombre: "Cielo diáfano", claveMental: "El cielo que respira",
    cohesion: 0.05, volumen: 0.85, amortiguamiento: 0.99,
    frecuenciaRespiracion: 0.08, rigidez: 0.00,
    colorBase: CIELO, colorSecundario: [0.80, 0.88, 0.95],
    textura: "cielo", refraccion: 0.95,
    respuestaViento: 0.40, respuestaClimax: 0.20, respuestaReposo: 0.30,
    restricciones: {
      cohesionMin: 0.00, cohesionMax: 0.15,
      volumenMin: 0.75, volumenMax: 0.95,
      respiracionMin: 0.05, respiracionMax: 0.20,
    },
  },
  luz_ventana: {
    id: "luz_ventana", nombre: "Luz de la ventana", claveMental: "La luz que entra",
    cohesion: 0.10, volumen: 0.30, amortiguamiento: 0.97,
    frecuenciaRespiracion: 0.60, rigidez: 0.00,
    colorBase: [0.95, 0.85, 0.55], colorSecundario: [0.85, 0.70, 0.40],
    textura: "vidrio", refraccion: 0.90,
    respuestaViento: 0.00, respuestaClimax: 0.50, respuestaReposo: 0.40,
    restricciones: {
      cohesionMin: 0.05, cohesionMax: 0.20,
      volumenMin: 0.20, volumenMax: 0.40,
      respiracionMin: 0.45, respiracionMax: 0.75,
    },
  },
  cesta_mimbre: {
    id: "cesta_mimbre", nombre: "Cesta de mimbre", claveMental: "La cesta de la abuela",
    cohesion: 0.75, volumen: 0.40, amortiguamiento: 0.93,
    frecuenciaRespiracion: 0.15, rigidez: 0.65,
    colorBase: [0.62, 0.45, 0.25], colorSecundario: [0.45, 0.30, 0.15],
    textura: "mimbre", refraccion: 0.08,
    respuestaViento: 0.10, respuestaClimax: 0.15, respuestaReposo: 0.20,
    restricciones: {
      cohesionMin: 0.60, cohesionMax: 0.85,
      volumenMin: 0.30, volumenMax: 0.50,
      respiracionMin: 0.05, respiracionMax: 0.25,
    },
  },
  flores_campo: {
    id: "flores_campo", nombre: "Flores del campo", claveMental: "Las flores del camino",
    cohesion: 0.50, volumen: 0.55, amortiguamiento: 0.89,
    frecuenciaRespiracion: 0.55, rigidez: 0.25,
    colorBase: [0.85, 0.55, 0.35], colorSecundario: [0.70, 0.30, 0.50],
    textura: "hoja", refraccion: 0.25,
    respuestaViento: 0.85, respuestaClimax: 0.50, respuestaReposo: 0.25,
    restricciones: {
      cohesionMin: 0.35, cohesionMax: 0.65,
      volumenMin: 0.40, volumenMax: 0.70,
      respiracionMin: 0.40, respiracionMax: 0.70,
    },
  },
};

// ── Helpers ────────────────────────────────────────────────────────────────
export function obtenerMaterial(id: string): MaterialAtlas | null {
  return ATLAS_MATERIA[id] ?? null;
}

export function listarMateriales(): string[] {
  return Object.keys(ATLAS_MATERIA);
}

// ── Verificación Z3 de un material contra el estado narrativo ──────────────
// Retorna las violaciones de restricciones. Si está vacío, el material es válido.
export function verificarMaterialEnEstado(
  material: MaterialAtlas,
  estado: "reposo" | "transición" | "clímax"
): string[] {
  const errores: string[] = [];
  const r = material.restricciones;

  if (material.cohesion < r.cohesionMin || material.cohesion > r.cohesionMax) {
    errores.push(
      `${material.id}: cohesión ${material.cohesion} fuera de [${r.cohesionMin}, ${r.cohesionMax}]`
    );
  }
  if (material.volumen < r.volumenMin || material.volumen > r.volumenMax) {
    errores.push(
      `${material.id}: volumen ${material.volumen} fuera de [${r.volumenMin}, ${r.volumenMax}]`
    );
  }
  if (
    material.frecuenciaRespiracion < r.respiracionMin ||
    material.frecuenciaRespiracion > r.respiracionMax
  ) {
    errores.push(
      `${material.id}: respiración ${material.frecuenciaRespiracion} fuera de [${r.respiracionMin}, ${r.respiracionMax}]`
    );
  }

  // Reglas narrativas
  if (estado === "clímax" && material.respuestaClimax < 0.2) {
    errores.push(`${material.id}: en clímax debería responder más (respuestaClimax=${material.respuestaClimax})`);
  }
  if (estado === "reposo" && material.respuestaReposo < 0.02 && material.id !== "cielo_diafano") {
    errores.push(`${material.id}: en reposo debería tener alguna presencia`);
  }

  return errores;
}
