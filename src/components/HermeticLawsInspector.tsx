/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Inspector y Editor de las 8 Leyes Herméticas
 */

import React, { useState } from 'react';
import {
  Brain,
  Repeat,
  Activity,
  ToggleLeft,
  Waves,
  Zap,
  Split,
  ShieldCheck,
  Plus,
  Trash2,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Recipe, Beat, TensionCurve, LayerPhysics, LayerMaterial, AmbientType } from '../comic.schema';
import { computeRecipeFingerprint } from '../engine/deterministic';

interface HermeticLawsInspectorProps {
  recipe: Recipe;
  onChangeRecipe: (updated: Recipe) => void;
  onRunAudit: () => void;
}

export type LawTab =
  | 'mentalism'
  | 'correspondence'
  | 'vibration'
  | 'polarity'
  | 'rhythm'
  | 'causeEffect'
  | 'gender'
  | 'unity'
  | 'layers'
  | 'ambient';

export const HermeticLawsInspector: React.FC<HermeticLawsInspectorProps> = ({
  recipe,
  onChangeRecipe,
  onRunAudit,
}) => {
  const [activeTab, setActiveTab] = useState<LawTab>('vibration');
  const [isHashing, setIsHashing] = useState<boolean>(false);

  // Helper para actualizar campos de la receta
  const updateRecipe = (updater: (draft: Recipe) => void) => {
    const next: Recipe = JSON.parse(JSON.stringify(recipe));
    updater(next);
    onChangeRecipe(next);
  };

  // Recalcular SHA-256
  const handleRecalculateFingerprint = async () => {
    setIsHashing(true);
    try {
      const fp = await computeRecipeFingerprint(recipe);
      updateRecipe((draft) => {
        draft.unity.fingerprint = fp;
      });
    } finally {
      setIsHashing(false);
    }
  };

  const tabs: { id: LawTab; num: string; title: string; icon: React.ReactNode }[] = [
    { id: 'mentalism', num: '1', title: 'Mentalismo', icon: <Brain className="w-4 h-4 text-purple-400" /> },
    { id: 'correspondence', num: '2', title: 'Correspondencia', icon: <Repeat className="w-4 h-4 text-cyan-400" /> },
    { id: 'vibration', num: '3', title: 'Vibración', icon: <Activity className="w-4 h-4 text-emerald-400" /> },
    { id: 'polarity', num: '4', title: 'Polaridad', icon: <ToggleLeft className="w-4 h-4 text-amber-400" /> },
    { id: 'rhythm', num: '5', title: 'Ritmo', icon: <Waves className="w-4 h-4 text-blue-400" /> },
    { id: 'causeEffect', num: '6', title: 'Causa-Efecto', icon: <Zap className="w-4 h-4 text-yellow-400" /> },
    { id: 'gender', num: '7', title: 'Género', icon: <Split className="w-4 h-4 text-rose-400" /> },
    { id: 'unity', num: '8', title: 'Unidad', icon: <ShieldCheck className="w-4 h-4 text-teal-400" /> },
    { id: 'layers', num: '2.5D', title: 'Teatro Capas', icon: <Sparkles className="w-4 h-4 text-sky-400" /> },
  ];

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
      {/* Barra de pestañas */}
      <div className="flex items-center gap-1 p-2 bg-slate-950 border-b border-slate-800 overflow-x-auto scrollbar-none">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            {tab.icon}
            <span className="font-mono text-[10px] text-slate-400">{tab.num}.</span>
            <span>{tab.title}</span>
          </button>
        ))}
      </div>

      {/* Contenido de la pestaña */}
      <div className="p-4 flex-1 overflow-y-auto max-h-[460px] text-xs text-slate-300">
        {/* LEY 1: MENTALISMO */}
        {activeTab === 'mentalism' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 1: Mentalismo</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Todo es mente. Primitiva matemática: <code className="text-purple-300 font-mono">seed</code> &{' '}
                  <code className="text-purple-300 font-mono">xorshift32</code>.
                </p>
              </div>
              <span className="text-slate-400 text-[11px] font-mono bg-purple-950/60 border border-purple-800/40 text-purple-300 px-2 py-0.5 rounded">
                Determinismo Puro
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <label className="text-slate-400 block font-medium">Semilla de Universo (Seed)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={recipe.mentalism.seed}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 1;
                      updateRecipe((d) => {
                        d.mentalism.seed = val;
                        d.ambient.seed = val;
                      });
                    }}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:outline-none focus:border-purple-500"
                  />
                  <button
                    onClick={() => {
                      const newSeed = (Math.imul(recipe.mentalism.seed, 1664525) + 1013904223) >>> 0;
                      updateRecipe((d) => {
                        d.mentalism.seed = newSeed % 999999 + 1000;
                        d.ambient.seed = d.mentalism.seed;
                      });
                    }}
                    className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded font-medium flex items-center gap-1 cursor-pointer"
                    title="Derivar siguiente semilla determinista"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Iterar</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Controla la posición determinista de partículas, vegetación y ruido óptico Cauchy.
                </p>
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1">
                <label className="text-slate-400 block font-medium">Algoritmo Generador</label>
                <div className="font-mono text-purple-300 bg-slate-900 px-2.5 py-1.5 rounded border border-slate-800">
                  {recipe.mentalism.generator} (Estricto sin Math.random)
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Garantiza paridad bit a bit exacta entre el render de previsualización y el compilador de video.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LEY 2: CORRESPONDENCIA */}
        {activeTab === 'correspondence' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 2: Correspondencia</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Como es arriba, es abajo. Primitiva: contrato de verificación <code className="text-cyan-300 font-mono">requires / ensures</code> para Z3 y dominio lerp.
                </p>
              </div>
              <button
                onClick={onRunAudit}
                className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-medium cursor-pointer"
              >
                Verificar con Z3
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-300">Precondiciones (Requires Z3)</span>
                  <button
                    onClick={() => {
                      updateRecipe((d) => {
                        d.correspondence.requires.push('nueva_precondicion');
                      });
                    }}
                    className="text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 text-[11px] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Añadir
                  </button>
                </div>
                <div className="space-y-1.5">
                  {recipe.correspondence.requires.map((req, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-slate-900 px-2 py-1 rounded border border-slate-800">
                      <input
                        type="text"
                        value={req}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateRecipe((d) => {
                            d.correspondence.requires[i] = val;
                          });
                        }}
                        className="flex-1 bg-transparent text-slate-200 font-mono text-[11px] focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          updateRecipe((d) => {
                            d.correspondence.requires.splice(i, 1);
                          });
                        }}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-300">Postcondiciones (Ensures Z3)</span>
                  <button
                    onClick={() => {
                      updateRecipe((d) => {
                        d.correspondence.ensures.push('nueva_postcondicion');
                      });
                    }}
                    className="text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 text-[11px] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Añadir
                  </button>
                </div>
                <div className="space-y-1.5">
                  {recipe.correspondence.ensures.map((ens, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-slate-900 px-2 py-1 rounded border border-slate-800">
                      <input
                        type="text"
                        value={ens}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateRecipe((d) => {
                            d.correspondence.ensures[i] = val;
                          });
                        }}
                        className="flex-1 bg-transparent text-slate-200 font-mono text-[11px] focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          updateRecipe((d) => {
                            d.correspondence.ensures.splice(i, 1);
                          });
                        }}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-medium text-slate-300">Dominio Lerp Normalizado:</span>
                <span className="font-mono text-cyan-300 ml-2">
                  [{recipe.correspondence.lerpDomain[0]}, {recipe.correspondence.lerpDomain[1]}]
                </span>
              </div>
              <span className="text-[11px] text-slate-400">Proyección biyectiva espacial</span>
            </div>
          </div>
        )}

        {/* LEY 3: VIBRACIÓN */}
        {activeTab === 'vibration' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 3: Vibración</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Nada está inmóvil. Primitiva: <code className="text-emerald-300 font-mono">f(t)</code> en beats narrativos ordenados con pico obligatorio en Acto 2 (≥0.8).
                </p>
              </div>
              <button
                onClick={() => {
                  const lastBeat = recipe.vibration.beats[recipe.vibration.beats.length - 1];
                  const newT = lastBeat ? Math.min(recipe.vibration.durationMs / 1000, lastBeat.t + 30) : 10;
                  updateRecipe((d) => {
                    d.vibration.beats.push({
                      t: newT,
                      tension: 0.5,
                      act: 2,
                      label: 'nuevo beat',
                    });
                    d.vibration.beats.sort((a, b) => a.t - b.t);
                  });
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Beat
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                <label className="text-slate-400 block text-[11px]">Duración Total (ms / seg)</label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="number"
                    value={recipe.vibration.durationMs}
                    onChange={(e) => {
                      const v = parseInt(e.target.value) || 1000;
                      updateRecipe((d) => {
                        d.vibration.durationMs = v;
                        d.output.durationMs = v;
                      });
                    }}
                    className="w-28 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                  />
                  <span className="text-slate-400 font-mono">{(recipe.vibration.durationMs / 1000).toFixed(0)}s ({(recipe.vibration.durationMs / 60000).toFixed(1)} min)</span>
                </div>
              </div>

              <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                <label className="text-slate-400 block text-[11px]">Tasa de Cuadros (FPS)</label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="number"
                    value={recipe.vibration.fps}
                    onChange={(e) => {
                      const v = parseInt(e.target.value) || 60;
                      updateRecipe((d) => {
                        d.vibration.fps = v;
                        d.output.fps = v;
                      });
                    }}
                    className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-xs"
                  />
                  <span className="text-emerald-400 font-mono text-xs">60 fps (Estándar de Difusión)</span>
                </div>
              </div>
            </div>

            {/* Tabla de Beats */}
            <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden">
              <div className="grid grid-cols-12 gap-2 p-2 bg-slate-900/80 font-medium text-slate-400 border-b border-slate-800 text-[11px]">
                <div className="col-span-2">Tiempo (t)</div>
                <div className="col-span-2">Acto (1-3)</div>
                <div className="col-span-3">Tensión (0..1)</div>
                <div className="col-span-4">Etiqueta Narrativa</div>
                <div className="col-span-1 text-right">Acción</div>
              </div>

              <div className="divide-y divide-slate-800/60 max-h-48 overflow-y-auto">
                {recipe.vibration.beats.map((beat, bIdx) => {
                  const isClimax = beat.act === 2 && beat.tension >= 0.8;
                  return (
                    <div
                      key={bIdx}
                      className={`grid grid-cols-12 gap-2 p-2 items-center transition-colors ${
                        isClimax ? 'bg-rose-950/20' : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <div className="col-span-2">
                        <input
                          type="number"
                          value={beat.t}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            updateRecipe((d) => {
                              d.vibration.beats[bIdx].t = val;
                              d.vibration.beats.sort((a, b) => a.t - b.t);
                            });
                          }}
                          className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 font-mono text-[11px]"
                        />
                      </div>
                      <div className="col-span-2">
                        <select
                          value={beat.act}
                          onChange={(e) => {
                            const actVal = parseInt(e.target.value) as 1 | 2 | 3;
                            updateRecipe((d) => {
                              d.vibration.beats[bIdx].act = actVal;
                            });
                          }}
                          className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 text-[11px]"
                        >
                          <option value={1}>Acto 1</option>
                          <option value={2}>Acto 2</option>
                          <option value={3}>Acto 3</option>
                        </select>
                      </div>
                      <div className="col-span-3 flex items-center gap-1.5">
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={beat.tension}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            updateRecipe((d) => {
                              d.vibration.beats[bIdx].tension = val;
                            });
                          }}
                          className="w-16 h-1.5 accent-emerald-400 bg-slate-800 rounded cursor-pointer"
                        />
                        <span className={`font-mono text-[11px] ${isClimax ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
                          {(beat.tension * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="col-span-4">
                        <input
                          type="text"
                          value={beat.label}
                          onChange={(e) => {
                            const labelVal = e.target.value;
                            updateRecipe((d) => {
                              d.vibration.beats[bIdx].label = labelVal;
                            });
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200 text-[11px]"
                        />
                      </div>
                      <div className="col-span-1 text-right">
                        <button
                          onClick={() => {
                            if (recipe.vibration.beats.length <= 1) return;
                            updateRecipe((d) => {
                              d.vibration.beats.splice(bIdx, 1);
                            });
                          }}
                          disabled={recipe.vibration.beats.length <= 1}
                          className="text-slate-400 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 ml-auto" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* LEY 4: POLARIDAD */}
        {activeTab === 'polarity' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 4: Polaridad</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Todo es dual. Primitiva: estados booleanos complementarios que activan o modulan dimensiones en la escena.
                </p>
              </div>
              <button
                onClick={() => {
                  const stateName = prompt('Nombre del estado booleano (ej. "niebla_profunda"):');
                  if (stateName) {
                    updateRecipe((d) => {
                      d.polarity.states[stateName] = true;
                    });
                  }
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Estado
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(recipe.polarity.states).map(([key, val]) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-lg hover:border-slate-700 transition-colors"
                >
                  <div className="space-y-0.5">
                    <span className="font-mono text-slate-200 text-xs font-semibold">{key}</span>
                    <p className="text-[10px] text-slate-400">
                      {val ? 'Polo Activo (+) / Visibilidad ON' : 'Polo Latente (-) / Visibilidad OFF'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        updateRecipe((d) => {
                          d.polarity.states[key] = !val;
                        });
                      }}
                      className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors cursor-pointer ${
                        val ? 'bg-amber-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          val ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <button
                      onClick={() => {
                        updateRecipe((d) => {
                          delete d.polarity.states[key];
                        });
                      }}
                      className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                      title="Eliminar estado"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LEY 5: RITMO */}
        {activeTab === 'rhythm' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 5: Ritmo</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Todo fluye y refluye. Primitiva: ecuación de disipación{' '}
                  <code className="text-blue-300 font-mono">exp(-2*k*t)</code> aplicada a la velocidad viscoelástica.
                </p>
              </div>
              <span className="font-mono text-blue-300 text-xs bg-blue-950/60 border border-blue-800/40 px-2 py-0.5 rounded">
                v(t) = v₀ · e^(-2kt)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <label className="text-slate-300 block font-medium">Curva de Tensión Narrativa</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'sine'] as TensionCurve[]).map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        updateRecipe((d) => {
                          d.rhythm.tensionCurve = c;
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded text-xs font-mono font-medium border text-left cursor-pointer transition-all ${
                        recipe.rhythm.tensionCurve === c
                          ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-300 block font-medium">Constante de Disipación (k)</label>
                  <span className="font-mono text-blue-300">{recipe.rhythm.dissipationK.toFixed(4)}</span>
                </div>
                <input
                  type="range"
                  min="0.005"
                  max="0.08"
                  step="0.002"
                  value={recipe.rhythm.dissipationK}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    updateRecipe((d) => {
                      d.rhythm.dissipationK = val;
                    });
                  }}
                  className="w-full h-1.5 accent-blue-400 bg-slate-800 rounded cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  Controla la amortiguación viscoelástica de las capas dimensionales y la relajación de estrés de los personajes.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LEY 6: CAUSA-EFECTO */}
        {activeTab === 'causeEffect' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 6: Causa-Efecto</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Toda causa tiene su efecto. Primitiva: <code className="text-yellow-300 font-mono">tracks</code> de keyframes y <code className="text-yellow-300 font-mono">cues</code> de disparo.
                </p>
              </div>
              <button
                onClick={() => {
                  updateRecipe((d) => {
                    d.causeEffect.cues.push({
                      t: 60,
                      track: 'cam',
                      action: 'set',
                      value: [0, 0, 6],
                    });
                  });
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-yellow-600 hover:bg-yellow-500 text-white rounded text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Cue
              </button>
            </div>

            {/* Listado de Cues */}
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
              <span className="font-medium text-slate-300">Disparadores de Acción (Cues)</span>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {recipe.causeEffect.cues.map((cue, cIdx) => (
                  <div
                    key={cIdx}
                    className="flex items-center gap-2 bg-slate-900 p-2 rounded border border-slate-800"
                  >
                    <span className="font-mono text-yellow-300 w-16">t={cue.t}s</span>
                    <span className="text-slate-400 font-mono">pista: {cue.track}</span>
                    <span className="text-slate-300 font-medium bg-slate-800 px-2 py-0.5 rounded">
                      {cue.action}
                    </span>
                    <span className="text-slate-400 font-mono flex-1 truncate">
                      {JSON.stringify(cue.value)}
                    </span>
                    <button
                      onClick={() => {
                        updateRecipe((d) => {
                          d.causeEffect.cues.splice(cIdx, 1);
                        });
                      }}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Listado de Tracks */}
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
              <span className="font-medium text-slate-300">Pistas Activas (Tracks)</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {recipe.causeEffect.tracks.map((tr) => (
                  <div key={tr.id} className="bg-slate-900 p-2 rounded border border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-200">{tr.id}</span>
                      <span className="text-[10px] text-yellow-400 font-mono">{tr.type}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      {tr.keyframes.length} keyframes
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* LEY 7: GÉNERO */}
        {activeTab === 'gender' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 7: Género</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  El género está en todo; todo tiene sus principios masculino y femenino. Primitiva: contenedor{' '}
                  <code className="text-rose-300 font-mono">Float32Array (stride 7)</code>.
                </p>
              </div>
              <span className="font-mono text-rose-300 text-xs bg-rose-950/60 border border-rose-800/40 px-2 py-0.5 rounded">
                Stride: 7 Flotantes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <span className="font-medium text-slate-300">Estructura del Stride Canónico</span>
                <div className="font-mono text-[11px] bg-slate-900 p-2.5 rounded border border-slate-800 text-slate-300 space-y-1">
                  <div>[0] PosX (Posición Espacial X)</div>
                  <div>[1] PosY (Posición Espacial Y)</div>
                  <div>[2] PosZ (Profundidad Z en [0,1])</div>
                  <div>[3] VelX (Vector Activo Masculino Vx)</div>
                  <div>[4] VelY (Vector Activo Masculino Vy)</div>
                  <div>[5] VelZ (Vector Activo Masculino Vz)</div>
                  <div>[6] StressMag (Receptividad/Tensión Pasiva)</div>
                </div>
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-300">Vértices en Contenedor</span>
                  <span className="font-mono text-rose-300 font-bold">{recipe.gender.container.length}</span>
                </div>
                <div className="flex gap-2">
                  {[8192, 16384, 20480, 32768].map((len) => (
                    <button
                      key={len}
                      onClick={() => {
                        updateRecipe((d) => {
                          d.gender.container.length = len;
                        });
                      }}
                      className={`flex-1 py-1.5 rounded text-xs font-mono font-medium border cursor-pointer ${
                        recipe.gender.container.length === len
                          ? 'bg-rose-600/20 border-rose-500 text-rose-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {len / 1024}k
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  Memoria continua en WebGL para propagación viscoelástica instantánea a 60 FPS sin asignaciones de heap.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LEY 8: UNIDAD */}
        {activeTab === 'unity' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Ley 8: Unidad</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Todo es Uno. Primitiva: <code className="text-teal-300 font-mono">fingerprint (sha256)</code>, entrada de ledger y snapshots de estado inmutable.
                </p>
              </div>
              <button
                onClick={handleRecalculateFingerprint}
                disabled={isHashing}
                className="flex items-center gap-1 px-3 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isHashing ? 'Sellando...' : 'Firmar SHA-256'}</span>
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
              <label className="text-slate-400 block font-medium">Firma Criptográfica SHA-256</label>
              <div className="font-mono text-teal-300 bg-slate-900 px-3 py-2 rounded border border-slate-800 break-all text-[11px] flex items-center justify-between">
                <span>{recipe.unity.fingerprint}</span>
                <CheckCircle className="w-4 h-4 text-teal-400 shrink-0 ml-2" />
              </div>
              <p className="text-[11px] text-slate-400">
                La huella identifica matemáticamente cada versión de la receta sin colisiones en Universo Omega.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <label className="text-slate-400 block font-medium">Asiento de Ledger</label>
                <input
                  type="text"
                  value={recipe.unity.ledgerEntry}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateRecipe((d) => {
                      d.unity.ledgerEntry = val;
                    });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs"
                />
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
                <label className="text-slate-400 block font-medium">Puntos de Snapshot (segundos)</label>
                <div className="font-mono text-teal-300 bg-slate-900 px-2.5 py-1.5 rounded border border-slate-800 text-[11px]">
                  [{recipe.unity.snapshotAt.join(', ')}]
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TEATRO DIMENSIONAL: CAPAS */}
        {activeTab === 'layers' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-semibold text-slate-100 text-sm">Teatro Dimensional — Capas 2.5D</h4>
                <p className="text-slate-400 text-xs mt-0.5">
                  Profundidad <code className="text-sky-300 font-mono">depth ∈ [0, 1]</code>, física viscoelástica o rígida, y materiales Cauchy-glass, matte o emissive.
                </p>
              </div>
              <button
                onClick={() => {
                  const id = prompt('Identificador de la capa:');
                  if (id) {
                    updateRecipe((d) => {
                      d.dimensioning.layers.push({
                        id,
                        depth: 0.5,
                        physics: 'viscoelastic',
                        material: 'cauchy-glass',
                        triangleBudget: 2500,
                      });
                      d.dimensioning.layers.sort((a, b) => a.depth - b.depth);
                    });
                  }
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Capa
              </button>
            </div>

            <div className="space-y-2">
              {recipe.dimensioning.layers.map((layer, lIdx) => (
                <div
                  key={layer.id}
                  className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-2 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-100 text-xs">{layer.id}</span>
                    <button
                      onClick={() => {
                        updateRecipe((d) => {
                          d.dimensioning.layers.splice(lIdx, 1);
                        });
                      }}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block">Profundidad (0..1)</label>
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.05"
                        value={layer.depth}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          updateRecipe((d) => {
                            d.dimensioning.layers[lIdx].depth = val;
                          });
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block">Material</label>
                      <select
                        value={layer.material}
                        onChange={(e) => {
                          const mat = e.target.value as LayerMaterial;
                          updateRecipe((d) => {
                            d.dimensioning.layers[lIdx].material = mat;
                          });
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 text-[11px]"
                      >
                        <option value="cauchy-glass">cauchy-glass</option>
                        <option value="matte">matte</option>
                        <option value="emissive">emissive</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 block">Física</label>
                      <select
                        value={layer.physics}
                        onChange={(e) => {
                          const phys = e.target.value as LayerPhysics;
                          updateRecipe((d) => {
                            d.dimensioning.layers[lIdx].physics = phys;
                          });
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-100 text-[11px]"
                      >
                        <option value="viscoelastic">viscoelastic</option>
                        <option value="rigid">rigid</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
