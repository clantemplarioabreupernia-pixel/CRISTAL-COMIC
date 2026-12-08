/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Visor, Importador y Exportador de Receta
 */

import React, { useState } from 'react';
import { X, Copy, Check, Download, Upload, AlertCircle } from 'lucide-react';
import { Recipe, validateStructure, invariantesSemanticas } from '../comic.schema';

interface RecipeCodeModalProps {
  recipe: Recipe;
  isOpen: boolean;
  onClose: () => void;
  onLoadRecipe: (newRecipe: Recipe) => void;
}

export const RecipeCodeModal: React.FC<RecipeCodeModalProps> = ({
  recipe,
  isOpen,
  onClose,
  onLoadRecipe,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'view' | 'import'>('view');

  if (!isOpen) return null;

  const jsonString = JSON.stringify(recipe, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${recipe.id}-recipe.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    setImportError(null);
    try {
      const parsed = JSON.parse(importText);
      if (!validateStructure(parsed)) {
        setImportError('La estructura no cumple con el contrato de las 8 leyes (validateStructure rechazó).');
        return;
      }
      const semErrors = invariantesSemanticas(parsed);
      if (semErrors.length > 0) {
        setImportError(`Errores semánticos detectados: ${semErrors.join(', ')}`);
        return;
      }

      onLoadRecipe(parsed);
      onClose();
    } catch (e: unknown) {
      setImportError(`Error de sintaxis JSON: ${(e as Error).message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Encabezado */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              <button
                onClick={() => setActiveTab('view')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'view' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Ver JSON / Código
              </button>
              <button
                onClick={() => setActiveTab('import')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'import' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Importar Receta
              </button>
            </div>
            <span className="font-mono text-xs text-slate-400">{recipe.id}.json</span>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'view' && (
              <>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium cursor-pointer"
                  title="Copiar JSON de la receta"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-medium cursor-pointer"
                  title="Descargar archivo JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar</span>
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contenido */}
        <div className="p-4 flex-1 overflow-y-auto">
          {activeTab === 'view' ? (
            <pre className="font-mono text-xs text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800/80 overflow-x-auto leading-relaxed">
              <code>{jsonString}</code>
            </pre>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                Pega a continuación el objeto JSON de la receta de Cristal Cómics. Se validarán de forma estricta las
                8 leyes herméticas y las invariantes de Z3 antes de aceptar la carga.
              </p>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Pega aquí el JSON de la receta..."
                className="w-full h-80 bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500"
              />

              {importError && (
                <div className="p-3 bg-rose-950/30 border border-rose-800/60 rounded-xl flex items-center gap-2 text-rose-300 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{importError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={handleImport}
                  className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-lg"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Validar e Importar</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
