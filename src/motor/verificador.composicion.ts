// src/motor/verificador.composicion.ts
// Verifica que el pipeline compuesto es válido.
// Mejora sobre la versión anterior:
//   - Verifica DOS cosas: la composición Y el guion
//   - Genera SMT2 que incluye la estructura del pipeline
//   - Retorna un certificado verificable

import type { Pipeline } from "./compositor";
import type { Recipe } from "../comic.schema";
import { verificarGuion } from "../sintergia.motor.verificador";
import { validarRecipeBasico } from "../comic.schema";

export interface CertificadoComposicion {
  valido: boolean;
  pipelineValido: boolean;
  guionValido: boolean;
  smt2: string;
  salida: "SAT" | "UNSAT";
  errores: string[];
  invariantes: Array<{ nombre: string; cumplido: boolean; detalle: string }>;
}

export async function verificarComposicion(
  pipeline: Pipeline,
  recipe: Recipe
): Promise<CertificadoComposicion> {
  const errores: string[] = [];
  const invariantes: Array<{ nombre: string; cumplido: boolean; detalle: string }> = [];

  // ── 1. Verificar estructura del pipeline ─────────────────────────────────
  const pipelineValido = pipeline.valido && pipeline.herramientas.length > 0;
  invariantes.push({
    nombre: "PipelineCompuesto",
    cumplido: pipelineValido,
    detalle: pipelineValido
      ? `${pipeline.herramientas.length} herramientas encadenadas`
      : pipeline.razon ?? "pipeline inválido",
  });
  if (!pipelineValido) errores.push(pipeline.razon ?? "pipeline inválido");

  // ── 2. Verificar el guion con Z3 (delegado) ──────────────────────────────
  const verificacionGuion = await verificarGuion(recipe);
  invariantes.push(...(verificacionGuion.invariantesEvaluados ?? []));
  if (!verificacionGuion.valido) {
    errores.push(...verificacionGuion.errores);
  }

  // ── 3. Verificación básica del Recipe (redundante con Z3, pero barata) ───
  const erroresBasicos = validarRecipeBasico(recipe);
  invariantes.push({
    nombre: "RecipeBasicoValido",
    cumplido: erroresBasicos.length === 0,
    detalle: erroresBasicos.length === 0
      ? "Recipe cumple invariantes básicos"
      : erroresBasicos.join("; "),
  });
  if (erroresBasicos.length > 0) errores.push(...erroresBasicos);

  // ── 4. Construir SMT2 completo (pipeline + guion) ────────────────────────
  const smt2 = generarSmt2Composicion(pipeline, recipe);

  const guionValido = verificacionGuion.valido && erroresBasicos.length === 0;
  const valido = pipelineValido && guionValido;

  return {
    valido,
    pipelineValido,
    guionValido,
    smt2,
    salida: valido ? "SAT" : "UNSAT",
    errores,
    invariantes,
  };
}

function generarSmt2Composicion(pipeline: Pipeline, recipe: Recipe): string {
  const lineas: string[] = [
    "; ═══════════════════════════════════════════════════════════",
    "; Certificado de Composición Q-Omega / Cristal Comics",
    "; Verifica: pipeline + guion + clímax",
    "; ═══════════════════════════════════════════════════════════",
    "(set-logic QF_LIA)",
    "(set-option :produce-models true)",
    "",
    "; ─── Pipeline ───────────────────────────────────────────────",
    `(declare-const num_herramientas Int)`,
    `(assert (= num_herramientas ${pipeline.herramientas.length}))`,
    `(assert (> num_herramientas 0))`,
    "",
    "; ─── Guion ──────────────────────────────────────────────────",
    `(declare-const duracion_ms Int)`,
    `(assert (= duracion_ms ${recipe.vibration.durationMs}))`,
    `(assert (> duracion_ms 0))`,
    "",
    `(declare-const fps Int)`,
    `(assert (= fps ${recipe.vibration.fps}))`,
    `(assert (> fps 0))`,
    "",
  ];

  // Un beat por cada beat del guion
  recipe.vibration.beats.forEach((b, i) => {
    lineas.push(`; Beat ${i}: ${b.label ?? "(sin label)"}`);
    lineas.push(`(declare-const b_${i}_tension Int)`);
    lineas.push(`(assert (= b_${i}_tension ${Math.round(b.tension * 100)}))`);
    lineas.push(`(assert (>= b_${i}_tension 0))`);
    lineas.push(`(assert (<= b_${i}_tension 100))`);
    lineas.push("");
  });

  // Axioma de clímax
  const orClimax = recipe.vibration.beats
    .map((_, i) => `(>= b_${i}_tension 80)`)
    .join(" ");
  lineas.push("; Axioma de clímax: al menos un beat con tensión >= 80");
  lineas.push(`(assert (or ${orClimax}))`);
  lineas.push("");
  lineas.push("(check-sat)");
  lineas.push("(get-model)");

  return lineas.join("\n");
}
