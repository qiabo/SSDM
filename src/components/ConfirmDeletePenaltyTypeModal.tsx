import React from 'react';
import { Trash2, AlertTriangle, X, ShieldAlert } from 'lucide-react';
import { PenaltyType, Language } from '../types';

interface ConfirmDeletePenaltyTypeModalProps {
  isOpen: boolean;
  penaltyType: PenaltyType | null;
  usageCount: number;
  language: Language;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDeletePenaltyTypeModal: React.FC<ConfirmDeletePenaltyTypeModalProps> = ({
  isOpen,
  penaltyType,
  usageCount,
  language,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !penaltyType) return null;

  const getSeverityBadge = () => {
    switch (penaltyType.severity) {
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            {language === 'bm' ? 'Berat (High)' : 'High Severity'}
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            {language === 'bm' ? 'Sederhana (Medium)' : 'Medium Severity'}
          </span>
        );
      case 'low':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            {language === 'bm' ? 'Ringan (Low)' : 'Low Severity'}
          </span>
        );
    }
  };

  return (
    <div
      id="modal-delete-penalty-type-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        id="modal-delete-penalty-type-content"
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden scale-100 transition-all"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-rose-50/50 dark:bg-rose-950/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 shadow-xs">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                {language === 'bm' ? 'Sahkan Padam Jenis Kesalahan' : 'Confirm Delete Penalty Type'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'bm' ? 'Tindakan ini tidak boleh diundur' : 'This action cannot be undone'}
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

        {/* Body content */}
        <div className="p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {language === 'bm'
              ? 'Adakah anda pasti mahu memadamkan jenis kesalahan ini daripada sistem pendaftaran sekolah?'
              : 'Are you sure you want to delete this penalty type from the school registry system?'}
          </p>

          {/* Penalty Type Info Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {penaltyType.nameBm}
                </div>
                {penaltyType.nameEn && penaltyType.nameEn !== penaltyType.nameBm && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 italic">
                    {penaltyType.nameEn}
                  </div>
                )}
              </div>
              {getSeverityBadge()}
            </div>

            {(penaltyType.descriptionBm || penaltyType.descriptionEn) && (
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                {penaltyType.descriptionBm || penaltyType.descriptionEn}
              </p>
            )}
          </div>

          {/* Usage warning if this penalty type has existing logs */}
          {usageCount > 0 ? (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                {language === 'bm'
                  ? `Perhatian: Jenis kesalahan ini telah direkodkan sebanyak ${usageCount} kali dalam sejarah disiplin murid. Memadamkannya akan mengeluarkannya daripada pilihan borang rondaan.`
                  : `Notice: This penalty type is currently referenced in ${usageCount} logged items in disciplinary history.`}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          {/* Cancel Button */}
          <button
            id="btn-cancel-delete-penalty-type"
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {language === 'bm' ? 'Batal (Cancel)' : 'Cancel'}
          </button>

          {/* Confirm Delete Button */}
          <button
            id="btn-confirm-delete-penalty-type"
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>{language === 'bm' ? 'Ya, Padam' : 'Yes, Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
