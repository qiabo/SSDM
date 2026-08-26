import React from 'react';
import { Trash2, AlertTriangle, X, ShieldAlert } from 'lucide-react';
import { DisciplinaryAction, Language } from '../types';

interface ConfirmDeleteActionModalProps {
  isOpen: boolean;
  action: DisciplinaryAction | null;
  language: Language;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDeleteActionModal: React.FC<ConfirmDeleteActionModalProps> = ({
  isOpen,
  action,
  language,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !action) return null;

  return (
    <div
      id="modal-delete-action-confirmation-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        id="modal-delete-action-confirmation-content"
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
                {language === 'bm' ? 'Sahkan Padam Rekod Tindakan' : 'Confirm Delete Action Record'}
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
              ? 'Adakah anda pasti mahu memadamkan rekod tindakan disiplin ini daripada sistem?'
              : 'Are you sure you want to delete this disciplinary action record from the system?'}
          </p>

          {/* Action Details Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                {action.actionTypeBm}
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {action.date}
              </span>
            </div>

            {action.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200 dark:border-slate-700">
                "{action.notes}"
              </p>
            )}

            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {language === 'bm' ? 'Pegawai / Guru:' : 'Officer / Teacher:'} {action.officerName}
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <button
            id="btn-cancel-delete-action"
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {language === 'bm' ? 'Batal (Cancel)' : 'Cancel'}
          </button>

          <button
            id="btn-confirm-delete-action"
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
