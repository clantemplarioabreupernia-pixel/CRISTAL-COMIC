/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Aplicación Principal
 * Estudio y Motor de Ejecución de las 8 Leyes Herméticas
 * Autor del contrato: Javier Alberto Abreu Molina
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Recipe,
  EJEMPLO_CAPERUCITA,
  UniversoId,
  validateStructure,
  invariantesSemanticas,
} from './comic.schema';
import {
  generateGenderBuffer,
  evaluateTensionAt,
  computeRecipeFingerprint,
  runZ3SemanticVerification,
} from './engine/deterministic';
import { RECIPE_PRESETS } from './engine/presets';
import { audioSynth } from './engine/audioSynthesizer';
import { TeatroDimensionalCanvas } from './components/TeatroDimensionalCanvas';
import { TimelineControls } from './components/TimelineControls';
import { HermeticLawsInspector } from './components/HermeticLawsInspector';
import { AgentsDirectorPanel } from './components/AgentsDirectorPanel';
import { Z3AuditModal } from './components/Z3AuditModal';
import { RecipeCodeModal } from './components/RecipeCodeModal';
import { RenderModal } from './components/RenderModal';
import { SintergiaCanvas } from './components/SintergiaCanvas';
import { CristalMediaLoader } from './components/CristalMediaLoader';
import {
  ShieldCheck,
  Code,
  Sparkles,
  Layers,
  Film,
  Camera,
  RotateCcw,
  BookOpen,
  CheckCircle,
  AlertTriangle,
  Package,
  Activity,
} from 'lucide-react';

export default function App() {
  const [recipe, setRecipe] = useState<Recipe>(EJEMPLO_CAPERUCITA);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [activeCues, setActiveCues] = useState<string[]>([]);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState<boolean>(false);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState<boolean>(false);
  const [selectedPreset, setSelectedPreset] = useState<string>('caperucita-cap-01');
  const [snapshotAlert, setSnapshotAlert] = useState<string | null>(null);
  const [autoTest, setAutoTest] = useState<boolean>(false);
  const [canvasTab, setCanvasTab] = useState<'teatro' | 'sintergia' | 'cristal'>('teatro');
  const [loadedCristalBlob, setLoadedCristalBlob] = useState<Blob | null>(null);

  const durSec = recipe.vibration.durationMs / 1000;

  // Generación determinista del buffer de género Stride 7
  const genderBuffer = useMemo(() => {
    try {
      return generateGenderBuffer(recipe.mentalism.seed, recipe.gender.container.length);
    } catch {
      return null;
    }
  }, [recipe.mentalism.seed, recipe.gender.container.length]);

  // Evaluación de tensión continua en tiempo real f(t)
  const currentTension = useMemo(() => {
    return evaluateTensionAt(
      currentTime,
      recipe.vibration.beats,
      recipe.rhythm.tensionCurve,
      recipe.rhythm.dissipationK
    );
  }, [currentTime, recipe.vibration.beats, recipe.rhythm.tensionCurve, recipe.rhythm.dissipationK]);

  // Verificación Z3 instantánea para status en la barra
  const z3Status = useMemo(() => {
    return runZ3SemanticVerification(recipe);
  }, [recipe]);

  // Actualizar síntesis de audio de cristal con la tensión
  useEffect(() => {
    if (!isMuted) {
      audioSynth.updateTension(currentTension, recipe.rhythm.dissipationK);
    }
  }, [currentTension, recipe.rhythm.dissipationK, isMuted]);

  // Detección de Cues en tiempo real
  useEffect(() => {
    const matchingCues = recipe.causeEffect.cues.filter(
      (c) => Math.abs(c.t - currentTime) <= 1.2
    );
    if (matchingCues.length > 0) {
      const cueStrings = matchingCues.map((c) => `${c.track.toUpperCase()}: ${c.action} (${JSON.stringify(c.value)})`);
      setActiveCues(cueStrings);
      if (!isMuted) {
        audioSynth.triggerCueChime(matchingCues[0].action);
      }
    } else {
      setActiveCues([]);
    }
  }, [currentTime, recipe.causeEffect.cues, isMuted]);

  // Bucle de reproducción de tiempo
  const lastRafTime = useRef<number | null>(null);

  useEffect(() => {
    let animId: number;

    const tick = (now: number) => {
      if (lastRafTime.current === null) {
        lastRafTime.current = now;
      }
      const delta = (now - lastRafTime.current) / 1000;
      lastRafTime.current = now;

      if (isPlaying) {
        setCurrentTime((prev) => {
          const next = prev + delta * playbackSpeed;
          if (next >= durSec) {
            return 0; // Bucle continuo
          }
          return next;
        });
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      lastRafTime.current = null;
    };
  }, [isPlaying, playbackSpeed, durSec]);

  // Controladores de reproducción
  const handlePlayPause = () => {
    if (!isPlaying && isMuted) {
      // Dejar silenciado o el usuario puede activar
    }
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (time: number) => {
    setCurrentTime(Math.max(0, Math.min(durSec, time)));
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioSynth.setMuted(nextMuted);
  };

  // Cargar preset de recetas
  const handleSelectPreset = (presetKey: string) => {
    setSelectedPreset(presetKey);
    const selected = RECIPE_PRESETS[presetKey];
    if (selected) {
      setRecipe(JSON.parse(JSON.stringify(selected)));
      setCurrentTime(0);
      setIsPlaying(false);
    }
  };

  // Manejo de Snapshot detectado
  const handleSnapshotTriggered = useCallback((timestamp: number) => {
    setSnapshotAlert(`Snapshot sellado a t=${timestamp}s en el ledger de Unidad`);
    setTimeout(() => setSnapshotAlert(null), 3000);
  }, []);

  // Reparación automática de invariante de clímax Acto 2
  const handleAutoFixPeak = () => {
    setRecipe((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const act2Beats = next.vibration.beats.filter((b: any) => b.act === 2);
      if (act2Beats.length > 0) {
        act2Beats[0].tension = 0.9;
        act2Beats[0].label = 'pico de clímax restaurado';
      } else {
        next.vibration.beats.push({
          t: next.vibration.durationMs / 2000,
          tension: 0.9,
          act: 2,
          label: 'pico dramático acto 2',
        });
        next.vibration.beats.sort((a: any, b: any) => a.t - b.t);
      }
      return next;
    });
  };

  // Helper para actualizar la receta desde los directores o inspector
  const updateRecipeDraft = (updater: (draft: Recipe) => void) => {
    setRecipe((prev) => {
      const draft: Recipe = JSON.parse(JSON.stringify(prev));
      updater(draft);
      return draft;
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Barra de Navegación y Control Superior */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md sticky top-0 z-40 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Marca e Identidad */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.3)]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm tracking-wide text-white">
                  Cristal Cómics
                </h1>
                <span className="text-slate-500 text-xs">/</span>
                <span className="text-xs text-sky-400 font-medium">Teatro Dimensional</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Contrato de las 8 Leyes Herméticas · Javier Alberto Abreu Molina
              </p>
            </div>
          </div>

          {/* Selector de Universo y Presets */}
          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs">
              <span className="text-slate-400 text-[11px]">Universo:</span>
              <span className="font-mono text-sky-300 font-medium">{recipe.universo}</span>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">
              <BookOpen className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedPreset}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="caperucita-cap-01">Caperucita Cap 01 (Bosque)</option>
                <option value="austro-reloj-dimensional">Reloj Dimensional (Austro)</option>
                <option value="documental-cristal-cauchy">Documental Óptico (Cauchy)</option>
                <option value="teatro-sombras-prime">Teatro de Sombras (Prime)</option>
              </select>
            </div>

            {/* Estado Z3 */}
            <button
              onClick={() => setIsAuditModalOpen(true)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                z3Status.valid
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300 hover:bg-emerald-900/40'
                  : 'bg-rose-950/40 border-rose-700/60 text-rose-300 hover:bg-rose-900/40 animate-pulse'
              }`}
              title="Abrir auditoría formal Z3"
            >
              {z3Status.valid ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>{z3Status.valid ? 'Z3: SAT' : 'Z3: UNSAT'}</span>
            </button>

            {/* Código JSON */}
            <button
              onClick={() => setIsCodeModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              title="Ver o importar receta completa"
            >
              <Code className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Receta JSON</span>
            </button>

            {/* Modal y botón de Fábrica Render de Javier Abreu */}
            <RenderModal onOpenInViewer={(blob) => { setLoadedCristalBlob(blob); setCanvasTab('cristal'); }} />
          </div>
        </div>
      </header>

      {/* Alerta de Snapshot de Unidad si se dispara */}
      {snapshotAlert && (
        <div className="bg-emerald-600 text-slate-950 text-xs font-medium px-4 py-1.5 text-center flex items-center justify-center gap-2 shadow-lg animate-fade-in">
          <Camera className="w-3.5 h-3.5" />
          <span>{snapshotAlert}</span>
        </div>
      )}

      {/* Contenido Principal en Cuadrícula Responsiva */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 flex flex-col gap-4">
        {/* Sección Superior: Escenario 2.5D + Línea de Tiempo */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Canvas Teatro Dimensional & Sintergia */}
          <div className="lg:col-span-8 flex flex-col gap-3 min-h-[380px] lg:min-h-[460px]">
            {/* Pestañas de Selección de Vista */}
            <div className="flex items-center justify-between bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCanvasTab('teatro')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    canvasTab === 'teatro'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40 shadow-[0_0_10px_rgba(56,189,248,0.25)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Teatro 2.5D</span>
                </button>
                <button
                  onClick={() => setCanvasTab('sintergia')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    canvasTab === 'sintergia'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-400/40 shadow-[0_0_10px_rgba(168,85,247,0.25)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Sintergia · Tejido Vivo</span>
                </button>
                <button
                  onClick={() => setCanvasTab('cristal')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    canvasTab === 'cristal'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Visor .cristal</span>
                </button>
              </div>

              <div className="text-[11px] text-slate-400 hidden sm:flex items-center gap-1.5 pr-2">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                <span>
                  {canvasTab === 'teatro' && 'Composición 2.5D Caperucita & Bosque'}
                  {canvasTab === 'sintergia' && '3.000 Células SoA · Stride 7 · Gating Weber'}
                  {canvasTab === 'cristal' && 'Desempaquetador Inmutable .cristal (ZIP Store)'}
                </span>
              </div>
            </div>

            {/* Renderizado de la Vista Activa */}
            {canvasTab === 'teatro' && (
              <div className="flex-1 w-full min-h-[320px]">
                <TeatroDimensionalCanvas
                  recipe={recipe}
                  currentTime={currentTime}
                  tension={currentTension}
                  activeCues={activeCues}
                  genderBuffer={genderBuffer}
                  onSnapshotTriggered={handleSnapshotTriggered}
                />
              </div>
            )}

            {canvasTab === 'sintergia' && (
              <div className="flex-1 w-full min-h-[320px]">
                <SintergiaCanvas
                  recipe={recipe}
                  currentTime={currentTime}
                  tension={currentTension}
                  activeCues={activeCues}
                  genderBuffer={genderBuffer}
                  onSnapshotTriggered={handleSnapshotTriggered}
                />
              </div>
            )}

            {canvasTab === 'cristal' && (
              <div className="flex-1 w-full min-h-[360px] overflow-auto">
                <CristalMediaLoader cristalBlob={loadedCristalBlob} />
              </div>
            )}

            {/* Controles de Línea de Tiempo */}
            {canvasTab !== 'cristal' && (
              <TimelineControls
                recipe={recipe}
                currentTime={currentTime}
                isPlaying={isPlaying}
                playbackSpeed={playbackSpeed}
                isMuted={isMuted}
                currentTension={currentTension}
                onPlayPause={handlePlayPause}
                onReset={handleReset}
                onSeek={handleSeek}
                onSpeedChange={setPlaybackSpeed}
                onToggleMute={handleToggleMute}
              />
            )}
          </div>

          {/* Panel Lateral: Los Tres Agentes Directores (Omega 1, Arquitecto, Protocolo L2) */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <AgentsDirectorPanel
              recipe={recipe}
              onUpdateRecipe={updateRecipeDraft}
              onTriggerAudit={() => setIsAuditModalOpen(true)}
            />

            {/* Tarjeta de Resumen ADN & Universo Omega */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs space-y-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-semibold text-slate-200">ADN de Universo Omega</span>
                <span className="font-mono text-[10px] text-sky-400">Versión {recipe.version}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle className="w-3 h-3 text-emerald-400" />
                  <span>Dispersión Cauchy</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle className="w-3 h-3 text-emerald-400" />
                  <span>Pruebas Z3 SMT</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle className="w-3 h-3 text-emerald-400" />
                  <span>xorshift32 Puro</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <CheckCircle className="w-3 h-3 text-emerald-400" />
                  <span>Auditoría SHA-256</span>
                </div>
              </div>

              {/* Huella de Unidad */}
              <div className="pt-1 border-t border-slate-800/80 text-[10px] font-mono text-slate-400 truncate">
                <span className="text-slate-500">Huella: </span>
                <span className="text-teal-300">{recipe.unity.fingerprint}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Sección Inferior: Inspector Completo de las 8 Leyes Herméticas */}
        <section>
          <HermeticLawsInspector
            recipe={recipe}
            onChangeRecipe={setRecipe}
            onRunAudit={() => setIsAuditModalOpen(true)}
          />
        </section>
      </main>

      {/* Pie de Página */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-3 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Cristal Cómics — Contrato de Datos de las 8 Leyes Herméticas · Javier Alberto Abreu Molina
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Apache-2.0 · Determinismo xorshift32 · Verificación Formal Z3
          </span>
        </div>
      </footer>

      {/* Modal de Auditoría Z3 */}
      <Z3AuditModal
        recipe={recipe}
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        onAutoFixPeak={handleAutoFixPeak}
      />

      {/* Modal de Receta en Código JSON */}
      <RecipeCodeModal
        recipe={recipe}
        isOpen={isCodeModalOpen}
        onClose={() => setIsCodeModalOpen(false)}
        onLoadRecipe={setRecipe}
      />

      {/* Botón flotante para ejecutar la prueba de fábrica en 1 clic */}
      <button
        onClick={() => setAutoTest(true)}
        style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          padding: '12px 20px',
          borderRadius: 12,
          border: '2px solid #7c5cff',
          background: '#7c5cff',
          color: 'white',
          fontSize: 16,
          fontWeight: 'bold',
          cursor: 'pointer',
          zIndex: 2000,
          boxShadow: '0 4px 20px rgba(124,92,255,0.5)',
        }}
      >
        ▶ Ejecutar prueba de fábrica
      </button>

      {autoTest && (
        <RenderModal
          autoStart={true}
          onClose={() => setAutoTest(false)}
          onOpenInViewer={(blob) => {
            setLoadedCristalBlob(blob);
            setCanvasTab('cristal');
          }}
        />
      )}
    </div>
  );
}
