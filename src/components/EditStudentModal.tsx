import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import {
  detectStudyYearFromClass,
  TINGKATAN_3_CLASSES,
  TINGKATAN_4_ARTS_CLASSES,
  TINGKATAN_4_SCIENCE_CLASSES,
  TINGKATAN_5_ARTS_CLASSES,
  TINGKATAN_5_SCIENCE_CLASSES,
} from '../data/schoolClasses';
import { X, UserCheck, Check, Sparkles } from 'lucide-react';

interface EditStudentModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EditStudentModal: React.FC<EditStudentModalProps> = ({
  student,
  isOpen,
  onClose,
}) => {
  const { t, language, updateStudent } = useApp();

  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [studyYear, setStudyYear] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (student) {
      setName(student.name);
      setClassName(student.className);
      setStudyYear(student.studyYear);
      setError('');
    }
  }, [student]);

  if (!isOpen || !student) return null;

  const handleClassChange = (newClass: string) => {
    setClassName(newClass);
    const detection = detectStudyYearFromClass(newClass, language);
    if (detection.year) {
      setStudyYear(detection.year);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !className.trim() || !studyYear.trim()) {
      setError(
        'Sila lengkapkan semua medan maklumat (Nama, Kelas, dan Tahun/Tingkatan).'
      );
      return;
    }

    const detection = detectStudyYearFromClass(className, language);
    const finalClass = detection.normalizedClass || className.trim();

    updateStudent(student.id, {
      name: name.trim(),
      className: finalClass,
      studyYear: studyYear.trim(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div
        id="modal-edit-student"
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="font-bold text-slate-900 dark:text-slate-100">
              {t.editStudentModalTitle}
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
              {t.nameLabel} *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.namePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.classLabel} *
              </label>
              <input
                type="text"
                list="modal-class-options"
                value={className}
                onChange={(e) => handleClassChange(e.target.value.toUpperCase())}
                placeholder={t.classPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono"
                required
              />
              <datalist id="modal-class-options">
                <optgroup label="Tingkatan 3 (C30 - C39)">
                  {TINGKATAN_3_CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c} (Tingkatan 3)
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Tingkatan 4 (A41-A45, S41-S47)">
                  {[...TINGKATAN_4_ARTS_CLASSES, ...TINGKATAN_4_SCIENCE_CLASSES].map((c) => (
                    <option key={c} value={c}>
                      {c} (Tingkatan 4)
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Tingkatan 5 (A51-A55, S51-S57)">
                  {[...TINGKATAN_5_ARTS_CLASSES, ...TINGKATAN_5_SCIENCE_CLASSES].map((c) => (
                    <option key={c} value={c}>
                      {c} (Tingkatan 5)
                    </option>
                  ))}
                </optgroup>
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span>{t.yearLabel} *</span>
                {studyYear && (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Auto</span>
                  </span>
                )}
              </label>
              <select
                value={studyYear}
                onChange={(e) => setStudyYear(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">-- Pilih Tingkatan --</option>
                <option value="Tingkatan 3">Tingkatan 3 / Year 9 (C30–C39)</option>
                <option value="Tingkatan 4">Tingkatan 4 (A41–A45, S41–S47)</option>
                <option value="Tingkatan 5">Tingkatan 5 (A51–A55, S51–S57)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t.btnUpdateStudent}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
