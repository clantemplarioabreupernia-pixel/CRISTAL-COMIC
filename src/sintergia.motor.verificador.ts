// src/sintergia.motor.verificador.ts
// Verificador REAL con Z3. Genera SMT-LIB2 ejecutable.
// Usa el paquete npm "z3-solver" (WASM, funciona en Node y browser).

import type { Recipe } from "./comic.schema";

export interface ResultadoVerificacion {
  valido: boolean;
  smtScript: string;
  salidaSolver: string;
  errores: string[];
  invariantesEvaluados: Array<{
    nombre: string;
    cumplido: boolean;
    detalle: string;
  }>;
  /** Alias para compatibilidad */
  renderizable?: boolean;
  status?: string;
  smt2?: string;
}

export function extraerBeats(guion: any, duracionTotalSeg: number): Array<{
  duracion: number;
  intensidad: number;
  descripcion?: string;
  material?: string;
  figura?: string;
}> {
  if (Array.isArray(guion.beats)) {
    return guion.beats.map((b: any) => ({
      duracion: Number(b.duracion ?? 1),
      intensidad: Number(b.intensidad ?? b.tension ?? 0.5),
      descripcion: b.descripcion ?? b.label,
      material: b.material,
      figura: b.figura,
    }));
  }
  if (guion.vibration?.beats && Array.isArray(guion.vibration.beats)) {
    const raw = guion.vibration.beats;
    return raw.map((b: any, i: number) => {
      const nextT = i < raw.length - 1 ? raw[i + 1].t : duracionTotalSeg;
      const dur = Math.max(0.01, nextT - b.t);
      return {
        duracion: dur,
        intensidad: b.tension ?? 0.5,
        descripcion: b.label,
        material: b.material ?? (b.tension > 0.75 ? "caperuza_roja" : undefined),
        figura: b.figura ?? (b.tension < 0.35 ? "bosque_profundo" : undefined),
      };
    });
  }
  return [];
}

export async function verificarGuionConZ3(
  guion: Recipe,
  duracionSegOpcional?: number
): Promise<ResultadoVerificacion> {
  const duracionMs = guion.vibration?.durationMs ?? (duracionSegOpcional ? Math.round(duracionSegOpcional * 1000) : 300000);
  const fps = guion.vibration?.fps ?? 30;
  const beats = guion.vibration?.beats ?? [];
  const errores: string[] = [];
  const invariantes: Array<{ nombre: string; cumplido: boolean; detalle: string }> = [];

  // ── 1. Construir SMT-LIB2 ────────────────────────────────────────────────
  const smtLines: string[] = [
    "; ═══════════════════════════════════════════════════════════════",
    "; Certificado formal Z3 — Q-Omega / Cristal Comics",
    "; Lógica: QF_LIA (Aritmética Lineal Entera, sin cuantificadores)",
    "; ═══════════════════════════════════════════════════════════════",
    "(set-logic QF_LIA)",
    "(set-option :produce-models true)",
    "",
    "; ─── Duración total ─────────────────────────────────────────",
    "(declare-const duracion_ms Int)",
    `(assert (= duracion_ms ${duracionMs}))`,
    "(assert (> duracion_ms 0))",
    "",
    "; ─── FPS ────────────────────────────────────────────────────",
    "(declare-const fps Int)",
    `(assert (= fps ${fps}))`,
    "(assert (> fps 0))",
    "",
    "; ─── Beats ──────────────────────────────────────────────────",
  ];

  // Declarar cada beat
  beats.forEach((b, i) => {
    const tension = Math.round(b.tension * 1000); // milésimas
    smtLines.push(`; Beat ${i}: ${b.label ?? "(sin label)"}`);
    smtLines.push(`(declare-const b_${i}_t Int)`);
    smtLines.push(`(declare-const b_${i}_tension Int)`);
    smtLines.push(`(assert (= b_${i}_t ${Math.round(b.t * 1000)}))`);
    smtLines.push(`(assert (= b_${i}_tension ${tension}))`);
    smtLines.push(`(assert (>= b_${i}_tension 0))`);
    smtLines.push(`(assert (<= b_${i}_tension 1000))`);
    smtLines.push("");
  });

  // Axioma de clímax: al menos un beat con tensión >= 800 milésimas (0.8)
  const orClimax = beats.map((_, i) => `(>= b_${i}_tension 800)`).join(" ");
  smtLines.push("; Axioma de clímax: al menos un beat con tensión >= 0.8");
  smtLines.push(`(assert (or ${orClimax}))`);
  smtLines.push("");

  smtLines.push("(check-sat)");
  smtLines.push("(get-model)");

  const smtScript = smtLines.join("\n");

  // ── 2. Verificar con Z3 real ─────────────────────────────────────────────
  let salidaSolver = "unknown";
  let valido = false;

  try {
    // Import dinámico (z3-solver es WASM, tarda en cargar)
    const { init } = await import("z3-solver");
    const { Context } = await init();
    const { Solver, Int, Bool, Or } = new Context("main");

    const solver = new Solver();

    // Duración
    const duracion = Int.const("duracion_ms");
    solver.add(duracion.eq(duracionMs));
    solver.add(duracion.gt(0));

    // FPS
    const fpsC = Int.const("fps");
    solver.add(fpsC.eq(fps));
    solver.add(fpsC.gt(0));

    // Beats
    beats.forEach((b, i) => {
      const tension = Math.round(b.tension * 1000);
      const tBeat = Int.const(`b_${i}_t`);
      const tTension = Int.const(`b_${i}_tension`);
      solver.add(tBeat.eq(Math.round(b.t * 1000)));
      solver.add(tTension.eq(tension));
      solver.add(tTension.ge(0));
      solver.add(tTension.le(1000));
    });

    // Axioma de clímax
    const climaxTerms = beats.map((_, i) =>
      Int.const(`b_${i}_tension`).ge(800)
    );
    solver.add(climaxTerms.length > 0 ? (climaxTerms.length === 1 ? climaxTerms[0] : Or(...climaxTerms)) : Bool.val(false));

    // Check
    const result = await solver.check();
    salidaSolver = result.toString();

    if (result === "sat") {
      valido = true;
      invariantes.push({
        nombre: "Z3SolverSAT",
        cumplido: true,
        detalle: `Z3 respondió SAT (${smtScript.length} bytes SMT-LIB2 generados)`,
      });
    } else {
      errores.push(`Z3 respondió ${result}`);
      invariantes.push({
        nombre: "Z3SolverSAT",
        cumplido: false,
        detalle: `Z3 respondió ${result}`,
      });
    }
  } catch (e: any) {
    // Si z3-solver no está instalado o falla, hacer verificación sintáctica de fallback
    errores.push(`Z3 no disponible: ${e?.message ?? e}. Ejecutar: npm install z3-solver`);
    invariantes.push({
      nombre: "Z3SolverSAT",
      cumplido: false,
      detalle: `Z3 no disponible: ${e?.message ?? e}`,
    });

    // Fallback: verificación manual de los invariantes
    const tieneClimax = beats.some((b) => b.tension >= 0.8);
    const duracionValida = duracionMs > 0 && fps > 0;
    valido = tieneClimax && duracionValida;
    salidaSolver = valido ? "sat (fallback manual)" : "unsat (fallback manual)";
  }

  // ── 3. Invariantes adicionales (manuales) ────────────────────────────────
  if (duracionMs <= 0) {
    errores.push("duracion_ms debe ser > 0");
    invariantes.push({ nombre: "DuracionPositiva", cumplido: false, detalle: `duracion=${duracionMs}` });
  } else {
    invariantes.push({ nombre: "DuracionPositiva", cumplido: true, detalle: `duracion=${duracionMs}ms` });
  }

  if (fps <= 0) {
    errores.push("fps debe ser > 0");
    invariantes.push({ nombre: "FPSPositivo", cumplido: false, detalle: `fps=${fps}` });
  } else {
    invariantes.push({ nombre: "FPSPositivo", cumplido: true, detalle: `fps=${fps}` });
  }

  const tieneClimax = beats.some((b) => b.tension >= 0.8);
  invariantes.push({
    nombre: "ClimaxPresente",
    cumplido: tieneClimax,
    detalle: tieneClimax ? "Al menos un beat con tensión >= 0.8" : "Sin clímax",
  });
  if (!tieneClimax) errores.push("Sin beat de clímax (tension >= 0.8)");

  const beatsOrdenados = beats.every((b, i) => i === 0 || b.t >= beats[i - 1].t);
  invariantes.push({
    nombre: "BeatsOrdenados",
    cumplido: beatsOrdenados,
    detalle: beatsOrdenados ? "Beats en orden temporal" : "Beats desordenados",
  });
  if (!beatsOrdenados) errores.push("Beats no ordenados por tiempo");

  const tensionesValidas = beats.every((b) => b.tension >= 0 && b.tension <= 1);
  invariantes.push({
    nombre: "TensionesEnRango",
    cumplido: tensionesValidas,
    detalle: tensionesValidas ? "Todas en [0,1]" : "Alguna fuera de rango",
  });
  if (!tensionesValidas) errores.push("Alguna tensión fuera de [0,1]");

  const esValido = valido && errores.length === 0;
  return {
    valido: esValido,
    renderizable: esValido,
    status: esValido ? "sat" : "unsat",
    smtScript,
    smt2: smtScript,
    salidaSolver,
    errores,
    invariantesEvaluados: invariantes,
  };
}

// Alias para compatibilidad con código existente
export const verificarGuion = verificarGuionConZ3;
