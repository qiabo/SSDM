import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Student, PenaltyRecord, DisciplinaryAction } from '../../types';
import { DisciplinaryActionModal } from '../DisciplinaryActionModal';
import { PrintSlipModal } from '../PrintSlipModal';
import { ConfirmDeleteRecordModal } from '../ConfirmDeleteRecordModal';
import { ConfirmDeleteActionModal } from '../ConfirmDeleteActionModal';
import { MonthlyReportModal } from '../MonthlyReportModal';
import {
  Search,
  Calendar,
  CalendarDays,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Printer,
  ChevronLeft,
  ChevronRight,
  User,
  Users,
  Award,
  CheckCircle2,
  TrendingUp,
  Layers,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Trash2,
  FileText,
  Download,
} from 'lucide-react';

export type ReportSortMode = 'date' | 'week' | 'month' | 'year';

// Helper to accurately get the total offence count from a record (calculating from items or fallback)
const getRecordTotalCount = (rec: PenaltyRecord): number => {
  if (Array.isArray(rec.items) && rec.items.length > 0) {
    return rec.items.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
  }
  return Number(rec.totalCount) || 0;
};

export const SearchReportPage: React.FC = () => {
  const {
    t,
    language,
    students,
    penaltyRecords,
    selectedStudentId,
    setSelectedStudentId,
    disciplinaryActions,
    deletePenaltyRecord,
    removeOffenceFromRecord,
    deleteDisciplinaryAction,
  } = useApp();

  // Modals for deleting records or disciplinary actions
  const [recordToDelete, setRecordToDelete] = useState<PenaltyRecord | null>(null);
  const [actionToDelete, setActionToDelete] = useState<DisciplinaryAction | null>(null);

  // Modal for Monthly SSDM Discipline Report
  const [isMonthlyReportModalOpen, setIsMonthlyReportModalOpen] = useState(false);

  // 1. Filter / Sort Mode: 'date' | 'week' | 'month' | 'year'
  const [filterMode, setFilterMode] = useState<ReportSortMode>('month');

  // Today's date helpers
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const initialYear = new Date().getFullYear();
  const initialMonth = new Date().getMonth(); // 0-11

  // State for specific date filter
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // State for week filter: start date (Sunday) of the week
  // By default, find the most recent Sunday
  const [selectedWeekDate, setSelectedWeekDate] = useState<string>(() => {
    const d = new Date();
    const dayOfWeek = d.getDay(); // 0 is Sunday
    d.setDate(d.getDate() - dayOfWeek);
    return d.toISOString().split('T')[0];
  });

  // State for month filter: selected year and month
  const [selectedMonthYear, setSelectedMonthYear] = useState<number>(initialYear);
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(initialMonth); // 0 = Jan, 7 = Aug

  // State for year filter: selected year
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);

  // Student search & class filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');

  // Modals state
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [studentForModal, setStudentForModal] = useState<Student | null>(null);

  // Helper names of months
  const monthNames = useMemo(
    () => [
      { id: 0, bm: 'Januari', en: 'January' },
      { id: 1, bm: 'Februari', en: 'February' },
      { id: 2, bm: 'Mac', en: 'March' },
      { id: 3, bm: 'April', en: 'April' },
      { id: 4, bm: 'Mei', en: 'May' },
      { id: 5, bm: 'Jun', en: 'June' },
      { id: 6, bm: 'Julai', en: 'July' },
      { id: 7, bm: 'Ogos', en: 'August' },
      { id: 8, bm: 'September', en: 'September' },
      { id: 9, bm: 'Oktober', en: 'October' },
      { id: 10, bm: 'November', en: 'November' },
      { id: 11, bm: 'Disember', en: 'December' },
    ],
    []
  );

  // Unique classes list for quick filtering
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.className) set.add(s.className.trim().toUpperCase());
    });
    return Array.from(set).sort();
  }, [students]);

  // --- Calculate Period Boundaries based on active filterMode ---
  // Week calculations: Sunday to Thursday (School week)
  const weekRange = useMemo(() => {
    const sunday = new Date(selectedWeekDate);
    if (isNaN(sunday.getTime())) {
      const fallback = new Date();
      fallback.setDate(fallback.getDate() - fallback.getDay());
      return {
        startDate: fallback.toISOString().split('T')[0],
        endDate: new Date(fallback.getTime() + 4 * 86400000).toISOString().split('T')[0],
        label: 'Sunday - Thursday',
      };
    }

    // Force day to Sunday if user picked another weekday
    const day = sunday.getDay();
    if (day !== 0) {
      sunday.setDate(sunday.getDate() - day);
    }

    const thursday = new Date(sunday.getTime() + 4 * 86400000); // +4 days = Thursday
    const startStr = sunday.toISOString().split('T')[0];
    const endStr = thursday.toISOString().split('T')[0];

    const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
    const locale = language === 'bm' ? 'ms-MY' : 'en-US';
    const label = `${sunday.toLocaleDateString(locale, options)} (${language === 'bm' ? 'Ahad' : 'Sun'}) - ${thursday.toLocaleDateString(locale, options)} (${language === 'bm' ? 'Khamis' : 'Thu'})`;

    return {
      startDate: startStr,
      endDate: endStr,
      label,
      sundayDate: sunday,
    };
  }, [selectedWeekDate, language]);

  // Navigate week earlier or later
  const handleShiftWeek = (weeks: number) => {
    const current = new Date(selectedWeekDate);
    if (isNaN(current.getTime())) return;
    current.setDate(current.getDate() + weeks * 7);
    setSelectedWeekDate(current.toISOString().split('T')[0]);
  };

  // Human readable title of the active period
  const activePeriodTitle = useMemo(() => {
    const locale = language === 'bm' ? 'ms-MY' : 'en-US';
    if (filterMode === 'date') {
      const d = new Date(selectedDate);
      if (isNaN(d.getTime())) return selectedDate;
      return d.toLocaleDateString(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }

    if (filterMode === 'week') {
      return weekRange.label;
    }

    if (filterMode === 'month') {
      const mObj = monthNames.find((m) => m.id === selectedMonthIndex);
      const mName = language === 'bm' ? mObj?.bm : mObj?.en;
      return `${mName} ${selectedMonthYear}`;
    }

    if (filterMode === 'year') {
      return `${language === 'bm' ? 'Tahun Persekolahan' : 'Academic Year'} ${selectedYear}`;
    }

    return '';
  }, [filterMode, selectedDate, weekRange, selectedMonthIndex, selectedMonthYear, selectedYear, language, monthNames]);

  // Determine the reference month and year for the Monthly Warning rule:
  // "every month is an individual section and will not be recorded for next month"
  const activeMonthlyContext = useMemo(() => {
    if (filterMode === 'month') {
      return { year: selectedMonthYear, month: selectedMonthIndex };
    }
    if (filterMode === 'date') {
      const d = new Date(selectedDate);
      if (!isNaN(d.getTime())) {
        return { year: d.getFullYear(), month: d.getMonth() };
      }
    }
    if (filterMode === 'week') {
      const d = new Date(selectedWeekDate);
      if (!isNaN(d.getTime())) {
        return { year: d.getFullYear(), month: d.getMonth() };
      }
    }
    // Default to current calendar month for Year mode or fallbacks
    const now = new Date();
    return { year: selectedYear || now.getFullYear(), month: now.getMonth() };
  }, [filterMode, selectedMonthYear, selectedMonthIndex, selectedDate, selectedWeekDate, selectedYear]);

  // --- Filter Records for the Active Period ---
  const periodRecords = useMemo(() => {
    const validStudentIds = new Set(students.map((s) => s.id));
    return penaltyRecords.filter((rec) => {
      if (!rec.date) return false;
      // Must belong to an active student in the namelist
      if (!validStudentIds.has(rec.studentId)) return false;
      // Must have at least 1 offence item / count
      if (getRecordTotalCount(rec) <= 0) return false;

      if (filterMode === 'date') {
        return rec.date === selectedDate;
      }

      if (filterMode === 'week') {
        return rec.date >= weekRange.startDate && rec.date <= weekRange.endDate;
      }

      if (filterMode === 'month') {
        const parts = rec.date.split('-');
        if (parts.length >= 2) {
          const recYear = parseInt(parts[0], 10);
          const recMonth = parseInt(parts[1], 10) - 1; // 0-indexed
          return recYear === selectedMonthYear && recMonth === selectedMonthIndex;
        }
        return false;
      }

      if (filterMode === 'year') {
        const parts = rec.date.split('-');
        if (parts.length >= 1) {
          const recYear = parseInt(parts[0], 10);
          return recYear === selectedYear;
        }
        return false;
      }

      return true;
    });
  }, [penaltyRecords, students, filterMode, selectedDate, weekRange, selectedMonthYear, selectedMonthIndex, selectedYear]);

  // --- Calculate Monthly Log Count for every student in the active month context (Strictly Reset Monthly) ---
  const monthlyLogsByStudent = useMemo(() => {
    const validStudentIds = new Set(students.map((s) => s.id));
    const map = new Map<string, { logCount: number; offenceTotal: number; records: PenaltyRecord[] }>();

    penaltyRecords.forEach((rec) => {
      if (!rec.date) return;
      if (!validStudentIds.has(rec.studentId)) return;
      const count = getRecordTotalCount(rec);
      if (count <= 0) return;

      const parts = rec.date.split('-');
      if (parts.length >= 2) {
        const recYear = parseInt(parts[0], 10);
        const recMonth = parseInt(parts[1], 10) - 1; // 0-indexed
        if (recYear === activeMonthlyContext.year && recMonth === activeMonthlyContext.month) {
          const prev = map.get(rec.studentId) || { logCount: 0, offenceTotal: 0, records: [] };
          prev.logCount += 1; // number of logged entries/sessions
          prev.offenceTotal += count;
          prev.records.push(rec);
          map.set(rec.studentId, prev);
        }
      }
    });

    return map;
  }, [penaltyRecords, students, activeMonthlyContext]);

  // --- Aggregate Student Stats for the Active Period & ONLY include students with offences (>0) ---
  const rankedStudentStats = useMemo(() => {
    // Map of studentId -> stats in this period
    const statsMap = new Map<
      string,
      {
        student: Student;
        periodLogCount: number;
        periodOffenceCount: number;
        records: PenaltyRecord[];
        monthlyLogCount: number;
        monthlyOffenceCount: number;
        hasWarning: boolean;
        actionRequired: boolean;
        actionsTaken: number;
      }
    >();

    // Initialise all students
    students.forEach((s) => {
      const monthData = monthlyLogsByStudent.get(s.id);
      const monthlyLogs = monthData ? monthData.logCount : 0;
      const monthlyOffences = monthData ? monthData.offenceTotal : 0;

      // Count actions taken in this month
      const actionsInMonth = disciplinaryActions.filter((a) => {
        if (a.studentId !== s.id || !a.date) return false;
        const p = a.date.split('-');
        return (
          parseInt(p[0], 10) === activeMonthlyContext.year &&
          parseInt(p[1], 10) - 1 === activeMonthlyContext.month
        );
      }).length;

      // Warning Rule: If in one month the student has > 3 logs (i.e. 4 or more logs), warning + action required!
      const actionRequired = monthlyLogs > 3;
      const hasWarning = monthlyLogs >= 3;

      statsMap.set(s.id, {
        student: s,
        periodLogCount: 0,
        periodOffenceCount: 0,
        records: [],
        monthlyLogCount: monthlyLogs,
        monthlyOffenceCount: monthlyOffences,
        hasWarning,
        actionRequired,
        actionsTaken: actionsInMonth,
      });
    });

    // Populate with records in this period
    periodRecords.forEach((rec) => {
      const item = statsMap.get(rec.studentId);
      if (item) {
        item.periodLogCount += 1;
        item.periodOffenceCount += getRecordTotalCount(rec);
        item.records.push(rec);
      }
    });

    // Convert to array
    let list = Array.from(statsMap.values());

    // CRITICAL USER REQUIREMENT: "if no offence, no need to show anything"
    // Strictly filter out any student with 0 offences in this selected period!
    list = list.filter((item) => item.periodOffenceCount > 0 || item.periodLogCount > 0);

    // Apply class filter
    if (selectedClassFilter !== 'ALL') {
      list = list.filter((item) => item.student.className.trim().toUpperCase() === selectedClassFilter);
    }

    // Apply search query filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (item) =>
          item.student.name.toLowerCase().includes(q) ||
          item.student.className.toLowerCase().includes(q) ||
          (item.student.studentIdNumber && item.student.studentIdNumber.toLowerCase().includes(q))
      );
    }

    // Sort by:
    // 1. Most discipline log entries / offences in this period (Descending)
    // 2. Monthly log count (Descending)
    // 3. Name (Alphabetical)
    list.sort((a, b) => {
      if (b.periodOffenceCount !== a.periodOffenceCount) {
        return b.periodOffenceCount - a.periodOffenceCount;
      }
      if (b.periodLogCount !== a.periodLogCount) {
        return b.periodLogCount - a.periodLogCount;
      }
      if (b.monthlyLogCount !== a.monthlyLogCount) {
        return b.monthlyLogCount - a.monthlyLogCount;
      }
      return a.student.name.localeCompare(b.student.name);
    });

    return list;
  }, [students, periodRecords, monthlyLogsByStudent, disciplinaryActions, activeMonthlyContext, selectedClassFilter, searchTerm]);

  // Stats summary for the top bar
  const summaryMetrics = useMemo(() => {
    const totalOffencesInPeriod = periodRecords.reduce((sum, r) => sum + getRecordTotalCount(r), 0);
    const studentsWithOffences = rankedStudentStats.length;
    const studentsRequiringAction = rankedStudentStats.filter((s) => s.actionRequired).length;
    const studentsOnWarning = rankedStudentStats.filter((s) => s.hasWarning).length;

    return {
      totalOffencesInPeriod,
      totalRecordsInPeriod: periodRecords.length,
      studentsWithOffences,
      studentsRequiringAction,
      studentsOnWarning,
    };
  }, [periodRecords, rankedStudentStats]);

  // Selected student for deep inspection:
  // If there are no students with offences in this period, set to null (show clean state)
  const activeInspectedStudent = useMemo(() => {
    if (rankedStudentStats.length === 0) return null;

    if (selectedStudentId) {
      const found = rankedStudentStats.find((item) => item.student.id === selectedStudentId);
      if (found) return found.student;
    }
    // Default to the first student with offences
    return rankedStudentStats[0]?.student || null;
  }, [selectedStudentId, rankedStudentStats]);

  // Detailed records for the active inspected student in this period
  const inspectedStudentRecords = useMemo(() => {
    if (!activeInspectedStudent) return [];
    return periodRecords.filter((r) => r.studentId === activeInspectedStudent.id);
  }, [activeInspectedStudent, periodRecords]);

  // Breakdown of offence types for the inspected student in this period
  const inspectedTypeBreakdown = useMemo(() => {
    const map = new Map<string, { typeName: string; count: number }>();
    inspectedStudentRecords.forEach((r) => {
      r.items.forEach((it) => {
        const prev = map.get(it.typeId) || { typeName: it.typeName, count: 0 };
        prev.count += it.count;
        map.set(it.typeId, prev);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [inspectedStudentRecords]);

  // Active student's monthly warning status
  const inspectedStudentMonthlyStats = useMemo(() => {
    if (!activeInspectedStudent) return { monthlyLogs: 0, monthlyOffences: 0, isActionRequired: false, isWarning: false };
    const data = monthlyLogsByStudent.get(activeInspectedStudent.id);
    const monthlyLogs = data ? data.logCount : 0;
    const monthlyOffences = data ? data.offenceTotal : 0;
    return {
      monthlyLogs,
      monthlyOffences,
      isActionRequired: monthlyLogs > 3,
      isWarning: monthlyLogs >= 3,
    };
  }, [activeInspectedStudent, monthlyLogsByStudent]);

  // Disciplinary actions logged for inspected student
  const inspectedStudentActions = useMemo(() => {
    if (!activeInspectedStudent) return [];
    return disciplinaryActions.filter((a) => a.studentId === activeInspectedStudent.id);
  }, [activeInspectedStudent, disciplinaryActions]);

  return (
    <div id="page-search-report-redesigned" className="space-y-6">
      {/* 1. Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>{language === 'bm' ? 'Carian & Laporan Disiplin' : 'Disciplinary Search & Reports'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'bm'
              ? 'Susun mengikut Tarikh, Minggu (Ahad - Khamis), Bulan & Tahun. Penilaian amaran bulanan berasingan.'
              : 'Sort by Date, Week (Sun - Thu), Month & Year. Individual monthly warning tracking.'}
          </p>
        </div>

        {activeInspectedStudent && inspectedStudentRecords.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              id="btn-print-active-student"
              type="button"
              onClick={() => {
                setStudentForModal(activeInspectedStudent);
                setIsPrintModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 text-blue-500" />
              <span>{language === 'bm' ? 'Cetak Slip' : 'Print Slip'}</span>
            </button>

            <button
              id="btn-action-active-student"
              type="button"
              onClick={() => {
                setStudentForModal(activeInspectedStudent);
                setIsActionModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 active:scale-98 transition-all shadow-xs cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>{language === 'bm' ? 'Ambil Tindakan' : 'Take Action'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Top Filter Navigation Bar (Date, Week, Month, Year) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        {/* Sort Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              id="tab-sort-date"
              type="button"
              onClick={() => setFilterMode('date')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'date'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Tarikh (Date)' : 'Specific Date'}</span>
            </button>

            <button
              id="tab-sort-week"
              type="button"
              onClick={() => setFilterMode('week')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'week'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Minggu (Ahad-Khamis)' : 'Week (Sun-Thu)'}</span>
            </button>

            <button
              id="tab-sort-month"
              type="button"
              onClick={() => setFilterMode('month')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'month'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Bulan (Month)' : 'Month'}</span>
            </button>

            <button
              id="tab-sort-year"
              type="button"
              onClick={() => setFilterMode('year')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'year'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Tahun (Year)' : 'Year'}</span>
            </button>
          </div>

          {/* Active Period Badge */}
          <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
            <span>{activePeriodTitle}</span>
          </div>
        </div>

        {/* Dynamic Controls based on selected tab */}
        <div className="pt-1">
          {/* A. Specific Date Mode */}
          {filterMode === 'date' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Pilih Tarikh:' : 'Select Date:'}
                  </label>
                  <input
                    id="filter-date-input"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDate(todayStr)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                >
                  {language === 'bm' ? 'Hari Ini (Today)' : 'Today'}
                </button>
              </div>

              {/* Monthly Report PDF Button Beside Date Controls */}
              <button
                id="btn-generate-monthly-report-date-tab"
                type="button"
                onClick={() => setIsMonthlyReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{t.btnGenerateMonthlyReport}</span>
              </button>
            </div>
          )}

          {/* B. Week Mode (Sunday to Thursday) */}
          {filterMode === 'week' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  id="btn-prev-week"
                  type="button"
                  onClick={() => handleShiftWeek(-1)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 transition-colors cursor-pointer"
                  title="Minggu Sebelumnya (Previous Week)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Tarikh Permulaan (Ahad):' : 'Week Start (Sunday):'}
                  </label>
                  <input
                    id="filter-week-date-input"
                    type="date"
                    value={selectedWeekDate}
                    onChange={(e) => setSelectedWeekDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  />
                </div>

                <button
                  id="btn-next-week"
                  type="button"
                  onClick={() => handleShiftWeek(1)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 transition-colors cursor-pointer"
                  title="Minggu Seterusnya (Next Week)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  {language === 'bm'
                    ? '📅 Tempoh Sesi Persekolahan: Ahad hingga Khamis (5 hari)'
                    : '📅 Academic School Days: Sunday through Thursday (5 days)'}
                </div>

                <button
                  id="btn-generate-monthly-report-week-tab"
                  type="button"
                  onClick={() => setIsMonthlyReportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>{t.btnGenerateMonthlyReport}</span>
                </button>
              </div>
            </div>
          )}

          {/* C. Month Mode */}
          {filterMode === 'month' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Pilih Bulan:' : 'Select Month:'}
                  </label>
                  <select
                    id="filter-month-select"
                    value={selectedMonthIndex}
                    onChange={(e) => setSelectedMonthIndex(parseInt(e.target.value, 10))}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  >
                    {monthNames.map((m) => (
                      <option key={m.id} value={m.id}>
                        {language === 'bm' ? m.bm : m.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Tahun:' : 'Year:'}
                  </label>
                  <select
                    id="filter-month-year-select"
                    value={selectedMonthYear}
                    onChange={(e) => setSelectedMonthYear(parseInt(e.target.value, 10))}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  >
                    {[2024, 2025, 2026, 2027, 2028].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Monthly Report PDF Button Beside Month Controls */}
              <button
                id="btn-generate-monthly-report-month-tab"
                type="button"
                onClick={() => setIsMonthlyReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{t.btnGenerateMonthlyReport}</span>
              </button>
            </div>
          )}

          {/* D. Year Mode */}
          {filterMode === 'year' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === 'bm' ? 'Pilih Tahun Persekolahan:' : 'Select Academic Year:'}
                </label>
                <select
                  id="filter-year-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                >
                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                id="btn-generate-monthly-report-year-tab"
                type="button"
                onClick={() => setIsMonthlyReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{t.btnGenerateMonthlyReport}</span>
              </button>
            </div>
          )}
        </div>

        {/* Info Banner on Monthly Reset Rule */}
        <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-bold">
              {language === 'bm'
                ? 'Peraturan Amaran & Tindakan Bulanan: '
                : 'Monthly Warning & Disciplinary Action Rule: '}
            </span>
            {language === 'bm'
              ? 'Murid yang mempunyai LEBIH DARIPADA 3 rekod kesalahan dalam sebulan (> 3 kali) akan ditandakan dengan amaran dan memerlukan tindakan disiplin segera. Setiap bulan adalah bahagian berasingan dan TIDAK dibawa ke bulan seterusnya.'
              : 'Students with MORE THAN 3 penalty logs in a single month (> 3 times) will trigger a warning alert and require formal disciplinary action. Every month is an individual section and is NOT accumulated into the next month.'}
          </div>
        </div>
      </div>

      {/* 3. Summary Metric Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {language === 'bm' ? 'Jumlah Kesalahan (Tempoh Ini)' : 'Total Offences (This Period)'}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
            {summaryMetrics.totalOffencesInPeriod}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {summaryMetrics.totalRecordsInPeriod} {language === 'bm' ? 'sesi log direkod' : 'logged entries'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {language === 'bm' ? 'Murid Terlibat' : 'Students Involved'}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
            {summaryMetrics.studentsWithOffences}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {language === 'bm' ? 'murid melakukan kesalahan' : 'students with infractions'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{language === 'bm' ? 'Amaran Bulanan (≥3 log)' : 'Monthly Warnings (≥3)'}</span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {summaryMetrics.studentsOnWarning}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
            {language === 'bm' ? 'bulan ini sahaja' : 'for active month only'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 shadow-xs">
          <div className="text-xs text-rose-800 dark:text-rose-300 font-bold flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>{language === 'bm' ? 'Perlu Tindakan (>3 log)' : 'Action Required (>3)'}</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {summaryMetrics.studentsRequiringAction}
          </div>
          <div className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
            {language === 'bm' ? 'melebihi had 3 kesalahan' : 'exceeded 3 offences limit'}
          </div>
        </div>
      </div>

      {/* 4. Search, Class Filter & Ranked Students Table */}
      {rankedStudentStats.length === 0 ? (
        /* Reassuring Zero-Offence Screen when there are no offences for the selected period */
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 shadow-xs text-center space-y-4 max-w-2xl mx-auto my-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              {language === 'bm'
                ? 'Tiada Kesalahan Direkodkan'
                : 'No Discipline Offences Recorded'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {language === 'bm'
                ? `Tiada sebarang salah laku atau penalti direkodkan bagi ${activePeriodTitle}. Semua pelajar mempunyai rekod disiplin yang bersih untuk tempoh ini.`
                : `No misconduct or penalties were recorded for ${activePeriodTitle}. All students have completely clean discipline records for this period.`}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              {language === 'bm' ? 'Status: Bersih & Terkawal' : 'Status: Clean & Compliant'}
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Ranked Students List (Only Students with Offences) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
              {/* Header & Search filters */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500" />
                    <span>
                      {language === 'bm'
                        ? 'Senarai Murid Dengan Rekod Kesalahan'
                        : 'Students with Recorded Offences'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'bm'
                      ? `Menunjukkan ${rankedStudentStats.length} murid yang mempunyai kesalahan dalam ${activePeriodTitle}.`
                      : `Showing ${rankedStudentStats.length} students with infractions in ${activePeriodTitle}.`}
                  </p>
                </div>
              </div>

              {/* Quick Search & Class Filter */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-8 relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="search-student-rank-input"
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={language === 'bm' ? 'Cari nama atau kelas...' : 'Search student or class...'}
                    className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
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

                <div className="sm:col-span-4">
                  <select
                    id="filter-class-select"
                    value={selectedClassFilter}
                    onChange={(e) => setSelectedClassFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="ALL">
                      {language === 'bm' ? 'Semua Kelas (All Classes)' : 'All Classes'}
                    </option>
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Ranked List Container */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto pr-1">
                {rankedStudentStats.map((item, index) => {
                  const isSelected = activeInspectedStudent?.id === item.student.id;
                  const rank = index + 1;

                  return (
                    <div
                      key={item.student.id}
                      onClick={() => setSelectedStudentId(item.student.id)}
                      className={`p-3.5 sm:p-4 rounded-xl transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-blue-50/90 dark:bg-blue-950/60 border border-blue-300 dark:border-blue-800 shadow-xs'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      {/* Left: Rank & Student Name / Class */}
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Rank Badge */}
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                            rank === 1
                              ? 'bg-amber-500 text-white shadow-xs'
                              : rank === 2
                              ? 'bg-slate-400 text-white'
                              : rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          #{rank}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                              {item.student.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {item.student.className}
                            </span>
                          </div>

                          {/* Warning / Action Required Pill */}
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            {item.actionRequired ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900 animate-pulse">
                                <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                {language === 'bm' ? 'Perlu Tindakan (>3 Bulan Ini)' : 'Action Needed (>3 This Month)'}
                              </span>
                            ) : item.hasWarning ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                {language === 'bm' ? 'Amaran (3 Rekod Bulan Ini)' : 'Warning (3 Logs This Month)'}
                              </span>
                            ) : null}

                            <span className="text-[11px] text-slate-400">
                              {language === 'bm' ? 'Bulan Ini:' : 'This Month:'}{' '}
                              <strong className="text-slate-600 dark:text-slate-300 font-semibold">
                                {item.monthlyLogCount} {language === 'bm' ? 'rekod' : 'logs'}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Offences Count in This Period & Action Buttons */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                              {item.periodOffenceCount} {language === 'bm' ? 'Kesalahan' : 'Offences'}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-1">
                            {item.periodLogCount} {language === 'bm' ? 'kali' : 'sessions'}
                          </div>
                        </div>

                        {/* Quick action button if required */}
                        {item.actionRequired && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setStudentForModal(item.student);
                              setIsActionModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-xs transition-transform active:scale-95 cursor-pointer"
                            title={language === 'bm' ? 'Ambil Tindakan Disiplin' : 'Take Disciplinary Action'}
                          >
                            <ShieldAlert className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Detailed Breakdown & Inspection for Active Student with Offences */}
          <div className="lg:col-span-5 space-y-4">
            {activeInspectedStudent ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-5">
                {/* Student Header Profile */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-base">
                      {activeInspectedStudent.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                        {activeInspectedStudent.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {activeInspectedStudent.className} • {activeInspectedStudent.studyYear}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setStudentForModal(activeInspectedStudent);
                        setIsPrintModalOpen(true);
                      }}
                      className="p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title={language === 'bm' ? 'Cetak Slip Kesalahan' : 'Print Offence Slip'}
                    >
                      <Printer className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStudentForModal(activeInspectedStudent);
                        setIsActionModalOpen(true);
                      }}
                      className="p-2 rounded-xl text-white bg-amber-600 hover:bg-amber-700 transition-colors cursor-pointer"
                      title={language === 'bm' ? 'Log Tindakan Disiplin' : 'Log Disciplinary Action'}
                    >
                      <ShieldAlert className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Monthly Warning Indicator Card */}
                {inspectedStudentMonthlyStats.isActionRequired ? (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-rose-300">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 animate-bounce" />
                      <span>
                        {language === 'bm'
                          ? 'PERHATIAN: Melebihi 3 Rekod Bulan Ini'
                          : 'ALERT: Exceeded 3 Logs This Month'}
                      </span>
                    </div>
                    <p className="text-rose-700 dark:text-rose-400 leading-relaxed text-[11px]">
                      {language === 'bm'
                        ? `Murid ini telah mencatat ${inspectedStudentMonthlyStats.monthlyLogs} rekod (${inspectedStudentMonthlyStats.monthlyOffences} kesalahan) pada bulan ini. Tindakan disiplin atau kaunseling perlu diambil.`
                        : `This student has accumulated ${inspectedStudentMonthlyStats.monthlyLogs} log entries (${inspectedStudentMonthlyStats.monthlyOffences} offences) this month. Formal disciplinary action/counselling is required.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStudentForModal(activeInspectedStudent);
                        setIsActionModalOpen(true);
                      }}
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>{language === 'bm' ? 'Ambil Tindakan Sekarang' : 'Take Action Now'}</span>
                    </button>
                  </div>
                ) : inspectedStudentMonthlyStats.isWarning ? (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>
                        {language === 'bm' ? 'Amaran Amaran Disiplin' : 'Disciplinary Threshold Warning'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {language === 'bm'
                        ? `Telah mencapai had 3 rekod bulan ini. Rekod seterusnya akan memerlukan tindakan disiplin formal.`
                        : `Reached 3 records this month. Any additional record will require formal disciplinary action.`}
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {language === 'bm'
                        ? `Status Disiplin Bulan Ini: Normal (${inspectedStudentMonthlyStats.monthlyLogs} rekod)`
                        : `Monthly Status: Normal (${inspectedStudentMonthlyStats.monthlyLogs} logs)`}
                    </span>
                  </div>
                )}

                {/* Offence Type Breakdown for Inspected Period */}
                <div className="space-y-2">
                  <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>{language === 'bm' ? 'Pecahan Jenis Kesalahan' : 'Offence Type Breakdown'}</span>
                    <span className="text-[11px] text-slate-400 font-normal">
                      {inspectedStudentRecords.length} {language === 'bm' ? 'rekod dalam tempoh ini' : 'records in this period'}
                    </span>
                  </h5>

                  <div className="space-y-1.5">
                    {inspectedTypeBreakdown.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {item.typeName}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold font-mono">
                          {item.count}x
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Specific Period Log Entries Timeline */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Log Terperinci Tempoh Ini' : 'Detailed Period Logs'}
                  </h5>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {inspectedStudentRecords.map((record) => (
                      <div
                        key={record.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5 group/rec relative"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <Calendar className="w-3 h-3 text-blue-500" />
                            {record.date}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold text-[10px]">
                              +{record.totalCount} {language === 'bm' ? 'kesalahan' : 'offences'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setRecordToDelete(record)}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                              title={language === 'bm' ? 'Batal / Padam Rekod Ini' : 'Undo / Delete This Record'}
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 my-1">
                          {record.items.map((it, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between py-1 px-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 text-[11px]"
                            >
                              <span className="text-slate-700 dark:text-slate-200 font-medium">
                                • {it.typeName}{' '}
                                <span className="font-mono font-bold text-slate-500 dark:text-slate-400">
                                  (x{it.count})
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => removeOffenceFromRecord(record.id, i)}
                                className="inline-flex items-center gap-1 text-[10px] text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/60 px-1.5 py-0.5 rounded font-semibold transition-colors cursor-pointer"
                                title={language === 'bm' ? 'Padam kesalahan ini' : 'Remove this offence'}
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                                <span>{language === 'bm' ? 'Padam' : 'Remove'}</span>
                              </button>
                            </div>
                          ))}
                        </div>

                        {record.notes && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                            "{record.notes}"
                          </div>
                        )}

                        {record.prefectName && (
                          <div className="text-[10px] text-slate-400">
                            {language === 'bm' ? 'Dicatat oleh:' : 'Logged by:'} {record.prefectName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Logged Disciplinary Actions History */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                      <span>{language === 'bm' ? 'Rekod Tindakan Disiplin' : 'Disciplinary Action Records'}</span>
                    </h5>
                    <span className="text-[10px] text-slate-400">
                      {inspectedStudentActions.length} {language === 'bm' ? 'tindakan' : 'actions'}
                    </span>
                  </div>

                  {inspectedStudentActions.length === 0 ? (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center text-xs text-slate-400">
                      {language === 'bm' ? 'Tiada tindakan disiplin direkodkan.' : 'No disciplinary actions taken.'}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {inspectedStudentActions.map((action) => (
                        <div
                          key={action.id}
                          className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs space-y-1 relative group/act"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-900 dark:text-amber-200">
                              {action.actionTypeBm}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono text-amber-800 dark:text-amber-400">
                                {action.date}
                              </span>
                              <button
                                type="button"
                                onClick={() => setActionToDelete(action)}
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                                title={language === 'bm' ? 'Padam Tindakan Ini' : 'Delete This Action'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {action.notes && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {action.notes}
                            </p>
                          )}
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {action.officerName}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Disciplinary Action Modal */}
      {studentForModal && (
        <DisciplinaryActionModal
          student={studentForModal}
          isOpen={isActionModalOpen}
          onClose={() => {
            setIsActionModalOpen(false);
            setStudentForModal(null);
          }}
        />
      )}

      {/* Print Slip Modal */}
      {studentForModal && (
        <PrintSlipModal
          student={studentForModal}
          isOpen={isPrintModalOpen}
          onClose={() => {
            setIsPrintModalOpen(false);
            setStudentForModal(null);
          }}
        />
      )}

      {/* Confirmation Modal for Undo/Delete Penalty Record */}
      <ConfirmDeleteRecordModal
        isOpen={Boolean(recordToDelete)}
        record={recordToDelete}
        language={language}
        onCancel={() => setRecordToDelete(null)}
        onConfirm={() => {
          if (recordToDelete) {
            deletePenaltyRecord(recordToDelete.id);
            setRecordToDelete(null);
          }
        }}
      />

      {/* Confirmation Modal for Deleting Disciplinary Action */}
      <ConfirmDeleteActionModal
        isOpen={Boolean(actionToDelete)}
        action={actionToDelete}
        language={language}
        onCancel={() => setActionToDelete(null)}
        onConfirm={() => {
          if (actionToDelete) {
            deleteDisciplinaryAction(actionToDelete.id);
            setActionToDelete(null);
          }
        }}
      />

      {/* Monthly SSDM Discipline Report PDF Modal */}
      <MonthlyReportModal
        isOpen={isMonthlyReportModalOpen}
        onClose={() => setIsMonthlyReportModalOpen(false)}
        initialMonthIndex={selectedMonthIndex}
        initialYear={filterMode === 'month' ? selectedMonthYear : selectedYear}
      />
    </div>
  );
};
