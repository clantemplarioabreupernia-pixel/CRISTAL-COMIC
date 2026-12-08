// src/components/SintergiaCanvas.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Visor Vivo Sintergia — Teatro Dimensional
//
// Renderiza el TejidoVivo en tiempo real, compuesto con las ilustraciones
// originales de Caperucita Roja y el Atlas de Materia.
// Permite órbita 3D interactiva, visualización de capas y resonancia.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useEffect, useState, useCallback } from "react";
import type { Recipe } from "../comic.schema";
import { TejidoVivo, TEJIDO, type VistaTejido } from "../engine/TejidoVivo";
import { enriquecerBeatsConAtlas } from "../tejido.atlas";
import { ATLAS_MATERIA } from "../atlas.materia";
import { loadStorybookAssets } from "../engine/storybookVisuals";
import { Layers, Eye, Disc, Maximize2, RotateCcw, Activity, Sparkles } from "lucide-react";

interface SintergiaCanvasProps {
  recipe: Recipe;
  currentTime: number;
  tension: number;
  activeCues: string[];
  genderBuffer?: Float32Array | null;
  onSnapshotTriggered?: (timestamp: number) => void;
}

export type ViewMode = "sintergia" | "exploded" | "tejido-puro";

export const SintergiaCanvas: React.FC<SintergiaCanvasProps> = ({
  recipe,
  currentTime,
  tension,
  activeCues,
  onSnapshotTriggered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("sintergia");
  const [storybookAssets, setStorybookAssets] = useState<Map<string, CanvasImageSource> | null>(null);
  const [manualOrbit, setManualOrbit] = useState<{ rotX: number; rotY: number; zoom: number }>({
    rotX: 0,
    rotY: 0,
    zoom: 1,
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Instancia persistente de TejidoVivo
  const tejidoRef = useRef<TejidoVivo | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Cargar ilustraciones de Caperucita
  useEffect(() => {
    loadStorybookAssets().then((assets) => {
      setStorybookAssets(assets);
    });
  }, []);

  // Inicializar TejidoVivo con beats enriquecidos por Atlas
  useEffect(() => {
    const rawBeats = recipe.vibration.beats;
    const durTotal = recipe.vibration.durationMs / 1000;
    const beatsSintergia = rawBeats.map((b, i) => {
      const nextT = i < rawBeats.length - 1 ? rawBeats[i + 1].t : durTotal;
      return {
        idx: i,
        duracion: Math.max(0.1, nextT - b.t),
        estado: (b.tension > 0.75 ? "clímax" : b.tension > 0.35 ? "transición" : "reposo") as "reposo" | "transición" | "clímax",
        desplazamiento: [0, 0, 0] as [number, number, number],
        color: [0.73, 0.11, 0.11] as [number, number, number],
        seed: recipe.mentalism.seed ^ (i * 0x9e3779b1),
      };
    });

    const beatsConAtlas = enriquecerBeatsConAtlas(beatsSintergia);

    tejidoRef.current = new TejidoVivo({
      seedMaestra: recipe.mentalism.seed,
      beats: beatsConAtlas,
      capas: TEJIDO.CAPAS,
      celulasPorCapa: TEJIDO.CELULAS_POR_CAPA,
    });
    lastTimeRef.current = currentTime;
  }, [recipe]);

  // Manejo de órbita con ratón
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    dragStart.current = { x: e.clientX, y: e.clientY };

    setManualOrbit((prev) => ({
      rotX: Math.max(-0.8, Math.min(0.8, prev.rotX + dy * 0.005)),
      rotY: prev.rotY + dx * 0.005,
      zoom: prev.zoom,
    }));
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setManualOrbit((prev) => ({
      ...prev,
      zoom: Math.max(0.4, Math.min(2.5, prev.zoom - e.deltaY * 0.001)),
    }));
  };

  const resetCamera = () => {
    setManualOrbit({ rotX: 0, rotY: 0, zoom: 1 });
  };

  // Render Loop
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    // Avanzar tejido si el tiempo cambió
    const tejido = tejidoRef.current;
    if (tejido) {
      const dt = Math.max(0, currentTime - lastTimeRef.current);
      if (dt > 0 && dt < 1) {
        const pasos = Math.min(10, Math.ceil(dt * 60));
        for (let p = 0; p < pasos; p++) {
          tejido.paso(1 / 60);
        }
      }
      lastTimeRef.current = currentTime;
    }

    ctx.clearRect(0, 0, W, H);

    // Fondo degradado cósmico según tensión dramática
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    const tintR = Math.floor(15 + tension * 45);
    const tintG = Math.floor(15 + (1 - tension) * 25);
    const tintB = Math.floor(30 + (1 - tension) * 40);
    grad.addColorStop(0, `rgb(${tintR}, ${tintG}, ${tintB})`);
    grad.addColorStop(1, "#030712");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Si hay ilustraciones y el modo lo permite, componerlas
    if (storybookAssets && viewMode !== "tejido-puro") {
      const scenes = [
        "scene1_bosque",
        "scene2_encuentro",
        "scene3_lobo_cama",
        "scene4_cazador",
        "scene5_estanque",
      ];
      const sceneIndex = Math.min(
        scenes.length - 1,
        Math.floor((currentTime / (recipe.vibration.durationMs / 1000)) * scenes.length)
      );
      const img = storybookAssets.get(scenes[sceneIndex]);
      if (img) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.drawImage(img, 0, 0, W, H);
        ctx.restore();
      }
    }

    // Dibujar TejidoVivo
    if (tejido) {
      const vista = tejido.getVista();
      const { atributos, respiracion, color, capa, offsets, umbralWeber } = vista;

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(manualOrbit.zoom, manualOrbit.zoom);

      const cosY = Math.cos(manualOrbit.rotY);
      const sinY = Math.sin(manualOrbit.rotY);
      const cosX = Math.cos(manualOrbit.rotX);
      const sinX = Math.sin(manualOrbit.rotX);

      for (let c = 0; c < vista.capas; c++) {
        const offsetCapaZ = viewMode === "exploded" ? (c - vista.capas / 2) * 120 : 0;
        const inicio = c * vista.celulasPorCapa;
        const fin = inicio + vista.celulasPorCapa;

        for (let i = inicio; i < fin; i += 2) {
          if (respiracion[i] <= umbralWeber) continue;

          const bi = i * vista.stride;
          let x = atributos[bi + offsets.S_X] * (W * 0.4);
          let y = atributos[bi + offsets.S_Y] * (H * 0.4);
          let z = atributos[bi + offsets.S_Z] * 100 + offsetCapaZ;

          // Rotación orbital 3D
          const rx = x * cosY - z * sinY;
          const rz = x * sinY + z * cosY;
          const ry = y * cosX - rz * sinX;
          const finalZ = y * sinX + rz * cosX;

          const persp = 600 / (600 + finalZ);
          const px = rx * persp;
          const py = ry * persp;

          const r = Math.max(1, atributos[bi + offsets.S_R] * 35 * persp * (0.8 + 0.4 * respiracion[i]));

          const cr = Math.floor(color[i * 3 + 0] * 255);
          const cg = Math.floor(color[i * 3 + 1] * 255);
          const cb = Math.floor(color[i * 3 + 2] * 255);

          ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${0.5 + 0.5 * respiracion[i]})`;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }, [currentTime, tension, manualOrbit, viewMode, storybookAssets, recipe]);

  useEffect(() => {
    let animId: number;
    const loop = () => {
      render();
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [render]);

  const vista = tejidoRef.current?.getVista();
  const activas = vista?.activas ?? 0;

  return (
    <div className="relative w-full h-full bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-2xl">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        className="w-full h-full object-contain cursor-grab active:cursor-grabbing"
      />

      {/* Barra de control superior */}
      <div className="absolute top-3 left-3 right-3 flex justify-between items-center pointer-events-none">
        <div className="flex gap-2 pointer-events-auto bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/60 shadow-lg text-xs">
          <button
            onClick={() => setViewMode("sintergia")}
            className={`px-2.5 py-1 rounded transition-all font-medium ${
              viewMode === "sintergia" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            Sintergia 2.5D
          </button>
          <button
            onClick={() => setViewMode("exploded")}
            className={`px-2.5 py-1 rounded transition-all font-medium ${
              viewMode === "exploded" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            Capas Desplegadas
          </button>
          <button
            onClick={() => setViewMode("tejido-puro")}
            className={`px-2.5 py-1 rounded transition-all font-medium ${
              viewMode === "tejido-puro" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            Tejido Vivo (Materia)
          </button>
        </div>

        <div className="flex gap-2 pointer-events-auto">
          <button
            onClick={resetCamera}
            title="Centrar Cámara"
            className="p-2 bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg border border-slate-700/60 shadow-lg transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Indicador de Telemetría Sintergia inferior */}
      <div className="absolute bottom-3 left-3 pointer-events-none flex gap-3 text-xs font-mono">
        <div className="bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/60 shadow-lg flex items-center gap-2 text-emerald-400">
          <Activity className="w-3.5 h-3.5 animate-pulse" />
          <span>Células Activas: {activas} / {TEJIDO.TOTAL_CELULAS}</span>
        </div>
        <div className="bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/60 shadow-lg flex items-center gap-2 text-indigo-400">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Tensión: {(tension * 100).toFixed(0)}%</span>
        </div>
      </div>
    </div>
  );
};
