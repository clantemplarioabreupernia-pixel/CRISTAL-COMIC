/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Teatro Dimensional Canvas Renderer
 * Visualización 2.5D, dispersión óptica Cauchy, capas de profundidad y malla Stride-7.
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Recipe, Layer } from '../comic.schema';
import { evaluateCameraAt, XorShift32 } from '../engine/deterministic';
import { renderStorybookFrame, loadStorybookAssets } from '../engine/storybookVisuals';
import { Layers, Eye, Disc, Maximize2, RotateCcw, Sparkles } from 'lucide-react';

interface TeatroCanvasProps {
  recipe: Recipe;
  currentTime: number;
  tension: number;
  activeCues: string[];
  genderBuffer: Float32Array | null;
  onSnapshotTriggered?: (timestamp: number) => void;
}

export type ViewMode = 'theater' | 'exploded' | 'stress-mesh';

export const TeatroDimensionalCanvas: React.FC<TeatroCanvasProps> = ({
  recipe,
  currentTime,
  tension,
  activeCues,
  genderBuffer,
  onSnapshotTriggered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('theater');
  const [isFollowingCamera, setIsFollowingCamera] = useState<boolean>(true);
  const [storybookAssets, setStorybookAssets] = useState<Map<string, CanvasImageSource> | null>(null);
  const [manualOrbit, setManualOrbit] = useState<{ rotX: number; rotY: number; zoom: number }>({
    rotX: 0,
    rotY: 0,
    zoom: 1,
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastSnapshotRef = useRef<number>(-1);

  // Cargar ilustraciones auténticas del cuento
  useEffect(() => {
    loadStorybookAssets().then((assets) => {
      setStorybookAssets(assets);
    });
  }, []);

  // Detectar paso por snapshot
  useEffect(() => {
    const snap = recipe.unity.snapshotAt.find((s) => Math.abs(s - currentTime) < 0.25);
    if (snap !== undefined && snap !== lastSnapshotRef.current) {
      lastSnapshotRef.current = snap;
      if (onSnapshotTriggered) onSnapshotTriggered(snap);
    }
  }, [currentTime, recipe.unity.snapshotAt, onSnapshotTriggered]);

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

    setIsFollowingCamera(false);
    setManualOrbit((prev) => ({
      rotX: Math.max(-0.8, Math.min(0.8, prev.rotX + dy * 0.005)),
      rotY: prev.rotY + dx * 0.005,
      zoom: prev.zoom,
    }));
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setIsFollowingCamera(false);
    setManualOrbit((prev) => ({
      ...prev,
      zoom: Math.max(0.4, Math.min(2.5, prev.zoom - e.deltaY * 0.001)),
    }));
  };

  const resetCamera = () => {
    setIsFollowingCamera(true);
    setManualOrbit({ rotX: 0, rotY: 0, zoom: 1 });
  };

  // Render Loop en Canvas
  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const cx = width / 2;
    const cy = height / 2;

    // Obtener cámara calculada desde track
    const camKey = evaluateCameraAt(currentTime, recipe.causeEffect.tracks);
    const camX = isFollowingCamera ? camKey[0] : manualOrbit.rotY * 2;
    const camY = isFollowingCamera ? camKey[1] : -manualOrbit.rotX * 2;
    const camZ = isFollowingCamera ? Math.max(2, camKey[2]) : 8 / manualOrbit.zoom;

    // Limpiar fondo
    ctx.clearRect(0, 0, width, height);

    // Fondo degradado según el ambiente
    const ambientType = recipe.ambient.type;
    const bgGrad = ctx.createRadialGradient(cx, cy, 50, cx, cy, Math.max(width, height) * 0.8);

    if (ambientType === 'forest') {
      bgGrad.addColorStop(0, '#061a14');
      bgGrad.addColorStop(0.6, '#020f0b');
      bgGrad.addColorStop(1, '#010605');
    } else if (ambientType === 'moon') {
      bgGrad.addColorStop(0, '#0a1128');
      bgGrad.addColorStop(0.6, '#03071e');
      bgGrad.addColorStop(1, '#01020a');
    } else if (ambientType === 'town') {
      bgGrad.addColorStop(0, '#1c100a');
      bgGrad.addColorStop(0.6, '#0d0704');
      bgGrad.addColorStop(1, '#040201');
    } else {
      bgGrad.addColorStop(0, '#110d24');
      bgGrad.addColorStop(0.6, '#070414');
      bgGrad.addColorStop(1, '#020108');
    }

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Dibujar elementos de ambiente deterministas
    const ambientRng = new XorShift32(recipe.ambient.seed);

    // Partículas cósmicas / bruma
    const particleCount = 60;
    for (let p = 0; p < particleCount; p++) {
      const rx = ambientRng.next() * width;
      const ry = ambientRng.next() * height;
      const pRadius = ambientRng.range(1, 3);
      const pPhase = ambientRng.next() * Math.PI * 2;
      const pAlpha = 0.2 + 0.5 * Math.sin(currentTime * 1.5 + pPhase);

      ctx.fillStyle =
        ambientType === 'forest'
          ? `rgba(52, 211, 153, ${pAlpha * 0.4})`
          : ambientType === 'moon'
          ? `rgba(147, 197, 253, ${pAlpha * 0.4})`
          : ambientType === 'town'
          ? `rgba(251, 191, 36, ${pAlpha * 0.4})`
          : `rgba(216, 180, 254, ${pAlpha * 0.4})`;

      ctx.beginPath();
      ctx.arc(rx, ry, pRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Modo 3: Malla de Género (Stride-7)
    if (viewMode === 'stress-mesh') {
      renderStressMesh(ctx, width, height, cx, cy, camX, camY, camZ, genderBuffer, currentTime, tension);
      renderOverlayHud(ctx, width, height, 'Malla Stride-7 (Ley de Género)', camX, camY, camZ, tension);
      return;
    }

    // Modo 1: Cuento Ilustrado Auténtico con colores realistas (Hermanos Grimm)
    if (viewMode === 'theater' && (recipe.universo === 'cuentos-vivos' || recipe.id.includes('caperucita'))) {
      renderStorybookFrame(
        ctx,
        currentTime,
        tension,
        width,
        height,
        storybookAssets || undefined,
        [camX, camY, Math.max(0.8, 8 / camZ)]
      );
      return;
    }

    // Modo 2: Capas 2.5D (Desglosada o genérico)
    const layers = recipe.dimensioning.layers;
    const isExploded = viewMode === 'exploded';

    // Ordenar capas por profundidad
    const sortedLayers = [...layers].sort((a, b) => a.depth - b.depth);

    sortedLayers.forEach((layer, idx) => {
      // Verificar polaridad si afecta a la capa
      if (layer.id === 'bosque_profundo' && recipe.polarity.states.bosque_visible === false) return;
      if (layer.id === 'sendero' && recipe.polarity.states.sendero_visible === false) return;
      if (layer.id === 'casa_abuela' && recipe.polarity.states.casa_visible === false) return;
      if (layer.id === 'bosque' && recipe.polarity.states.bosque_visible === false) return;
      if (layer.id === 'luna' && recipe.polarity.states.luna_visible === false) return;
      if (layer.id === 'telon_fondo' && recipe.polarity.states.telon_abierto === false) return;

      const layerDepth = layer.depth; // 0..1

      // Cálculo de proyección de perspectiva 2.5D
      let scale = 1;
      let offsetX = 0;
      let offsetY = 0;
      let explodedTilt = 0;

      if (isExploded) {
        // Vista en perspectiva isométrica escalonada
        const spacing = 110;
        const totalHeight = (layers.length - 1) * spacing;
        const stackY = (idx - (layers.length - 1) / 2) * spacing;

        offsetX = (idx - layers.length / 2) * 50 - camX * 40;
        offsetY = stackY - camY * 40;
        scale = 0.75 - layerDepth * 0.1;
        explodedTilt = -0.35 + manualOrbit.rotX;
      } else {
        // Vista Teatral (Parallax en profundidad)
        // Capas cercanas (depth 1) se mueven más rápido con la cámara que capas lejanas (depth 0)
        const parallaxFactor = 0.2 + layerDepth * 0.8;
        const perspectiveZ = Math.max(1, camZ - layerDepth * 3);
        scale = 4.5 / perspectiveZ;
        offsetX = -camX * 80 * parallaxFactor;
        offsetY = -camY * 60 * parallaxFactor;
      }

      ctx.save();
      ctx.translate(cx + offsetX, cy + offsetY);
      if (isExploded) {
        ctx.transform(1, explodedTilt * 0.4, 0, 0.8, 0, 0);
      }

      // Dibujar capa dimensional
      drawLayer(
        ctx,
        layer,
        scale,
        currentTime,
        tension,
        recipe.rhythm.dissipationK,
        isExploded,
        recipe.ambient.type
      );

      ctx.restore();
    });

    // Dibujar HUD informativo
    const modeLabel = isExploded ? 'Vista 2.5D Desglosada (Capas & Profundidad)' : 'Teatro Dimensional 2.5D';
    renderOverlayHud(ctx, width, height, modeLabel, camX, camY, camZ, tension);
  }, [recipe, currentTime, tension, genderBuffer, viewMode, isFollowingCamera, manualOrbit]);

  useEffect(() => {
    let animId: number;
    const loop = () => {
      renderFrame();
      animId = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(animId);
  }, [renderFrame]);

  return (
    <div className="relative w-full h-full bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col select-none">
      {/* Barra de herramientas superior */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-1.5 p-1 bg-slate-900/80 backdrop-blur-md border border-slate-700/60 rounded-lg pointer-events-auto shadow-lg">
          <button
            onClick={() => setViewMode('theater')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              viewMode === 'theater'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="Vista de Escenario Dimensional"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Escenario 2.5D</span>
          </button>
          <button
            onClick={() => setViewMode('exploded')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              viewMode === 'exploded'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="Vista de Capas Separadas en Profundidad"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Capas Desglosadas</span>
          </button>
          <button
            onClick={() => setViewMode('stress-mesh')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              viewMode === 'stress-mesh'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="Malla de Tensión Stride-7 de la Ley de Género"
          >
            <Disc className="w-3.5 h-3.5" />
            <span>Malla Stride-7</span>
          </button>
        </div>

        {/* Controles de cámara */}
        <div className="flex items-center gap-2 p-1 bg-slate-900/80 backdrop-blur-md border border-slate-700/60 rounded-lg pointer-events-auto shadow-lg">
          <button
            onClick={resetCamera}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-all ${
              isFollowingCamera
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title="Seguir trayectoria de cámara de la receta"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isFollowingCamera ? 'Cámara: Keyframes' : 'Cámara Libre'}</span>
          </button>
        </div>
      </div>

      {/* Cues activos flotantes */}
      {activeCues.length > 0 && (
        <div className="absolute top-16 right-3 z-20 flex flex-col gap-1.5 pointer-events-none">
          {activeCues.map((cue, i) => (
            <div
              key={i}
              className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-mono rounded-lg shadow-lg backdrop-blur-md animate-pulse"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{cue}</span>
            </div>
          ))}
        </div>
      )}

      {/* Canvas principal */}
      <canvas
        ref={canvasRef}
        width={960}
        height={540}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        className="w-full h-full object-contain cursor-grab active:cursor-grabbing"
      />

      {/* Indicador de interacción inferior */}
      <div className="absolute bottom-3 left-3 text-[11px] text-slate-400 pointer-events-none bg-slate-950/60 px-2.5 py-1 rounded-md backdrop-blur-sm border border-slate-800">
        Arrastra para orbitar · Rueda para zoom · Clic en 'Keyframes' para reanudar cámara
      </div>
    </div>
  );
};

/**
 * Dibuja una capa específica según su física (viscoelastic/rigid) y material (cauchy-glass, matte, emissive).
 */
function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  scale: number,
  time: number,
  tension: number,
  dissipationK: number,
  isExploded: boolean,
  ambient: string
) {
  const baseW = 540 * scale;
  const baseH = 320 * scale;

  // Ondulación viscoelástica
  const isVisco = layer.physics === 'viscoelastic';
  const waveAmp = isVisco ? 10 * tension * Math.exp(-2 * dissipationK * (time % 20)) : 0;
  const waveFreq = 0.02;

  // Si está desglosada, dibujar tarjeta de capa con información
  if (isExploded) {
    ctx.strokeStyle =
      layer.material === 'cauchy-glass'
        ? 'rgba(56, 189, 248, 0.7)'
        : layer.material === 'emissive'
        ? 'rgba(244, 63, 94, 0.7)'
        : 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-baseW / 2, -baseH / 2, baseW, baseH);

    // Fondo translúcido
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(-baseW / 2, -baseH / 2, baseW, baseH);

    // Rótulo de la capa
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 13px system-ui';
    ctx.fillText(`Capa: ${layer.id.toUpperCase()}`, -baseW / 2 + 16, -baseH / 2 + 24);

    ctx.font = '400 11px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Profundidad: ${layer.depth.toFixed(2)}  ·  ${layer.material}  ·  ${layer.physics}`, -baseW / 2 + 16, -baseH / 2 + 42);
    ctx.fillText(`Presupuesto: ${layer.triangleBudget} tris`, -baseW / 2 + 16, -baseH / 2 + 58);
  }

  // Contenido visual característico por Capa / Material
  if (layer.material === 'cauchy-glass') {
    // DISPERSIÓN CAUCHY: Dispersión óptica n(λ) = A + B/λ^2
    // Se proyectan 3 haces de color desplazados (rojo, verde, azul) simulando refracción prismática
    const dispersionSpread = 12 * scale * (0.8 + tension * 0.8);

    // Espectro Azul (longitud corta, mayor refracción)
    ctx.save();
    ctx.translate(dispersionSpread, 0);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 2;
    drawGeometricSilhouette(ctx, layer.id, baseW, baseH, waveAmp, time, ambient);
    ctx.restore();

    // Espectro Verde
    ctx.save();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
    ctx.lineWidth = 2;
    drawGeometricSilhouette(ctx, layer.id, baseW, baseH, waveAmp, time, ambient);
    ctx.restore();

    // Espectro Rojo (longitud larga, menor refracción)
    ctx.save();
    ctx.translate(-dispersionSpread, 0);
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.6)';
    ctx.lineWidth = 2;
    drawGeometricSilhouette(ctx, layer.id, baseW, baseH, waveAmp, time, ambient);
    ctx.restore();

    // Centro Crystalline White
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
    drawGeometricSilhouette(ctx, layer.id, baseW, baseH, waveAmp, time, ambient, true);
    ctx.restore();
  } else if (layer.material === 'emissive') {
    // Material Emisivo: Resplandor vibrante y pulsante con la tensión
    const glowRad = 15 + tension * 30;
    ctx.save();
    ctx.shadowColor = layer.id.includes('luz') ? '#38bdf8' : '#f43f5e';
    ctx.shadowBlur = glowRad;
    ctx.strokeStyle = layer.id.includes('luz') ? '#7dd3fc' : '#fb7185';
    ctx.lineWidth = 3 * scale;
    ctx.fillStyle = layer.id.includes('luz') ? 'rgba(56, 189, 248, 0.3)' : 'rgba(244, 63, 94, 0.25)';
    drawGeometricSilhouette(ctx, layer.id, baseW, baseH, waveAmp, time, ambient, true);
    ctx.restore();
  } else {
    // Material Mate: Tonalidad arquitectónica suave y geométrica
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fillStyle = 'rgba(30, 41, 59, 0.5)';
    ctx.lineWidth = 1.5;
    drawGeometricSilhouette(ctx, layer.id, baseW, baseH, waveAmp, time, ambient, true);
    ctx.restore();
  }
}

/**
 * Dibuja la silueta geométrica correspondiente al id y al ambiente procedural.
 */
function drawGeometricSilhouette(
  ctx: CanvasRenderingContext2D,
  layerId: string,
  w: number,
  h: number,
  waveAmp: number,
  time: number,
  ambient: string,
  fill: boolean = false
) {
  ctx.beginPath();

  if (layerId === 'sendero') {
    // Sendero adoquinado que Caperucita no debe abandonar
    const hw = w * 0.45;
    const hh = h * 0.45;
    ctx.moveTo(-hw * 0.35, hh);
    ctx.bezierCurveTo(-hw * 0.1, hh * 0.4, hw * 0.15, 0, -25, -hh * 0.25);
    ctx.lineTo(25, -hh * 0.25);
    ctx.bezierCurveTo(hw * 0.35, 0, hw * 0.15, hh * 0.4, hw * 0.35, hh);
    ctx.closePath();
  } else if (layerId === 'bosque_profundo' || layerId === 'bosque' || layerId.includes('anillos')) {
    // Bosque profundo con pinos esbeltos y copas cristalinas
    const treeCount = 8;
    const step = w / (treeCount + 1);
    for (let i = 0; i < treeCount; i++) {
      const tx = -w / 2 + step * (i + 1);
      const th = h * 0.42 + (i % 3) * 35;
      const ty = h * 0.32;
      const wave = Math.sin(time * 2 + i) * waveAmp;

      ctx.moveTo(tx + wave - 6, ty);
      ctx.lineTo(tx + wave - 3, ty - th * 0.45);
      ctx.lineTo(tx + wave - 40, ty - th * 0.45);
      ctx.lineTo(tx + wave, ty - th);
      ctx.lineTo(tx + wave + 40, ty - th * 0.45);
      ctx.lineTo(tx + wave + 3, ty - th * 0.45);
      ctx.lineTo(tx + wave + 6, ty);
      ctx.closePath();
    }
  } else if (layerId === 'casa_abuela') {
    // Cabaña de la abuela en el claro
    const cx = -w * 0.15;
    const cy = -h * 0.05;
    const cw = 110;
    const ch = 80;
    ctx.rect(cx - cw / 2, cy, cw, ch);
    ctx.moveTo(cx - cw / 2 - 15, cy);
    ctx.lineTo(cx, cy - 55);
    ctx.lineTo(cx + cw / 2 + 15, cy);
    ctx.closePath();
    ctx.rect(cx + 20, cy - 65, 16, 25); // Chimenea
    ctx.rect(cx - 35, cy + 20, 24, 28); // Ventana
    ctx.rect(cx + 10, cy + 25, 26, 55); // Puerta
  } else if (layerId === 'caperucita' || layerId === 'personajes') {
    // Caperucita con caperuza roja y canasta
    const wave = Math.sin(time * 3) * waveAmp;
    const px = -60 + wave;
    const py = 25;
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.moveTo(px - 14, py - 10);
    ctx.lineTo(px - 32, py - 4);
    ctx.lineTo(px - 12, py + 12);
    ctx.moveTo(px, py + 20);
    ctx.lineTo(px - 35, py + 85);
    ctx.lineTo(px + 35, py + 85);
    ctx.closePath();
    ctx.rect(px - 15, py + 35, 30, 40);
    ctx.arc(px + 28, py + 55, 10, 0, Math.PI);
  } else if (layerId === 'lobo') {
    // Silueta acechante del lobo
    const wave = Math.sin(time * 2.5) * waveAmp;
    const lx = 85 - wave;
    const ly = 30;
    ctx.moveTo(lx, ly + 25);
    ctx.lineTo(lx - 45, ly + 15);
    ctx.lineTo(lx - 25, ly - 5);
    ctx.lineTo(lx - 15, ly - 30);
    ctx.lineTo(lx - 5, ly - 10);
    ctx.lineTo(lx + 10, ly - 28);
    ctx.lineTo(lx + 20, ly);
    ctx.lineTo(lx + 45, ly + 35);
    ctx.lineTo(lx + 70, ly + 50);
    ctx.lineTo(lx + 50, ly + 75);
    ctx.lineTo(lx + 15, ly + 75);
    ctx.lineTo(lx, ly + 45);
    ctx.lineTo(lx - 25, ly + 75);
    ctx.closePath();
  } else if (layerId === 'cazador') {
    // Cazador con sombrero y escopeta
    const hx = 180;
    const hy = 20;
    ctx.arc(hx, hy - 15, 16, 0, Math.PI * 2);
    ctx.moveTo(hx + 10, hy - 30);
    ctx.lineTo(hx + 28, hy - 45);
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - 25, hy + 90);
    ctx.lineTo(hx + 25, hy + 90);
    ctx.closePath();
    ctx.moveTo(hx - 15, hy + 80);
    ctx.lineTo(hx + 30, hy - 20);
  } else {
    // Fondo o primer plano arquitectónico general
    const hw = w * 0.45;
    const hh = h * 0.4;
    ctx.rect(-hw, -hh, hw * 2, hh * 2);
  }

  if (fill) ctx.fill();
  ctx.stroke();
}

/**
 * Render de la Malla de Género (Buffer Float32Array Stride 7).
 */
function renderStressMesh(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cx: number,
  cy: number,
  camX: number,
  camY: number,
  camZ: number,
  buffer: Float32Array | null,
  time: number,
  tension: number
) {
  if (!buffer) return;
  const stride = 7;
  const count = buffer.length / stride;
  const step = Math.max(1, Math.floor(count / 1500)); // Muestrear hasta 1500 vértices para rendimiento fluido

  const fov = 400;

  for (let i = 0; i < count; i += step) {
    const idx = i * stride;
    let px = buffer[idx];
    let py = buffer[idx + 1];
    let pz = buffer[idx + 2];
    const vx = buffer[idx + 3];
    const vy = buffer[idx + 4];
    const vz = buffer[idx + 5];
    const stress = buffer[idx + 6];

    // Simular oscilación viscoelástica
    px += Math.sin(time * 3 + i) * vx * 15 * (1 + tension * 2);
    py += Math.cos(time * 3 + i) * vy * 15 * (1 + tension * 2);
    pz += Math.sin(time * 2 + i) * vz * 10;

    // Transformación de cámara
    const tx = px * 180 - camX * 60;
    const ty = py * 180 - camY * 60;
    const tz = pz * 180 + camZ * 80;

    if (tz <= 10) continue;

    const projX = cx + (tx / tz) * fov;
    const projY = cy + (ty / tz) * fov;
    const ptSize = Math.max(1, (1.8 / tz) * fov);

    // Color mapeado a tensión de estrés (Azul -> Cian -> Rosa -> Rojo)
    const normStress = Math.min(1, stress * (1 + tension));
    let color = 'rgba(56, 189, 248, 0.7)';
    if (normStress > 0.7) {
      color = 'rgba(244, 63, 94, 0.9)';
    } else if (normStress > 0.4) {
      color = 'rgba(251, 146, 60, 0.8)';
    } else {
      color = 'rgba(56, 189, 248, 0.7)';
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(projX, projY, ptSize, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Overlay HUD de telemetría estética.
 */
function renderOverlayHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  modeTitle: string,
  camX: number,
  camY: number,
  camZ: number,
  tension: number
) {
  // Rótulo del modo
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.font = '600 12px system-ui';
  ctx.fillText(modeTitle, 16, height - 16);

  // Coordenadas de cámara
  ctx.font = '400 11px monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.fillText(`Cam: [${camX.toFixed(2)}, ${camY.toFixed(2)}, ${camZ.toFixed(2)}]  ·  Tensión: ${(tension * 100).toFixed(0)}%`, width - 260, height - 16);
}
