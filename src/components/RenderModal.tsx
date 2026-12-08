// src/components/RenderModal.tsx
// Modal de fábrica. Ejecuta testRenderCaperucita en navegador,
// muestra progreso en tiempo real por lotes, reproduce el video, y permite descargar video.mp4 y .cristal.
//
// Autor: Javier Alberto Abreu Molina
// Licencia: Apache-2.0

import { useState, useEffect, useRef } from 'react';
import { testRenderCaperucita, type TestRenderReport } from '../test_render_browser';

export interface RenderModalProps {
  onClose?: () => void;
  autoStart?: boolean;
  onOpenInViewer?: (cristalBlob: Blob) => void;
}

// ─────────────────────────────────────────────────────────────
// encodeMp4 — envío por lotes al backend con timeout duro
// ─────────────────────────────────────────────────────────────
const ENCODE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutos
const LOTE_SIZE = 25;

export async function encodeMp4(
  frames: Blob[],
  meta: {
    fps: number;
    width: number;
    height: number;
    audio?: Blob | null;
  },
  onProgress?: (enviados: number, total: number) => void
): Promise<Blob> {
  const total = frames.length;
  const sessionId = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    console.error(
      `[encodeMp4] TIMEOUT tras ${ENCODE_TIMEOUT_MS / 1000}s. ` +
      `Enviados ${onProgress ? "?" : "?"}/${total} frames. Abortando.`
    );
    controller.abort();
  }, ENCODE_TIMEOUT_MS);

  try {
    // 1) Abrir sesión
    console.log(`[encodeMp4] Abriendo sesión ${sessionId} (${total} frames, ${meta.width}x${meta.height} @ ${meta.fps}fps)`);
    const openRes = await fetch("/api/render/session/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        fps: meta.fps,
        width: meta.width,
        height: meta.height,
        totalFrames: total,
      }),
      signal: controller.signal,
    });
    if (!openRes.ok) {
      throw new Error(`open session falló: ${openRes.status} ${await openRes.text()}`);
    }

    // 2) Enviar lotes de frames
    let enviados = 0;
    for (let i = 0; i < total; i += LOTE_SIZE) {
      const lote = frames.slice(i, i + LOTE_SIZE);
      const form = new FormData();
      form.append("sessionId", sessionId);
      form.append("startIndex", String(i));
      lote.forEach((blob, j) => {
        form.append("frames", blob, `frame_${String(i + j).padStart(6, "0")}.jpg`);
      });

      const loteRes = await fetch("/api/render/session/frames", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      if (!loteRes.ok) {
        throw new Error(`lote ${i}-${i + lote.length - 1} falló: ${loteRes.status} ${await loteRes.text()}`);
      }
      enviados += lote.length;
      onProgress?.(enviados, total);
      console.log(`[encodeMp4] lote OK: ${enviados}/${total}`);
    }

    // 3) Enviar audio (si hay) y cerrar sesión -> ffmpeg codifica
    console.log(`[encodeMp4] Cerrando sesión ${sessionId}. Esperando codificación ffmpeg…`);
    const closeForm = new FormData();
    closeForm.append("sessionId", sessionId);
    if (meta.audio) {
      closeForm.append("audio", meta.audio, "audio.wav");
    }

    const closeRes = await fetch("/api/render/session/close", {
      method: "POST",
      body: closeForm,
      signal: controller.signal,
    });
    if (!closeRes.ok) {
      throw new Error(`close session falló: ${closeRes.status} ${await closeRes.text()}`);
    }

    // 4) Descargar MP4 resultante
    const mp4Blob = await closeRes.blob();
    console.log(`[encodeMp4] MP4 recibido: ${mp4Blob.size} bytes`);
    if (mp4Blob.size < 1024) {
      throw new Error(`MP4 sospechosamente pequeño: ${mp4Blob.size} bytes`);
    }
    return mp4Blob;
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error(
        `Codificación abortada por timeout (${ENCODE_TIMEOUT_MS / 1000}s). ` +
        `Revisá los logs del backend /api/render/session/*.`
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function RenderModal({ onClose, autoStart = false, onOpenInViewer }: RenderModalProps = {}) {
  const [open, setOpen] = useState(autoStart);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [report, setReport] = useState<TestRenderReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const logContainerRef = useRef<HTMLPreElement | null>(null);

  const handleClose = () => {
    setOpen(false);
    onClose?.();
  };

  const run = async () => {
    setRunning(true);
    setError(null);
    setReport(null);
    setLog([]);
    setVideoUrl(null);

    try {
      const r = await testRenderCaperucita((msg) => {
        setLog((prev) => [...prev, msg]);
      });
      setReport(r);
      const url = URL.createObjectURL(r.videoBlob);
      setVideoUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (autoStart) {
      setOpen(true);
      run();
    }
  }, [autoStart]);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [log]);

  const downloadVideo = () => {
    if (!report) return;
    const url = URL.createObjectURL(report.videoBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'caperucita-cap-01.mp4';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCristal = () => {
    if (!report) return;
    const url = URL.createObjectURL(report.cristalBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'caperucita-cap-01.cristal';
    a.click();
    URL.revokeObjectURL(url);
  };

  const latestLog = log.length > 0 ? log[log.length - 1] : 'Iniciando fábrica de render...';

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          padding: '0.5rem 1rem',
          borderRadius: 8,
          border: '1px solid #333',
          background: '#1a1a24',
          color: '#e6e6f0',
          cursor: 'pointer',
          fontWeight: 500,
        }}
      >
        Fábrica Render
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => !running && handleClose()}
        >
          <div
            style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 14,
              padding: 24,
              width: 'min(920px, 92vw)',
              maxHeight: '90vh',
              overflow: 'auto',
              color: '#e2e8f0',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18, color: '#f8fafc' }}>
                Fábrica Render — Caperucita Cap 01 (Producción 5 min @ 60fps)
              </h2>
              {!running && (
                <button
                  onClick={handleClose}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontSize: 18,
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            <p style={{ margin: '0 0 16px 0', fontSize: 13, color: '#94a3b8' }}>
              Render determinista de 18.000 frames a 1280x720 con streaming por lotes, audio de cristal y empaquetador .cristal.
            </p>

            {!running && !report && (
              <div style={{ padding: '24px 0', textAlign: 'center' }}>
                <button
                  onClick={run}
                  style={{
                    padding: '0.75rem 1.75rem',
                    borderRadius: 10,
                    border: '1px solid #6366f1',
                    background: '#6366f1',
                    color: 'white',
                    cursor: 'pointer',
                    fontSize: 15,
                    fontWeight: 600,
                    boxShadow: '0 4px 14px rgba(99, 102, 241, 0.4)',
                  }}
                >
                  ▶ Ejecutar render de producción
                </button>
              </div>
            )}

            {running && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#38bdf8', marginBottom: 8, fontWeight: 500 }}>
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      background: '#38bdf8',
                      animation: 'pulse 1.5s infinite',
                    }}
                  />
                  <span>{latestLog}</span>
                </div>

                <pre
                  ref={logContainerRef}
                  style={{
                    fontSize: 12,
                    fontFamily: 'monospace',
                    color: '#cbd5e1',
                    background: '#020617',
                    border: '1px solid #1e293b',
                    borderRadius: 8,
                    padding: 12,
                    maxHeight: 220,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {log.join('\n')}
                </pre>
              </div>
            )}

            {error && (
              <div
                style={{
                  background: '#7f1d1d',
                  padding: 14,
                  borderRadius: 8,
                  marginTop: 12,
                  color: '#fca5a5',
                  fontSize: 13,
                }}
              >
                <strong>Error en render:</strong> {error}
              </div>
            )}

            {report && (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#34d399', fontSize: 16, fontWeight: 600 }}>
                  <span>✓</span> Render y empaquetado completados con éxito
                </div>

                <div style={{ marginTop: 14, background: '#020617', border: '1px solid #1e293b', borderRadius: 8, padding: 14 }}>
                  <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0', width: '38%' }}>1. Tiempo total</td>
                        <td style={{ fontWeight: 600 }}>{report.elapsedMs.toFixed(0)} ms</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>2. Tamaño video.mp4</td>
                        <td style={{ fontWeight: 600 }}>{report.videoSizeMB.toFixed(2)} MB</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>3. Tamaño .cristal</td>
                        <td style={{ fontWeight: 600 }}>{report.cristalSizeMB.toFixed(2)} MB</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>4. Fingerprint del video</td>
                        <td style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{report.videoFingerprint}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>5. Fingerprint del recipe</td>
                        <td style={{ fontFamily: 'monospace', color: '#a78bfa' }}>{report.recipeFingerprint}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>6. Video reproduce</td>
                        <td style={{ color: report.videoReproduce ? '#34d399' : '#f87171', fontWeight: 600 }}>
                          {report.videoReproduce ? 'Sí' : 'No'}
                        </td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #1e293b' }}>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>7. .cristal abre como ZIP</td>
                        <td style={{ color: report.cristalAbreComoZip ? '#34d399' : '#f87171', fontWeight: 600 }}>
                          {report.cristalAbreComoZip ? 'Sí' : 'No'}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ color: '#94a3b8', padding: '6px 0' }}>8. manifest format</td>
                        <td style={{ fontFamily: 'monospace', color: '#f59e0b', fontWeight: 600 }}>{report.manifestFormat}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {videoUrl && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>Previsualización de video.mp4 (con audio sintetizado):</div>
                    <video
                      src={videoUrl}
                      controls
                      style={{ width: '100%', maxHeight: 360, borderRadius: 8, background: '#000', border: '1px solid #334155' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
                  <button
                    onClick={downloadVideo}
                    style={{
                      padding: '0.6rem 1.2rem',
                      borderRadius: 8,
                      border: '1px solid #0284c7',
                      background: '#0c4a6e',
                      color: '#38bdf8',
                      cursor: 'pointer',
                      fontWeight: 500,
                    }}
                  >
                    ⬇ Descargar video.mp4
                  </button>
                  <button
                    onClick={downloadCristal}
                    style={{
                      padding: '0.6rem 1.2rem',
                      borderRadius: 8,
                      border: '1px solid #7c3aed',
                      background: '#4c1d95',
                      color: '#c4b5fd',
                      cursor: 'pointer',
                      fontWeight: 500,
                    }}
                  >
                    ⬇ Descargar .cristal
                  </button>
                  {onOpenInViewer && (
                    <button
                      onClick={() => {
                        onOpenInViewer(report.cristalBlob);
                        handleClose();
                      }}
                      style={{
                        padding: '0.6rem 1.2rem',
                        borderRadius: 8,
                        border: '1px solid #059669',
                        background: '#064e3b',
                        color: '#6ee7b7',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      🔍 Abrir en Visor .cristal
                    </button>
                  )}
                </div>
              </div>
            )}

            {!running && (
              <div style={{ marginTop: 20, textAlign: 'right' }}>
                <button
                  onClick={handleClose}
                  style={{
                    padding: '0.45rem 1.1rem',
                    borderRadius: 8,
                    border: '1px solid #334155',
                    background: '#1e293b',
                    color: '#cbd5e1',
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  Cerrar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
