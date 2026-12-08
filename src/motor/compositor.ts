// src/motor/compositor.ts
// Compone pipelines según la intención.
// Mejora sobre la versión anterior:
//   - Composición canónica por dominio
//   - Fallback a composición greedy si el canónico falla
//   - Validación de encadenamiento por tipo de dato
//   - Detección de ciclos
//   - Puntuación de pipelines (para elegir el mejor)

import {
  type LexicoCine,
  type HerramientaCine,
  type TipoDato,
  obtenerHerramienta,
} from "./lexico.cine";

export type Dominio = "cine";
export type TipoObra = "caperucita" | "zapato3" | "generico";

export interface Intencion {
  descripcion: string;
  dominio: Dominio;
  tipoObra: TipoObra;
  parametros: Record<string, unknown>;
}

export interface Pipeline {
  intencion: Intencion;
  herramientas: HerramientaCine[];
  valido: boolean;
  puntuacion: number;
  razon?: string;
}

// ── Orden canónico por tipo de obra ────────────────────────────────────────
const ORDEN_CANONICO: Record<TipoObra, string[]> = {
  caperucita: [
    "compilador-caperucita",
    "verificador-guion",
    "simulador-tejido",
    "capturador-sintergia",
    "codificador-ffmpeg",
    "packer-cristal",
  ],
  zapato3: [
    // mismo pipeline, pero el compilador es de audio (se agrega en el futuro)
    "verificador-guion",
    "simulador-tejido",
    "capturador-sintergia",
    "codificador-ffmpeg",
    "packer-cristal",
  ],
  generico: [
    "verificador-guion",
    "simulador-tejido",
    "capturador-sintergia",
    "codificador-ffmpeg",
    "packer-cristal",
  ],
};

export class Compositor {
  constructor(private lexico: LexicoCine) {}

  /**
   * Compone un pipeline a partir de una intención.
   * Primero intenta el orden canónico. Si falla, intenta greedy.
   */
  componer(intencion: Intencion): Pipeline {
    // 1. Intento canónico
    const canonico = this.componerCanonico(intencion);
    if (canonico.valido) return canonico;

    // 2. Fallback: composición greedy desde el compilador
    const greedy = this.componerGreedy(intencion);
    if (greedy.valido) return greedy;

    // 3. Ninguno funciona
    return {
      intencion,
      herramientas: [],
      valido: false,
      puntuacion: 0,
      razon: `No se pudo componer pipeline: ${canonico.razon}; ${greedy.razon}`,
    };
  }

  // ── Composición canónica ─────────────────────────────────────────────────
  private componerCanonico(intencion: Intencion): Pipeline {
    const orden = ORDEN_CANONICO[intencion.tipoObra];
    const herramientas: HerramientaCine[] = [];

    for (const id of orden) {
      const h = obtenerHerramienta(this.lexico, id);
      if (!h) {
        return {
          intencion,
          herramientas: [],
          valido: false,
          puntuacion: 0,
          razon: `Herramienta no encontrada en léxico: ${id}`,
        };
      }
      herramientas.push(h);
    }

    return this.validarPipeline(intencion, herramientas);
  }

  // ── Composición greedy: desde "texto-grimm" hasta "cristal" ──────────────
  private componerGreedy(intencion: Intencion): Pipeline {
    const disponibles = [...this.lexico.herramientas];
    const usadas: HerramientaCine[] = [];
    const usadasIds = new Set<string>();

    // Buscar el punto de partida (herramienta que acepte "texto-grimm" o "recipe")
    const inicio = disponibles.find(
      (h) => h.tipo === "compilador" && h.entradas.includes("texto-grimm")
    );
    if (!inicio) {
      return {
        intencion,
        herramientas: [],
        valido: false,
        puntuacion: 0,
        razon: "No hay compilador con entrada texto-grimm",
      };
    }

    usadas.push(inicio);
    usadasIds.add(inicio.id);

    // Encadenar hasta llegar a "cristal"
    let salidaActual: TipoDato[] = [...inicio.salidas];
    let maxIteraciones = 10;

    while (maxIteraciones-- > 0) {
      if (salidaActual.includes("cristal")) break;

      const siguiente = disponibles.find(
        (h) =>
          !usadasIds.has(h.id) &&
          h.entradas.some((e) => salidaActual.includes(e))
      );

      if (!siguiente) break;

      usadas.push(siguiente);
      usadasIds.add(siguiente.id);
      salidaActual = [...new Set([...salidaActual, ...siguiente.salidas])];
    }

    if (!salidaActual.includes("cristal")) {
      return {
        intencion,
        herramientas: usadas,
        valido: false,
        puntuacion: 0,
        razon: "Greedy no alcanzó 'cristal'",
      };
    }

    return this.validarPipeline(intencion, usadas);
  }

  // ── Validación de encadenamiento por tipo ────────────────────────────────
  private validarPipeline(
    intencion: Intencion,
    herramientas: HerramientaCine[]
  ): Pipeline {
    if (herramientas.length === 0) {
      return {
        intencion,
        herramientas: [],
        valido: false,
        puntuacion: 0,
        razon: "Pipeline vacío",
      };
    }

    // Detectar ciclos
    const ids = new Set<string>();
    for (const h of herramientas) {
      if (ids.has(h.id)) {
        return {
          intencion,
          herramientas,
          valido: false,
          puntuacion: 0,
          razon: `Ciclo detectado: ${h.id} aparece dos veces`,
        };
      }
      ids.add(h.id);
    }

    // Validar encadenamiento
    for (let i = 0; i < herramientas.length - 1; i++) {
      const salidas = herramientas[i].salidas;
      const entradasSiguiente = herramientas[i + 1].entradas;
      const hayMatch = salidas.some((s) => entradasSiguiente.includes(s));
      if (!hayMatch) {
        return {
          intencion,
          herramientas,
          valido: false,
          puntuacion: 0,
          razon: `Encadenamiento roto entre ${herramientas[i].id} y ${herramientas[i + 1].id}`,
        };
      }
    }

    // Validar que la última herramienta produzca "cristal"
    const ultima = herramientas[herramientas.length - 1];
    if (!ultima.salidas.includes("cristal")) {
      return {
        intencion,
        herramientas,
        valido: false,
        puntuacion: 0,
        razon: `Última herramienta (${ultima.id}) no produce 'cristal'`,
      };
    }

    // Puntuación: cuantas menos herramientas, más eficiente
    const puntuacion = 1000 / herramientas.length;

    return {
      intencion,
      herramientas,
      valido: true,
      puntuacion,
    };
  }
}
