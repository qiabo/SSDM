import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Student, PenaltyRecord, PenaltyType } from '../types';
import {
  ReportSortMode,
  StudentSortField,
  SortDirection,
  ViewMode,
  SameDayFilterMode,
} from './pages/SearchReportPage';
import {
  X,
  Download,
  Printer,
  FileText,
  Settings2,
  CheckCircle2,
  Users,
  LayoutList,
  AlertTriangle,
  RefreshCw,
  Eye,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type SearchReportPdfFormat = 'summary' | 'warning_list' | 'records' | 'comprehensive';

export interface ExportSearchReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePeriodTitle: string;
  filterMode: ReportSortMode;
  selectedDate: string;
  weekRange: { startDate: string; endDate: string; label: string };
  selectedMonthIndex: number;
  selectedMonthYear: number;
  selectedYear: number;
  appliedFilters: {
    yearFilter: string;
    classFilter: string;
    offenceTypeFilter: string;
    searchTerm: string;
    filterActionRequiredOnly: boolean;
    sameDayFilter?: SameDayFilterMode;
    filterSameDayDuplicatesOnly?: boolean;
    sortBy: StudentSortField;
    sortDirection: SortDirection;
    currentViewMode: ViewMode;
  };
  rankedStudentStats: Array<{
    student: Student;
    periodLogCount: number;
    periodOffenceCount: number;
    records: PenaltyRecord[];
    monthlyLogCount: number;
    monthlyOffenceCount: number;
    hasWarning: boolean;
    actionRequired: boolean;
    actionsTaken: number;
    primaryOffenceName: string;
    primaryOffenceCount: number;
    offenceTypeNames: string[];
    [key: string]: any;
  }>;
  sortedPeriodRecords: PenaltyRecord[];
  summaryMetrics: {
    totalOffencesInPeriod: number;
    totalRecordsInPeriod: number;
    studentsWithOffences: number;
    studentsRequiringAction: number;
    studentsOnWarning: number;
  };
  penaltyTypes: PenaltyType[];
  language: 'bm' | 'en';
}

const SEARCH_REPORT_SIGNATORIES_KEY = 'sistem_disiplin_search_report_signatories_v2';

// Helper to accurately get total offence count from a record
const getRecordTotalCount = (rec: PenaltyRecord): number => {
  if (Array.isArray(rec.items) && rec.items.length > 0) {
    return rec.items.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
  }
  return Number(rec.totalCount) || 0;
};

// Format YYYY-MM-DD -> D/M/YYYY (e.g., 2026-09-14 -> 14/9/2026)
const formatFullDateBM = (dStr: string): string => {
  const parts = dStr.split('-');
  if (parts.length === 3) {
    const day = parseInt(parts[2], 10);
    const month = parseInt(parts[1], 10);
    const year = parts[0];
    if (!isNaN(day) && !isNaN(month)) {
      return `${day}/${month}/${year}`;
    }
  }
  return dStr;
};

const MILESTONE_ORDINALS: Array<{ count: number; label: string }> = [
  { count: 3, label: 'Tarikh kali ketiga' },
  { count: 6, label: 'Tarikh kali keenam' },
  { count: 9, label: 'Tarikh kali kesembilan' },
  { count: 12, label: 'Tarikh kali kedua belas' },
];

export const ExportSearchReportModal: React.FC<ExportSearchReportModalProps> = ({
  isOpen,
  onClose,
  activePeriodTitle,
  filterMode,
  appliedFilters,
  rankedStudentStats,
  sortedPeriodRecords,
  summaryMetrics,
  language,
}) => {
  // Report format selection:
  // 'summary' = Student Summary table
  // 'warning_list' = Laporan Murid yang diambil tindakan (Clean layout starting from 1) with yellow highlight for >= 3)
  // 'records' = Detailed individual logs table
  // 'comprehensive' = Both Summary + Detailed logs
  const [reportFormat, setReportFormat] = useState<SearchReportPdfFormat>(() => {
    if (appliedFilters.filterActionRequiredOnly) {
      return 'warning_list';
    }
    return appliedFilters.currentViewMode === 'records' ? 'records' : 'summary';
  });

  // Paper Orientation: 'portrait' | 'landscape'
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  // Customization options
  const [schoolName, setSchoolName] = useState<string>('SMJK SIN MIN');
  const [reportTitle, setReportTitle] = useState<string>('');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [includeSummaryMetrics, setIncludeSummaryMetrics] = useState<boolean>(true);
  const [includeSignatures, setIncludeSignatures] = useState<boolean>(true);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState<boolean>(false);

  // Toggle for warning format: only show students with warnings (>= 3 offences) vs all students
  const [warningOnlyFilter, setWarningOnlyFilter] = useState<boolean>(true);

  // Signatories state
  const [signatories, setSignatories] = useState<{
    leftName: string;
    leftTitle1: string;
    leftTitle2: string;
    midName: string;
    midTitle: string;
    rightName: string;
    rightTitle1: string;
    rightTitle2: string;
  }>(() => {
    try {
      const saved = localStorage.getItem(SEARCH_REPORT_SIGNATORIES_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return {
      leftName: 'JAMUNA LAKSHMI',
      leftTitle1: 'PENOLONG KETUA DISIPLIN',
      leftTitle2: 'LEMBAGA PENGAWAS',
      midName: 'CIKGU AHMAD AZMAN',
      midTitle: 'GURU DISIPLIN & KETUA PENASIHAT',
      rightName: 'PN. TEOH SIEW HOON',
      rightTitle1: 'PENOLONG KANAN HEM',
      rightTitle2: 'SMJK SIN MIN',
    };
  });

  // Live PDF preview blob URL and loading status
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Sync orientation with report format if user hasn't explicitly set it
  useEffect(() => {
    if (reportFormat === 'records') {
      setOrientation('landscape');
    } else {
      setOrientation('portrait');
    }
  }, [reportFormat]);

  // Set default report title based on active period and report format
  useEffect(() => {
    let defaultTitle = '';
    if (reportFormat === 'warning_list') {
      defaultTitle = 'Laporan Murid yang diambil tindakan';
    } else {
      defaultTitle =
        language === 'bm'
          ? `LAPORAN DISIPLIN MURID (${activePeriodTitle.toUpperCase()})`
          : `STUDENT DISCIPLINARY REPORT (${activePeriodTitle.toUpperCase()})`;
    }
    setReportTitle(defaultTitle);
  }, [activePeriodTitle, reportFormat, language]);

  // Save signatories changes to localStorage
  const handleSignatoryChange = (field: string, val: string) => {
    setSignatories((prev) => {
      const updated = { ...prev, [field]: val };
      try {
        localStorage.setItem(SEARCH_REPORT_SIGNATORIES_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // --- Compute Structured Data for the Warning List Format (Exact layout of photo) ---
  const warningStudentsData = useMemo(() => {
    // 1. Identify which students to include
    let sourceList = rankedStudentStats;

    if (warningOnlyFilter) {
      const filtered = sourceList.filter(
        (item) =>
          item.actionRequired ||
          item.hasWarning ||
          item.periodOffenceCount >= 3 ||
          item.monthlyOffenceCount >= 3 ||
          item.monthlyLogCount >= 3 ||
          item.records.some((r) => getRecordTotalCount(r) >= 3)
      );
      if (filtered.length > 0) {
        sourceList = filtered;
      }
    }

    return sourceList.map((item) => {
      // 1. Group offences by date string (YYYY-MM-DD)
      const dateMap = new Map<string, string[]>();
      item.records.forEach((rec) => {
        if (!rec.date) return;
        const existing = dateMap.get(rec.date) || [];
        if (Array.isArray(rec.items) && rec.items.length > 0) {
          rec.items.forEach((it) => {
            const typeName = (it.typeName || 'Kesalahan Disiplin').trim();
            existing.push(typeName);
          });
        } else if (rec.notes) {
          existing.push(rec.notes.trim());
        }
        dateMap.set(rec.date, existing);
      });

      // 2. Sort dates chronologically ascending (earliest to latest)
      const sortedDateKeys = Array.from(dateMap.keys()).sort((a, b) => a.localeCompare(b));
      const dailyEntries = sortedDateKeys.map((dStr) => {
        const parts = dStr.split('-');
        const day = parts.length === 3 ? parseInt(parts[2], 10) : parts[parts.length - 1];
        const month = parts.length >= 2 ? parseInt(parts[1], 10) : '';
        const dateFormatted = `${day}/${month}`;

        // Join distinct offences on that date with " & "
        const rawOffences = dateMap.get(dStr) || [];
        const distinctOffences = Array.from(new Set(rawOffences));
        const offencesString = distinctOffences.join(' & ');

        return {
          dateStr: dateFormatted,
          rawDate: dStr,
          offencesString,
        };
      });

      // 3. Count occurrences per offence type across all records AND track chronological dates per month
      // Rule: When in the same day, there are two (or more) of the same penalty, only count as one!
      const countMap = new Map<string, number>();
      const monthOffenceDatesMap = new Map<string, Map<string, string[]>>();

      sortedDateKeys.forEach((dStr) => {
        const rawOffences = dateMap.get(dStr) || [];
        const distinctOnDate = Array.from(new Set(rawOffences));
        const monthKey = dStr.length >= 7 ? dStr.slice(0, 7) : 'unknown';

        let monthMap = monthOffenceDatesMap.get(monthKey);
        if (!monthMap) {
          monthMap = new Map<string, string[]>();
          monthOffenceDatesMap.set(monthKey, monthMap);
        }

        distinctOnDate.forEach((typeName) => {
          countMap.set(typeName, (countMap.get(typeName) || 0) + 1);
          const datesArr = monthMap!.get(typeName) || [];
          datesArr.push(dStr);
          monthMap!.set(typeName, datesArr);
        });
      });

      // Sort totals descending so that penalties with >= 3 counts appear at top
      const offenceTotals = Array.from(countMap.entries())
        .map(([offenceName, count]) => ({
          offenceName,
          count,
          isHighlighted: count >= 3, // Highlight in pure yellow if count >= 3
        }))
        .sort((a, b) => b.count - a.count);

      // 4. Compute 3rd, 6th (etc.) occurrence dates for each offence that reached >= 3 times in a month.
      // No entry added if the student hasn't reached a 3rd time of the same offence in the month.
      const sortedMonthKeys = Array.from(monthOffenceDatesMap.keys()).sort((a, b) => a.localeCompare(b));
      const offenceMilestones: Array<{
        offenceName: string;
        milestones: Array<{ label: string; dateStr: string }>;
      }> = [];

      offenceTotals.forEach((tot) => {
        const milestonesForOffence: Array<{ label: string; dateStr: string }> = [];

        sortedMonthKeys.forEach((mKey) => {
          const dates = monthOffenceDatesMap.get(mKey)?.get(tot.offenceName) || [];
          if (dates.length >= 3) {
            MILESTONE_ORDINALS.forEach((ord) => {
              if (dates.length >= ord.count) {
                milestonesForOffence.push({
                  label: ord.label,
                  dateStr: formatFullDateBM(dates[ord.count - 1]),
                });
              }
            });
          }
        });

        if (milestonesForOffence.length > 0) {
          offenceMilestones.push({
            offenceName: tot.offenceName,
            milestones: milestonesForOffence,
          });
        }
      });

      return {
        student: item.student,
        dailyEntries,
        offenceTotals,
        offenceMilestones,
        totalOffences: item.periodOffenceCount,
        hasWarning: item.actionRequired || item.hasWarning || item.periodOffenceCount >= 3,
      };
    });
  }, [rankedStudentStats, warningOnlyFilter]);

  // Build the jsPDF document instance
  const generatePdfDocument = useMemo(() => {
    return (): jsPDF => {
      const doc = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 14;
      let currentY = 16;

      // =========================================================================
      // IF FORMAT IS WARNING_LIST:
      // Completely remove all the heading parts (School header, subheaders, divider lines,
      // date stamp, filter box, and summary metrics cards).
      // Only print "Laporan Murid yang diambil tindakan" and straightly start from 1).
      // =========================================================================
      if (reportFormat === 'warning_list') {
        currentY = 20;

        // Clean single title: "Laporan Murid yang diambil tindakan"
        const titleText = reportTitle || 'Laporan Murid yang diambil tindakan';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.setTextColor(0, 0, 0);
        doc.text(titleText, marginX, currentY);

        currentY += 8;

        if (warningStudentsData.length === 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(9.5);
          doc.setTextColor(100, 116, 139);
          doc.text(
            language === 'bm'
              ? 'Tiada murid dengan rekod amaran disiplin (≥3 kesalahan) bagi kriteria tapisan ini.'
              : 'No students with disciplinary warnings (≥3 offences) found for this filter criteria.',
            marginX,
            currentY
          );
          currentY += 12;
        } else {
          // Straightly start from 1) ...
          warningStudentsData.forEach((entry, idx) => {
            // Check vertical space before printing student block
            const linesCount = 1 + entry.dailyEntries.length + entry.offenceTotals.length;
            if (currentY + Math.min(linesCount * 5, 45) > pageHeight - 16) {
              doc.addPage();
              currentY = 18;
            }

            // 1. Student Number & Name Class: e.g. "1)  Lim Zheng Din A52"
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);
            const studentHeader = `${idx + 1})  ${entry.student.name} ${entry.student.className || ''}`.trim();
            doc.text(studentHeader, marginX, currentY);
            currentY += 5.0;

            // 2. Daily chronological offence entries: e.g. "    -7/9 Berpakaian tidak mengikut peraturan sekolah"
            entry.dailyEntries.forEach((dEntry) => {
              if (currentY > pageHeight - 14) {
                doc.addPage();
                currentY = 18;
              }

              const dailyText = `-${dEntry.dateStr} ${dEntry.offencesString}`;
              const availableWidth = pageWidth - marginX - (marginX + 6);
              const wrappedLines = doc.splitTextToSize(dailyText, availableWidth);

              wrappedLines.forEach((wLine: string, lineIdx: number) => {
                if (currentY > pageHeight - 14) {
                  doc.addPage();
                  currentY = 18;
                }
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9.5);
                doc.setTextColor(0, 0, 0);
                const xPos = lineIdx === 0 ? marginX + 6 : marginX + 11;
                doc.text(wLine, xPos, currentY);
                currentY += 4.8;
              });
            });

            // 3. Summary Arrow Breakdown with Yellow Highlight ONLY for count >= 3
            // e.g.
            // "    -> - Berpakaian tidak mengikut peraturan sekolah x5" (HIGHLIGHTED)
            // "       - Rambut Panjang/Berfesyen x5"                    (HIGHLIGHTED)
            // "       - Memakai stokin yang salah warna x1"             (NOT HIGHLIGHTED)
            entry.offenceTotals.forEach((total, tIdx) => {
              if (currentY > pageHeight - 14) {
                doc.addPage();
                currentY = 18;
              }

              const isFirst = tIdx === 0;
              const arrowX = marginX + 6;
              const textX = marginX + 12;

              // Draw arrow "-> " on the first summary line
              if (isFirst) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9.5);
                doc.setTextColor(0, 0, 0);
                doc.text('->', arrowX, currentY);
              }

              const summaryText = `- ${total.offenceName} x${total.count}`;
              const textWidth = doc.getTextWidth(summaryText);

              // ONLY highlight the penalty when its amount reached 3 or more (matching photo EXACTLY)
              if (total.isHighlighted) {
                doc.setFillColor(255, 255, 0); // Pure Highlighter Yellow
                doc.rect(textX - 0.6, currentY - 3.2, textWidth + 1.2, 4.2, 'F');
              }

              doc.setFont('helvetica', 'normal');
              doc.setFontSize(9.5);
              doc.setTextColor(0, 0, 0);
              doc.text(summaryText, textX, currentY);

              currentY += 4.8;
            });

            // 4. Below the highlighted part: if student reached 3rd (and 6th, etc.) occurrence
            // of the same offence in the month, state the underlined offence and milestone dates:
            //   <Kesalahan> (Underlined text)
            //   Tarikh kali ketiga: (date)
            //   Tarikh kali keenam: (date)
            if (entry.offenceMilestones.length > 0) {
              currentY += 1.2;
              const textX = marginX + 12;
              const availableWidth = pageWidth - marginX - textX;

              entry.offenceMilestones.forEach((mBlock) => {
                if (currentY + 10 > pageHeight - 14) {
                  doc.addPage();
                  currentY = 18;
                }

                // Underlined kesalahan name
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9.5);
                doc.setTextColor(0, 0, 0);
                const wrappedTitleLines = doc.splitTextToSize(mBlock.offenceName, availableWidth);
                wrappedTitleLines.forEach((wLine: string) => {
                  if (currentY > pageHeight - 14) {
                    doc.addPage();
                    currentY = 18;
                  }
                  doc.text(wLine, textX, currentY);
                  const wWidth = doc.getTextWidth(wLine);
                  doc.setDrawColor(0, 0, 0);
                  doc.setLineWidth(0.25);
                  doc.line(textX, currentY + 0.8, textX + wWidth, currentY + 0.8);
                  currentY += 4.6;
                });

                // Milestone lines: Tarikh kali ketiga: (date), Tarikh kali keenam: (date)
                mBlock.milestones.forEach((ms) => {
                  if (currentY > pageHeight - 14) {
                    doc.addPage();
                    currentY = 18;
                  }
                  doc.setFont('helvetica', 'normal');
                  doc.setFontSize(9.5);
                  doc.setTextColor(0, 0, 0);
                  doc.text(`${ms.label}: ${ms.dateStr}`, textX, currentY);
                  currentY += 4.6;
                });

                currentY += 1.0;
              });
            }

            // Blank line spacing between students
            currentY += 5.5;
          });
        }
      } else {
        // =========================================================================
        // FULL FORMAL HEADER FOR OTHER FORMATS (summary, records, comprehensive)
        // =========================================================================
        // 1. School Header
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59); // slate-800
        doc.text(schoolName.toUpperCase(), marginX, currentY);

        currentY += 5;
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105); // slate-600
        const subheaderText =
          language === 'bm'
            ? 'LEMBAGA DISIPLIN & PENGAWAS SEKOLAH • SISTEM PENGURUSAN DISIPLIN MURID (SSDM)'
            : 'STUDENT DISCIPLINE & PREFECTS BOARD • DISCIPLINARY RECORD MANAGEMENT (SSDM)';
        doc.text(subheaderText, marginX, currentY);

        currentY += 4;
        // Elegant top header divider lines
        doc.setDrawColor(37, 99, 235); // blue-600
        doc.setLineWidth(0.8);
        doc.line(marginX, currentY, pageWidth - marginX, currentY);
        doc.setDrawColor(203, 213, 225); // slate-300
        doc.setLineWidth(0.3);
        doc.line(marginX, currentY + 1, pageWidth - marginX, currentY + 1);

        currentY += 6;

        // 2. Report Title & Document Type Badge
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42); // slate-900
        const mainTitle = reportTitle || (language === 'bm' ? 'LAPORAN REKOD DISIPLIN MURID' : 'STUDENT DISCIPLINARY REPORT');
        doc.text(mainTitle, marginX, currentY);

        currentY += 5;
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        const printDate = new Date();
        const printDateStr = printDate.toLocaleDateString(language === 'bm' ? 'ms-MY' : 'en-US', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        doc.text(
          `${language === 'bm' ? 'Tarikh & Waktu Cetakan:' : 'Printed On:'} ${printDateStr}  |  ${language === 'bm' ? 'Status Data:' : 'Data Scope:'} ${language === 'bm' ? 'Hasil Carian & Tapisan Aktif' : 'Filtered Search Results'}`,
          marginX,
          currentY
        );

        currentY += 4;

        // 3. Filter Parameters Information Box
        const filterBoxY = currentY;
        const filterBoxWidth = pageWidth - marginX * 2;
        const filterBoxHeight = 18;

        doc.setFillColor(248, 250, 252); // slate-50
        doc.setDrawColor(226, 232, 240); // slate-200
        doc.setLineWidth(0.3);
        doc.roundedRect(marginX, filterBoxY, filterBoxWidth, filterBoxHeight, 2, 2, 'FD');

        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);

        const col1X = marginX + 4;
        const col2X = marginX + (filterBoxWidth * 0.35);
        const col3X = marginX + (filterBoxWidth * 0.70);

        // Line 1
        doc.text(
          `${language === 'bm' ? 'Tempoh Rekod:' : 'Period:'} ${activePeriodTitle}`,
          col1X,
          filterBoxY + 5.5
        );
        doc.text(
          `${language === 'bm' ? 'Tingkatan:' : 'Form:'} ${appliedFilters.yearFilter === 'ALL' ? (language === 'bm' ? 'Semua' : 'All') : appliedFilters.yearFilter}`,
          col2X,
          filterBoxY + 5.5
        );
        doc.text(
          `${language === 'bm' ? 'Kelas:' : 'Class:'} ${appliedFilters.classFilter === 'ALL' ? (language === 'bm' ? 'Semua' : 'All') : appliedFilters.classFilter}`,
          col3X,
          filterBoxY + 5.5
        );

        // Line 2
        doc.setFont('helvetica', 'normal');
        doc.text(
          `${language === 'bm' ? 'Jenis Kesalahan:' : 'Offence Type:'} ${appliedFilters.offenceTypeFilter === 'ALL' ? (language === 'bm' ? 'Semua Kategori' : 'All Categories') : appliedFilters.offenceTypeFilter}`,
          col1X,
          filterBoxY + 10.5
        );
        doc.text(
          `${language === 'bm' ? 'Status Tindakan:' : 'Action Filter:'} ${appliedFilters.filterActionRequiredOnly ? (language === 'bm' ? 'PERLU TINDAKAN (≥3 KESALAHAN)' : 'ACTION REQUIRED (≥3)') : (language === 'bm' ? 'Semua Murid Terlibat' : 'All Involved Students')}`,
          col2X,
          filterBoxY + 10.5
        );
        doc.text(
          `${language === 'bm' ? 'Carian Teks:' : 'Search Query:'} ${appliedFilters.searchTerm ? `"${appliedFilters.searchTerm}"` : (language === 'bm' ? 'Tiada' : 'None')}`,
          col3X,
          filterBoxY + 10.5
        );

        // Line 3 (Sort & Order & Same-Day Filter)
        const sortText = `${language === 'bm' ? 'Susunan Data:' : 'Sorted By:'} ${appliedFilters.sortBy.toUpperCase()} (${appliedFilters.sortDirection === 'asc' ? 'A-Z / Rendah-Tinggi' : 'Z-A / Tinggi-Rendah'})`;
        const sameDayText = appliedFilters.sameDayFilter && appliedFilters.sameDayFilter !== 'ALL'
          ? `  |  ${language === 'bm' ? 'Tapisan Hari Sama:' : 'Same-Day Filter:'} ${
              appliedFilters.sameDayFilter === 'MULTIPLE_RECORDS'
                ? (language === 'bm' ? '>1 Rekod Log' : '>1 Log Records')
                : appliedFilters.sameDayFilter === 'SAME_PENALTY'
                ? (language === 'bm' ? 'Kesalahan Sama' : 'Same Penalty')
                : (language === 'bm' ? '>1 Rekod / Kesalahan Sama' : '>1 Record / Same Penalty')
            }`
          : '';
        doc.text(sortText + sameDayText, col1X, filterBoxY + 15);

        currentY = filterBoxY + filterBoxHeight + 5;

        // 4. Summary Metrics Cards (if enabled)
        if (includeSummaryMetrics) {
          const metricBoxWidth = (pageWidth - marginX * 2 - 9) / 4;
          const metricBoxHeight = 13;

          const metricsData = [
            {
              label: language === 'bm' ? 'JUMLAH KESALAHAN' : 'TOTAL OFFENCES',
              val: `${summaryMetrics.totalOffencesInPeriod} ${language === 'bm' ? 'kali' : 'units'}`,
              color: [37, 99, 235],
            },
            {
              label: language === 'bm' ? 'REKOD / SESI LOG' : 'LOGGED SESSIONS',
              val: `${summaryMetrics.totalRecordsInPeriod} ${language === 'bm' ? 'sesi' : 'sessions'}`,
              color: [71, 85, 105],
            },
            {
              label: language === 'bm' ? 'MURID TERLIBAT' : 'STUDENTS INVOLVED',
              val: `${summaryMetrics.studentsWithOffences} ${language === 'bm' ? 'orang' : 'students'}`,
              color: [14, 165, 233],
            },
            {
              label: language === 'bm' ? 'PERLU TINDAKAN (≥3)' : 'ACTION REQUIRED (≥3)',
              val: `${summaryMetrics.studentsRequiringAction} ${language === 'bm' ? 'orang' : 'students'}`,
              color: [225, 29, 72],
            },
          ];

          metricsData.forEach((m, idx) => {
            const bX = marginX + idx * (metricBoxWidth + 3);
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(bX, currentY, metricBoxWidth, metricBoxHeight, 1.5, 1.5, 'FD');

            // Left vertical indicator bar
            doc.setFillColor(m.color[0], m.color[1], m.color[2]);
            doc.rect(bX, currentY, 1.8, metricBoxHeight, 'F');

            doc.setFontSize(6.5);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(100, 116, 139);
            doc.text(m.label, bX + 4, currentY + 4.5);

            doc.setFontSize(9.5);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 23, 42);
            doc.text(m.val, bX + 4, currentY + 9.8);
          });

          currentY += metricBoxHeight + 6;
        }

        // =========================================================================
        // Student Summary Table (if 'summary' or 'comprehensive')
        // =========================================================================
        if (reportFormat === 'summary' || reportFormat === 'comprehensive') {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(15, 23, 42);
          doc.text(
            language === 'bm' ? 'SENARAI RINGKASAN MURID TERLIBAT' : 'SUMMARY OF INVOLVED STUDENTS',
            marginX,
            currentY
          );
          currentY += 3.5;

          const summaryHead = [
            [
              'NO.',
              language === 'bm' ? 'NAMA MURID' : 'STUDENT NAME',
              language === 'bm' ? 'TINGKATAN' : 'YEAR',
              language === 'bm' ? 'KELAS' : 'CLASS',
              language === 'bm' ? 'KESALAHAN UTAMA' : 'PRIMARY INFRACTION',
              language === 'bm' ? 'KESALAHAN (TEMPOH)' : 'OFFENCES (PERIOD)',
              language === 'bm' ? 'REKOD BULANAN' : 'MONTHLY LOGS',
              language === 'bm' ? 'STATUS TINDAKAN' : 'STATUS',
            ],
          ];

          const summaryBody = rankedStudentStats.map((item, index) => {
            const statusText = item.actionRequired
              ? (language === 'bm' ? 'PERLU TINDAKAN (≥3)' : 'ACTION REQ. (≥3)')
              : item.hasWarning
              ? (language === 'bm' ? 'AMARAN (≥3)' : 'WARNING (≥3)')
              : (language === 'bm' ? 'Biasa' : 'Normal');

            const primaryOffence =
              item.primaryOffenceName && item.primaryOffenceName !== 'Tiada'
                ? `${item.primaryOffenceName} (${item.primaryOffenceCount}x)`
                : (language === 'bm' ? 'Tiada' : 'None');

            return [
              String(index + 1),
              item.student.name.toUpperCase(),
              item.student.studyYear || '-',
              item.student.className,
              primaryOffence,
              String(item.periodOffenceCount),
              `${item.monthlyLogCount} log (${item.monthlyOffenceCount}x)`,
              statusText,
            ];
          });

          if (summaryBody.length === 0) {
            summaryBody.push([
              '-',
              language === 'bm' ? 'TIADA REKOD KESALAHAN MENGIKUT TAPISAN' : 'NO INFRACTION RECORDS FOUND',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ]);
          }

          autoTable(doc, {
            startY: currentY,
            head: summaryHead,
            body: summaryBody,
            theme: 'grid',
            styles: {
              font: 'helvetica',
              fontSize: 7.5,
              cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 },
              lineColor: [226, 232, 240],
              lineWidth: 0.2,
              textColor: [30, 41, 59],
              overflow: 'linebreak',
            },
            headStyles: {
              font: 'helvetica',
              fontStyle: 'bold',
              fontSize: 8,
              fillColor: [30, 58, 138], // navy blue
              textColor: [255, 255, 255],
              lineColor: [30, 58, 138],
              halign: 'left',
            },
            alternateRowStyles: {
              fillColor: [248, 250, 252],
            },
            columnStyles: {
              0: { cellWidth: 10, halign: 'center' },
              1: { cellWidth: orientation === 'landscape' ? 62 : 46, halign: 'left' },
              2: { cellWidth: orientation === 'landscape' ? 26 : 22, halign: 'center' },
              3: { cellWidth: orientation === 'landscape' ? 20 : 16, halign: 'center' },
              4: { cellWidth: orientation === 'landscape' ? 58 : 42, halign: 'left' },
              5: { cellWidth: orientation === 'landscape' ? 24 : 18, halign: 'center', fontStyle: 'bold' },
              6: { cellWidth: orientation === 'landscape' ? 30 : 22, halign: 'center' },
              7: { cellWidth: orientation === 'landscape' ? 39 : 28, halign: 'center' },
            },
            margin: { left: marginX, right: marginX, bottom: 20 },
            pageBreak: 'auto',
            didParseCell: (data) => {
              // Highlight "PERLU TINDAKAN (≥3)" cells with bold rose styling
              if (data.column.index === 7 && data.section === 'body') {
                const val = String(data.cell.raw);
                if (val.includes('TINDAKAN') || val.includes('ACTION')) {
                  data.cell.styles.textColor = [190, 18, 60];
                  data.cell.styles.fontStyle = 'bold';
                }
              }
            },
          });

          currentY = (doc as any).lastAutoTable?.finalY + 8;
        }

        // =========================================================================
        // Detailed Records Log Table (if 'records' or 'comprehensive')
        // =========================================================================
        if (reportFormat === 'records' || reportFormat === 'comprehensive') {
          if (reportFormat === 'comprehensive') {
            if (currentY > pageHeight - 45) {
              doc.addPage();
              currentY = 16;
            }
          }

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(15, 23, 42);
          doc.text(
            language === 'bm'
              ? 'SENARAI TERPERINCI LOG REKOD KESALAHAN'
              : 'DETAILED INFRACTION LOG ENTRIES',
            marginX,
            currentY
          );
          currentY += 3.5;

          const recordsHead = [
            [
              'NO.',
              language === 'bm' ? 'TARIKH & SESI' : 'DATE & SESSION',
              language === 'bm' ? 'NAMA PELAJAR' : 'STUDENT NAME',
              language === 'bm' ? 'TING / KELAS' : 'YEAR / CLASS',
              language === 'bm' ? 'KESALAHAN & KUANTITI' : 'OFFENCES & QTY',
              language === 'bm' ? 'CATATAN / HURAIAN' : 'NOTES / REMARKS',
              language === 'bm' ? 'PENGAWAS BERTUGAS' : 'PREFECT IN CHARGE',
            ],
          ];

          const recordsBody = sortedPeriodRecords.map((rec, index) => {
            const dateAndSession = rec.session ? `${rec.date}\n(${rec.session})` : rec.date;

            const itemsText = rec.items
              .map((it) => `• ${it.typeName} (x${it.count})`)
              .join('\n');

            const notesText = rec.notes ? rec.notes : '-';
            const prefectText = rec.prefectName ? rec.prefectName : '-';
            const classAndYear = `${rec.studentYear || '-'}\n${rec.studentClass || '-'}`;

            return [
              String(index + 1),
              dateAndSession,
              rec.studentName.toUpperCase(),
              classAndYear,
              itemsText,
              notesText,
              prefectText,
            ];
          });

          if (recordsBody.length === 0) {
            recordsBody.push([
              '-',
              '-',
              language === 'bm' ? 'TIADA REKOD LOG KESALAHAN MENGIKUT TAPISAN' : 'NO LOG ENTRIES FOUND',
              '-',
              '-',
              '-',
              '-',
            ]);
          }

          autoTable(doc, {
            startY: currentY,
            head: recordsHead,
            body: recordsBody,
            theme: 'grid',
            styles: {
              font: 'helvetica',
              fontSize: 7.5,
              cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 },
              lineColor: [226, 232, 240],
              lineWidth: 0.2,
              textColor: [30, 41, 59],
              overflow: 'linebreak',
            },
            headStyles: {
              font: 'helvetica',
              fontStyle: 'bold',
              fontSize: 8,
              fillColor: [15, 23, 42], // slate-900
              textColor: [255, 255, 255],
              lineColor: [15, 23, 42],
              halign: 'left',
            },
            alternateRowStyles: {
              fillColor: [248, 250, 252],
            },
            columnStyles: {
              0: { cellWidth: 10, halign: 'center' },
              1: { cellWidth: orientation === 'landscape' ? 28 : 22, halign: 'center' },
              2: { cellWidth: orientation === 'landscape' ? 52 : 38, halign: 'left' },
              3: { cellWidth: orientation === 'landscape' ? 24 : 20, halign: 'center' },
              4: { cellWidth: orientation === 'landscape' ? 70 : 44, halign: 'left' },
              5: { cellWidth: orientation === 'landscape' ? 52 : 36, halign: 'left' },
              6: { cellWidth: orientation === 'landscape' ? 33 : 24, halign: 'left' },
            },
            margin: { left: marginX, right: marginX, bottom: 20 },
            pageBreak: 'auto',
          });

          currentY = (doc as any).lastAutoTable?.finalY + 8;
        }

        // Administrator Notes (if specified)
        if (adminNotes.trim()) {
          if (currentY > pageHeight - 35) {
            doc.addPage();
            currentY = 16;
          }

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(30, 41, 59);
          doc.text(
            language === 'bm' ? 'CATATAN / ULASAN PENTADBIR:' : 'ADMINISTRATOR REMARKS:',
            marginX,
            currentY
          );

          currentY += 4;
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8);
          doc.setTextColor(71, 85, 105);
          const splitNotes = doc.splitTextToSize(adminNotes, pageWidth - marginX * 2);
          doc.text(splitNotes, marginX, currentY);

          currentY += splitNotes.length * 4 + 4;
        }

        // Official Signatures Section (if enabled)
        if (includeSignatures) {
          const requiredSignaturesHeight = 44;
          if (currentY + requiredSignaturesHeight > pageHeight - 15) {
            doc.addPage();
            currentY = 25;
          } else {
            currentY += 8;
          }

          const usableWidth = pageWidth - marginX * 2;
          const colWidth = usableWidth / 3;

          const sCol1X = marginX;
          const sCol2X = marginX + colWidth;
          const sCol3X = marginX + colWidth * 2;

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(15, 23, 42);

          // Header titles
          doc.text(language === 'bm' ? 'DISEDIAKAN OLEH:' : 'PREPARED BY:', sCol1X, currentY);
          doc.text(language === 'bm' ? 'DISEMAK OLEH:' : 'VERIFIED BY:', sCol2X, currentY);
          doc.text(language === 'bm' ? 'DISAHKAN OLEH:' : 'CERTIFIED BY:', sCol3X, currentY);

          currentY += 16;

          // Signature lines
          doc.setDrawColor(148, 163, 184); // slate-400
          doc.setLineWidth(0.3);
          const lineLen = colWidth - 10;
          doc.line(sCol1X, currentY, sCol1X + lineLen, currentY);
          doc.line(sCol2X, currentY, sCol2X + lineLen, currentY);
          doc.line(sCol3X, currentY, sCol3X + lineLen, currentY);

          currentY += 4.5;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text(`(${signatories.leftName || 'JAMUNA LAKSHMI'})`, sCol1X, currentY);
          doc.text(`(${signatories.midName || 'CIKGU AHMAD AZMAN'})`, sCol2X, currentY);
          doc.text(`(${signatories.rightName || 'PN. TEOH SIEW HOON'})`, sCol3X, currentY);

          currentY += 4;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(71, 85, 105);
          doc.text(signatories.leftTitle1 || 'PENOLONG KETUA DISIPLIN', sCol1X, currentY);
          doc.text(signatories.midTitle || 'GURU DISIPLIN & PENASIHAT', sCol2X, currentY);
          doc.text(signatories.rightTitle1 || 'PENOLONG KANAN HEM', sCol3X, currentY);

          currentY += 3.5;
          doc.text(signatories.leftTitle2 || 'LEMBAGA PENGAWAS', sCol1X, currentY);
          doc.text(schoolName || 'SMJK SIN MIN', sCol2X, currentY);
          doc.text(signatories.rightTitle2 || 'SMJK SIN MIN', sCol3X, currentY);

          currentY += 3.5;
          doc.text(
            `${language === 'bm' ? 'Tarikh:' : 'Date:'} ____________________`,
            sCol1X,
            currentY
          );
          doc.text(
            `${language === 'bm' ? 'Tarikh:' : 'Date:'} ____________________`,
            sCol2X,
            currentY
          );
          doc.text(
            `${language === 'bm' ? 'Tarikh:' : 'Date:'} ____________________`,
            sCol3X,
            currentY
          );
        }
      }

      // Page numbering & footer
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);

        if (reportFormat !== 'warning_list') {
          // Thin footer divider for standard reports
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.3);
          doc.line(marginX, pageHeight - 9, pageWidth - marginX, pageHeight - 9);

          // Footer left: Confidentiality note
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184); // slate-400
          const footerLeft =
            language === 'bm'
              ? 'Sistem Pengurusan Disiplin & Sahsiah Murid (SSDM) • Dokumen Rasmi Sekolah • Sulit'
              : 'Student Disciplinary Management System (SSDM) • Official School Record • Confidential';
          doc.text(footerLeft, marginX, pageHeight - 5.5);

          // Footer right: Page number
          const footerRight =
            language === 'bm'
              ? `Halaman ${p} daripada ${totalPages}`
              : `Page ${p} of ${totalPages}`;
          doc.text(footerRight, pageWidth - marginX, pageHeight - 5.5, { align: 'right' });
        } else {
          // For warning_list format: simple, clean page number at bottom right
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text(`${p}`, pageWidth - marginX, pageHeight - 8, { align: 'right' });
        }
      }

      return doc;
    };
  }, [
    orientation,
    schoolName,
    reportTitle,
    adminNotes,
    includeSummaryMetrics,
    includeSignatures,
    signatories,
    reportFormat,
    activePeriodTitle,
    appliedFilters,
    rankedStudentStats,
    sortedPeriodRecords,
    summaryMetrics,
    warningStudentsData,
    language,
  ]);

  // Update live preview whenever PDF settings change
  useEffect(() => {
    if (!isOpen) return;

    setIsGenerating(true);
    let url: string | null = null;
    const timer = setTimeout(() => {
      try {
        const doc = generatePdfDocument();
        const blob = doc.output('blob');
        url = URL.createObjectURL(blob);
        setPdfBlobUrl(url);
      } catch (err) {
        console.error('Error generating PDF preview:', err);
      } finally {
        setIsGenerating(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [isOpen, generatePdfDocument]);

  if (!isOpen) return null;

  // Handle Download PDF directly
  const handleDownload = () => {
    try {
      const doc = generatePdfDocument();
      const sanitizedPeriod = activePeriodTitle.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename =
        reportFormat === 'warning_list'
          ? `Laporan_Murid_Diambil_Tindakan_${sanitizedPeriod}.pdf`
          : `Laporan_Disiplin_${sanitizedPeriod}_${reportFormat}.pdf`;
      doc.save(filename);
    } catch (err) {
      console.error('Failed to download PDF:', err);
    }
  };

  // Handle Print via iframe
  const handlePrint = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      try {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
      } catch {
        // Fallback: download if iframe print is blocked
        handleDownload();
      }
    } else {
      handleDownload();
    }
  };

  return (
    <div
      id="modal-export-search-report"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
    >
      <div className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-2xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>
                  {language === 'bm'
                    ? 'Eksport Laporan Carian Disiplin (PDF)'
                    : 'Export Filtered Search Report (PDF)'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                  {activePeriodTitle}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'bm'
                  ? `Jana dokumen PDF rasmi bagi ${rankedStudentStats.length} murid terkesan (${sortedPeriodRecords.length} rekod log) mengikut tapisan semasa.`
                  : `Generate formatted official PDF for ${rankedStudentStats.length} involved students (${sortedPeriodRecords.length} log records) with current filters.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-close-export-modal"
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Main Body (2 Columns: Controls on left/top, Live PDF Preview on right) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Configuration Controls (lg:col-span-5) */}
          <div className="lg:col-span-5 space-y-4">
            {/* 1. Report Format Selector */}
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <LayoutList className="w-3.5 h-3.5 text-blue-500" />
                <span>{language === 'bm' ? 'Format Kandungan Dokumen' : 'Document Content Format'}</span>
              </label>

              <div className="grid grid-cols-1 gap-2">
                {/* Format 1: Warning List Format (Exact layout requested: Laporan Murid yang diambil tindakan) */}
                <button
                  type="button"
                  id="format-warning-list-btn"
                  onClick={() => setReportFormat('warning_list')}
                  className={`p-2.5 rounded-lg text-left text-xs border transition-all cursor-pointer ${
                    reportFormat === 'warning_list'
                      ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 dark:border-amber-600 text-amber-950 dark:text-amber-100 font-semibold shadow-2xs ring-1 ring-amber-400/40'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Laporan Murid yang diambil tindakan</span>
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-100 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                      <span>{warningStudentsData.length} {language === 'bm' ? 'murid amaran' : 'warnings'}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    {language === 'bm'
                      ? 'Tajuk ringkas "Laporan Murid yang diambil tindakan", bermula dari 1) dengan penegasan kuning & tarikh kali ketiga/keenam bagi penalti ≥ 3.'
                      : 'Clean layout titled "Laporan Murid yang diambil tindakan", starts from 1) with yellow highlight & 3rd/6th occurrence dates for penalties ≥ 3.'}
                  </p>
                </button>

                {/* Format 2: Student Summary Table */}
                <button
                  type="button"
                  id="format-summary-btn"
                  onClick={() => setReportFormat('summary')}
                  className={`p-2.5 rounded-lg text-left text-xs border transition-all cursor-pointer ${
                    reportFormat === 'summary'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-700 text-blue-900 dark:text-blue-200 font-semibold shadow-2xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-blue-500" />
                      <span>{language === 'bm' ? 'Jadual Ringkasan Murid Terlibat' : 'Involved Students Summary Table'}</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                      {rankedStudentStats.length} {language === 'bm' ? 'murid' : 'students'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {language === 'bm'
                      ? 'Jadual ringkasan murid, tingkatan, kelas, kesalahan utama, dan status amaran disiplin.'
                      : 'Summary table of students, classes, primary infractions, and disciplinary alert status.'}
                  </p>
                </button>

                {/* Format 3: Detailed Log Entries */}
                <button
                  type="button"
                  id="format-records-btn"
                  onClick={() => setReportFormat('records')}
                  className={`p-2.5 rounded-lg text-left text-xs border transition-all cursor-pointer ${
                    reportFormat === 'records'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-700 text-blue-900 dark:text-blue-200 font-semibold shadow-2xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-blue-500" />
                      <span>{language === 'bm' ? 'Log Terperinci Rekod Kesalahan' : 'Detailed Infraction Log Entries'}</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {sortedPeriodRecords.length} {language === 'bm' ? 'log' : 'logs'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {language === 'bm'
                      ? 'Senarai terperinci setiap rekod log: tarikh, sesi, senarai kesalahan, catatan & pengawas bertugas.'
                      : 'Complete audit trail of every entry: date, session, offences, notes & logging prefect.'}
                  </p>
                </button>

                {/* Format 4: Comprehensive Combined Dossier */}
                <button
                  type="button"
                  id="format-comprehensive-btn"
                  onClick={() => setReportFormat('comprehensive')}
                  className={`p-2.5 rounded-lg text-left text-xs border transition-all cursor-pointer ${
                    reportFormat === 'comprehensive'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-700 text-blue-900 dark:text-blue-200 font-semibold shadow-2xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{language === 'bm' ? 'Laporan Menyeluruh (Ringkasan + Log Penuh)' : 'Comprehensive Dossier (Both)'}</span>
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      {language === 'bm' ? 'Lengkap' : 'Full'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {language === 'bm'
                      ? 'Gabungan penuh: Bahagian 1 Ringkasan Murid diikuti Bahagian 2 Log Kesalahan Terperinci.'
                      : 'Complete dossier: Section 1 Student Summary followed by Section 2 Detailed Infraction Logs.'}
                  </p>
                </button>
              </div>

              {/* Sub-option specifically for warning_list format */}
              {reportFormat === 'warning_list' && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <label className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={warningOnlyFilter}
                      onChange={(e) => setWarningOnlyFilter(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <span className="font-semibold">
                      {language === 'bm'
                        ? 'Tapis Murid Capai Amaran (≥3 Kesalahan) Sahaja'
                        : 'Filter Students with Warning (≥3 Offences) Only'}
                    </span>
                  </label>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 ml-5">
                    {language === 'bm'
                      ? 'Penalti akan ditandakan dengan latar belakang kuning terang secara automatik apabila jumlahnya mencapai 3 atau lebih.'
                      : 'Penalties are automatically highlighted with bright yellow background when their count reaches 3 or more.'}
                  </p>
                </div>
              )}
            </div>

            {/* 2. Paper Orientation Settings */}
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {language === 'bm' ? 'Orientasi Kertas (A4)' : 'Paper Orientation (A4)'}
                </label>
                <div className="flex items-center gap-1 bg-slate-200 dark:bg-slate-700 p-0.5 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setOrientation('portrait')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                      orientation === 'portrait'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {language === 'bm' ? 'Menegak' : 'Portrait'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('landscape')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                      orientation === 'landscape'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {language === 'bm' ? 'Melintang' : 'Landscape'}
                  </button>
                </div>
              </div>

              {/* Toggles: Summary Metrics & Signatures (only for standard reports) */}
              {reportFormat !== 'warning_list' && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSummaryMetrics}
                      onChange={(e) => setIncludeSummaryMetrics(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>
                      {language === 'bm'
                        ? 'Sertakan Kad Ringkasan Statistik (Jumlah & Metrik)'
                        : 'Include Statistics Overview Cards'}
                    </span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSignatures}
                      onChange={(e) => setIncludeSignatures(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>
                      {language === 'bm'
                        ? 'Sertakan Ruang Pengesahan & Tandatangan Rasmi'
                        : 'Include Official Signatures & Verification Section'}
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* 3. Report Title Customization */}
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 space-y-2.5">
              {reportFormat !== 'warning_list' && (
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bm' ? 'Nama Sekolah / Institusi:' : 'School / Institution Name:'}
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bm' ? 'Tajuk Dokumen:' : 'Document Title:'}
                </label>
                <input
                  type="text"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold"
                />
              </div>

              {reportFormat !== 'warning_list' && (
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bm' ? 'Catatan Khas Pentadbir (Pilihan):' : 'Administrator Remarks (Optional):'}
                  </label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder={
                      language === 'bm'
                        ? 'cth. Tindakan susulan dan pemantauan harian perlu diselaraskan bersama guru tingkatan...'
                        : 'e.g. Immediate follow-up and monitoring required with form teachers...'
                    }
                    className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 resize-none"
                  />
                </div>
              )}
            </div>

            {/* 4. Advanced Signatory Names Settings Toggle (for standard reports) */}
            {includeSignatures && reportFormat !== 'warning_list' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowAdvancedSettings((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>
                    {showAdvancedSettings
                      ? (language === 'bm' ? 'Sembunyikan Tetapan Penandatangan' : 'Hide Signatory Settings')
                      : (language === 'bm' ? 'Ubah Nama Pegawai Penandatangan' : 'Edit Signatory Names & Titles')}
                  </span>
                </button>

                {showAdvancedSettings && (
                  <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                    <div>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        1. {language === 'bm' ? 'Disediakan Oleh (Kiri):' : 'Prepared By (Left):'}
                      </span>
                      <input
                        type="text"
                        value={signatories.leftName}
                        onChange={(e) => handleSignatoryChange('leftName', e.target.value)}
                        placeholder="Nama Pegawai / Pengawas"
                        className="w-full px-2.5 py-1 mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                      <input
                        type="text"
                        value={signatories.leftTitle1}
                        onChange={(e) => handleSignatoryChange('leftTitle1', e.target.value)}
                        placeholder="Jawatan"
                        className="w-full px-2.5 py-1 mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-500"
                      />
                    </div>

                    <div>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        2. {language === 'bm' ? 'Disemak Oleh (Tengah):' : 'Verified By (Center):'}
                      </span>
                      <input
                        type="text"
                        value={signatories.midName}
                        onChange={(e) => handleSignatoryChange('midName', e.target.value)}
                        placeholder="Nama Guru Disiplin"
                        className="w-full px-2.5 py-1 mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                      <input
                        type="text"
                        value={signatories.midTitle}
                        onChange={(e) => handleSignatoryChange('midTitle', e.target.value)}
                        placeholder="Jawatan"
                        className="w-full px-2.5 py-1 mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-500"
                      />
                    </div>

                    <div>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        3. {language === 'bm' ? 'Disahkan Oleh (Kanan):' : 'Certified By (Right):'}
                      </span>
                      <input
                        type="text"
                        value={signatories.rightName}
                        onChange={(e) => handleSignatoryChange('rightName', e.target.value)}
                        placeholder="Nama Pengetua / PK HEM"
                        className="w-full px-2.5 py-1 mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                      <input
                        type="text"
                        value={signatories.rightTitle1}
                        onChange={(e) => handleSignatoryChange('rightTitle1', e.target.value)}
                        placeholder="Jawatan"
                        className="w-full px-2.5 py-1 mt-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Live PDF Document Viewer (lg:col-span-7) */}
          <div className="lg:col-span-7 flex flex-col min-h-[460px] bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden relative">
            <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-200/60 dark:bg-slate-850/60 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5 font-bold">
                <Eye className="w-3.5 h-3.5 text-blue-500" />
                <span>{language === 'bm' ? 'Pratonton Langsung Dokumen PDF' : 'Live PDF Document Preview'}</span>
              </span>
              {isGenerating ? (
                <span className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 font-semibold animate-pulse">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>{language === 'bm' ? 'Menjana PDF...' : 'Rendering...'}</span>
                </span>
              ) : (
                <span className="text-[10px] text-slate-400">
                  {reportFormat === 'warning_list'
                    ? 'Laporan Murid yang diambil tindakan'
                    : orientation === 'landscape'
                    ? 'A4 Melintang (Landscape)'
                    : 'A4 Menegak (Portrait)'}
                </span>
              )}
            </div>

            <div className="flex-1 w-full bg-slate-200 dark:bg-slate-900/60 relative flex items-center justify-center p-1 sm:p-2">
              {pdfBlobUrl ? (
                <iframe
                  ref={iframeRef}
                  src={`${pdfBlobUrl}#toolbar=0&navpanes=0`}
                  title="PDF Preview"
                  className="w-full h-full min-h-[420px] rounded-lg shadow-sm border border-slate-300 dark:border-slate-700 bg-white"
                />
              ) : (
                <div className="text-center p-8 space-y-2">
                  <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
                  <p className="text-xs text-slate-500">
                    {language === 'bm' ? 'Menyediakan pratonton dokumen...' : 'Preparing document preview...'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {language === 'bm' ? 'Status Output:' : 'Output Scope:'}
            </span>
            <span>
              {reportFormat === 'warning_list'
                ? `${warningStudentsData.length} ${language === 'bm' ? 'murid amaran' : 'students'}`
                : `${rankedStudentStats.length} ${language === 'bm' ? 'murid' : 'students'} / ${sortedPeriodRecords.length} ${language === 'bm' ? 'log kesalahan' : 'offence logs'}`}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 transition-colors cursor-pointer"
            >
              {language === 'bm' ? 'Tutup' : 'Close'}
            </button>

            <button
              id="btn-print-pdf-from-modal"
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 active:scale-98 transition-all cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4 text-blue-500" />
              <span>{language === 'bm' ? 'Cetak' : 'Print'}</span>
            </button>

            <button
              id="btn-download-pdf-from-modal"
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{language === 'bm' ? 'Muat Turun PDF' : 'Download PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
