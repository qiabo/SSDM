import React from 'react';
import { RotateCcw, AlertTriangle, X, Shield } from 'lucide-react';
import { Language } from '../types';

interface ConfirmResetPenaltyTypesModalProps {
  isOpen: boolean;
  language: Language;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmResetPenaltyTypesModal: React.FC<ConfirmResetPenaltyTypesModalProps> = ({
  isOpen,
  language,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="modal-reset-penalty-types-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        id="modal-reset-penalty-types-content"
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden scale-100 transition-all"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-amber-50/60 dark:bg-amber-950/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-xs">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                {language === 'bm' ? 'Tetapkan Semula Jenis Kesalahan' : 'Reset Penalty Types to Defaults'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'bm' ? 'Pulihkan senarai standard sekolah' : 'Restore standard school penalty catalogue'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {language === 'bm'
              ? 'Adakah anda pasti mahu menetapkan semula senarai jenis kesalahan ke senarai standard sekolah (Lewat, Rambut Panjang, Ponteng Kelas, Merokok/Vape, dll.)?'
              : 'Are you sure you want to reset all penalty types back to the standard school disciplinary catalogue?'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-tight">
              {language === 'bm'
                ? 'Sebarang jenis kesalahan tersuai yang baharu ditambah akan digantikan dengan senarai lalai asal pangkalan data.'
                : 'Any newly added custom types will be restored to the initial school default baseline.'}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <button
            id="btn-cancel-reset-types"
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {language === 'bm' ? 'Batal (Cancel)' : 'Cancel'}
          </button>

          <button
            id="btn-confirm-reset-types"
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 active:scale-98 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{language === 'bm' ? 'Ya, Tetapkan Semula' : 'Yes, Reset Defaults'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
