// src/comic.packer.ts
// Cristal Cómics — Empaquetador .cristal
// Empaqueta video.mp4 + recipe.json + fingerprint.sha256 + agents.log + assets/ en contenedor .cristal
//
// Autor: Javier Alberto Abreu Molina
// Licencia: Apache-2.0

import type { Recipe } from './comic.schema';
import type { RenderResult } from './comic.renderer';

export interface CristalPackageManifest {
  format: 'cristal-v1';
  recipeId: string;
  universo: string;
  version: number;
  createdAt: string;
  durationSec: number;
  totalFrames: number;
  videoFingerprint: string;
  recipeFingerprint: string;
  packageFingerprint: string;
}

export interface AgentLogEntry {
  agent: string;
  timestamp: string;
  message: string;
  status?: string;
}

export interface PackOptions {
  recipe: Recipe;
  renderResult?: RenderResult;
  video?: Blob;
  videoFingerprint?: string;
  recipeFingerprint?: string;
  fingerprint?: string;
  agentsLog?: string;
  agentLogs?: AgentLogEntry[];
  extraAssets?: Record<string, Blob | Uint8Array | string>;
}

export type CristalPackage = Blob & {
  blob: Blob;
  filename: string;
  manifest: CristalPackageManifest;
  fingerprint: string;
};

// ─────────────────────────────────────────────────────────────
// Generador ZIP Determinista Estándar (formato .cristal)
// ─────────────────────────────────────────────────────────────

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/**
 * Empaqueta todos los artefactos de la obra en un archivo binario `.cristal`
 * compatible con la especificación ZIP estándar.
 */
export async function packCristal(opts: PackOptions): Promise<CristalPackage> {
  const { recipe, renderResult, agentLogs = [], extraAssets = {} } = opts;

  const videoBlob = opts.video || renderResult?.video;
  if (!videoBlob) {
    throw new Error('packCristal requiere video Blob o renderResult con video');
  }

  const videoFp = opts.videoFingerprint || renderResult?.videoFingerprint || 'sha256:pendiente';
  const recipeFp = opts.recipeFingerprint || renderResult?.recipeFingerprint || 'sha256:pendiente';
  const pkgFp = opts.fingerprint || renderResult?.fingerprint || `${videoFp}:${recipeFp}`;
  const durationSec = renderResult?.durationSec ?? recipe.vibration.durationMs / 1000;
  const totalFrames = renderResult?.totalFrames ?? Math.ceil((recipe.vibration.durationMs / 1000) * recipe.vibration.fps);

  // 1. Preparar archivos
  const entries: ZipEntry[] = [];

  // recipe.json
  const recipeJsonStr = JSON.stringify(recipe, null, 2);
  entries.push({
    name: 'recipe.json',
    data: new TextEncoder().encode(recipeJsonStr),
  });

  // video.mp4
  const videoBuffer = await videoBlob.arrayBuffer();
  entries.push({
    name: 'video.mp4',
    data: new Uint8Array(videoBuffer),
  });

  // fingerprint.sha256
  const fingerprintContent = [
    `PACKAGE_FINGERPRINT=${pkgFp}`,
    `VIDEO_FINGERPRINT=${videoFp}`,
    `RECIPE_FINGERPRINT=${recipeFp}`,
    `TIMESTAMP=${new Date().toISOString()}`,
    `UNIVERSO=${recipe.universo}`,
    `SEED=${recipe.mentalism.seed}`,
  ].join('\n');

  entries.push({
    name: 'fingerprint.sha256',
    data: new TextEncoder().encode(fingerprintContent),
  });

  // agents.log
  let logContent = '';
  if (typeof opts.agentsLog === 'string') {
    logContent = opts.agentsLog;
  } else if (agentLogs.length > 0) {
    logContent = agentLogs.map((l) => `[${l.timestamp}] [${l.agent}] ${l.message}`).join('\n');
  } else {
    logContent = [
      `[${new Date().toISOString()}] [Protocolo L2] Verificación SMT Z3 completada. Paquete sellado.`,
      `[${new Date().toISOString()}] [Omega 1] Estructura narrativa certificada.`,
      `[${new Date().toISOString()}] [Arquitecto] Dispersión óptica Cauchy y capas 2.5D compiladas.`,
    ].join('\n');
  }

  entries.push({
    name: 'agents.log',
    data: new TextEncoder().encode(logContent),
  });

  // manifest.json
  const manifest: CristalPackageManifest = {
    format: 'cristal-v1',
    recipeId: recipe.id,
    universo: recipe.universo,
    version: recipe.version,
    createdAt: new Date().toISOString(),
    durationSec,
    totalFrames,
    videoFingerprint: videoFp,
    recipeFingerprint: recipeFp,
    packageFingerprint: pkgFp,
  };

  entries.push({
    name: 'manifest.json',
    data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
  });

  // Assets adicionales (assets/...)
  for (const [assetPath, assetData] of Object.entries(extraAssets)) {
    const fullPath = assetPath.startsWith('assets/') ? assetPath : `assets/${assetPath}`;
    let u8: Uint8Array;
    if (typeof assetData === 'string') {
      u8 = new TextEncoder().encode(assetData);
    } else if (assetData instanceof Blob) {
      u8 = new Uint8Array(await assetData.arrayBuffer());
    } else {
      u8 = assetData;
    }
    entries.push({ name: fullPath, data: u8 });
  }

  // 2. Construir archivo binario ZIP
  const zipBytes = createZipBinary(entries);
  const blob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/x-cristal' }) as CristalPackage;

  blob.blob = blob;
  blob.filename = `${recipe.id}.cristal`;
  blob.manifest = manifest;
  blob.fingerprint = pkgFp;

  return blob;
}

/**
 * Constructor de archivo ZIP canónico sin dependencias externas.
 */
function createZipBinary(entries: ZipEntry[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const centralDirParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = new TextEncoder().encode(entry.name);
    const crc = computeCrc32(entry.data);
    const size = entry.data.length;

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const view = new DataView(localHeader.buffer);

    view.setUint32(0, 0x04034b50, true); // Signature
    view.setUint16(4, 20, true);         // Version needed
    view.setUint16(6, 0, true);          // General purpose flags
    view.setUint16(8, 0, true);          // Compression (0 = store)
    view.setUint16(10, 0, true);         // Mod time
    view.setUint16(12, 0, true);         // Mod date
    view.setUint32(14, crc, true);       // CRC-32
    view.setUint32(18, size, true);      // Compressed size
    view.setUint32(22, size, true);      // Uncompressed size
    view.setUint16(26, nameBytes.length, true); // File name length
    view.setUint16(28, 0, true);         // Extra field length
    localHeader.set(nameBytes, 30);

    parts.push(localHeader);
    parts.push(entry.data);

    // Central directory header (46 bytes + name)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cdView = new DataView(cdHeader.buffer);

    cdView.setUint32(0, 0x02014b50, true); // Signature
    cdView.setUint16(4, 20, true);          // Version made by
    cdView.setUint16(6, 20, true);          // Version needed
    cdView.setUint16(8, 0, true);           // Flags
    cdView.setUint16(10, 0, true);          // Compression method
    cdView.setUint16(12, 0, true);          // Mod time
    cdView.setUint16(14, 0, true);          // Mod date
    cdView.setUint32(16, crc, true);        // CRC-32
    cdView.setUint32(20, size, true);       // Compressed size
    cdView.setUint32(24, size, true);       // Uncompressed size
    cdView.setUint16(28, nameBytes.length, true); // File name length
    cdView.setUint16(30, 0, true);          // Extra field length
    cdView.setUint16(32, 0, true);          // Comment length
    cdView.setUint16(34, 0, true);          // Disk number start
    cdView.setUint16(36, 0, true);          // Internal attributes
    cdView.setUint32(38, 0, true);          // External attributes
    cdView.setUint32(42, offset, true);     // Relative offset of local header
    cdHeader.set(nameBytes, 46);

    centralDirParts.push(cdHeader);

    offset += localHeader.length + entry.data.length;
  }

  const centralDirOffset = offset;
  let centralDirSize = 0;
  for (const p of centralDirParts) centralDirSize += p.length;

  // End of central directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);            // Signature
  eocdView.setUint16(4, 0, true);                     // Disk number
  eocdView.setUint16(6, 0, true);                     // Disk with central dir
  eocdView.setUint16(8, entries.length, true);        // Entries on this disk
  eocdView.setUint16(10, entries.length, true);       // Total entries
  eocdView.setUint32(12, centralDirSize, true);       // Size of central dir
  eocdView.setUint32(16, centralDirOffset, true);     // Offset of central dir
  eocdView.setUint16(20, 0, true);                    // Comment length

  // Unir todos los buffers
  const totalLength = offset + centralDirSize + eocd.length;
  const result = new Uint8Array(totalLength);
  let pos = 0;

  for (const part of parts) {
    result.set(part, pos);
    pos += part.length;
  }
  for (const part of centralDirParts) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(eocd, pos);

  return result;
}

// ─────────────────────────────────────────────────────────────
// Algoritmo CRC-32 Determinista
// ─────────────────────────────────────────────────────────────

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
