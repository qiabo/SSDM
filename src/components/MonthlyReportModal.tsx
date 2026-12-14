import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { PenaltyRecord, Language } from '../types';
import {
  X,
  Printer,
  Download,
  FileText,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Settings2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Sparkles,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface MonthlyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMonthIndex?: number; // 0-11
  initialYear?: number;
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

const MONTH_NAMES_SHORT = [
  'JAN',
  'FEB',
  'MAC',
  'APR',
  'MEI',
  'JUN',
  'JUL',
  'OGOS',
  'SEP',
  'OKT',
  'NOV',
  'DIS',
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

/**
 * Normalizes and maps any offence name to its canonical descriptive phrase in formal Bahasa Melayu
 * for the SSDM summary bullet section (e.g., "tidak memakai smartkad", "berambut tidak mengikut peraturan").
 * Consolidates all variations (e.g. rambut panjang, rambut berfesyen, rambut berwarna) into the single
 * unified category so each unique offence appears EXACTLY ONCE with the full consolidated total count.
 */
export function getCanonicalOffencePhrase(offenceName: string): string {
  const lower = (offenceName || '').toLowerCase().trim();

  if (lower.includes('smart')) {
    return 'tidak memakai smartkad';
  }
  if (
    lower.includes('tag nama') ||
    lower.includes('tali leher') ||
    lower.includes('lencana') ||
    lower.includes('tie') ||
    lower.includes('badge')
  ) {
    return 'tidak memakai tag nama / tali leher';
  }
  if (
    lower.includes('pakaian') ||
    lower.includes('seragam') ||
    lower.includes('uniform')
  ) {
    return 'berpakaian tidak mengikut peraturan sekolah';
  }
  if (lower.includes('stoking') || lower.includes('stok') || lower.includes('sock')) {
    return 'memakai stoking salah warna';
  }
  if (lower.includes('lewat') || lower.includes('late') || lower.includes('datang')) {
    return 'datang lewat ke sekolah';
  }
  if (lower.includes('ponteng') || lower.includes('skip') || lower.includes('truan')) {
    return 'ponteng kelas / perhimpunan';
  }
  if (
    lower.includes('larangan') ||
    lower.includes('barang') ||
    lower.includes('prohibited') ||
    lower.includes('banned')
  ) {
    return 'membawa barangan larangan';
  }
  if (lower.includes('rambut') || lower.includes('hair')) {
    return 'berambut tidak mengikut peraturan';
  }
  if (
    lower.includes('telefon') ||
    lower.includes('phone') ||
    lower.includes('handphone') ||
    lower.includes('peranti')
  ) {
    return 'menggunakan telefon tanpa kebenaran';
  }
  if (
    lower.includes('keluar kawasan') ||
    lower.includes('leaving') ||
    lower.includes('pagar')
  ) {
    return 'keluar kawasan sekolah tanpa izin';
  }
  if (
    lower.includes('vape') ||
    lower.includes('rokok') ||
    lower.includes('smok') ||
    lower.includes('merokok') ||
    lower.includes('tembakau')
  ) {
    return 'terlibat dengan vape / merokok';
  }
  if (lower.includes('kuku')) {
    return 'melakukan kesalahan kuku panjang';
  }
  if (lower.includes('kasut') || lower.includes('shoe')) {
    return 'memakai kasut tidak mengikut peraturan';
  }
  if (
    lower.includes('general') ||
    lower.includes('tidak mematuhi') ||
    lower.includes('peraturan sekolah')
  ) {
    return 'tidak mematuhi peraturan sekolah';
  }

  // Clean any prefix like "melakukan kesalahan" or "kesalahan" to avoid repetition
  let cleaned = lower;
  if (cleaned.startsWith('melakukan kesalahan ')) {
    cleaned = cleaned.replace('melakukan kesalahan ', '').trim();
  } else if (cleaned.startsWith('kesalahan ')) {
    cleaned = cleaned.replace('kesalahan ', '').trim();
  }

  return `melakukan kesalahan ${cleaned}`;
}

export const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({
  isOpen,
  onClose,
  initialMonthIndex = new Date().getMonth(),
  initialYear = new Date().getFullYear(),
}) => {
  const { penaltyRecords, students, penaltyTypes, language } = useApp();

  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonthIndex);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [showSignatorySettings, setShowSignatorySettings] = useState<boolean>(false);

  // Synchronize state whenever modal opens or props change
  useEffect(() => {
    if (isOpen) {
      if (typeof initialMonthIndex === 'number' && initialMonthIndex >= 0 && initialMonthIndex < 12) {
        setSelectedMonth(initialMonthIndex);
      }
      if (typeof initialYear === 'number' && initialYear > 2000) {
        setSelectedYear(initialYear);
      }
    }
  }, [isOpen, initialMonthIndex, initialYear]);

  // All years found in penalty records plus standard academic span
  const availableYears = useMemo(() => {
    const currentYr = new Date().getFullYear();
    const yearsSet = new Set<number>([2024, 2025, 2026, 2027, 2028, currentYr]);
    penaltyRecords.forEach((rec) => {
      if (rec.date) {
        const y = parseInt(rec.date.split('-')[0], 10);
        if (!isNaN(y) && y >= 2000 && y <= 2100) {
          yearsSet.add(y);
        }
      }
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [penaltyRecords]);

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
    const name = MONTH_NAMES_BM[m] || 'JANUARI';
    const lastDay = new Date(y, m + 1, 0).getDate();
    return {
      monthNameUpper: name,
      startDateStr: `1/${m + 1}/${y}`,
      endDateStr: `${lastDay}/${m + 1}/${y}`,
      lastDayNum: lastDay,
    };
  }, [selectedMonth, selectedYear]);

  // Count of deduplicated offences for each of the 12 months in selectedYear
  const monthOffenceCounts = useMemo(() => {
    const counts = Array(12).fill(0);
    const studentDateMapByMonth: Array<Map<string, Set<string>>> = Array.from(
      { length: 12 },
      () => new Map()
    );

    penaltyRecords.forEach((rec) => {
      if (!rec.date) return;
      const parts = rec.date.split('-');
      if (parts.length >= 2) {
        const rYear = parseInt(parts[0], 10);
        const rMonth = parseInt(parts[1], 10) - 1;
        if (rYear === selectedYear && rMonth >= 0 && rMonth < 12) {
          const key = `${rec.studentId}__${rec.date}`;
          const monthMap = studentDateMapByMonth[rMonth];
          let offenceSet = monthMap.get(key);
          if (!offenceSet) {
            offenceSet = new Set<string>();
            monthMap.set(key, offenceSet);
          }

          if (Array.isArray(rec.items) && rec.items.length > 0) {
            rec.items.forEach((it) => {
              const malayOffenceUpper = toMalayOffence(
                it.typeName,
                it.typeId,
                penaltyTypes
              );
              offenceSet!.add(malayOffenceUpper);
            });
          } else if (Number(rec.totalCount) > 0 || rec.notes) {
            offenceSet.add('TIDAK MEMATUHI PERATURAN SEKOLAH');
          }
        }
      }
    });

    studentDateMapByMonth.forEach((monthMap, mIdx) => {
      let total = 0;
      monthMap.forEach((offenceSet) => {
        total += offenceSet.size;
      });
      counts[mIdx] = total;
    });

    return counts;
  }, [penaltyRecords, selectedYear, penaltyTypes]);

  // Quick navigation: list of months in this year that have records
  const monthsWithRecords = useMemo(() => {
    return MONTH_NAMES_BM.map((name, idx) => ({
      index: idx,
      name,
      shortName: MONTH_NAMES_SHORT[idx],
      count: monthOffenceCounts[idx],
    })).filter((m) => m.count > 0);
  }, [monthOffenceCounts]);

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleSetCurrentMonth = () => {
    const now = new Date();
    setSelectedMonth(now.getMonth());
    setSelectedYear(now.getFullYear());
  };

  // Valid students map
  const validStudentMap = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => map.set(s.id, s.name.toUpperCase()));
    return map;
  }, [students]);

  // Extract all offence entries for the selected month
  // Rule: When in the same day, there are two same penalty for a student, only count as one
  const monthlyOffenceRows = useMemo(() => {
    // Group records by studentId and date: key = `${rec.studentId}__${rec.date}`
    const studentDateMap = new Map<
      string,
      { studentName: string; offenceTypes: Map<string, string> }
    >();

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

          const key = `${rec.studentId}__${rec.date}`;
          const entry = studentDateMap.get(key) || {
            studentName,
            offenceTypes: new Map<string, string>(), // offenceName -> typeId
          };

          if (Array.isArray(rec.items) && rec.items.length > 0) {
            rec.items.forEach((it) => {
              const malayOffenceUpper = toMalayOffence(
                it.typeName,
                it.typeId,
                penaltyTypes
              );
              // Only count as one if the same penalty occurred on the same day for this student
              if (!entry.offenceTypes.has(malayOffenceUpper)) {
                entry.offenceTypes.set(malayOffenceUpper, it.typeId || 'general');
              }
            });
          } else if (Number(rec.totalCount) > 0 || rec.notes) {
            const fallbackName = 'TIDAK MEMATUHI PERATURAN SEKOLAH';
            if (!entry.offenceTypes.has(fallbackName)) {
              entry.offenceTypes.set(fallbackName, 'general');
            }
          }

          studentDateMap.set(key, entry);
        }
      }
    });

    const rows: Array<{ studentName: string; offenceName: string; typeId: string }> = [];

    studentDateMap.forEach((entry) => {
      entry.offenceTypes.forEach((typeId, offenceName) => {
        rows.push({
          studentName: entry.studentName,
          offenceName,
          typeId,
        });
      });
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

  // Aggregate summary counts strictly by canonical offence category so that:
  // EXACTLY ONE bullet point per unique offence type with ONE consolidated total number.
  // No duplicated bullets (e.g. all hair offences consolidated into a single total count).
  const summaryBullets = useMemo(() => {
    if (monthlyOffenceRows.length === 0) {
      return ['Tiada kesalahan direkodkan untuk bulan ini.'];
    }

    // Map: canonical phrase -> consolidated count of offences
    const phraseCountMap = new Map<string, number>();

    monthlyOffenceRows.forEach((r) => {
      const phrase = getCanonicalOffencePhrase(r.offenceName);
      const curr = phraseCountMap.get(phrase) || 0;
      phraseCountMap.set(phrase, curr + 1);
    });

    // Sort descending by consolidated count so highest offence appears first
    const sortedEntries = Array.from(phraseCountMap.entries()).sort(
      (a, b) => b[1] - a[1]
    );

    return sortedEntries.map(([phrase, count]) => {
      return `Mempunyai ${count} orang murid ${phrase}`;
    });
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

    // 4. Bullet list (Each unique offence has exactly one consolidated total number)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    summaryBullets.forEach((bullet) => {
      const bulletText = `•  ${bullet}`;
      const lines = doc.splitTextToSize(bulletText, 170);
      doc.text(lines, marginX + 6, currentY);
      currentY += lines.length * 5.2;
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

        {/* Month & Year Selection Bar (Non-printable) */}
        <div className="no-print p-4 sm:p-5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3.5 shrink-0">
          {/* Row 1: Quick Jump Controls & Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            {/* Year & Month Dropdowns + Arrows */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Year Selector */}
              <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y - 1)}
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Tahun Sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1 px-1">
                  <span className="font-semibold text-slate-500 text-xs">
                    {language === 'bm' ? 'Tahun:' : 'Year:'}
                  </span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                    className="font-bold text-slate-900 dark:text-slate-100 bg-transparent border-0 focus:outline-hidden cursor-pointer"
                  >
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedYear((y) => y + 1)}
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Tahun Seterusnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Month Selector Dropdown with Prev/Next buttons */}
              <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title={language === 'bm' ? 'Bulan Sebelumnya' : 'Previous Month'}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1 px-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                    className="font-bold text-slate-900 dark:text-slate-100 bg-transparent border-0 focus:outline-hidden cursor-pointer"
                  >
                    {MONTH_NAMES_BM.map((name, idx) => (
                      <option key={idx} value={idx}>
                        {idx + 1}. {name} {monthOffenceCounts[idx] > 0 ? `(${monthOffenceCounts[idx]})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title={language === 'bm' ? 'Bulan Seterusnya' : 'Next Month'}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Jump to Current Month */}
              <button
                type="button"
                onClick={handleSetCurrentMonth}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
              >
                {language === 'bm' ? 'Bulan Semasa' : 'Current Month'}
              </button>
            </div>

            {/* Date range & offences count badge */}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <CalendarDays className="w-3.5 h-3.5 text-blue-500" />
                <span>Tarikh: {startDateStr} - {endDateStr} ({lastDayNum} hari)</span>
              </span>
              <span className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold ${
                monthlyOffenceRows.length > 0
                  ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
              }`}>
                {monthlyOffenceRows.length} {language === 'bm' ? 'Kesalahan' : 'Offences'}
              </span>
            </div>
          </div>

          {/* Row 2: 12-Month Pills Bar for instant single-click month selection */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-blue-500" />
                <span>{language === 'bm' ? 'Pilih Mana-mana Bulan Laporan (Januari - Disember):' : 'Choose Any Report Month (January - December):'}</span>
              </span>
              <span>{monthOffenceCounts.reduce((a, b) => a + b, 0)} {language === 'bm' ? 'kesalahan sepanjang tahun' : 'total offences this year'}</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {MONTH_NAMES_SHORT.map((sName, idx) => {
                const isSelected = selectedMonth === idx;
                const count = monthOffenceCounts[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedMonth(idx)}
                    className={`relative py-1.5 px-1 rounded-xl text-xs font-bold flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-slate-900 scale-102 z-10'
                        : count > 0
                        ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-blue-300 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-slate-750'
                        : 'bg-white/60 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={`${MONTH_NAMES_BM[idx]} ${selectedYear}: ${count} kesalahan`}
                  >
                    <span>{sName}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold mt-0.5 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : count > 0
                          ? 'bg-blue-100 dark:bg-blue-900/80 text-blue-700 dark:text-blue-300 font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Quick Jump Chips if months with records exist */}
          {monthsWithRecords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span>{language === 'bm' ? 'Bulan Ada Rekod:' : 'Months with records:'}</span>
              </span>
              {monthsWithRecords.map((m) => (
                <button
                  key={m.index}
                  type="button"
                  onClick={() => setSelectedMonth(m.index)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    selectedMonth === m.index
                      ? 'bg-blue-600 text-white font-bold shadow-xs'
                      : 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 hover:bg-blue-100 border border-blue-200 dark:border-blue-800'
                  }`}
                >
                  {m.name} ({m.count})
                </button>
              ))}
            </div>
          )}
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

        {/* Footer Actions Bar (Non-printable) */}
        <div className="no-print px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            <span>
              {language === 'bm'
                ? `Laporan SSDM Bulan ${monthNameUpper} ${selectedYear} (${monthlyOffenceRows.length} kesalahan direkodkan)`
                : `SSDM Report for ${monthNameUpper} ${selectedYear} (${monthlyOffenceRows.length} recorded offences)`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {language === 'bm' ? 'Tutup' : 'Close'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {language === 'bm'
                  ? `Muat Turun PDF (${monthNameUpper} ${selectedYear})`
                  : `Download PDF (${monthNameUpper} ${selectedYear})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
