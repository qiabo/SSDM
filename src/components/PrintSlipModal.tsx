import React from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import { X, Printer, School, ShieldAlert, Award } from 'lucide-react';

interface PrintSlipModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PrintSlipModal: React.FC<PrintSlipModalProps> = ({
  student,
  isOpen,
  onClose,
}) => {
  const { t, language, getStudentOffencesInPeriod, disciplinaryActions, penaltyTypes } = useApp();

  if (!isOpen || !student) return null;

  const yearReport = getStudentOffencesInPeriod(student.id, 'year');
  const monthReport = getStudentOffencesInPeriod(student.id, 'month');
  const studentActions = disciplinaryActions.filter((a) => a.studentId === student.id);

  const getMalayOffenceTitle = (typeName: string, typeId?: string) => {
    if (typeId) {
      const match = penaltyTypes.find((p) => p.id === typeId);
      if (match && match.nameBm) return match.nameBm;
    }
    const upper = (typeName || '').toUpperCase();
    if (upper.includes('LATE') || upper.includes('LEWAT')) return 'Lewat ke sekolah';
    if (upper.includes('TAG') || upper.includes('TIE') || upper.includes('TALI LEHER')) return 'Tidak pakai tag nama / tali leher';
    if (upper.includes('SKIP') || upper.includes('PONTENG')) return 'Ponteng kelas / perhimpunan';
    if (upper.includes('HAIR') || upper.includes('RAMBUT')) return 'Rambut tidak kemas / berfesyen';
    if (upper.includes('PHONE') || upper.includes('TELEFON')) return 'Penggunaan telefon tanpa kebenaran';
    if (upper.includes('LEAVING') || upper.includes('KELUAR')) return 'Keluar kawasan sekolah tanpa izin';
    if (upper.includes('VAP') || upper.includes('SMOK') || upper.includes('ROKOK')) return 'Vape / Merokok';
    return typeName;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
      <div
        id="modal-print-slip"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8"
      >
        {/* Modal Top Control Bar (Hidden during actual print) */}
        <div className="no-print flex items-center justify-between px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {t.btnPrintSlipTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.btnPrintSlip}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Paper Area */}
        <div className="p-8 print:p-0 bg-white text-slate-900 print-card space-y-6">
          {/* Header */}
          <div className="border-b-2 border-slate-800 pb-4 text-center space-y-1">
            <div className="flex items-center justify-center gap-2 text-slate-800">
              <School className="w-7 h-7" />
              <h2 className="text-lg font-black uppercase tracking-wider">
                SMJK SIN MIN
              </h2>
            </div>
            <p className="text-xs text-slate-600 font-medium">
              LEMBAGA DISIPLIN & PENGAWAS SEKOLAH • SESI AKADEMIK 2026
            </p>
            <p className="text-[11px] text-slate-500 uppercase tracking-widest pt-1">
              SLIP LAPORAN KESALAHAN DISIPLIN & TATATERTIB PELAJAR
            </p>
          </div>

          {/* Student Profile Info Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-500 block">NAMA MURID:</span>
              <strong className="text-slate-900 text-sm font-bold">{student.name}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">KELAS & TINGKATAN:</span>
              <strong className="text-slate-900 font-semibold">
                {student.className} • {student.studyYear}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">NO. PENDAFTARAN / ID:</span>
              <span className="font-mono text-slate-700">
                {student.studentIdNumber || student.id}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">TARIKH CETAKAN:</span>
              <span className="text-slate-700">
                {new Date().toLocaleDateString(language === 'bm' ? 'ms-MY' : 'en-GB', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          {/* Summary Stats Boxes */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 bg-slate-100 rounded-xl border border-slate-300">
              <span className="text-[10px] uppercase font-bold text-slate-600 block">
                KESALAHAN BULAN INI
              </span>
              <span className="text-2xl font-black text-slate-900">
                {monthReport.totalCount}
              </span>
            </div>

            <div className="p-3 bg-slate-100 rounded-xl border border-slate-300">
              <span className="text-[10px] uppercase font-bold text-slate-600 block">
                KESALAHAN SEPANJANG TAHUN
              </span>
              <span className="text-2xl font-black text-slate-900">
                {yearReport.totalCount}
              </span>
            </div>

            <div className="p-3 bg-slate-100 rounded-xl border border-slate-300">
              <span className="text-[10px] uppercase font-bold text-slate-600 block">
                STATUS DISIPLIN
              </span>
              <span
                className={`text-xs font-bold inline-block mt-1 px-2 py-0.5 rounded-full ${
                  monthReport.totalCount >= 3
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {monthReport.totalCount >= 3 ? 'PERLU TINDAKAN (3+)' : 'TERKAWAL'}
              </span>
            </div>
          </div>

          {/* Table of Offence Log Details */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>REKOD KESALAHAN TAHUN 2026 ({yearReport.records.length} Entri)</span>
            </h4>
            <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                  <tr>
                    <th className="p-2">Tarikh</th>
                    <th className="p-2">Butiran Kesalahan</th>
                    <th className="p-2">Catatan / Pegawai</th>
                    <th className="p-2 text-right">Kiraan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {yearReport.records.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-500 italic">
                        Tiada sebarang rekod kesalahan.
                      </td>
                    </tr>
                  ) : (
                    yearReport.records.map((rec) => (
                      <tr key={rec.id}>
                        <td className="p-2 whitespace-nowrap font-medium text-slate-700">
                          {rec.date}
                        </td>
                        <td className="p-2">
                          {rec.items.map((it, idx) => (
                            <span key={idx} className="block text-slate-900">
                              • {getMalayOffenceTitle(it.typeName, it.typeId)} (x{it.count})
                            </span>
                          ))}
                        </td>
                        <td className="p-2 text-slate-600">
                          {rec.notes || '-'}
                          {rec.prefectName && (
                            <span className="block text-[10px] text-slate-400">
                              Oleh: {rec.prefectName}
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-right font-bold text-slate-900">
                          {rec.totalCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Disciplinary Actions Log */}
          {studentActions.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-blue-600" />
                <span>SEJARAH TINDAKAN TATATERTIB DIAMBIL</span>
              </h4>
              <div className="space-y-2 text-xs">
                {studentActions.map((act) => (
                  <div
                    key={act.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1"
                  >
                    <div className="flex justify-between items-center font-bold text-slate-900">
                      <span>{act.actionTypeBm}</span>
                      <span className="text-slate-500 font-normal">{act.date}</span>
                    </div>
                    <p className="text-slate-600">{act.notes}</p>
                    <div className="text-[10px] text-slate-400">
                      Pegawai: {act.officerName} • Status: {act.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Signatures Footer */}
          <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
            <div>
              <div className="h-14 border-b border-slate-400 mb-1"></div>
              <span className="font-bold text-slate-800 block">Tandatangan Pengawas / Guru Disiplin</span>
              <span className="text-[10px] text-slate-500">Tarikh: .......................................</span>
            </div>
            <div>
              <div className="h-14 border-b border-slate-400 mb-1"></div>
              <span className="font-bold text-slate-800 block">Tandatangan Ibu Bapa / Penjaga</span>
              <span className="text-[10px] text-slate-500">Tarikh: .......................................</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
