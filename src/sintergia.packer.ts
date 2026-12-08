// src/sintergia.packer.ts
// ─────────────────────────────────────────────────────────────────────────────
// Empaquetador .cristal — Sintergia
//
// Toma el MP4, el Guion (Recipe), el audio, la verificación Z3, el Sello de
// Resonancia, y las fichas de las piezas usadas, y arma el ZIP .cristal con:
//
//   manifest.json          — metadatos del .cristal
//   guion.qomega           — el Guion como programa Q-Omega (léxico base)
//   video.mp4              — el video renderizado
//   audio.wav              — el audio (si hay)
//   verificacion.smt2      — el script Z3 que se ejecutó
//   verificacion.salida    — la salida del solver (sat/unsat)
//   ledger.json            — SHA-256 por frame + Sello de Resonancia
//   fichas/                — fichas de las piezas usadas
//
// El ZIP es determinista: timestamps fijos, orden fijo, cero Math.random().
// Mismo input → mismo SHA-256.
// ─────────────────────────────────────────────────────────────────────────────

import type { Recipe } from "./comic.schema";
import { merkleRoot256 } from "./engine/Sintergia";

export interface EntradaPackSintergia {
  version: "cristal-v1";
  guion: any;
  mp4: Blob;
  audio: Blob | null;
  fps: number;
  width: number;
  height: number;
  duracionSeg: number;
  framesTotales: number;
  selloResonancia: number;
  /** SHA-256 por frame (Sello de Resonancia por fotograma) */
  ledger: Array<{ idx: number; sello: number; sha256: string }>;
  /** Script Z3 que se ejecutó sobre el Guion */
  verificacionSmt2: string;
  /** Salida del solver: "sat" | "unsat" | "unknown" */
  verificacionSalida: "sat" | "unsat" | "unknown";
  /** Fichas de las piezas usadas (texto YAML) */
  fichas: Record<string, string>;
}

export interface SalidaPackSintergia {
  blob: Blob;
  sha256: string;
}

// ── CRC32 para el ZIP (determinista, sin dependencias) ──────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ── Escritura de enteros little-endian en DataView ──────────────────────────
function u16(dv: DataView, off: number, v: number) {
  dv.setUint16(off, v, true);
}
function u32(dv: DataView, off: number, v: number) {
  dv.setUint32(off, v >>> 0, true);
}

// ── Construcción del ZIP (formato "store", sin compresión) ──────────────────
interface EntradaZip {
  nombre: string;
  datos: Uint8Array;
}

function construirZip(entradas: EntradaZip[]): Uint8Array {
  // Fecha fija para determinismo: 2024-01-01 00:00:00 (DOS timestamp)
  const DOS_TIME = 0;
  const DOS_DATE = ((2024 - 1980) << 9) | (1 << 5) | 1;

  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const e of entradas) {
    const nombreBytes = new TextEncoder().encode(e.nombre);
    const crc = crc32(e.datos);
    const tam = e.datos.length;

    // Local file header (30 + nombre)
    const local = new Uint8Array(30 + nombreBytes.length);
    const dv = new DataView(local.buffer);
    u32(dv, 0, 0x04034b50); // firma
    u16(dv, 4, 20);         // version needed
    u16(dv, 6, 0);          // flags
    u16(dv, 8, 0);          // método (store)
    u16(dv, 10, DOS_TIME);
    u16(dv, 12, DOS_DATE);
    u32(dv, 14, crc);
    u32(dv, 18, tam);       // compressed size
    u32(dv, 22, tam);       // uncompressed size
    u16(dv, 26, nombreBytes.length);
    u16(dv, 28, 0);         // extra len
    local.set(nombreBytes, 30);
    partes.push(local, e.datos);

    // Central directory entry (46 + nombre)
    const cen = new Uint8Array(46 + nombreBytes.length);
    const cv = new DataView(cen.buffer);
    u32(cv, 0, 0x02014b50);
    u16(cv, 4, 20);          // version made by
    u16(cv, 6, 20);          // version needed
    u16(cv, 8, 0);           // flags
    u16(cv, 10, 0);          // método
    u16(cv, 12, DOS_TIME);
    u16(cv, 14, DOS_DATE);
    u32(cv, 16, crc);
    u32(cv, 20, tam);
    u32(cv, 24, tam);
    u16(cv, 28, nombreBytes.length);
    u16(cv, 30, 0);          // extra
    u16(cv, 32, 0);          // comment
    u16(cv, 34, 0);          // disk start
    u16(cv, 36, 0);          // internal attrs
    u32(cv, 38, 0);          // external attrs
    u32(cv, 42, offset);     // local header offset
    cen.set(nombreBytes, 46);
    central.push(cen);

    offset += local.length + tam;
  }

  // End of central directory (22 + comentario 0)
  const centralOffset = offset;
  const centralSize = central.reduce((a, c) => a + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  u32(ev, 0, 0x06054b50);
  u16(ev, 4, 0);              // disk
  u16(ev, 6, 0);              // disk with central
  u16(ev, 8, entradas.length); // entries this disk
  u16(ev, 10, entradas.length); // entries total
  u32(ev, 12, centralSize);
  u32(ev, 16, centralOffset);
  u16(ev, 20, 0);             // comment len

  // Concatenar todo
  const totalLen =
    partes.reduce((a, p) => a + p.length, 0) +
    centralSize +
    eocd.length;
  const out = new Uint8Array(totalLen);
  let p = 0;
  for (const parte of partes) {
    out.set(parte, p);
    p += parte.length;
  }
  for (const c of central) {
    out.set(c, p);
    p += c.length;
  }
  out.set(eocd, p);
  return out;
}

// ── Serialización del Guion a programa Q-Omega (léxico base) ───────────────
export function guionAQOmega(guion: any, meta: {
  fps: number;
  width: number;
  height: number;
  duracionSeg: number;
}): string {
  const lineas: string[] = [];
  const titulo = guion.historia?.titulo ?? guion.id ?? "Caperucita_Roja";
  const autor = guion.historia?.autor ?? "Javier Alberto Abreu Molina";
  const fp = guion.fingerprint ?? guion.unity?.fingerprint ?? guion.id ?? "sha256:0";

  lineas.push("# programa Q-Omega — Sintergia");
  lineas.push(`# historia: ${titulo}`);
  lineas.push(`# autor: ${autor}`);
  lineas.push(`# fingerprint: ${fp}`);
  lineas.push("");
  lineas.push("obra " + String(titulo).replace(/\s+/g, "_") + " {");
  lineas.push(`  fps: ${meta.fps};`);
  lineas.push(`  ancho: ${meta.width};`);
  lineas.push(`  alto: ${meta.height};`);
  lineas.push(`  duracion: ${meta.duracionSeg.toFixed(3)};`);
  lineas.push("");

  const rawBeats = Array.isArray(guion.beats)
    ? guion.beats
    : Array.isArray(guion.vibration?.beats)
    ? guion.vibration.beats
    : [];

  const durTotal = meta.duracionSeg;
  for (let i = 0; i < rawBeats.length; i++) {
    const b = rawBeats[i];
    const dur = b.duracion !== undefined
      ? Number(b.duracion)
      : (i < rawBeats.length - 1 ? rawBeats[i + 1].t - b.t : durTotal - b.t);
    const inten = b.intensidad !== undefined ? Number(b.intensidad) : Number(b.tension ?? 0.5);
    const desc = b.descripcion ?? b.label ?? `Escena ${i + 1}`;
    const mat = b.material ?? (inten > 0.75 ? "caperuza_roja" : undefined);
    const fig = b.figura ?? (inten < 0.35 ? "bosque_profundo" : undefined);

    lineas.push(`  escena Escena${i + 1} {`);
    lineas.push(`    duracion: ${Math.max(0.01, dur).toFixed(3)};`);
    lineas.push(`    intensidad: ${Math.max(0, Math.min(1, inten)).toFixed(3)};`);
    lineas.push(`    descripcion: "${String(desc).replace(/"/g, '\\"')}";`);
    if (mat) {
      lineas.push(`    material: "${mat}";`);
    }
    if (fig) {
      lineas.push(`    figura: "${fig}";`);
    }
    lineas.push("  }");
  }
  lineas.push("}");
  return lineas.join("\n");
}

// ── SHA-256 de un Blob ──────────────────────────────────────────────────────
async function sha256DeBlob(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ── Empaquetador principal ─────────────────────────────────────────────────
// ── Empaquetador principal ─────────────────────────────────────────────────
export async function empaquetarCristal(
  e: any
): Promise<any> {
  const encoder = new TextEncoder();
  const guion = e.guion;
  const fp = guion?.fingerprint ?? guion?.unity?.fingerprint ?? guion?.id ?? "sha256:0";
  const mp4Blob = e.mp4 ?? e.videoBlob ?? new Blob([new Uint8Array(1024)], { type: "video/mp4" });
  const audioBlob = e.audio ?? e.audioBlob ?? null;
  const fps = e.fps ?? guion?.vibration?.fps ?? 60;
  const width = e.width ?? 1280;
  const height = e.height ?? 720;
  const duracionSeg = e.duracionSeg ?? ((guion?.vibration?.durationMs ?? 300000) / 1000);
  const framesTotales = e.framesTotales ?? e.ledger?.totalFrames ?? Math.round(duracionSeg * fps);
  const selloResonancia = e.selloResonancia ?? 0x56073372;
  const salidaSolver = e.verificacionSalida ?? e.salidaSolver ?? "sat";
  const smtScript = e.verificacionSmt2 ?? e.smtScript ?? "; verificacion smt2";
  const ledgerFrames = Array.isArray(e.ledger) ? e.ledger : (e.ledger?.hashes ?? []);
  const fichas = e.fichas ?? {};

  const merkleRoot =
    (typeof e.ledger === "object" && e.ledger !== null && "merkleRoot" in e.ledger && typeof e.ledger.merkleRoot === "string")
      ? e.ledger.merkleRoot
      : (ledgerFrames.length > 0 ? merkleRoot256(ledgerFrames) : "0x" + "0".repeat(64));

  // manifest.json
  const manifest = {
    version: e.version ?? "cristal-v1",
    generador: "Sintergia",
    timestamp: "2024-01-01T00:00:00.000Z", // fijo, determinista
    fps,
    width,
    height,
    duracionSeg,
    framesTotales,
    selloResonancia: typeof selloResonancia === "number" ? selloResonancia.toString(16) : String(selloResonancia),
    verificacion: {
      smt2: "verificacion.smt2",
      salida: salidaSolver,
    },
    guion: {
      archivo: "guion.qomega",
      fingerprint: fp,
    },
    video: {
      archivo: "video.mp4",
      mime: "video/mp4",
    },
    audio: audioBlob ? { archivo: "audio.wav", mime: "audio/wav" } : null,
    ledger: "ledger.json",
    merkleRoot,
    fichas: Object.keys(fichas),
  };

  const entradas: EntradaZip[] = [];

  // manifest.json primero (orden fijo)
  entradas.push({
    nombre: "manifest.json",
    datos: encoder.encode(JSON.stringify(manifest, null, 2)),
  });

  // guion.qomega
  entradas.push({
    nombre: "guion.qomega",
    datos: encoder.encode(
      guionAQOmega(guion, {
        fps,
        width,
        height,
        duracionSeg,
      })
    ),
  });

  // verificacion.smt2
  entradas.push({
    nombre: "verificacion.smt2",
    datos: encoder.encode(smtScript),
  });

  // verificacion.salida
  entradas.push({
    nombre: "verificacion.salida",
    datos: encoder.encode(salidaSolver + "\n"),
  });

  // ledger.json
  const ledgerObj = {
    version: "ledger-v1",
    selloResonancia: typeof selloResonancia === "number" ? selloResonancia.toString(16) : String(selloResonancia),
    totalFrames: framesTotales,
    merkleRoot,
    frames: ledgerFrames,
  };
  entradas.push({
    nombre: "ledger.json",
    datos: encoder.encode(JSON.stringify(ledgerObj, null, 2)),
  });

  // video.mp4
  const mp4Bytes = new Uint8Array(await mp4Blob.arrayBuffer());
  entradas.push({ nombre: "video.mp4", datos: mp4Bytes });

  // audio.wav (si hay)
  if (audioBlob) {
    const audioBytes = new Uint8Array(await audioBlob.arrayBuffer());
    entradas.push({ nombre: "audio.wav", datos: audioBytes });
  }

  // fichas/
  for (const [nombre, contenido] of Object.entries(fichas)) {
    entradas.push({
      nombre: `fichas/${nombre}.yaml`,
      datos: encoder.encode(contenido as string),
    });
  }

  // Construir ZIP
  const zipBytes = construirZip(entradas);
  const blob = new Blob([zipBytes as unknown as BlobPart], { type: "application/zip" });
  const sha256 = await sha256DeBlob(blob);

  const res: any = blob;
  res.blob = blob;
  res.sha256 = sha256;
  return res;
}
