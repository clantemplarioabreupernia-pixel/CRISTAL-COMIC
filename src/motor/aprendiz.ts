// src/motor/aprendiz.ts
// Persiste combinaciones exitosas en el léxico.
// Mejora sobre la versión anterior:
//   - Deduplicación por hash del pipeline (no por intención)
//   - Persistencia a JSON
//   - Estadísticas de uso
//   - Historial completo

import type { Pipeline } from "./compositor";
import type { ResultadoEjecucion } from "./ejecutor";

export interface CombinacionAprendida {
  id: string;
  intencion: string;
  herramientas: string[];
  pipelineHash: string;
  cristalSha256: string;
  cristalBytes: number;
  framesGenerados: number;
  selloResonancia: string;
  fecha: string;
  usos: number;
}

export interface EstadoAprendiz {
  version: string;
  combinaciones: CombinacionAprendida[];
  estadisticas: {
    totalEjecuciones: number;
    combinacionesUnicas: number;
    ultimaEjecucion: string | null;
  };
}

function hashPipeline(pipeline: Pipeline): string {
  const payload = pipeline.herramientas.map((h) => h.id).join("→");
  let h = 2166136261 >>> 0;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export class Aprendiz {
  private estado: EstadoAprendiz;

  constructor(estadoInicial?: EstadoAprendiz) {
    this.estado = estadoInicial ?? {
      version: "1.0.0",
      combinaciones: [],
      estadisticas: {
        totalEjecuciones: 0,
        combinacionesUnicas: 0,
        ultimaEjecucion: null,
      },
    };
  }

  aprender(pipeline: Pipeline, resultado: ResultadoEjecucion): CombinacionAprendida {
    const pipelineHash = hashPipeline(pipeline);
    const fecha = new Date().toISOString();

    // Buscar si ya existe esta combinación
    const existente = this.estado.combinaciones.find(
      (c) => c.pipelineHash === pipelineHash
    );

    if (existente) {
      // Incrementar usos y actualizar último sha256
      existente.usos++;
      existente.cristalSha256 = resultado.sha256;
      existente.cristalBytes = resultado.cristalBytes;
      existente.fecha = fecha;
      this.estado.estadisticas.totalEjecuciones++;
      this.estado.estadisticas.ultimaEjecucion = fecha;
      return existente;
    }

    // Nueva combinación
    const nueva: CombinacionAprendida = {
      id: `comb-${this.estado.combinaciones.length + 1}`,
      intencion: pipeline.intencion.descripcion,
      herramientas: pipeline.herramientas.map((h) => h.id),
      pipelineHash,
      cristalSha256: resultado.sha256,
      cristalBytes: resultado.cristalBytes,
      framesGenerados: resultado.framesGenerados,
      selloResonancia: resultado.selloResonancia,
      fecha,
      usos: 1,
    };

    this.estado.combinaciones.push(nueva);
    this.estado.estadisticas.totalEjecuciones++;
    this.estado.estadisticas.combinacionesUnicas =
      this.estado.combinaciones.length;
    this.estado.estadisticas.ultimaEjecucion = fecha;

    return nueva;
  }

  buscarCombinacion(pipeline: Pipeline): CombinacionAprendida | null {
    const hash = hashPipeline(pipeline);
    return this.estado.combinaciones.find((c) => c.pipelineHash === hash) ?? null;
  }

  exportar(): string {
    return JSON.stringify(this.estado, null, 2);
  }

  importar(json: string): void {
    this.estado = JSON.parse(json) as EstadoAprendiz;
  }

  getEstado(): EstadoAprendiz {
    return this.estado;
  }
}
