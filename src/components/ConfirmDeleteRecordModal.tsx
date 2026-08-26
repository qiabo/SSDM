import React from 'react';
import { RotateCcw, AlertTriangle, X } from 'lucide-react';
import { PenaltyRecord, Language } from '../types';

interface ConfirmDeleteRecordModalProps {
  isOpen: boolean;
  record: PenaltyRecord | null;
  language: Language;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDeleteRecordModal: React.FC<ConfirmDeleteRecordModalProps> = ({
  isOpen,
  record,
  language,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !record) return null;

  return (
    <div
      id="modal-undo-record-confirmation-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        id="modal-undo-record-confirmation-content"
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
                {language === 'bm' ? 'Sahkan Batalkan / Padam Rekod' : 'Confirm Undo / Delete Record'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'bm' ? 'Tindakan ini akan memadam rekod kesalahan ini' : 'This will remove the logged penalty entry'}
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
              ? 'Adakah anda pasti mahu membatalkan dan memadamkan rekod kesalahan ini daripada pangkalan data awan?'
              : 'Are you sure you want to undo and delete this penalty entry from the cloud database?'}
          </p>

          {/* Record Details Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {record.studentName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {record.studentClass} • {record.studentYear}
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold text-xs border border-rose-200 dark:border-rose-900">
                  +{record.totalCount} {language === 'bm' ? 'Kesalahan' : 'Offences'}
                </span>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                  {record.date}
                </div>
              </div>
            </div>

            {/* List of offence items in this record */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 text-xs space-y-1">
              <div className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                {language === 'bm' ? 'Jenis Kesalahan:' : 'Penalty Types:'}
              </div>
              {record.items.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                  <span className="font-medium">• {it.typeName}</span>
                  <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                    x{it.count}
                  </span>
                </div>
              ))}
            </div>

            {record.notes && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'bm' ? 'Catatan: ' : 'Notes: '}
                </span>
                {record.notes}
              </div>
            )}
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          {/* Cancel Button */}
          <button
            id="btn-cancel-undo-record"
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {language === 'bm' ? 'Batal (Cancel)' : 'Cancel'}
          </button>

          {/* Sure / Confirm Delete Button */}
          <button
            id="btn-confirm-undo-record"
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{language === 'bm' ? 'Pasti, Padamkan (Sure)' : 'Sure, Undo & Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
