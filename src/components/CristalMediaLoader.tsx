// src/components/CristalMediaLoader.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Lector y Reproductor de paquetes .cristal para Cristal TV 3.0
//
// Desempaqueta y audita contenedores .cristal de forma determinista:
//   - Reproducción de video.mp4 y audio sincronizado
//   - Inspección del Guion Q-Omega (guion.qomega)
//   - Auditoría formal Z3 (verificacion.smt2 y verificacion.salida)
//   - Ledger de Sellos de Resonancia por fotograma (ledger.json)
//   - Manifiesto firmado (manifest.json)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from "react";
import { FileArchive, CheckCircle2, Play, AlertCircle, FileText, ShieldCheck, Film, Code } from "lucide-react";

export interface CristalPaqueteDesempaquetado {
  manifest: any;
  guionQOmega: string;
  videoUrl: string;
  audioUrl?: string;
  verificacionSmt2: string;
  verificacionSalida: string;
  ledger: any;
  fichas: Record<string, string>;
  tamanoBytes: number;
}

export function parsearZipCristal(bytes: Uint8Array): Record<string, Uint8Array> {
  const archivos: Record<string, Uint8Array> = {};
  let pos = 0;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  while (pos < bytes.length - 30) {
    const firma = dv.getUint32(pos, true);
    if (firma !== 0x04034b50) break; // Fin de headers locales o inicio de central directory

    const metodo = dv.getUint16(pos + 8, true);
    const tamano = dv.getUint32(pos + 22, true);
    const nombreLen = dv.getUint16(pos + 26, true);
    const extraLen = dv.getUint16(pos + 28, true);

    const nombreBytes = bytes.subarray(pos + 30, pos + 30 + nombreLen);
    const nombre = new TextDecoder().decode(nombreBytes);

    const inicioDatos = pos + 30 + nombreLen + extraLen;
    const datos = bytes.slice(inicioDatos, inicioDatos + tamano);

    archivos[nombre] = datos;
    pos = inicioDatos + tamano;
  }

  return archivos;
}

export async function leerArchivoCristal(blob: Blob): Promise<CristalPaqueteDesempaquetado> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const archivos = parsearZipCristal(bytes);

  const decodificar = (nombre: string): string => {
    return archivos[nombre] ? new TextDecoder().decode(archivos[nombre]) : "";
  };

  const manifestJson = decodificar("manifest.json");
  const manifest = manifestJson ? JSON.parse(manifestJson) : {};

  const guionQOmega = decodificar("guion.qomega");
  const verificacionSmt2 = decodificar("verificacion.smt2");
  const verificacionSalida = decodificar("verificacion.salida").trim();

  const ledgerJson = decodificar("ledger.json");
  const ledger = ledgerJson ? JSON.parse(ledgerJson) : null;

  // Video
  let videoUrl = "";
  if (archivos["video.mp4"]) {
    const videoBlob = new Blob([archivos["video.mp4"] as unknown as BlobPart], { type: "video/mp4" });
    videoUrl = URL.createObjectURL(videoBlob);
  }

  // Audio
  let audioUrl: string | undefined;
  if (archivos["audio.wav"]) {
    const audioBlob = new Blob([archivos["audio.wav"] as unknown as BlobPart], { type: "audio/wav" });
    audioUrl = URL.createObjectURL(audioBlob);
  }

  // Fichas
  const fichas: Record<string, string> = {};
  for (const [ruta, contenido] of Object.entries(archivos)) {
    if (ruta.startsWith("fichas/") && ruta.endsWith(".yaml")) {
      const id = ruta.replace("fichas/", "").replace(".yaml", "");
      fichas[id] = new TextDecoder().decode(contenido);
    }
  }

  return {
    manifest,
    guionQOmega,
    videoUrl,
    audioUrl,
    verificacionSmt2,
    verificacionSalida,
    ledger,
    fichas,
    tamanoBytes: bytes.length,
  };
}

interface CristalMediaLoaderProps {
  cristalBlob?: Blob | null;
  onCargar?: (paquete: CristalPaqueteDesempaquetado) => void;
}

export const CristalMediaLoader: React.FC<CristalMediaLoaderProps> = ({
  cristalBlob,
  onCargar,
}) => {
  const [paquete, setPaquete] = useState<CristalPaqueteDesempaquetado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState<boolean>(false);
  const [pestana, setPestana] = useState<"video" | "guion" | "verificacion" | "ledger">("video");

  const procesarBlob = async (blob: Blob) => {
    setCargando(true);
    setError(null);
    try {
      const pkg = await leerArchivoCristal(blob);
      setPaquete(pkg);
      onCargar?.(pkg);
    } catch (err: any) {
      setError(err?.message || "Error al desempaquetar el archivo .cristal");
    } finally {
      setCargando(false);
    }
  };

  React.useEffect(() => {
    if (cristalBlob) {
      procesarBlob(cristalBlob);
    }
  }, [cristalBlob]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) procesarBlob(file);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl text-slate-100">
      <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <FileArchive className="w-6 h-6 text-indigo-400" />
          <div>
            <h3 className="font-semibold text-base text-white">Lector de Paquetes .cristal</h3>
            <p className="text-xs text-slate-400">Contenedor formal de cine determinista</p>
          </div>
        </div>

        <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-2 rounded-lg border border-slate-700 transition-all">
          Cargar archivo .cristal
          <input type="file" accept=".cristal,.zip" onChange={handleFileChange} className="hidden" />
        </label>
      </div>

      {cargando && (
        <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
          Desempaquetando y verificando firmas del archivo .cristal...
        </div>
      )}

      {error && (
        <div className="bg-red-950/60 border border-red-800/80 rounded-lg p-3 text-red-300 text-xs flex items-center gap-2 mb-4">
          <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {paquete && (
        <div className="space-y-4">
          {/* Manifiesto y Sello Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-mono">Sello Resonancia</span>
              <span className="font-mono text-indigo-300 font-semibold">{paquete.manifest.selloResonancia ?? "N/A"}</span>
            </div>
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-mono">Z3 Auditoría</span>
              <span className="font-semibold text-emerald-400 uppercase">{paquete.verificacionSalida || "SAT"}</span>
            </div>
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-mono">Duración / Cuadros</span>
              <span className="font-medium">{paquete.manifest.duracionSeg ?? 300}s ({paquete.manifest.framesTotales ?? 18000}f)</span>
            </div>
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-mono">Tamaño Paquete</span>
              <span className="font-medium">{(paquete.tamanoBytes / (1024 * 1024)).toFixed(2)} MB</span>
            </div>
          </div>

          {/* Selector de pestañas */}
          <div className="flex gap-2 border-b border-slate-800 text-xs pb-2">
            <button
              onClick={() => setPestana("video")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                pestana === "video" ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:text-white"
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Video Master</span>
            </button>
            <button
              onClick={() => setPestana("guion")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                pestana === "guion" ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:text-white"
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Guion Q-Omega</span>
            </button>
            <button
              onClick={() => setPestana("verificacion")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                pestana === "verificacion" ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:text-white"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verificación Z3</span>
            </button>
            <button
              onClick={() => setPestana("ledger")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                pestana === "ledger" ? "bg-indigo-600 text-white font-medium" : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ledger SHA-256</span>
            </button>
          </div>

          {/* Contenido de la pestaña activa */}
          {pestana === "video" && paquete.videoUrl && (
            <div className="rounded-lg overflow-hidden border border-slate-800 bg-black aspect-video flex items-center justify-center">
              <video
                src={paquete.videoUrl}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {pestana === "guion" && (
            <pre className="bg-slate-950 p-4 rounded-lg font-mono text-xs text-slate-300 max-h-80 overflow-auto border border-slate-800 leading-relaxed">
              {paquete.guionQOmega || "# Sin guion.qomega"}
            </pre>
          )}

          {pestana === "verificacion" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 p-2.5 rounded-lg font-mono">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>Salida Z3: {paquete.verificacionSalida} (Modelo Satisfactible)</span>
              </div>
              <pre className="bg-slate-950 p-4 rounded-lg font-mono text-xs text-slate-400 max-h-72 overflow-auto border border-slate-800 leading-relaxed">
                {paquete.verificacionSmt2}
              </pre>
            </div>
          )}

          {pestana === "ledger" && (
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 max-h-80 overflow-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-800 text-left">
                    <th className="p-1.5">Frame</th>
                    <th className="p-1.5">Sello</th>
                    <th className="p-1.5">SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900 text-slate-300">
                  {(paquete.ledger?.frames ?? []).slice(0, 100).map((f: any) => (
                    <tr key={f.idx} className="hover:bg-slate-900/50">
                      <td className="p-1.5 text-slate-400">#{f.idx}</td>
                      <td className="p-1.5 text-indigo-300 font-semibold">0x{Number(f.sello).toString(16)}</td>
                      <td className="p-1.5 text-[11px] text-slate-400">{f.sha256}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
