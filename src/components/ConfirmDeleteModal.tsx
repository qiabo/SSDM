import React from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';
import { Student, Language } from '../types';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  student: Student | null;
  language: Language;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  student,
  language,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !student) return null;

  return (
    <div
      id="modal-delete-confirmation-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        id="modal-delete-confirmation-content"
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
                {language === 'bm' ? 'Sahkan Padam Pelajar' : 'Confirm Delete Student'}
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
              ? 'Adakah anda pasti mahu memadamkan rekod pelajar ini daripada pangkalan data sekolah?'
              : 'Are you sure you want to delete this student record from the school database?'}
          </p>

          {/* Student Info Card */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                {student.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {student.studyYear}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-mono text-xs font-bold border border-blue-200 dark:border-blue-800">
              {student.className}
            </span>
          </div>

          <div className="text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50">
            {language === 'bm'
              ? 'Semua rekod kesalahan dan tindakan disiplin yang berkaitan dengan pelajar ini juga akan dipadamkan.'
              : 'All penalty logs and disciplinary records linked to this student will also be removed.'}
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          {/* Cancel Button */}
          <button
            id="btn-cancel-delete-student"
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {language === 'bm' ? 'Batal (Cancel)' : 'Cancel'}
          </button>

          {/* Sure / Confirm Delete Button */}
          <button
            id="btn-confirm-delete-student"
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>{language === 'bm' ? 'Pasti, Padamkan (Sure)' : 'Sure, Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
