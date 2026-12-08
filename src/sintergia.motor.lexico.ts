// src/sintergia.motor.lexico.ts
// ─────────────────────────────────────────────────────────────────────────────
// Léxico base del motor Sintergia (Q-Omega embebido)
//
// Define los tokens que NO cambian: las palabras clave del dominio de cine.
// El Guion (Recipe) es el primer programa escrito en este léxico.
//
// Cuando el capítulo 1 funcione, este archivo se extrae a
// src/core/qomega/lexico_base.ts y se reutiliza en otros dominios.
// ─────────────────────────────────────────────────────────────────────────────

export type TokenKind =
  | "OBRA" | "ESCENA" | "PLANO" | "MATERIAL" | "FIGURA" | "CAPA"
  | "DURACION" | "INTENSIDAD" | "DESCRIPCION" | "COLOR"
  | "ANCHO" | "ALTO" | "FPS"
  | "IDENT" | "STRING" | "NUMBER" | "COLON" | "SEMICOLON"
  | "LBRACE" | "RBRACE" | "EOF";

export interface Token {
  kind: TokenKind;
  value: string;
  linea: number;
  col: number;
}

const KEYWORDS: Record<string, TokenKind> = {
  obra: "OBRA",
  escena: "ESCENA",
  plano: "PLANO",
  material: "MATERIAL",
  figura: "FIGURA",
  capa: "CAPA",
  duracion: "DURACION",
  intensidad: "INTENSIDAD",
  descripcion: "DESCRIPCION",
  color: "COLOR",
  ancho: "ANCHO",
  alto: "ALTO",
  fps: "FPS",
};

export function lexear(fuente: string): Token[] {
  const tokens: Token[] = [];
  let i = 0, linea = 1, col = 1;

  const push = (kind: TokenKind, value: string) => {
    tokens.push({ kind, value, linea, col });
  };

  while (i < fuente.length) {
    const c = fuente[i];
    if (c === "\n") { i++; linea++; col = 1; continue; }
    if (c === " " || c === "\t" || c === "\r") { i++; col++; continue; }
    if (c === "#") {
      while (i < fuente.length && fuente[i] !== "\n") i++;
      continue;
    }
    if (c === ":") { push("COLON", c); i++; col++; continue; }
    if (c === ";") { push("SEMICOLON", c); i++; col++; continue; }
    if (c === "{") { push("LBRACE", c); i++; col++; continue; }
    if (c === "}") { push("RBRACE", c); i++; col++; continue; }
    if (c === '"') {
      let j = i + 1;
      let valor = "";
      while (j < fuente.length && fuente[j] !== '"') {
        if (fuente[j] === "\\") { valor += fuente[j + 1]; j += 2; }
        else { valor += fuente[j]; j++; }
      }
      push("STRING", valor);
      col += j - i + 1;
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < fuente.length && /[0-9.]/.test(fuente[j])) j++;
      push("NUMBER", fuente.slice(i, j));
      col += j - i;
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i;
      while (j < fuente.length && /[a-zA-Z0-9_]/.test(fuente[j])) j++;
      const palabra = fuente.slice(i, j);
      push(KEYWORDS[palabra] ?? "IDENT", palabra);
      col += j - i;
      i = j;
      continue;
    }
    throw new Error(`Línea ${linea}:${col} — carácter desconocido: '${c}'`);
  }

  push("EOF", "");
  return tokens;
}

// ── Verificación del léxico: un Guion es válido si usa solo estos tokens ───
export function validarLexico(tokens: Token[]): string[] {
  const errores: string[] = [];
  const permitidos = new Set<TokenKind>([
    "OBRA", "ESCENA", "PLANO", "MATERIAL", "FIGURA", "CAPA",
    "DURACION", "INTENSIDAD", "DESCRIPCION", "COLOR",
    "ANCHO", "ALTO", "FPS",
    "IDENT", "STRING", "NUMBER", "COLON", "SEMICOLON",
    "LBRACE", "RBRACE", "EOF",
  ]);
  for (const t of tokens) {
    if (!permitidos.has(t.kind)) {
      errores.push(`Token no permitido en línea ${t.linea}: ${t.kind} '${t.value}'`);
    }
  }
  return errores;
}
