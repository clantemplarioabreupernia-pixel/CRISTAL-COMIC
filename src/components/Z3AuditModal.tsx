/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Auditoría Formal Z3 e Invariantes Semánticas
 */

import React from 'react';
import { X, CheckCircle2, AlertOctagon, Terminal, Shield, ArrowRight } from 'lucide-react';
import { Recipe } from '../comic.schema';
import { runZ3SemanticVerification, Z3VerificationResult } from '../engine/deterministic';

interface Z3AuditModalProps {
  recipe: Recipe;
  isOpen: boolean;
  onClose: () => void;
  onAutoFixPeak?: () => void;
}

export const Z3AuditModal: React.FC<Z3AuditModalProps> = ({
  recipe,
  isOpen,
  onClose,
  onAutoFixPeak,
}) => {
  if (!isOpen) return null;

  const result: Z3VerificationResult = runZ3SemanticVerification(recipe);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Encabezado */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${result.valid ? 'bg-emerald-950/80 text-emerald-400' : 'bg-rose-950/80 text-rose-400'}`}>
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm">
                Auditoría Formal Z3 — Protocolo L2
              </h3>
              <p className="text-slate-400 text-xs">
                Verificación de invariantes herméticas, precondiciones y congruencia dimensional.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo del reporte */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Banner de resultado */}
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between ${
              result.valid
                ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
                : 'bg-rose-950/30 border-rose-800/60 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-3">
              {result.valid ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              ) : (
                <AlertOctagon className="w-6 h-6 text-rose-400 shrink-0" />
              )}
              <div>
                <span className="font-semibold text-sm">
                  {result.valid ? 'Verificación Formal Aprobada (SAT)' : 'Invariantes Violadas (UNSAT)'}
                </span>
                <p className="text-[11px] opacity-80 mt-0.5">
                  {result.valid
                    ? 'Todos los teoremas de correspondencia, ritmo y pico del Acto 2 se satisfacen.'
                    : 'El contrato hermético no es satisfacible bajo los axiomas de la receta.'}
                </p>
              </div>
            </div>

            <span className="font-mono text-xs px-2.5 py-1 rounded bg-slate-900 border border-slate-700">
              {result.satisfiability}
            </span>
          </div>

          {/* Errores semánticos si existen */}
          {result.semanticErrors.length > 0 && (
            <div className="p-3 bg-rose-950/20 border border-rose-900/60 rounded-xl space-y-2">
              <span className="font-semibold text-rose-300 block">Fallas Semánticas Detectadas:</span>
              <ul className="space-y-1 text-rose-200">
                {result.semanticErrors.map((err, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                    <span>{err}</span>
                  </li>
                ))}
              </ul>

              {result.semanticErrors.some((e) => e.includes('acto 2')) && onAutoFixPeak && (
                <button
                  onClick={() => {
                    onAutoFixPeak();
                    onClose();
                  }}
                  className="mt-2 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-medium flex items-center gap-1.5 text-xs cursor-pointer shadow"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Ajustar automáticamente pico en Acto 2 (Tensión 0.90)</span>
                </button>
              )}
            </div>
          )}

          {/* Precondiciones y Postcondiciones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
              <span className="font-medium text-slate-300 block">Precondiciones (Requires):</span>
              <div className="space-y-1">
                {result.preconditionsChecked.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between font-mono text-[11px] py-0.5">
                    <span className="text-slate-300 truncate">{p.condition}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                        p.status === 'satisfied' ? 'text-emerald-400 bg-emerald-950/60' : 'text-rose-400 bg-rose-950/60'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
              <span className="font-medium text-slate-300 block">Postcondiciones (Ensures):</span>
              <div className="space-y-1">
                {result.postconditionsChecked.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between font-mono text-[11px] py-0.5">
                    <span className="text-slate-300 truncate">{p.condition}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                        p.status === 'satisfied' ? 'text-emerald-400 bg-emerald-950/60' : 'text-rose-400 bg-rose-950/60'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Traza de ejecución Z3 */}
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Terminal className="w-3.5 h-3.5" />
              <span className="font-mono text-[11px]">Traza de Demostración Z3 SMT</span>
            </div>
            <div className="font-mono text-[10px] text-slate-400 bg-slate-900/90 p-2.5 rounded-lg border border-slate-800/80 space-y-1 max-h-36 overflow-y-auto">
              {result.proofTrace.map((line, i) => (
                <div key={i} className="leading-relaxed">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-800 bg-slate-950 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-medium cursor-pointer"
          >
            Cerrar Auditoría
          </button>
        </div>
      </div>
    </div>
  );
};
