import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { PenaltyType, SeverityLevel } from '../../types';
import { EditPenaltyTypeModal } from '../EditPenaltyTypeModal';
import { ConfirmDeletePenaltyTypeModal } from '../ConfirmDeletePenaltyTypeModal';
import { ConfirmResetPenaltyTypesModal } from '../ConfirmResetPenaltyTypesModal';
import {
  Tag,
  Plus,
  Trash2,
  Edit2,
  Shield,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Info,
  Search,
  X,
} from 'lucide-react';

export const PenaltyTypesPage: React.FC = () => {
  const {
    t,
    language,
    penaltyTypes,
    addPenaltyType,
    deletePenaltyType,
    resetPenaltyTypesToDefault,
    penaltyRecords,
  } = useApp();

  const [nameBm, setNameBm] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [severity, setSeverity] = useState<SeverityLevel>('low');
  const [descriptionBm, setDescriptionBm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [editingType, setEditingType] = useState<PenaltyType | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals state
  const [typeToDelete, setTypeToDelete] = useState<PenaltyType | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Filtered penalty types by name or description
  const filteredPenaltyTypes = useMemo(() => {
    if (!searchTerm.trim()) return penaltyTypes;
    const q = searchTerm.trim().toLowerCase();
    return penaltyTypes.filter(
      (type) =>
        type.nameBm.toLowerCase().includes(q) ||
        (type.nameEn && type.nameEn.toLowerCase().includes(q)) ||
        (type.descriptionBm && type.descriptionBm.toLowerCase().includes(q)) ||
        (type.descriptionEn && type.descriptionEn.toLowerCase().includes(q))
    );
  }, [penaltyTypes, searchTerm]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameBm.trim()) return;

    addPenaltyType({
      nameBm: nameBm.trim(),
      nameEn: nameEn.trim() || nameBm.trim(),
      severity,
      descriptionBm: descriptionBm.trim(),
      descriptionEn: descriptionEn.trim(),
      demeritPoints: severity === 'high' ? 10 : severity === 'medium' ? 5 : 2,
    });

    setSuccessMsg(
      language === 'bm'
        ? `Jenis kesalahan "${nameBm.trim()}" berjaya ditambah!`
        : `Penalty type "${nameBm.trim()}" added successfully!`
    );
    setNameBm('');
    setNameEn('');
    setDescriptionBm('');
    setDescriptionEn('');
    setSeverity('low');

    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleDelete = (type: PenaltyType) => {
    setTypeToDelete(type);
  };

  // Helper to count usage across all logged records
  const getTypeUsageCount = (typeId: string): number => {
    return penaltyRecords.reduce((total, rec) => {
      const match = rec.items.find((it) => it.typeId === typeId);
      return total + (match ? match.count : 0);
    }, 0);
  };

  const getSeverityBadge = (sev: SeverityLevel) => {
    switch (sev) {
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            {t.severityHigh}
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            {t.severityMedium}
          </span>
        );
      case 'low':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            {t.severityLow}
          </span>
        );
    }
  };

  return (
    <div id="page-penalty-types" className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.typesTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t.typesDesc}
          </p>
        </div>

        <button
          id="btn-reset-penalty-types-trigger"
          type="button"
          onClick={() => setIsResetModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors shadow-xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t.resetDefaultsBtn}</span>
        </button>
      </div>

      {/* Add New Penalty Type Form */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <Tag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
            {t.addTypeTitle}
          </h3>
        </div>

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.typeNameLabel} *
              </label>
              <input
                type="text"
                value={nameBm}
                onChange={(e) => setNameBm(e.target.value)}
                placeholder={t.typePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.typeNameEnLabel} (English)
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={t.typeEnPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.severityLabel} *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'low' as SeverityLevel, label: 'Ringan' },
                  { id: 'medium' as SeverityLevel, label: 'Sederhana' },
                  { id: 'high' as SeverityLevel, label: 'Berat' },
                ].map((sev) => (
                  <button
                    key={sev.id}
                    type="button"
                    onClick={() => setSeverity(sev.id)}
                    className={`py-2 px-2 text-xs rounded-xl font-semibold border transition-all ${
                      severity === sev.id
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {sev.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.descLabel}
              </label>
              <input
                type="text"
                value={descriptionBm}
                onChange={(e) => setDescriptionBm(e.target.value)}
                placeholder={t.descPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.btnAddType}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Penalty Types Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {language === 'bm' ? 'Senarai Jenis Kesalahan Aktif' : 'Active Penalty Types'}
            </h3>
            <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-400">
              {filteredPenaltyTypes.length} / {penaltyTypes.length} {language === 'bm' ? 'jenis' : 'types'}
            </span>
          </div>

          {/* Search by Name or Description */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={language === 'bm' ? 'Cari nama atau keterangan...' : 'Search name or description...'}
              className="w-full pl-9 pr-8 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">{t.tableHeaderTypeName}</th>
                <th className="py-3 px-4">{t.tableHeaderSeverity}</th>
                <th className="py-3 px-4">{t.tableHeaderDescription}</th>
                <th className="py-3 px-4 text-center">{t.tableHeaderUsage}</th>
                <th className="py-3 px-4 text-right">{t.tableHeaderActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredPenaltyTypes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                    {language === 'bm'
                      ? 'Tiada jenis kesalahan yang sepadan dengan carian.'
                      : 'No penalty types match your search criteria.'}
                  </td>
                </tr>
              ) : (
                filteredPenaltyTypes.map((type) => {
                  const usage = getTypeUsageCount(type.id);

                  return (
                    <tr
                      key={type.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        <div>
                          <div>{language === 'bm' ? type.nameBm : type.nameEn || type.nameBm}</div>
                          {language === 'bm' && type.nameEn && (
                            <div className="text-[11px] font-normal text-slate-400 italic">
                              {type.nameEn}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {getSeverityBadge(type.severity)}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {type.descriptionBm || type.descriptionEn || '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {usage}x
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingType(type)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t.btnEdit}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(type)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t.btnDelete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Penalty Type Modal */}
      <EditPenaltyTypeModal
        penaltyType={editingType}
        isOpen={Boolean(editingType)}
        onClose={() => setEditingType(null)}
      />

      {/* Pop-up Modal for Deleting Penalty Type (Sure or Cancel) */}
      <ConfirmDeletePenaltyTypeModal
        isOpen={Boolean(typeToDelete)}
        penaltyType={typeToDelete}
        usageCount={typeToDelete ? getTypeUsageCount(typeToDelete.id) : 0}
        language={language}
        onCancel={() => setTypeToDelete(null)}
        onConfirm={() => {
          if (typeToDelete) {
            deletePenaltyType(typeToDelete.id);
            setTypeToDelete(null);
          }
        }}
      />

      {/* Pop-up Modal for Resetting Penalty Types to Defaults */}
      <ConfirmResetPenaltyTypesModal
        isOpen={isResetModalOpen}
        language={language}
        onCancel={() => setIsResetModalOpen(false)}
        onConfirm={() => {
          resetPenaltyTypesToDefault();
          setIsResetModalOpen(false);
        }}
      />
    </div>
  );
};
