// src/tejido.atlas.ts
// ─────────────────────────────────────────────────────────────────────────────
// Adaptador TejidoVivo ← Atlas de Materia
//
// Conecta el modelo físico-perceptual de TejidoVivo con los 15 materiales
// del Atlas de Caperucita.
//
// En lugar de una paleta estática hardcodeada, cada Beat de Sintergia modula
// la cohesión, el volumen, la amortiguación y los colores del tejido basándose
// en el material activo del relato.
// ─────────────────────────────────────────────────────────────────────────────

import { ATLAS_MATERIA, obtenerMaterial, type MaterialAtlas } from "./atlas.materia";
import type { BeatSintergia, EstadoNarrativo } from "./engine/TejidoVivo";

export interface BeatConAtlas extends BeatSintergia {
  materialId?: string;
  material?: MaterialAtlas;
}

/**
 * Mapeo canónico de escenas/beats de Caperucita Roja a materiales del Atlas.
 */
export const MAPA_BEATS_CAPERUCITA: Record<number, string> = {
  0: "cesta_mimbre",   // Beat 1: Madre da canasta y consejos
  1: "tierra_bosque",  // Beat 2: Caperucita entra al bosque
  2: "pelaje_lobo",    // Beat 3: Encuentro con el lobo en el sendero
  3: "flores_campo",   // Beat 4: Recogiendo flores en el claro
  4: "madera_puerta",  // Beat 5: El lobo llega a la casa de la abuela
  5: "luz_ventana",    // Beat 6: Caperucita llega a la casa
  6: "dientes_lobo",   // Beat 7: El clímax (¡Qué dientes tan grandes!)
  7: "capa_roja_lana", // Beat 8: Rescate del cazador
  8: "cielo_diafano",  // Beat 9: Celebración y resolución
};

/**
 * Enriquece un arreglo de beats de Sintergia con los parámetros ópticos y físicos
 * del Atlas de Materia.
 */
export function enriquecerBeatsConAtlas(
  beats: BeatSintergia[],
  mapeoPersonalizado?: Record<number, string>
): BeatConAtlas[] {
  const mapa = mapeoPersonalizado ?? MAPA_BEATS_CAPERUCITA;

  return beats.map((b) => {
    const matId = mapa[b.idx] ?? "capa_roja_lana";
    const material = obtenerMaterial(matId) ?? ATLAS_MATERIA["capa_roja_lana"];

    // Interpolar color base y secundario según estado narrativo
    let factorColorSec = 0.2;
    if (b.estado === "transición") factorColorSec = 0.4;
    if (b.estado === "clímax") factorColorSec = 0.65;

    const colorMezclado: [number, number, number] = [
      material.colorBase[0] * (1 - factorColorSec) + material.colorSecundario[0] * factorColorSec,
      material.colorBase[1] * (1 - factorColorSec) + material.colorSecundario[1] * factorColorSec,
      material.colorBase[2] * (1 - factorColorSec) + material.colorSecundario[2] * factorColorSec,
    ];

    return {
      ...b,
      materialId: material.id,
      material,
      color: colorMezclado,
    };
  });
}

/**
 * Obtiene los modificadores físicos del Atlas para un beat específico.
 */
export function obtenerParametrosFisicosMaterial(
  material: MaterialAtlas,
  estado: EstadoNarrativo
): {
  cohesion: number;
  volumen: number;
  amortiguamiento: number;
  frecuencia: number;
} {
  let multCohesion = 1.0;
  let multVolumen = 1.0;

  if (estado === "clímax") {
    multCohesion = 0.5 + material.rigidez * 0.3;
    multVolumen = 1.3 + material.respuestaClimax * 0.2;
  } else if (estado === "transición") {
    multCohesion = 0.75 + material.rigidez * 0.2;
    multVolumen = 1.15;
  } else {
    multCohesion = 0.9 + material.rigidez * 0.1;
    multVolumen = 0.95 + material.respuestaReposo * 0.1;
  }

  return {
    cohesion: Math.max(0.05, Math.min(1.0, material.cohesion * multCohesion)),
    volumen: Math.max(0.1, Math.min(1.0, material.volumen * multVolumen)),
    amortiguamiento: material.amortiguamiento,
    frecuencia: material.frecuenciaRespiracion,
  };
}
