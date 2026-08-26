import React, { useState } from 'react';
import { Trash2, AlertTriangle, X, ShieldAlert, Check } from 'lucide-react';
import { Language } from '../types';

interface ConfirmClearAllStudentsModalProps {
  isOpen: boolean;
  totalStudents: number;
  language: Language;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

export const ConfirmClearAllStudentsModal: React.FC<ConfirmClearAllStudentsModalProps> = ({
  isOpen,
  totalStudents,
  language,
  onConfirm,
  onCancel,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleConfirmClick = async () => {
    setIsProcessing(true);
    try {
      await onConfirm();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      id="modal-clear-all-students-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={isProcessing ? undefined : onCancel}
    >
      <div
        id="modal-clear-all-students-content"
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-all"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-rose-50 dark:bg-rose-950/40">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/80 flex items-center justify-center text-rose-600 dark:text-rose-300 shadow-xs">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                {language === 'bm'
                  ? 'Padam Semua Pelajar Dalam Senarai'
                  : 'Clear All Students in Namelist'}
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-300">
                {language === 'bm'
                  ? 'Tindakan kritikal pangkalan data'
                  : 'Critical database action'}
              </p>
            </div>
          </div>
          {!isProcessing && (
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body content */}
        <div className="p-6 space-y-4">
          <div className="p-4 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-900 dark:text-rose-200 leading-relaxed space-y-2">
            <p className="font-semibold text-sm text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>
                {language === 'bm'
                  ? `Adakah anda pasti mahu memadamkan SEMUA ${totalStudents} orang pelajar?`
                  : `Are you sure you want to clear ALL ${totalStudents} students?`}
              </span>
            </p>
            <p>
              {language === 'bm'
                ? 'Semua data murid dalam senarai nama sekolah akan dipadamkan sepenuhnya dari peranti ini dan pangkalan data awan (Cloud Firestore).'
                : 'All student entries in the school registry will be permanently deleted from this device and the Cloud Firestore database.'}
            </p>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-1">
            <div className="font-bold text-slate-700 dark:text-slate-300">
              {language === 'bm' ? 'Petua Sesi Baru / Import Semula:' : 'New Session / Re-import Tip:'}
            </div>
            <div>
              {language === 'bm'
                ? 'Anda boleh menambah atau memuat naik (bulk import) senarai murid baru mengikut kelas pada bila-bila masa selepas pengosongan ini.'
                : 'You can add or bulk-import new student rosters by class at any time after clearing this list.'}
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          {/* Cancel Button */}
          <button
            id="btn-cancel-clear-all"
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer disabled:opacity-50"
          >
            {language === 'bm' ? 'Batal (Cancel)' : 'Cancel'}
          </button>

          {/* Sure / Confirm Clear All Button */}
          <button
            id="btn-confirm-clear-all"
            type="button"
            disabled={isProcessing}
            onClick={handleConfirmClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl transition-all shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-50"
          >
            {isProcessing ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>{language === 'bm' ? 'Memadam...' : 'Clearing...'}</span>
              </span>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>
                  {language === 'bm' ? 'Ya, Padam Semua Pelajar' : 'Yes, Clear All Students'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
