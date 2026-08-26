import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { PenaltyRecord, Language } from '../types';
import {
  X,
  Printer,
  Download,
  FileText,
  Calendar,
  Settings2,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface MonthlyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMonthIndex: number; // 0-11
  initialYear: number;
}

const MONTH_NAMES_BM = [
  'JANUARI',
  'FEBRUARI',
  'MAC',
  'APRIL',
  'MEI',
  'JUN',
  'JULAI',
  'OGOS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DISEMBER',
];

const SIGNATORIES_STORAGE_KEY = 'sistem_disiplin_report_signatories_v1';

/**
 * Normalizes and guarantees that every offence name is strictly formatted in formal Bahasa Melayu.
 * Converts any English phrasing (e.g., "LATE TO SCHOOL", "MISSING NAME TAG", etc.) to proper Malay terms.
 */
function toMalayOffence(
  rawName: string,
  typeId?: string,
  penaltyTypesList: Array<{ id: string; nameBm: string; nameEn?: string }> = []
): string {
  // 1. Check if typeId matches standard penaltyTypes list
  if (typeId) {
    const matched = penaltyTypesList.find((t) => t.id === typeId);
    if (matched && matched.nameBm) {
      return matched.nameBm.toUpperCase();
    }
  }

  const upper = (rawName || '').trim().toUpperCase();

  // 2. Comprehensive bilingual mappings
  if (upper.includes('LATE') || upper.includes('LEWAT')) {
    return 'LEWAT KE SEKOLAH';
  }
  if (
    upper.includes('TAG') ||
    upper.includes('TIE') ||
    upper.includes('TALI LEHER') ||
    upper.includes('LENCANA')
  ) {
    return 'TIDAK MEMAKAI TAG NAMA / TALI LEHER';
  }
  if (
    upper.includes('SKIP') ||
    upper.includes('TRUAN') ||
    upper.includes('PONTENG') ||
    upper.includes('ASSEMBLY')
  ) {
    return 'PONTENG KELAS / PERHIMPUNAN';
  }
  if (upper.includes('HAIR') || upper.includes('RAMBUT')) {
    return 'RAMBUT TIDAK KEMAS / BERFESYEN';
  }
  if (
    upper.includes('PHONE') ||
    upper.includes('TELEFON') ||
    upper.includes('SMARTPHONE') ||
    upper.includes('PERANTI')
  ) {
    return 'PENGGUNAAN TELEFON TANPA KEBENARAN';
  }
  if (
    upper.includes('LEAVING') ||
    upper.includes('KELUAR KAWASAN') ||
    upper.includes('PAGAR')
  ) {
    return 'KELUAR KAWASAN SEKOLAH TANPA IZIN';
  }
  if (
    upper.includes('VAP') ||
    upper.includes('SMOK') ||
    upper.includes('ROKOK') ||
    upper.includes('TEMBAKAU')
  ) {
    return 'VAPE / MEROKOK';
  }
  if (upper.includes('SMART')) {
    return 'TIDAK MEMAKAI SMARTKAD';
  }
  if (upper.includes('SOCK') || upper.includes('STOKING')) {
    return 'MEMAKAI STOKING SALAH WARNA';
  }
  if (
    upper.includes('UNIFORM') ||
    upper.includes('PAKAIAN') ||
    upper.includes('SERAGAM')
  ) {
    return 'PAKAIAN TIDAK MENGIKUT PERATURAN';
  }
  if (
    upper.includes('PROHIBITED') ||
    upper.includes('BANNED') ||
    upper.includes('LARANGAN')
  ) {
    return 'MEMBAWA BARANGAN LARANGAN';
  }
  if (
    upper.includes('GENERAL') ||
    upper.includes('RULE') ||
    upper.includes('DISCIPLINE') ||
    upper.includes('TIDAK MEMATUHI')
  ) {
    return 'TIDAK MEMATUHI PERATURAN SEKOLAH';
  }

  // 3. Fallback: Check penaltyTypes list for nameEn equality
  for (const pt of penaltyTypesList) {
    if (pt.nameEn && pt.nameEn.toUpperCase() === upper) {
      return pt.nameBm.toUpperCase();
    }
  }

  return upper || 'TIDAK MEMATUHI PERATURAN SEKOLAH';
}

export const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({
  isOpen,
  onClose,
  initialMonthIndex,
  initialYear,
}) => {
  const { penaltyRecords, students, penaltyTypes, language } = useApp();

  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonthIndex);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [showSignatorySettings, setShowSignatorySettings] = useState<boolean>(false);

  // Signatory state with localStorage persistence
  const [signatories, setSignatories] = useState<{
    leftName: string;
    leftTitle1: string;
    leftTitle2: string;
    leftTitle3: string;
    midName: string;
    midTitle: string;
    rightName: string;
    rightTitle1: string;
    rightTitle2: string;
    rightTitle3: string;
    rightTitle4: string;
  }>(() => {
    try {
      const saved = localStorage.getItem(SIGNATORIES_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return {
      leftName: 'JAMUNA LAKSHMI',
      leftTitle1: 'PENOLONG KETUA',
      leftTitle2: 'PEMANTAUAN',
      leftTitle3: 'DISPLIN',
      midName: '',
      midTitle: 'KETUA PENGAWAS',
      rightName: '',
      rightTitle1: 'KETUA GURU',
      rightTitle2: 'PENASIHAT',
      rightTitle3: 'LEMBAGA',
      rightTitle4: 'PENGAWAS',
    };
  });

  // Save signatories changes to storage
  const handleSignatoryChange = (field: string, val: string) => {
    setSignatories((prev) => {
      const updated = { ...prev, [field]: val };
      localStorage.setItem(SIGNATORIES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  // Month date range calculation
  const { monthNameUpper, startDateStr, endDateStr, lastDayNum } = useMemo(() => {
    const m = selectedMonth;
    const y = selectedYear;
    const name = MONTH_NAMES_BM[m] || 'JUN';
    const lastDay = new Date(y, m + 1, 0).getDate();
    return {
      monthNameUpper: name,
      startDateStr: `1/${m + 1}/${y}`,
      endDateStr: `${lastDay}/${m + 1}/${y}`,
      lastDayNum: lastDay,
    };
  }, [selectedMonth, selectedYear]);

  // Valid students map
  const validStudentMap = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => map.set(s.id, s.name.toUpperCase()));
    return map;
  }, [students]);

  // Extract all offence entries for the selected month
  const monthlyOffenceRows = useMemo(() => {
    const rows: Array<{ studentName: string; offenceName: string; typeId: string }> = [];

    penaltyRecords.forEach((rec) => {
      if (!rec.date) return;
      const parts = rec.date.split('-');
      if (parts.length >= 2) {
        const rYear = parseInt(parts[0], 10);
        const rMonth = parseInt(parts[1], 10) - 1;

        if (rYear === selectedYear && rMonth === selectedMonth) {
          const studentName = (
            validStudentMap.get(rec.studentId) ||
            rec.studentName ||
            'PELAJAR'
          ).toUpperCase();

          if (Array.isArray(rec.items) && rec.items.length > 0) {
            rec.items.forEach((it) => {
              const count = Number(it.count) || 1;
              const malayOffenceUpper = toMalayOffence(
                it.typeName,
                it.typeId,
                penaltyTypes
              );
              for (let i = 0; i < count; i++) {
                rows.push({
                  studentName,
                  offenceName: malayOffenceUpper,
                  typeId: it.typeId,
                });
              }
            });
          } else if (Number(rec.totalCount) > 0) {
            const count = Number(rec.totalCount) || 1;
            for (let i = 0; i < count; i++) {
              rows.push({
                studentName,
                offenceName: 'TIDAK MEMATUHI PERATURAN SEKOLAH',
                typeId: 'general',
              });
            }
          }
        }
      }
    });

    // Group logically by offence type (as seen in the standard format)
    rows.sort((a, b) => {
      // Prioritize Smartkad, Pakaian, and Stoking if present, else alphabetically
      const aIsSmartcard = a.offenceName.includes('SMART');
      const bIsSmartcard = b.offenceName.includes('SMART');
      if (aIsSmartcard && !bIsSmartcard) return -1;
      if (!aIsSmartcard && bIsSmartcard) return 1;

      const aIsUniform = a.offenceName.includes('PAKAIAN') || a.offenceName.includes('UNIFORM') || a.offenceName.includes('TAG');
      const bIsUniform = b.offenceName.includes('PAKAIAN') || b.offenceName.includes('UNIFORM') || b.offenceName.includes('TAG');
      if (aIsUniform && !bIsUniform) return -1;
      if (!aIsUniform && bIsUniform) return 1;

      if (a.offenceName !== b.offenceName) {
        return a.offenceName.localeCompare(b.offenceName);
      }
      return a.studentName.localeCompare(b.studentName);
    });

    return rows;
  }, [penaltyRecords, selectedYear, selectedMonth, validStudentMap, penaltyTypes]);

  // Aggregate summary counts by category for SSDM bullet list (All in 100% Bahasa Melayu)
  const summaryBullets = useMemo(() => {
    const countMap = new Map<string, number>();

    monthlyOffenceRows.forEach((r) => {
      const curr = countMap.get(r.offenceName) || 0;
      countMap.set(r.offenceName, curr + 1);
    });

    const entries = Array.from(countMap.entries()).sort((a, b) => b[1] - a[1]);

    if (entries.length === 0) {
      return ['Tiada kesalahan direkodkan untuk bulan ini.'];
    }

    const bullets: string[] = [];

    // Helper to format naturally like the standard SSDM PDF sample in Malay
    entries.forEach(([name, count]) => {
      const lower = name.toLowerCase();
      let phrase = '';
      if (lower.includes('smart')) {
        phrase = `Mempunyai ${count} orang murid tidak memakai smartkad`;
      } else if (lower.includes('tag nama') || lower.includes('tali leher') || lower.includes('lencana')) {
        phrase = `Mempunyai ${count} orang murid tidak memakai tag nama / tali leher`;
      } else if (lower.includes('pakaian') || lower.includes('seragam') || lower.includes('uniform')) {
        phrase = `Mempunyai ${count} orang murid berpakaian tidak mengikut peraturan sekolah`;
      } else if (lower.includes('stoking') || lower.includes('stok') || lower.includes('sock')) {
        phrase = `Mempunyai ${count} orang murid memakai stoking salah warna`;
      } else if (lower.includes('lewat') || lower.includes('late') || lower.includes('datang')) {
        phrase = `Mempunyai ${count} orang murid datang lewat ke sekolah`;
      } else if (lower.includes('ponteng') || lower.includes('skip')) {
        phrase = `Mempunyai ${count} orang murid ponteng kelas / perhimpunan`;
      } else if (lower.includes('larangan') || lower.includes('barang') || lower.includes('prohibited')) {
        phrase = `Mempunyai ${count} orang murid membawa barangan larangan`;
      } else if (lower.includes('rambut') || lower.includes('hair')) {
        phrase = `Mempunyai ${count} orang murid berambut tidak mengikut peraturan`;
      } else if (lower.includes('telefon') || lower.includes('phone')) {
        phrase = `Mempunyai ${count} orang murid menggunakan telefon tanpa kebenaran`;
      } else if (lower.includes('keluar kawasan') || lower.includes('leaving')) {
        phrase = `Mempunyai ${count} orang murid keluar kawasan sekolah tanpa izin`;
      } else if (lower.includes('vape') || lower.includes('rokok') || lower.includes('smok')) {
        phrase = `Mempunyai ${count} orang murid terlibat dengan vape / merokok`;
      } else {
        phrase = `Mempunyai ${count} orang murid melakukan kesalahan ${lower}`;
      }
      bullets.push(phrase);
    });

    return bullets;
  }, [monthlyOffenceRows]);

  // Generate and download identical PDF file using jsPDF & autotable
  const handleDownloadPDF = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const marginX = 20;
    let currentY = 25;

    // 1. Title: Laporan Pemantauan Disiplin Bulan <BULAN> (Underlined)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(0, 0, 0);
    const titleText = `Laporan Pemantauan Disiplin Bulan ${monthNameUpper}`;
    doc.text(titleText, marginX, currentY);

    // Draw clean underline under title
    const titleWidth = doc.getTextWidth(titleText);
    doc.setLineWidth(0.5);
    doc.line(marginX, currentY + 1.2, marginX + titleWidth, currentY + 1.2);

    currentY += 7;

    // 2. Date Range: Tarikh:1/6/2026-30/6/2026
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Tarikh:${startDateStr}-${endDateStr}`, marginX, currentY);

    currentY += 8;

    // 3. Subheader: Kesalahan yang direkod dalam ssdm
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Kesalahan yang direkod dalam ssdm', marginX, currentY);

    currentY += 6;

    // 4. Bullet list
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    summaryBullets.forEach((bullet) => {
      // Bullet dot
      doc.text(`•  ${bullet}`, marginX + 6, currentY);
      currentY += 5.2;
    });

    currentY += 6;

    // 5. Table Data (NO | NAMA MURID | KESALAHAN)
    const tableBody = monthlyOffenceRows.map((row, idx) => [
      String(idx + 1),
      row.studentName,
      row.offenceName,
    ]);

    if (tableBody.length === 0) {
      tableBody.push(['-', 'TIADA REKOD KESALAHAN', '-']);
    }

    autoTable(doc, {
      startY: currentY,
      head: [['NO', 'NAMA MURID', 'KESALAHAN']],
      body: tableBody,
      theme: 'plain',
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: { top: 2.2, bottom: 2.2, left: 3, right: 3 },
        lineColor: [0, 0, 0],
        lineWidth: 0.25,
        textColor: [0, 0, 0],
      },
      headStyles: {
        font: 'helvetica',
        fontStyle: 'bold',
        fontSize: 9.5,
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.25,
      },
      columnStyles: {
        0: { cellWidth: 14, halign: 'left' },
        1: { cellWidth: 80, halign: 'left' },
        2: { cellWidth: 76, halign: 'left' },
      },
      margin: { left: marginX, right: marginX, bottom: 20 },
      pageBreak: 'auto',
    });

    // 6. Signatories at the end
    const lastAutoTableY = (doc as any).lastAutoTable?.finalY || currentY + 30;
    const pageHeight = doc.internal.pageSize.getHeight();
    const requiredFooterHeight = 55;

    // Check if we need a new page for signatures (matching Page 3 in user PDF)
    if (lastAutoTableY + requiredFooterHeight > pageHeight - 15) {
      doc.addPage();
      currentY = 40;
    } else {
      currentY = lastAutoTableY + 22;
    }

    const col1X = marginX;
    const col2X = marginX + 65;
    const col3X = marginX + 125;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);

    // Lines for signatures
    doc.setLineWidth(0.4);
    doc.line(col1X, currentY, col1X + 40, currentY);
    doc.line(col2X, currentY, col2X + 40, currentY);
    doc.line(col3X, currentY, col3X + 40, currentY);

    currentY += 6;

    // Names in parentheses
    doc.text(`(${signatories.leftName || 'JAMUNA LAKSHMI'})`, col1X, currentY);
    doc.text(`(${signatories.midName ? ` ${signatories.midName} ` : '                 '})`, col2X, currentY);
    doc.text(`(${signatories.rightName ? ` ${signatories.rightName} ` : '                 '})`, col3X, currentY);

    currentY += 5;

    // Titles (Column 1)
    doc.text(signatories.leftTitle1 || 'PENOLONG KETUA', col1X, currentY);
    doc.text(signatories.midTitle || 'KETUA PENGAWAS', col2X, currentY);
    doc.text(signatories.rightTitle1 || 'KETUA GURU', col3X, currentY);

    currentY += 4.5;
    doc.text(signatories.leftTitle2 || 'PEMANTAUAN', col1X, currentY);
    doc.text(signatories.rightTitle2 || 'PENASIHAT', col3X, currentY);

    currentY += 4.5;
    doc.text(signatories.leftTitle3 || 'DISPLIN', col1X, currentY);
    doc.text(signatories.rightTitle3 || 'LEMBAGA', col3X, currentY);

    currentY += 4.5;
    doc.text(signatories.rightTitle4 || 'PENGAWAS', col3X, currentY);

    // Save File
    const fileName = `Laporan_Pemantauan_Disiplin_Bulan_${monthNameUpper}_${selectedYear}.pdf`;
    doc.save(fileName);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div
      id="modal-monthly-report-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="modal-monthly-report-container"
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-4 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Top Controls Header (Non-printable) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                {language === 'bm'
                  ? 'Laporan Pemantauan Disiplin Bulanan (SSDM Format)'
                  : 'Monthly Discipline Monitoring Report (SSDM Format)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {monthlyOffenceRows.length} {language === 'bm' ? 'kesalahan direkodkan' : 'recorded offences'} • {monthNameUpper} {selectedYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Toggle Signatories Configuration */}
            <button
              type="button"
              onClick={() => setShowSignatorySettings(!showSignatorySettings)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                showSignatorySettings
                  ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
              title="Tetapan Nama Penandatangan"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Penandatangan' : 'Signatories'}</span>
            </button>

            {/* Print Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-blue-500" />
              <span>{language === 'bm' ? 'Cetak' : 'Print'}</span>
            </button>

            {/* Download PDF Button (Main Action) */}
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Muat Turun PDF' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer ml-1"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Month / Year Selector Bar (Non-printable) */}
        <div className="no-print px-6 py-2.5 bg-slate-100/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {language === 'bm' ? 'Bulan Laporan:' : 'Report Month:'}
              </span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              >
                {MONTH_NAMES_BM.map((name, idx) => (
                  <option key={idx} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {language === 'bm' ? 'Tahun:' : 'Year:'}
              </span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              >
                {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
            Tarikh: {startDateStr} - {endDateStr} ({lastDayNum} hari)
          </div>
        </div>

        {/* Optional Signatories Settings Panel */}
        {showSignatorySettings && (
          <div className="no-print p-4 bg-blue-50/50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 space-y-3 text-xs shrink-0">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Settings2 className="w-3.5 h-3.5 text-blue-500" />
                <span>{language === 'bm' ? 'Tetapan Penandatangan Rasmi' : 'Official Signatory Settings'}</span>
              </span>
              <span className="text-[11px] text-slate-500">
                {language === 'bm' ? 'Disimpan secara automatik' : 'Saved automatically'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {language === 'bm' ? 'Penolong Ketua Pemantauan Disiplin:' : 'Assistant Head:'}
                </label>
                <input
                  type="text"
                  value={signatories.leftName}
                  onChange={(e) => handleSignatoryChange('leftName', e.target.value.toUpperCase())}
                  placeholder="JAMUNA LAKSHMI"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {language === 'bm' ? 'Ketua Pengawas:' : 'Head Prefect:'}
                </label>
                <input
                  type="text"
                  value={signatories.midName}
                  onChange={(e) => handleSignatoryChange('midName', e.target.value.toUpperCase())}
                  placeholder="(Biarkan kosong untuk tandatangan)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {language === 'bm' ? 'Ketua Guru Penasihat Lembaga Pengawas:' : 'Head Teacher Advisor:'}
                </label>
                <input
                  type="text"
                  value={signatories.rightName}
                  onChange={(e) => handleSignatoryChange('rightName', e.target.value.toUpperCase())}
                  placeholder="(Biarkan kosong untuk tandatangan)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>
        )}

        {/* Printable Document Paper Area (Exact format as uploaded PDF) */}
        <div className="overflow-y-auto p-4 sm:p-8 bg-slate-200/60 dark:bg-slate-950/80 flex-1 flex justify-center">
          <div className="w-full max-w-[210mm] bg-white text-black p-8 sm:p-12 shadow-md font-sans text-xs sm:text-sm print:p-0 print:shadow-none print:w-full">
            {/* 1. Header Title (Underlined) */}
            <div className="mb-2">
              <h1 className="text-base sm:text-lg font-bold underline inline-block tracking-tight text-black">
                Laporan Pemantauan Disiplin Bulan {monthNameUpper}
              </h1>
            </div>

            {/* 2. Date Range */}
            <div className="text-xs sm:text-sm text-black mb-4 font-normal">
              Tarikh:{startDateStr}-{endDateStr}
            </div>

            {/* 3. Section Title: Kesalahan yang direkod dalam ssdm */}
            <div className="mb-2">
              <h2 className="text-xs sm:text-sm font-bold text-black">
                Kesalahan yang direkod dalam ssdm
              </h2>
            </div>

            {/* 4. Bullets */}
            <div className="space-y-1 mb-6 text-xs sm:text-sm text-black pl-3">
              {summaryBullets.map((bullet, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-black font-black leading-tight">•</span>
                  <span>{bullet}</span>
                </div>
              ))}
            </div>

            {/* 5. Clean Official Bordered Table */}
            <div className="border border-black overflow-hidden mb-12">
              <table className="w-full border-collapse text-left text-xs sm:text-sm text-black">
                <thead>
                  <tr className="border-b border-black">
                    <th className="py-2 px-3 font-bold border-r border-black w-14 text-left">
                      NO
                    </th>
                    <th className="py-2 px-3 font-bold border-r border-black w-1/2 text-left">
                      NAMA MURID
                    </th>
                    <th className="py-2 px-3 font-bold text-left">
                      KESALAHAN
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyOffenceRows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center italic text-slate-500">
                        Tiada sebarang rekod kesalahan dalam bulan {monthNameUpper} {selectedYear}.
                      </td>
                    </tr>
                  ) : (
                    monthlyOffenceRows.map((row, idx) => (
                      <tr key={idx} className="border-b border-black last:border-b-0">
                        <td className="py-1.5 px-3 border-r border-black font-normal align-top">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-3 border-r border-black font-normal align-top uppercase">
                          {row.studentName}
                        </td>
                        <td className="py-1.5 px-3 font-normal align-top uppercase">
                          {row.offenceName}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 6. Signatories (Exact Layout from Page 3 of PDF) */}
            <div className="grid grid-cols-3 gap-6 text-[11px] sm:text-xs text-black pt-4 font-normal">
              {/* Col 1 */}
              <div className="space-y-1">
                <div className="w-36 border-b border-black h-10 mb-1.5"></div>
                <div className="font-normal">
                  ({signatories.leftName || 'JAMUNA LAKSHMI'})
                </div>
                <div className="uppercase leading-tight">{signatories.leftTitle1 || 'PENOLONG KETUA'}</div>
                <div className="uppercase leading-tight">{signatories.leftTitle2 || 'PEMANTAUAN'}</div>
                <div className="uppercase leading-tight">{signatories.leftTitle3 || 'DISPLIN'}</div>
              </div>

              {/* Col 2 */}
              <div className="space-y-1">
                <div className="w-36 border-b border-black h-10 mb-1.5"></div>
                <div className="font-normal">
                  ({signatories.midName ? signatories.midName : '                                    '})
                </div>
                <div className="uppercase leading-tight">{signatories.midTitle || 'KETUA PENGAWAS'}</div>
              </div>

              {/* Col 3 */}
              <div className="space-y-1">
                <div className="w-36 border-b border-black h-10 mb-1.5"></div>
                <div className="font-normal">
                  ({signatories.rightName ? signatories.rightName : '                                    '})
                </div>
                <div className="uppercase leading-tight">{signatories.rightTitle1 || 'KETUA GURU'}</div>
                <div className="uppercase leading-tight">{signatories.rightTitle2 || 'PENASIHAT'}</div>
                <div className="uppercase leading-tight">{signatories.rightTitle3 || 'LEMBAGA'}</div>
                <div className="uppercase leading-tight">{signatories.rightTitle4 || 'PENGAWAS'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
