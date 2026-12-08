// src/motor/lexico.cine.ts
// Declaración de herramientas del dominio cine.
// Versionado. Persistible. Validable. Mejora sobre la versión anterior:
//   - Tipos de datos explícitos (no strings sueltos)
//   - Persistencia a JSON
//   - Validación de integridad
//   - Hash del léxico para detectar cambios

export type TipoDato =
  | "texto-grimm"
  | "recipe"
  | "verificacion-sat"
  | "estado-tejido"
  | "frames"
  | "sello-resonancia"
  | "ledger"
  | "video-mp4"
  | "audio-wav"
  | "cristal";

export type TipoHerramienta =
  | "compilador"
  | "verificador"
  | "simulador"
  | "capturador"
  | "codificador"
  | "empaquetador";

export interface HerramientaCine {
  id: string;
  tipo: TipoHerramienta;
  entradas: TipoDato[];
  salidas: TipoDato[];
  archivo: string;
  funcion: string;
  verificado: boolean;
  version: string;
}

export interface LexicoCine {
  version: string;
  dominio: "cine";
  herramientas: HerramientaCine[];
  hash: string;
}

export const LEXICO_CINE_V1: LexicoCine = {
  version: "1.0.0",
  dominio: "cine",
  herramientas: [
    {
      id: "compilador-caperucita",
      tipo: "compilador",
      entradas: ["texto-grimm"],
      salidas: ["recipe"],
      archivo: "src/comic.compiler.ts",
      funcion: "compilarCaperucitaCap1",
      verificado: false,
      version: "1.0.0",
    },
    {
      id: "verificador-guion",
      tipo: "verificador",
      entradas: ["recipe"],
      salidas: ["verificacion-sat", "recipe"],
      archivo: "src/sintergia.motor.verificador.ts",
      funcion: "verificarGuion",
      verificado: false,
      version: "1.0.0",
    },
    {
      id: "simulador-tejido",
      tipo: "simulador",
      entradas: ["recipe"],
      salidas: ["estado-tejido"],
      archivo: "src/engine/TejidoVivo.ts",
      funcion: "TejidoVivo",
      verificado: false,
      version: "1.0.0",
    },
    {
      id: "capturador-sintergia",
      tipo: "capturador",
      entradas: ["estado-tejido", "recipe"],
      salidas: ["frames", "sello-resonancia", "ledger"],
      archivo: "src/engine/Sintergia.ts",
      funcion: "Sintergia",
      verificado: false,
      version: "1.0.0",
    },
    {
      id: "codificador-ffmpeg",
      tipo: "codificador",
      entradas: ["frames"],
      salidas: ["video-mp4"],
      archivo: "src/server/renderServer.ts",
      funcion: "renderRouter",
      verificado: false,
      version: "1.0.0",
    },
    {
      id: "packer-cristal",
      tipo: "empaquetador",
      entradas: ["recipe", "video-mp4", "verificacion-sat", "ledger"],
      salidas: ["cristal"],
      archivo: "src/sintergia.packer.ts",
      funcion: "empaquetarCristal",
      verificado: false,
      version: "1.0.0",
    },
  ],
  hash: "", // se calcula al cargar
};

// ── Validación de integridad del léxico ────────────────────────────────────
export function validarLexico(lexico: LexicoCine): string[] {
  const errores: string[] = [];
  const ids = new Set<string>();

  for (const h of lexico.herramientas) {
    if (ids.has(h.id)) errores.push(`id duplicado: ${h.id}`);
    ids.add(h.id);

    if (h.entradas.length === 0) errores.push(`${h.id}: sin entradas`);
    if (h.salidas.length === 0) errores.push(`${h.id}: sin salidas`);
    if (!h.archivo) errores.push(`${h.id}: sin archivo`);
    if (!h.funcion) errores.push(`${h.id}: sin función`);
  }

  // Verificar que hay al menos un compilador, un verificador, un empaquetador
  const tipos = new Set(lexico.herramientas.map((h) => h.tipo));
  for (const t of ["compilador", "verificador", "empaquetador"] as const) {
    if (!tipos.has(t)) errores.push(`falta herramienta de tipo: ${t}`);
  }

  return errores;
}

// ── Hash del léxico (para detectar cambios entre versiones) ────────────────
export function hashLexico(lexico: LexicoCine): string {
  const payload = JSON.stringify({
    version: lexico.version,
    dominio: lexico.dominio,
    herramientas: lexico.herramientas.map((h) => ({
      id: h.id,
      tipo: h.tipo,
      entradas: h.entradas,
      salidas: h.salidas,
      version: h.version,
    })),
  });
  let h = 2166136261 >>> 0;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

// ── Persistencia a JSON ────────────────────────────────────────────────────
export function exportarLexico(lexico: LexicoCine): string {
  const conHash = { ...lexico, hash: hashLexico(lexico) };
  return JSON.stringify(conHash, null, 2);
}

export function importarLexico(json: string): LexicoCine {
  const obj = JSON.parse(json) as LexicoCine;
  const errores = validarLexico(obj);
  if (errores.length > 0) {
    throw new Error(`Léxico inválido: ${errores.join("; ")}`);
  }
  return obj;
}

// ── Búsqueda rápida ────────────────────────────────────────────────────────
export function obtenerHerramienta(
  lexico: LexicoCine,
  id: string
): HerramientaCine | null {
  return lexico.herramientas.find((h) => h.id === id) ?? null;
}

export function herramientasPorTipo(
  lexico: LexicoCine,
  tipo: TipoHerramienta
): HerramientaCine[] {
  return lexico.herramientas.filter((h) => h.tipo === tipo);
}
