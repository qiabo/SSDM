import React, { useState, useEffect, useMemo } from 'react';
import {
  Pencil,
  X,
  Plus,
  Minus,
  Trash2,
  Calendar,
  Clock,
  User,
  FileText,
  AlertCircle,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { PenaltyRecord, PenaltyItemEntry, PenaltyType, Student, Language } from '../types';

interface EditPenaltyRecordModalProps {
  isOpen: boolean;
  record: PenaltyRecord | null;
  students: Student[];
  penaltyTypes: PenaltyType[];
  language: Language;
  onSave: (recordId: string, updatedData: Partial<PenaltyRecord>) => void;
  onClose: () => void;
}

export const EditPenaltyRecordModal: React.FC<EditPenaltyRecordModalProps> = ({
  isOpen,
  record,
  students,
  penaltyTypes,
  language,
  onSave,
  onClose,
}) => {
  if (!isOpen || !record) return null;

  const [studentId, setStudentId] = useState<string>(record.studentId);
  const [date, setDate] = useState<string>(record.date);
  const [session, setSession] = useState<'Pagi' | 'Petang'>(record.session || 'Pagi');
  const [prefectName, setPrefectName] = useState<string>(record.prefectName || '');
  const [notes, setNotes] = useState<string>(record.notes || '');
  const [items, setItems] = useState<Array<{ typeId: string; count: number }>>([]);
  const [formError, setFormError] = useState<string>('');

  // Sync initial state when record changes
  useEffect(() => {
    if (record) {
      setStudentId(record.studentId);
      setDate(record.date);
      setSession(record.session || 'Pagi');
      setPrefectName(record.prefectName || '');
      setNotes(record.notes || '');
      if (Array.isArray(record.items) && record.items.length > 0) {
        setItems(
          record.items.map((it) => ({
            typeId: it.typeId,
            count: Number(it.count) || 1,
          }))
        );
      } else {
        setItems([
          {
            typeId: penaltyTypes[0]?.id || '',
            count: Number(record.totalCount) || 1,
          },
        ]);
      }
      setFormError('');
    }
  }, [record, penaltyTypes]);

  const selectedStudent = useMemo(() => {
    return students.find((s) => s.id === studentId);
  }, [students, studentId]);

  // Real-time calculated total count of offences
  const totalCount = useMemo(() => {
    return items.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
  }, [items]);

  const handleAddItemRow = () => {
    const available = penaltyTypes.find((pt) => !items.some((si) => si.typeId === pt.id));
    setItems((prev) => [
      ...prev,
      { typeId: available ? available.id : penaltyTypes[0]?.id || '', count: 1 },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length <= 1) {
      setFormError(
        language === 'bm'
          ? 'Rekod mesti mengandungi sekurang-kurangnya 1 jenis kesalahan.'
          : 'Record must contain at least 1 offence item.'
      );
      return;
    }
    setFormError('');
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemTypeChange = (index: number, newTypeId: string) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === index ? { ...it, typeId: newTypeId } : it))
    );
  };

  const handleItemCountChange = (index: number, delta: number) => {
    setItems((prev) =>
      prev.map((it, idx) => {
        if (idx === index) {
          const newCount = Math.max(1, (Number(it.count) || 1) + delta);
          return { ...it, count: newCount };
        }
        return it;
      })
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!studentId || !selectedStudent) {
      setFormError(
        language === 'bm' ? 'Sila pilih murid yang sah.' : 'Please select a valid student.'
      );
      return;
    }

    if (items.length === 0) {
      setFormError(
        language === 'bm'
          ? 'Sila masukkan sekurang-kurangnya satu jenis kesalahan.'
          : 'Please include at least one penalty item.'
      );
      return;
    }

    const compiledItems: PenaltyItemEntry[] = items
      .map((it) => {
        const pType = penaltyTypes.find((t) => t.id === it.typeId);
        if (!pType) return null;
        return {
          typeId: pType.id,
          typeName: pType.nameBm,
          count: Number(it.count) || 1,
          severity: pType.severity,
        };
      })
      .filter((it): it is PenaltyItemEntry => it !== null);

    if (compiledItems.length === 0) {
      setFormError('Ralat jenis kesalahan. Sila semak semula.');
      return;
    }

    onSave(record.id, {
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      studentClass: selectedStudent.className,
      studentYear: selectedStudent.studyYear,
      date,
      session,
      prefectName: prefectName.trim(),
      notes: notes.trim(),
      items: compiledItems,
      totalCount,
    });

    onClose();
  };

  return (
    <div
      id="modal-edit-record-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
    >
      <div
        id="modal-edit-record-content"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 scale-100 transition-all flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-blue-50/50 dark:bg-blue-950/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                {language === 'bm' ? 'Sunting Rekod Kesalahan' : 'Edit Penalty Record'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'bm'
                  ? 'Kemaskini maklumat murid, jenis kesalahan, atau kuantiti yang tersalah taip'
                  : 'Update student details, penalty types, or incorrectly typed offences'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSave} className="overflow-y-auto p-6 space-y-5 flex-1">
          {formError && (
            <div className="p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Student Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-500" />
              <span>{language === 'bm' ? 'Pelajar (Student)' : 'Student'} *</span>
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className} • {s.studyYear})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Penalty Items Section (Editable Types & Quantities) */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                  <span>{language === 'bm' ? 'Senarai Jenis Kesalahan' : 'Offence Items'} *</span>
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {language === 'bm'
                    ? 'Padam kesalahan yang salah taip atau laraskan kuantiti (+/-)'
                    : 'Remove wrong typed offences or adjust multipliers (+/-)'}
                </p>
              </div>

              {/* Total Count Badge */}
              <div className="px-3 py-1 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-900 text-xs font-bold flex items-center gap-1.5">
                <span>{language === 'bm' ? 'Jumlah Kesalahan:' : 'Total Offences:'}</span>
                <span className="text-sm font-black text-blue-600 dark:text-blue-400">
                  {totalCount}
                </span>
              </div>
            </div>

            {/* List of item rows */}
            <div className="space-y-2 pt-1">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
                >
                  {/* Select Penalty Type */}
                  <div className="flex-1">
                    <select
                      value={item.typeId}
                      onChange={(e) => handleItemTypeChange(idx, e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                    >
                      {penaltyTypes.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {language === 'bm' ? pt.nameBm : pt.nameEn || pt.nameBm}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => handleItemCountChange(idx, -1)}
                      className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 py-1 text-xs font-bold font-mono text-slate-900 dark:text-slate-100 min-w-[28px] text-center">
                      x{item.count}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleItemCountChange(idx, 1)}
                      className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Delete Item Row */}
                  <button
                    type="button"
                    onClick={() => handleRemoveItemRow(idx)}
                    className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer shrink-0"
                    title={language === 'bm' ? 'Padam kesalahan salah taip ini' : 'Delete this wrong item'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add another offence row */}
            <div className="pt-1">
              <button
                type="button"
                onClick={handleAddItemRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {language === 'bm' ? '+ Tambah Kesalahan Lain' : '+ Add Another Offence'}
                </span>
              </button>
            </div>
          </div>

          {/* 3. Date, Session, & Prefect Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bm' ? 'Tarikh (Date)' : 'Date'} *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bm' ? 'Sesi' : 'Session'}
              </label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value as 'Pagi' | 'Petang')}
                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="Pagi">{language === 'bm' ? 'Sesi Pagi' : 'Morning'}</option>
                <option value="Petang">{language === 'bm' ? 'Sesi Petang' : 'Afternoon'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bm' ? 'Pengawas' : 'Duty Prefect'}
              </label>
              <input
                type="text"
                value={prefectName}
                onChange={(e) => setPrefectName(e.target.value)}
                placeholder="cth. Pengawas Amir"
                className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* 4. Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'bm' ? 'Catatan / Lokasi' : 'Notes / Location'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={language === 'bm' ? 'Lokasi kejadian atau maklumat tambahan...' : 'Location or additional remarks...'}
              className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {language === 'bm' ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl transition-all shadow-md shadow-blue-500/20 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{language === 'bm' ? 'Simpan Perubahan' : 'Save Changes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
