import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { PenaltyType, SeverityLevel } from '../types';
import { X, Tag, Check } from 'lucide-react';

interface EditPenaltyTypeModalProps {
  penaltyType: PenaltyType | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EditPenaltyTypeModal: React.FC<EditPenaltyTypeModalProps> = ({
  penaltyType,
  isOpen,
  onClose,
}) => {
  const { t, updatePenaltyType } = useApp();

  const [nameBm, setNameBm] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [severity, setSeverity] = useState<SeverityLevel>('low');
  const [descriptionBm, setDescriptionBm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (penaltyType) {
      setNameBm(penaltyType.nameBm);
      setNameEn(penaltyType.nameEn);
      setSeverity(penaltyType.severity);
      setDescriptionBm(penaltyType.descriptionBm || '');
      setDescriptionEn(penaltyType.descriptionEn || '');
      setError('');
    }
  }, [penaltyType]);

  if (!isOpen || !penaltyType) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameBm.trim()) {
      setError('Sila masukkan nama kesalahan.');
      return;
    }

    updatePenaltyType(penaltyType.id, {
      nameBm: nameBm.trim(),
      nameEn: nameEn.trim() || nameBm.trim(),
      severity,
      descriptionBm: descriptionBm.trim(),
      descriptionEn: descriptionEn.trim(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div
        id="modal-edit-type"
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="font-bold text-slate-900 dark:text-slate-100">
              {t.editTypeModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-xs rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.typeNameLabel} *
            </label>
            <input
              type="text"
              value={nameBm}
              onChange={(e) => setNameBm(e.target.value)}
              placeholder={t.typePlaceholder}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.typeNameEnLabel} (English Translation)
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder={t.typeEnPlaceholder}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.severityLabel} *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low' as SeverityLevel, label: t.severityLow, color: 'text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900' },
                { id: 'medium' as SeverityLevel, label: t.severityMedium, color: 'text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900' },
                { id: 'high' as SeverityLevel, label: t.severityHigh, color: 'text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900' },
              ].map((sev) => (
                <button
                  key={sev.id}
                  type="button"
                  onClick={() => setSeverity(sev.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border text-center transition-all ${
                    severity === sev.id
                      ? 'bg-blue-600 text-white font-bold border-blue-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {sev.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.descLabel}
            </label>
            <textarea
              rows={2}
              value={descriptionBm}
              onChange={(e) => setDescriptionBm(e.target.value)}
              placeholder={t.descPlaceholder}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>{t.btnUpdateType}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
