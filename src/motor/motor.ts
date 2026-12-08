// src/motor/motor.ts
// Fachada del motor Q-Omega.
// Une: léxico + compositor + verificador + ejecutor + aprendiz.
// Una sola función: ejecutarCristal(intencion, recipe) → .cristal

import {
  LEXICO_CINE_V1,
  validarLexico,
  type LexicoCine,
} from "./lexico.cine";
import { Compositor, type Intencion, type Pipeline } from "./compositor";
import {
  verificarComposicion,
  type CertificadoComposicion,
} from "./verificador.composicion";
import {
  ejecutarPipeline,
  type ProgresoEjecucion,
  type ResultadoEjecucion,
} from "./ejecutor";
import { Aprendiz, type CombinacionAprendida } from "./aprendiz";
import type { Recipe } from "../comic.schema";

export interface OpcionesMotor {
  lexico?: LexicoCine;
  fps?: number;
  width?: number;
  height?: number;
  onProgreso?: (p: ProgresoEjecucion) => void;
}

export interface ResultadoMotor {
  pipeline: Pipeline;
  certificado: CertificadoComposicion;
  ejecucion: ResultadoEjecucion;
  combinacionAprendida: CombinacionAprendida;
}

export class MotorQOmega {
  private lexico: LexicoCine;
  private compositor: Compositor;
  private aprendiz: Aprendiz;
  private fps: number;
  private width: number;
  private height: number;
  private onProgreso?: (p: ProgresoEjecucion) => void;

  constructor(opciones: OpcionesMotor = {}) {
    this.lexico = opciones.lexico ?? LEXICO_CINE_V1;

    // Validar léxico al instanciar
    const errores = validarLexico(this.lexico);
    if (errores.length > 0) {
      throw new Error(`Léxico inválido: ${errores.join("; ")}`);
    }

    this.compositor = new Compositor(this.lexico);
    this.aprendiz = new Aprendiz();
    this.fps = opciones.fps ?? 10;
    this.width = opciones.width ?? 1280;
    this.height = opciones.height ?? 720;
    this.onProgreso = opciones.onProgreso;
  }

  async ejecutarCristal(
    intencion: Intencion,
    recipe: Recipe
  ): Promise<ResultadoMotor> {
    // ── Fase 1: Componer pipeline ──────────────────────────────────────────
    this.onProgreso?.({
      fase: "componiendo",
      detalle: `Intención: ${intencion.descripcion}`,
      porcentaje: 0,
    });
    const pipeline = this.compositor.componer(intencion);
    if (!pipeline.valido) {
      throw new Error(`No se pudo componer pipeline: ${pipeline.razon}`);
    }

    // ── Fase 2: Verificar composición + guion (Z3) ─────────────────────────
    this.onProgreso?.({
      fase: "verificando",
      detalle: "Z3 sobre pipeline + guion",
      porcentaje: 5,
    });
    const certificado = await verificarComposicion(pipeline, recipe);
    if (!certificado.valido) {
      throw new Error(
        `Composición inválida (${certificado.salida}): ${certificado.errores.join("; ")}`
      );
    }

    // ── Fase 3: Ejecutar pipeline ──────────────────────────────────────────
    const ejecucion = await ejecutarPipeline(
      pipeline,
      recipe,
      this.fps,
      this.width,
      this.height,
      this.onProgreso
    );

    // ── Fase 4: Aprender ───────────────────────────────────────────────────
    const combinacionAprendida = this.aprendiz.aprender(pipeline, ejecucion);

    return { pipeline, certificado, ejecucion, combinacionAprendida };
  }

  exportarAprendizaje(): string {
    return this.aprendiz.exportar();
  }

  getEstadoAprendiz() {
    return this.aprendiz.getEstado();
  }
}
