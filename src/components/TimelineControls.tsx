/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Controles de Línea de Tiempo y Beats Narrativos
 */

import React, { useRef } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { Recipe, Beat } from '../comic.schema';

interface TimelineControlsProps {
  recipe: Recipe;
  currentTime: number;
  isPlaying: boolean;
  playbackSpeed: number;
  isMuted: boolean;
  currentTension: number;
  onPlayPause: () => void;
  onReset: () => void;
  onSeek: (time: number) => void;
  onSpeedChange: (speed: number) => void;
  onToggleMute: () => void;
}

export const TimelineControls: React.FC<TimelineControlsProps> = ({
  recipe,
  currentTime,
  isPlaying,
  playbackSpeed,
  isMuted,
  currentTension,
  onPlayPause,
  onReset,
  onSeek,
  onSpeedChange,
  onToggleMute,
}) => {
  const durSec = recipe.vibration.durationMs / 1000;
  const progressRatio = Math.min(1, Math.max(0, currentTime / durSec));
  const trackRef = useRef<HTMLDivElement | null>(null);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(ratio * durSec);
  };

  return (
    <div className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col gap-3">
      {/* Fila Superior: Controles de reproducción y métricas */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={onPlayPause}
            className="flex items-center justify-center w-9 h-9 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold transition-all shadow-md active:scale-95 cursor-pointer"
            title={isPlaying ? 'Pausar simulación' : 'Reproducir obra'}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            onClick={onReset}
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Reiniciar a t=0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Velocidad de reproducción */}
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700/60 ml-2">
            {[0.5, 1, 2, 4].map((speed) => (
              <button
                key={speed}
                onClick={() => onSpeedChange(speed)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  playbackSpeed === speed
                    ? 'bg-sky-600 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

          {/* Botón de Sonido Armónico */}
          <button
            onClick={onToggleMute}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              !isMuted
                ? 'bg-sky-950/80 border-sky-600 text-sky-300'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
            }`}
            title={isMuted ? 'Activar síntesis armónica de cristal' : 'Silenciar'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
            <span className="hidden sm:inline">{isMuted ? 'Silencio' : 'Sonido Cristal'}</span>
          </button>
        </div>

        {/* Lecturas de tiempo y tensión */}
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Tensión f(t):</span>
            <div className="w-20 bg-slate-800 h-2 rounded-full overflow-hidden border border-slate-700">
              <div
                className={`h-full transition-all duration-75 ${
                  currentTension > 0.8 ? 'bg-rose-500' : currentTension > 0.4 ? 'bg-amber-400' : 'bg-sky-400'
                }`}
                style={{ width: `${currentTension * 100}%` }}
              />
            </div>
            <span className="font-mono text-slate-200 w-10 text-right">
              {(currentTension * 100).toFixed(0)}%
            </span>
          </div>

          <div className="font-mono text-slate-200 bg-slate-950 px-2.5 py-1 rounded-md border border-slate-800">
            <span>{formatTime(currentTime)}</span>
            <span className="text-slate-500 mx-1">/</span>
            <span className="text-slate-400">{formatTime(durSec)}</span>
          </div>
        </div>
      </div>

      {/* Línea de tiempo interactiva con Acts, Beats y Cues */}
      <div className="relative flex flex-col gap-1 select-none">
        {/* Rótulos de Actos Dramáticos */}
        <div className="flex items-center text-[10px] text-slate-400 font-medium px-1">
          <span style={{ width: '25%' }}>Acto 1: Exposición</span>
          <span style={{ width: '50%' }} className="text-center text-amber-300/90 font-semibold">
            Acto 2: Conflicto & Clímax (Requisito: Tensión ≥ 0.8)
          </span>
          <span style={{ width: '25%' }} className="text-right">Acto 3: Resolución</span>
        </div>

        {/* Pista de Línea de Tiempo */}
        <div
          ref={trackRef}
          onClick={handleTrackClick}
          className="relative h-10 bg-slate-950 rounded-lg border border-slate-800 cursor-pointer overflow-hidden group hover:border-slate-700 transition-colors"
        >
          {/* Fondo de bandas de Actos */}
          <div className="absolute inset-0 flex pointer-events-none">
            <div className="w-[25%] bg-slate-900/40 border-r border-slate-800/80" />
            <div className="w-[50%] bg-amber-950/15 border-r border-slate-800/80" />
            <div className="w-[25%] bg-slate-900/40" />
          </div>

          {/* Barra de progreso de reproducción */}
          <div
            className="absolute top-0 bottom-0 left-0 bg-sky-500/20 pointer-events-none border-r-2 border-sky-400"
            style={{ width: `${progressRatio * 100}%` }}
          />

          {/* Marcadores de Beats de Vibración */}
          {recipe.vibration.beats.map((beat: Beat, idx: number) => {
            const beatRatio = durSec > 0 ? beat.t / durSec : 0;
            const isClimax = beat.act === 2 && beat.tension >= 0.8;
            return (
              <div
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(beat.t);
                }}
                className="absolute top-0 bottom-0 w-1 flex flex-col items-center justify-between group/beat cursor-pointer"
                style={{ left: `${beatRatio * 100}%` }}
                title={`Beat: ${beat.label} (t=${beat.t}s, Acto ${beat.act}, Tensión: ${beat.tension})`}
              >
                {/* Indicador superior */}
                <div
                  className={`w-2 h-2 rounded-full transform -translate-y-0.5 transition-transform group-hover/beat:scale-150 ${
                    isClimax
                      ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
                      : 'bg-sky-400'
                  }`}
                />

                {/* Altura de tensión */}
                <div
                  className={`w-0.5 rounded-full ${
                    isClimax ? 'bg-rose-500/80' : 'bg-slate-500/70'
                  }`}
                  style={{ height: `${beat.tension * 80}%` }}
                />

                {/* Etiqueta tooltip */}
                <div className="hidden group-hover/beat:flex absolute bottom-full mb-1 z-30 flex-col items-center pointer-events-none">
                  <div className="bg-slate-800 text-slate-100 text-[10px] px-2 py-0.5 rounded shadow-lg whitespace-nowrap border border-slate-700">
                    {beat.label} · t={beat.t}s ({(beat.tension * 100).toFixed(0)}%)
                  </div>
                </div>
              </div>
            );
          })}

          {/* Marcadores de Snapshots (Ley de Unidad) */}
          {recipe.unity.snapshotAt.map((snapTime: number, sIdx: number) => {
            const snapRatio = durSec > 0 ? snapTime / durSec : 0;
            return (
              <div
                key={`snap-${sIdx}`}
                className="absolute bottom-0 w-2 h-2 bg-emerald-400 rotate-45 transform -translate-x-1 translate-y-1 pointer-events-none"
                style={{ left: `${snapRatio * 100}%` }}
                title={`Snapshot de Unidad: t=${snapTime}s`}
              />
            );
          })}

          {/* Marcadores de Cues (Ley Causa-Efecto) */}
          {recipe.causeEffect.cues.map((cue, cIdx) => {
            const cueRatio = durSec > 0 ? cue.t / durSec : 0;
            return (
              <div
                key={`cue-${cIdx}`}
                className="absolute top-1 w-1.5 h-1.5 rounded-full bg-amber-400 transform -translate-x-0.5 pointer-events-none"
                style={{ left: `${cueRatio * 100}%` }}
                title={`Cue: ${cue.track} -> ${cue.action}`}
              />
            );
          })}

          {/* Cabezal de aguja actual */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_#fff] pointer-events-none transform -translate-x-1/2 z-20"
            style={{ left: `${progressRatio * 100}%` }}
          >
            <div className="w-2 h-2 bg-white rounded-full -translate-x-[3px] -translate-y-1 shadow" />
          </div>
        </div>

        {/* Leyenda sutil inferior */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 px-1 mt-0.5">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" /> Beat narrativo
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Pico Acto 2 (≥0.8)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Cue Causa-Efecto
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-emerald-400 rotate-45 inline-block" /> Snapshot Unidad
            </span>
          </div>
          <span className="text-slate-400">{recipe.vibration.fps} FPS · Determinista xorshift32</span>
        </div>
      </div>
    </div>
  );
};
