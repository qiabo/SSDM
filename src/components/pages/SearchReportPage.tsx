import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Student, PenaltyRecord, DisciplinaryAction } from '../../types';
import { DisciplinaryActionModal } from '../DisciplinaryActionModal';
import { PrintSlipModal } from '../PrintSlipModal';
import { ConfirmDeleteRecordModal } from '../ConfirmDeleteRecordModal';
import { ConfirmDeleteActionModal } from '../ConfirmDeleteActionModal';
import { MonthlyReportModal } from '../MonthlyReportModal';
import { ExportSearchReportModal } from '../ExportSearchReportModal';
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
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  GraduationCap,
  School,
  Tag,
  SlidersHorizontal,
  LayoutList,
  Filter,
  X,
  Eye,
} from 'lucide-react';

export type ReportSortMode = 'date' | 'week' | 'month' | 'year';
export type StudentSortField = 'offences' | 'year' | 'class' | 'offenceType' | 'name';
export type SortDirection = 'asc' | 'desc';
export type ViewMode = 'students' | 'records';
export type SameDayFilterMode = 'ALL' | 'ANY_SAME_DAY' | 'MULTIPLE_RECORDS' | 'SAME_PENALTY';

export interface SameDayIncident {
  date: string;
  records: PenaltyRecord[];
  recordCount: number;
  totalOffences: number;
  hasMultipleRecords: boolean;
  hasSamePenalty: boolean;
  repeatedOffences: { typeName: string; count: number; recordCount: number }[];
}

// Helper to accurately get the total offence count from a record (calculating from items or fallback)
export const getRecordTotalCount = (rec: PenaltyRecord): number => {
  if (Array.isArray(rec.items) && rec.items.length > 0) {
    return rec.items.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
  }
  return Number(rec.totalCount) || 0;
};

export interface OffenceMilestoneBlock {
  offenceName: string;
  milestones: { label: string; dateStr: string }[];
}

const formatDateBM = (dStr: string): string => {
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

const computeMonthlyOffenceMilestones = (records: PenaltyRecord[]): OffenceMilestoneBlock[] => {
  if (!records || records.length === 0) return [];

  // Group offences by date string (YYYY-MM-DD)
  const dateMap = new Map<string, string[]>();
  records.forEach((rec) => {
    if (!rec.date) return;
    const existing = dateMap.get(rec.date) || [];
    if (Array.isArray(rec.items) && rec.items.length > 0) {
      rec.items.forEach((it) => {
        existing.push((it.typeName || 'Kesalahan Disiplin').trim());
      });
    } else if (rec.notes || Number(rec.totalCount) > 0) {
      existing.push((rec.notes || 'Kesalahan Disiplin').trim());
    }
    dateMap.set(rec.date, existing);
  });

  const sortedDateKeys = Array.from(dateMap.keys()).sort((a, b) => a.localeCompare(b));
  const countMap = new Map<string, number>();
  const monthOffenceDatesMap = new Map<string, Map<string, string[]>>();

  sortedDateKeys.forEach((dStr) => {
    const distinctOnDate = Array.from(new Set(dateMap.get(dStr) || []));
    const monthKey = dStr.length >= 7 ? dStr.slice(0, 7) : 'unknown';

    let monthMap = monthOffenceDatesMap.get(monthKey);
    if (!monthMap) {
      monthMap = new Map<string, string[]>();
      monthOffenceDatesMap.set(monthKey, monthMap);
    }

    distinctOnDate.forEach((typeName) => {
      countMap.set(typeName, (countMap.get(typeName) || 0) + 1);
      const arr = monthMap!.get(typeName) || [];
      arr.push(dStr);
      monthMap!.set(typeName, arr);
    });
  });

  const sortedOffences = Array.from(countMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const sortedMonths = Array.from(monthOffenceDatesMap.keys()).sort((a, b) => a.localeCompare(b));
  const blocks: OffenceMilestoneBlock[] = [];

  sortedOffences.forEach((offenceName) => {
    const milestones: { label: string; dateStr: string }[] = [];
    sortedMonths.forEach((mKey) => {
      const dates = monthOffenceDatesMap.get(mKey)?.get(offenceName) || [];
      if (dates.length >= 3) {
        MILESTONE_ORDINALS.forEach((ord) => {
          if (dates.length >= ord.count) {
            milestones.push({
              label: ord.label,
              dateStr: formatDateBM(dates[ord.count - 1]),
            });
          }
        });
      }
    });
    if (milestones.length > 0) {
      blocks.push({ offenceName, milestones });
    }
  });

  return blocks;
};

/**
 * Computes the total counted offences for a student from their records:
 * Rule: When in the same day, there are two (or more) of the same penalty, only count as one,
 * while keeping all records intact.
 */
export const countStudentOffences = (records: PenaltyRecord[]): number => {
  if (!records || records.length === 0) return 0;
  const dateMap = new Map<string, PenaltyRecord[]>();
  records.forEach((r) => {
    if (!r.date) return;
    const l = dateMap.get(r.date) || [];
    l.push(r);
    dateMap.set(r.date, l);
  });

  let total = 0;
  dateMap.forEach((dayRecords) => {
    const seenPenaltyOnDay = new Set<string>();
    dayRecords.forEach((r) => {
      if (Array.isArray(r.items) && r.items.length > 0) {
        r.items.forEach((it) => {
          const key = it.typeId ? `id:${it.typeId}` : `name:${(it.typeName || '').trim().toLowerCase()}`;
          if (!seenPenaltyOnDay.has(key)) {
            seenPenaltyOnDay.add(key);
            total += 1;
          }
        });
      } else if (r.notes || (Number(r.totalCount) > 0)) {
        const key = `notes:${(r.notes || 'general').trim().toLowerCase()}`;
        if (!seenPenaltyOnDay.has(key)) {
          seenPenaltyOnDay.add(key);
          total += 1;
        }
      }
    });
  });
  return total;
};

/**
 * Computes the total counted offences across multiple students' records.
 * Records are grouped by studentId, and for each student, same-day duplicate penalties count as one.
 */
export const countAllPeriodOffences = (records: PenaltyRecord[]): number => {
  if (!records || records.length === 0) return 0;
  const byStudent = new Map<string, PenaltyRecord[]>();
  records.forEach((r) => {
    const l = byStudent.get(r.studentId) || [];
    l.push(r);
    byStudent.set(r.studentId, l);
  });

  let sum = 0;
  byStudent.forEach((sRecords) => {
    sum += countStudentOffences(sRecords);
  });
  return sum;
};

// Helper for natural study year ordering (e.g. Peralihan -> T1 -> T2 -> T3 -> T4 -> T5 -> T6)
const getStudyYearWeight = (yearStr?: string): number => {
  if (!yearStr) return 999;
  const s = yearStr.toLowerCase().trim();
  if (s.includes('peralihan') || s.includes('remove')) return 0;
  if (s.includes('1') || s.includes('satu') || s.includes('one')) return 1;
  if (s.includes('2') || s.includes('dua') || s.includes('two')) return 2;
  if (s.includes('3') || s.includes('tiga') || s.includes('three')) return 3;
  if (s.includes('4') || s.includes('empat') || s.includes('four')) return 4;
  if (s.includes('5') || s.includes('lima') || s.includes('five')) return 5;
  if (s.includes('6') || s.includes('enam') || s.includes('six')) return 6;
  const match = s.match(/\d+/);
  if (match) return parseInt(match[0], 10);
  return 999;
};

export const SearchReportPage: React.FC = () => {
  const {
    t,
    language,
    students,
    penaltyRecords,
    penaltyTypes,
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

  // Modal for Exporting Filtered Search Report PDF
  const [isExportReportModalOpen, setIsExportReportModalOpen] = useState(false);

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

  // Student search & filter controls
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedYearFilter, setSelectedYearFilter] = useState('ALL');
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');
  const [selectedOffenceTypeFilter, setSelectedOffenceTypeFilter] = useState('ALL');

  // Filter only students/records that require disciplinary action (>= 3 offences/logs)
  const [filterActionRequiredOnly, setFilterActionRequiredOnly] = useState(false);

  // Filter students who have > 1 penalty record or same penalty record in the same day
  const [sameDayFilter, setSameDayFilter] = useState<SameDayFilterMode>('ALL');

  // Sorting Controls in Semak Kesalahan
  const [sortBy, setSortBy] = useState<StudentSortField>('offences');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // View Mode: Student Summary vs All Records Log
  const [viewMode, setViewMode] = useState<ViewMode>('students');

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

  // Available Study Years list for filtering & sorting
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.studyYear) set.add(s.studyYear.trim());
    });
    // Ensure standard school forms exist as fallback if list empty
    if (set.size === 0) {
      return ['Tingkatan 3', 'Tingkatan 4', 'Tingkatan 5'];
    }
    return Array.from(set).sort((a, b) => getStudyYearWeight(a) - getStudyYearWeight(b));
  }, [students]);

  // Unique classes list for quick filtering
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.className) set.add(s.className.trim().toUpperCase());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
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

  // Available Offence Types from master types & period records
  const availableOffenceTypes = useMemo(() => {
    const map = new Map<string, string>();
    penaltyTypes.forEach((p) => {
      if (p.nameBm) map.set(p.nameBm, p.nameBm);
    });
    periodRecords.forEach((r) => {
      r.items.forEach((it) => {
        if (it.typeName) map.set(it.typeName, it.typeName);
      });
    });
    return Array.from(map.values()).sort();
  }, [penaltyTypes, periodRecords]);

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
          prev.logCount += 1; // number of logged entries/sessions (all records kept)
          prev.records.push(rec);
          map.set(rec.studentId, prev);
        }
      }
    });

    // Calculate offenceTotal per student applying rule:
    // When in the same day, there are two same penalty, only count as one!
    map.forEach((val) => {
      val.offenceTotal = countStudentOffences(val.records);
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
        primaryOffenceName: string;
        primaryOffenceCount: number;
        offenceTypeNames: string[];
        sameDayIncidents: SameDayIncident[];
        hasSameDayMultipleRecords: boolean;
        hasSameDaySamePenalty: boolean;
        hasSameDayAny: boolean;
        monthlyMilestones: OffenceMilestoneBlock[];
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

      // Warning Rule: If student has >= 3 logs or offences in month or period, action required!
      const initialActionRequired = monthlyLogs >= 3 || monthlyOffences >= 3;
      const initialHasWarning = initialActionRequired;

      statsMap.set(s.id, {
        student: s,
        periodLogCount: 0,
        periodOffenceCount: 0,
        records: [],
        monthlyLogCount: monthlyLogs,
        monthlyOffenceCount: monthlyOffences,
        hasWarning: initialHasWarning,
        actionRequired: initialActionRequired,
        actionsTaken: actionsInMonth,
        primaryOffenceName: '',
        primaryOffenceCount: 0,
        offenceTypeNames: [],
        sameDayIncidents: [],
        hasSameDayMultipleRecords: false,
        hasSameDaySamePenalty: false,
        hasSameDayAny: false,
        monthlyMilestones: [],
      });
    });

    // Populate with records in this period (keep all records intact)
    periodRecords.forEach((rec) => {
      const item = statsMap.get(rec.studentId);
      if (item) {
        item.periodLogCount += 1;
        item.records.push(rec);
      }
    });

    // Compute periodOffenceCount, primary offence, and warning status applying rule:
    // When in the same day, there are two (or more) of the same penalty, only count as one!
    statsMap.forEach((item) => {
      item.periodOffenceCount = countStudentOffences(item.records);

      // Group records by date to compute typeCountMap and detect same-day incidents
      const dateMap = new Map<string, PenaltyRecord[]>();
      item.records.forEach((rec) => {
        if (rec.date) {
          const arr = dateMap.get(rec.date) || [];
          arr.push(rec);
          dateMap.set(rec.date, arr);
        }
      });

      // Tally offence types across dates (each distinct offence type on a date counts as 1)
      const typeCountMap = new Map<string, number>();
      dateMap.forEach((dayRecords) => {
        const seenPenaltyNamesOnDay = new Set<string>();
        dayRecords.forEach((rec) => {
          if (Array.isArray(rec.items) && rec.items.length > 0) {
            rec.items.forEach((it) => {
              const tName = it.typeName || 'Kesalahan Disiplin';
              if (!seenPenaltyNamesOnDay.has(tName)) {
                seenPenaltyNamesOnDay.add(tName);
                typeCountMap.set(tName, (typeCountMap.get(tName) || 0) + 1);
              }
            });
          } else if (rec.notes || Number(rec.totalCount) > 0) {
            const tName = rec.notes || 'Kesalahan Disiplin';
            if (!seenPenaltyNamesOnDay.has(tName)) {
              seenPenaltyNamesOnDay.add(tName);
              typeCountMap.set(tName, (typeCountMap.get(tName) || 0) + 1);
            }
          }
        });
      });

      let topName = '';
      let topCount = 0;
      typeCountMap.forEach((count, name) => {
        if (count > topCount) {
          topCount = count;
          topName = name;
        }
      });

      item.primaryOffenceName = topName || (language === 'bm' ? 'Tiada' : 'None');
      item.primaryOffenceCount = topCount;
      item.offenceTypeNames = Array.from(typeCountMap.keys());

      // Perlu Tindakan is more than or equal to three (>= 3):
      // Triggered if student has >= 3 offences or logs in active month or active period
      const isThreeOrMore =
        item.monthlyLogCount >= 3 ||
        item.monthlyOffenceCount >= 3 ||
        item.periodOffenceCount >= 3 ||
        item.periodLogCount >= 3;

      item.actionRequired = isThreeOrMore;
      item.hasWarning = isThreeOrMore;

      const sameDayIncidents: SameDayIncident[] = [];
      let hasSameDayMultipleRecords = false;
      let hasSameDaySamePenalty = false;

      dateMap.forEach((dateRecs, dateStr) => {
        const recordCount = dateRecs.length;
        const isMultiple = recordCount > 1;

        // Tally offence types and record occurrences on this date
        const offenceCounts = new Map<string, number>();
        const offenceRecordOccurrences = new Map<string, number>();

        dateRecs.forEach((r) => {
          const seenInRec = new Set<string>();
          r.items.forEach((it) => {
            const tName = it.typeName || 'Kesalahan Disiplin';
            offenceCounts.set(tName, (offenceCounts.get(tName) || 0) + (Number(it.count) || 1));
            if (!seenInRec.has(tName)) {
              seenInRec.add(tName);
              offenceRecordOccurrences.set(tName, (offenceRecordOccurrences.get(tName) || 0) + 1);
            }
          });
        });

        const repeated: { typeName: string; count: number; recordCount: number }[] = [];
        offenceCounts.forEach((count, name) => {
          const recCount = offenceRecordOccurrences.get(name) || 0;
          // Repeated if logged in >1 separate records on that day OR count on that day > 1
          if (recCount > 1 || count > 1) {
            repeated.push({ typeName: name, count, recordCount: recCount });
          }
        });

        const isSamePenalty = repeated.length > 0;

        if (isMultiple) hasSameDayMultipleRecords = true;
        if (isSamePenalty) hasSameDaySamePenalty = true;

        if (isMultiple || isSamePenalty) {
          const totalOffences = countStudentOffences(dateRecs);
          sameDayIncidents.push({
            date: dateStr,
            records: dateRecs,
            recordCount,
            totalOffences,
            hasMultipleRecords: isMultiple,
            hasSamePenalty: isSamePenalty,
            repeatedOffences: repeated,
          });
        }
      });

      item.sameDayIncidents = sameDayIncidents;
      item.hasSameDayMultipleRecords = hasSameDayMultipleRecords;
      item.hasSameDaySamePenalty = hasSameDaySamePenalty;
      item.hasSameDayAny = sameDayIncidents.length > 0;

      // Compute 3rd / 6th monthly offence milestones using monthly records (or period records in year/all mode)
      const milestoneSourceRecords =
        filterMode === 'year' || filterMode === 'all'
          ? item.records
          : (monthlyLogsByStudent.get(item.student.id)?.records || item.records);
      item.monthlyMilestones = computeMonthlyOffenceMilestones(milestoneSourceRecords);
    });

    // Convert to array
    let list = Array.from(statsMap.values());

    // When "Perlu Tindakan" is clicked: show list of students who have equal or more than 3 kesalahan
    if (filterActionRequiredOnly) {
      list = list.filter((item) => item.actionRequired);
    } else {
      // CRITICAL USER REQUIREMENT: "if no offence, no need to show anything"
      // Strictly filter out any student with 0 offences in this selected period!
      list = list.filter((item) => item.periodOffenceCount > 0 || item.periodLogCount > 0);
    }

    // Apply Study Year filter
    if (selectedYearFilter !== 'ALL') {
      list = list.filter((item) => item.student.studyYear === selectedYearFilter);
    }

    // Apply Class filter
    if (selectedClassFilter !== 'ALL') {
      list = list.filter((item) => item.student.className.trim().toUpperCase() === selectedClassFilter);
    }

    // Apply Offence Type filter
    if (selectedOffenceTypeFilter !== 'ALL') {
      list = list.filter((item) => item.offenceTypeNames.includes(selectedOffenceTypeFilter));
    }

    // Apply Same-Day filter (>1 record / same penalty in same day)
    if (sameDayFilter === 'ANY_SAME_DAY') {
      list = list.filter((item) => item.hasSameDayAny);
    } else if (sameDayFilter === 'MULTIPLE_RECORDS') {
      list = list.filter((item) => item.hasSameDayMultipleRecords);
    } else if (sameDayFilter === 'SAME_PENALTY') {
      list = list.filter((item) => item.hasSameDaySamePenalty);
    }

    // Apply search query filter (searches student name, class, year, ID, offence names, descriptions, notes, prefects, actions)
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter((item) => {
        // 1. Check student basic properties
        if (
          item.student.name.toLowerCase().includes(q) ||
          item.student.className.toLowerCase().includes(q) ||
          (item.student.studyYear && item.student.studyYear.toLowerCase().includes(q)) ||
          (item.student.studentIdNumber && item.student.studentIdNumber.toLowerCase().includes(q))
        ) {
          return true;
        }

        // 2. Check offence type names attached to this student
        if (item.offenceTypeNames.some((n) => n.toLowerCase().includes(q))) {
          return true;
        }

        // 3. Check penalty record notes, sessions, prefect names, and penalty type descriptions
        const hasMatchingRecord = item.records.some((rec) => {
          if (rec.notes && rec.notes.toLowerCase().includes(q)) return true;
          if (rec.prefectName && rec.prefectName.toLowerCase().includes(q)) return true;
          if (rec.session && rec.session.toLowerCase().includes(q)) return true;

          return rec.items.some((it) => {
            if (it.typeName && it.typeName.toLowerCase().includes(q)) return true;
            const pt = penaltyTypes.find(
              (p) =>
                p.id === it.typeId ||
                p.nameBm.toLowerCase() === it.typeName.toLowerCase() ||
                (p.nameEn && p.nameEn.toLowerCase() === it.typeName.toLowerCase())
            );
            if (pt) {
              if (pt.nameEn && pt.nameEn.toLowerCase().includes(q)) return true;
              if (pt.descriptionBm && pt.descriptionBm.toLowerCase().includes(q)) return true;
              if (pt.descriptionEn && pt.descriptionEn.toLowerCase().includes(q)) return true;
            }
            return false;
          });
        });
        if (hasMatchingRecord) return true;

        // 4. Check disciplinary action notes, officers, or action types
        const hasMatchingAction = disciplinaryActions.some(
          (act) =>
            act.studentId === item.student.id &&
            ((act.notes && act.notes.toLowerCase().includes(q)) ||
              (act.officerName && act.officerName.toLowerCase().includes(q)) ||
              (act.actionTypeBm && act.actionTypeBm.toLowerCase().includes(q)) ||
              (act.actionTypeEn && act.actionTypeEn.toLowerCase().includes(q)))
        );
        if (hasMatchingAction) return true;

        return false;
      });
    }

    // --- SORTING LOGIC: User can sort by Study Year, Class, Jenis Kesalahan, Jumlah Kesalahan, or Nama ---
    list.sort((a, b) => {
      let primaryComp = 0;

      if (sortBy === 'year') {
        const wA = getStudyYearWeight(a.student.studyYear);
        const wB = getStudyYearWeight(b.student.studyYear);
        primaryComp = wA - wB;
        if (primaryComp === 0) {
          primaryComp = a.student.className.localeCompare(b.student.className, undefined, { numeric: true });
        }
      } else if (sortBy === 'class') {
        primaryComp = a.student.className.localeCompare(b.student.className, undefined, { numeric: true });
        if (primaryComp === 0) {
          primaryComp = b.periodOffenceCount - a.periodOffenceCount;
        }
      } else if (sortBy === 'offenceType') {
        primaryComp = a.primaryOffenceName.localeCompare(b.primaryOffenceName);
        if (primaryComp === 0) {
          primaryComp = b.primaryOffenceCount - a.primaryOffenceCount;
        }
        if (primaryComp === 0) {
          primaryComp = a.student.className.localeCompare(b.student.className, undefined, { numeric: true });
        }
      } else if (sortBy === 'offences') {
        // By default offences sort is descending (most offences first)
        primaryComp = b.periodOffenceCount - a.periodOffenceCount;
        if (primaryComp === 0) {
          primaryComp = b.monthlyLogCount - a.monthlyLogCount;
        }
      } else if (sortBy === 'name') {
        primaryComp = a.student.name.localeCompare(b.student.name);
      }

      // Apply Direction
      if (sortDirection === 'desc') {
        if (sortBy !== 'offences') {
          primaryComp = -primaryComp;
        }
      } else {
        // asc
        if (sortBy === 'offences') {
          primaryComp = -primaryComp;
        }
      }

      // Tie-breakers
      if (primaryComp !== 0) return primaryComp;
      if (b.periodOffenceCount !== a.periodOffenceCount) {
        return b.periodOffenceCount - a.periodOffenceCount;
      }
      return a.student.name.localeCompare(b.student.name);
    });

    return list;
  }, [
    students,
    periodRecords,
    monthlyLogsByStudent,
    disciplinaryActions,
    penaltyTypes,
    activeMonthlyContext,
    selectedYearFilter,
    selectedClassFilter,
    selectedOffenceTypeFilter,
    searchTerm,
    sortBy,
    sortDirection,
    language,
    filterActionRequiredOnly,
    sameDayFilter,
  ]);

  // --- Filtered & Sorted Individual Offence Records for "All Records" view mode ---
  const sortedPeriodRecords = useMemo(() => {
    let list = [...periodRecords];

    // If Perlu Tindakan filter is active: only show records belonging to students with >= 3 offences
    if (filterActionRequiredOnly) {
      list = list.filter((r) => {
        const monthData = monthlyLogsByStudent.get(r.studentId);
        const mLogs = monthData ? monthData.logCount : 0;
        const mOffences = monthData ? monthData.offenceTotal : 0;
        const pRecords = periodRecords.filter((rec) => rec.studentId === r.studentId);
        const pOffences = countStudentOffences(pRecords);
        const pLogs = pRecords.length;
        return mLogs >= 3 || mOffences >= 3 || pOffences >= 3 || pLogs >= 3;
      });
    }

    // Apply Study Year filter
    if (selectedYearFilter !== 'ALL') {
      list = list.filter((r) => r.studentYear === selectedYearFilter);
    }

    // Apply Class filter
    if (selectedClassFilter !== 'ALL') {
      list = list.filter((r) => r.studentClass?.trim().toUpperCase() === selectedClassFilter);
    }

    // Apply Offence Type filter
    if (selectedOffenceTypeFilter !== 'ALL') {
      list = list.filter((r) => r.items.some((it) => it.typeName === selectedOffenceTypeFilter));
    }

    // Apply Same-Day filter for individual records
    if (sameDayFilter !== 'ALL') {
      list = list.filter((rec) => {
        const studentRecsOnDate = periodRecords.filter(
          (r) => r.studentId === rec.studentId && r.date === rec.date
        );
        const isMultiple = studentRecsOnDate.length > 1;

        const counts = new Map<string, number>();
        const occurrences = new Map<string, number>();
        studentRecsOnDate.forEach((r) => {
          const seen = new Set<string>();
          r.items.forEach((it) => {
            const tName = it.typeName || 'Kesalahan';
            counts.set(tName, (counts.get(tName) || 0) + (Number(it.count) || 1));
            if (!seen.has(tName)) {
              seen.add(tName);
              occurrences.set(tName, (occurrences.get(tName) || 0) + 1);
            }
          });
        });

        const isSamePenalty = Array.from(counts.entries()).some(
          ([name, count]) => count > 1 || (occurrences.get(name) || 0) > 1
        );

        if (sameDayFilter === 'ANY_SAME_DAY') return isMultiple || isSamePenalty;
        if (sameDayFilter === 'MULTIPLE_RECORDS') return isMultiple;
        if (sameDayFilter === 'SAME_PENALTY') return isSamePenalty;
        return true;
      });
    }

    // Apply Search query (searches student, class, year, prefect, session, notes, and penalty type descriptions)
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.studentName.toLowerCase().includes(q) ||
          (r.studentClass && r.studentClass.toLowerCase().includes(q)) ||
          (r.studentYear && r.studentYear.toLowerCase().includes(q)) ||
          (r.prefectName && r.prefectName.toLowerCase().includes(q)) ||
          (r.session && r.session.toLowerCase().includes(q)) ||
          (r.notes && r.notes.toLowerCase().includes(q)) ||
          r.items.some((it) => {
            if (it.typeName && it.typeName.toLowerCase().includes(q)) return true;
            const pt = penaltyTypes.find(
              (p) =>
                p.id === it.typeId ||
                p.nameBm.toLowerCase() === it.typeName.toLowerCase() ||
                (p.nameEn && p.nameEn.toLowerCase() === it.typeName.toLowerCase())
            );
            if (pt) {
              if (pt.nameEn && pt.nameEn.toLowerCase().includes(q)) return true;
              if (pt.descriptionBm && pt.descriptionBm.toLowerCase().includes(q)) return true;
              if (pt.descriptionEn && pt.descriptionEn.toLowerCase().includes(q)) return true;
            }
            return false;
          })
      );
    }

    // Sort Individual Records
    list.sort((a, b) => {
      let comp = 0;
      if (sortBy === 'year') {
        comp = getStudyYearWeight(a.studentYear) - getStudyYearWeight(b.studentYear);
        if (comp === 0) {
          comp = (a.studentClass || '').localeCompare(b.studentClass || '', undefined, { numeric: true });
        }
      } else if (sortBy === 'class') {
        comp = (a.studentClass || '').localeCompare(b.studentClass || '', undefined, { numeric: true });
      } else if (sortBy === 'offenceType') {
        const typeA = a.items[0]?.typeName || '';
        const typeB = b.items[0]?.typeName || '';
        comp = typeA.localeCompare(typeB);
      } else if (sortBy === 'offences') {
        comp = getRecordTotalCount(b) - getRecordTotalCount(a);
      } else if (sortBy === 'name') {
        comp = a.studentName.localeCompare(b.studentName);
      }

      if (sortDirection === 'desc' && sortBy !== 'offences') comp = -comp;
      if (sortDirection === 'asc' && sortBy === 'offences') comp = -comp;

      if (comp !== 0) return comp;
      return b.date.localeCompare(a.date);
    });

    return list;
  }, [
    periodRecords,
    penaltyTypes,
    monthlyLogsByStudent,
    filterActionRequiredOnly,
    selectedYearFilter,
    selectedClassFilter,
    selectedOffenceTypeFilter,
    searchTerm,
    sortBy,
    sortDirection,
    sameDayFilter,
  ]);

  // Stats summary for the top bar
  const summaryMetrics = useMemo(() => {
    const totalOffencesInPeriod = countAllPeriodOffences(periodRecords);
    const studentsWithOffences = Array.from(new Set(periodRecords.map((r) => r.studentId))).length;
    // Count of students requiring action (>= 3 offences or logs in active month or period)
    const studentsRequiringAction = students.filter((s) => {
      const monthData = monthlyLogsByStudent.get(s.id);
      const mLogs = monthData ? monthData.logCount : 0;
      const mOffences = monthData ? monthData.offenceTotal : 0;
      const pRecords = periodRecords.filter((rec) => rec.studentId === s.id);
      const pOffences = countStudentOffences(pRecords);
      const pLogs = pRecords.length;
      return mLogs >= 3 || mOffences >= 3 || pOffences >= 3 || pLogs >= 3;
    }).length;

    // Count of students having same-day multiple records or same penalty in this period
    const studentsWithSameDayIncidents = students.filter((s) => {
      const sRecords = periodRecords.filter((rec) => rec.studentId === s.id);
      if (sRecords.length === 0) return false;
      const dateMap = new Map<string, PenaltyRecord[]>();
      sRecords.forEach((r) => {
        if (!r.date) return;
        const l = dateMap.get(r.date) || [];
        l.push(r);
        dateMap.set(r.date, l);
      });
      for (const [, recs] of dateMap.entries()) {
        if (recs.length > 1) return true;
        const typeCounts = new Map<string, number>();
        const typeOccurrences = new Map<string, number>();
        for (const r of recs) {
          const seen = new Set<string>();
          for (const it of r.items) {
            const tName = it.typeName || 'Kesalahan';
            const c = (typeCounts.get(tName) || 0) + (Number(it.count) || 1);
            typeCounts.set(tName, c);
            if (!seen.has(tName)) {
              seen.add(tName);
              typeOccurrences.set(tName, (typeOccurrences.get(tName) || 0) + 1);
            }
          }
        }
        for (const [name, count] of typeCounts.entries()) {
          if (count > 1 || (typeOccurrences.get(name) || 0) > 1) return true;
        }
      }
      return false;
    }).length;

    return {
      totalOffencesInPeriod,
      totalRecordsInPeriod: periodRecords.length,
      studentsWithOffences,
      studentsRequiringAction,
      studentsOnWarning: studentsRequiringAction,
      studentsWithSameDayIncidents,
    };
  }, [periodRecords, students, monthlyLogsByStudent]);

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

  // Breakdown of offence types for the inspected student in this period (same-day duplicate penalties count as one)
  const inspectedTypeBreakdown = useMemo(() => {
    const map = new Map<string, { typeName: string; count: number; milestones: { label: string; dateStr: string }[] }>();
    const dateMap = new Map<string, PenaltyRecord[]>();
    inspectedStudentRecords.forEach((r) => {
      if (!r.date) return;
      const l = dateMap.get(r.date) || [];
      l.push(r);
      dateMap.set(r.date, l);
    });

    dateMap.forEach((dayRecs) => {
      const seenPenaltyOnDay = new Set<string>();
      dayRecs.forEach((r) => {
        if (Array.isArray(r.items) && r.items.length > 0) {
          r.items.forEach((it) => {
            const key = it.typeId ? `id:${it.typeId}` : `name:${(it.typeName || '').trim().toLowerCase()}`;
            if (!seenPenaltyOnDay.has(key)) {
              seenPenaltyOnDay.add(key);
              const prev = map.get(key) || { typeName: it.typeName, count: 0, milestones: [] };
              prev.count += 1;
              map.set(key, prev);
            }
          });
        } else if (r.notes || Number(r.totalCount) > 0) {
          const key = `notes:${(r.notes || 'general').trim().toLowerCase()}`;
          if (!seenPenaltyOnDay.has(key)) {
            seenPenaltyOnDay.add(key);
            const prev = map.get(key) || { typeName: r.notes || 'Kesalahan Disiplin', count: 0, milestones: [] };
            prev.count += 1;
            map.set(key, prev);
          }
        }
      });
    });

    // Attach monthly milestone dates (3rd / 6th) for offences reaching >= 3 in a month
    const milestoneSource =
      activeInspectedStudent && filterMode !== 'year' && filterMode !== 'all'
        ? (monthlyLogsByStudent.get(activeInspectedStudent.id)?.records || inspectedStudentRecords)
        : inspectedStudentRecords;
    const milestoneBlocks = computeMonthlyOffenceMilestones(milestoneSource);
    const milestoneLookup = new Map<string, { label: string; dateStr: string }[]>();
    milestoneBlocks.forEach((b) => {
      milestoneLookup.set(b.offenceName.trim().toLowerCase(), b.milestones);
    });

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        milestones: milestoneLookup.get((entry.typeName || '').trim().toLowerCase()) || [],
      }))
      .sort((a, b) => b.count - a.count);
  }, [inspectedStudentRecords, activeInspectedStudent, filterMode, monthlyLogsByStudent]);

  // Active student's monthly warning status (more than or equal to 3)
  const inspectedStudentMonthlyStats = useMemo(() => {
    if (!activeInspectedStudent) return { monthlyLogs: 0, monthlyOffences: 0, isActionRequired: false, isWarning: false };
    const data = monthlyLogsByStudent.get(activeInspectedStudent.id);
    const monthlyLogs = data ? data.logCount : 0;
    const monthlyOffences = data ? data.offenceTotal : 0;
    const periodOffences = countStudentOffences(inspectedStudentRecords);
    const isAction = monthlyLogs >= 3 || monthlyOffences >= 3 || periodOffences >= 3;
    return {
      monthlyLogs,
      monthlyOffences,
      isActionRequired: isAction,
      isWarning: isAction,
    };
  }, [activeInspectedStudent, monthlyLogsByStudent, inspectedStudentRecords]);

  // Disciplinary actions logged for inspected student
  const inspectedStudentActions = useMemo(() => {
    if (!activeInspectedStudent) return [];
    return disciplinaryActions.filter((a) => a.studentId === activeInspectedStudent.id);
  }, [activeInspectedStudent, disciplinaryActions]);

  // Same-day incidents for the active inspected student in this period
  const inspectedStudentSameDayIncidents = useMemo(() => {
    if (!activeInspectedStudent) return [];
    const item = rankedStudentStats.find((i) => i.student.id === activeInspectedStudent.id);
    return item?.sameDayIncidents || [];
  }, [activeInspectedStudent, rankedStudentStats]);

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

        <div className="flex items-center gap-2 flex-wrap">
          {/* Main PDF Export Button for Filtered Search Results */}
          <button
            id="btn-export-search-results-top"
            type="button"
            onClick={() => setIsExportReportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
            title={language === 'bm' ? 'Eksport keputusan tapisan semasa sebagai dokumen PDF rasmi' : 'Export current filtered search results as formatted PDF document'}
          >
            <Download className="w-4 h-4" />
            <span>{t.btnExportFilteredPdf || (language === 'bm' ? 'Eksport Carian (PDF)' : 'Export Filtered (PDF)')}</span>
          </button>

          {activeInspectedStudent && inspectedStudentRecords.length > 0 && (
            <>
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
            </>
          )}
        </div>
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

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  id="btn-export-search-results-date-tab"
                  type="button"
                  onClick={() => setIsExportReportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-98 transition-all shadow-xs cursor-pointer"
                  title={language === 'bm' ? 'Eksport hasil tapisan tarikh ini sebagai PDF' : 'Export current date filtered results as PDF'}
                >
                  <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{t.btnExportFilteredPdf || (language === 'bm' ? 'Eksport Carian (PDF)' : 'Export Filtered (PDF)')}</span>
                </button>

                {/* Monthly Report PDF Button Beside Date Controls */}
                <button
                  id="btn-generate-monthly-report-date-tab"
                  type="button"
                  onClick={() => {
                    const parts = selectedDate.split('-');
                    if (parts.length >= 2) {
                      setSelectedMonthIndex(parseInt(parts[1], 10) - 1);
                      setSelectedMonthYear(parseInt(parts[0], 10));
                    }
                    setIsMonthlyReportModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>{t.btnGenerateMonthlyReport}</span>
                </button>
              </div>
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

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    id="btn-export-search-results-week-tab"
                    type="button"
                    onClick={() => setIsExportReportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-98 transition-all shadow-xs cursor-pointer"
                    title={language === 'bm' ? 'Eksport hasil tapisan minggu ini sebagai PDF' : 'Export current week filtered results as PDF'}
                  >
                    <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>{t.btnExportFilteredPdf || (language === 'bm' ? 'Eksport Carian (PDF)' : 'Export Filtered (PDF)')}</span>
                  </button>

                  <button
                    id="btn-generate-monthly-report-week-tab"
                    type="button"
                    onClick={() => {
                      const parts = selectedWeekDate.split('-');
                      if (parts.length >= 2) {
                        setSelectedMonthIndex(parseInt(parts[1], 10) - 1);
                        setSelectedMonthYear(parseInt(parts[0], 10));
                      }
                      setIsMonthlyReportModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{t.btnGenerateMonthlyReport}</span>
                  </button>
                </div>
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

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  id="btn-export-search-results-month-tab"
                  type="button"
                  onClick={() => setIsExportReportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-98 transition-all shadow-xs cursor-pointer"
                  title={language === 'bm' ? 'Eksport hasil tapisan bulan ini sebagai PDF' : 'Export current month filtered results as PDF'}
                >
                  <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{t.btnExportFilteredPdf || (language === 'bm' ? 'Eksport Carian (PDF)' : 'Export Filtered (PDF)')}</span>
                </button>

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

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  id="btn-export-search-results-year-tab"
                  type="button"
                  onClick={() => setIsExportReportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-98 transition-all shadow-xs cursor-pointer"
                  title={language === 'bm' ? 'Eksport hasil tapisan tahun ini sebagai PDF' : 'Export current year filtered results as PDF'}
                >
                  <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{t.btnExportFilteredPdf || (language === 'bm' ? 'Eksport Carian (PDF)' : 'Export Filtered (PDF)')}</span>
                </button>

                <button
                  id="btn-generate-monthly-report-year-tab"
                  type="button"
                  onClick={() => {
                    setSelectedMonthYear(selectedYear);
                    setIsMonthlyReportModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>{t.btnGenerateMonthlyReport}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Info Banner on Monthly Reset Rule */}
        <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-bold">
              {language === 'bm'
                ? 'Peraturan Amaran & Tindakan: '
                : 'Warning & Disciplinary Action Rule: '}
            </span>
            {language === 'bm'
              ? 'Murid yang mempunyai 3 atau lebih kesalahan (≥ 3) ditandakan memerlukan tindakan susulan segera. Klik pada kad "Perlu Tindakan (≥3)" di bawah untuk memaparkan senarai murid tersebut.'
              : 'Students who have 3 or more offences (≥ 3) are flagged as requiring immediate action. Click the "Action Required (≥3)" card below to filter the list.'}
          </div>
        </div>
      </div>

      {/* 3. Summary Metric Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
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

        <button
          type="button"
          id="btn-card-all-students"
          onClick={() => {
            setFilterActionRequiredOnly(false);
            setSameDayFilter('ALL');
            setViewMode('students');
          }}
          className={`p-4 rounded-2xl text-left transition-all cursor-pointer border ${
            !filterActionRequiredOnly && sameDayFilter === 'ALL'
              ? 'bg-white dark:bg-slate-900 border-blue-300 dark:border-blue-700 shadow-xs'
              : 'bg-white/80 dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 hover:border-slate-300 opacity-90'
          }`}
          title={language === 'bm' ? 'Papar Semua Murid Terlibat' : 'Show All Involved Students'}
        >
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center justify-between">
            <span>{language === 'bm' ? 'Murid Terlibat' : 'Students Involved'}</span>
            {!filterActionRequiredOnly && sameDayFilter === 'ALL' && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                {language === 'bm' ? 'Semua' : 'All'}
              </span>
            )}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
            {summaryMetrics.studentsWithOffences}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {language === 'bm' ? 'murid melakukan kesalahan' : 'students with infractions'}
          </div>
        </button>

        <button
          type="button"
          id="btn-card-warning"
          onClick={() => {
            setFilterActionRequiredOnly((prev) => !prev);
            setViewMode('students');
          }}
          className={`p-4 rounded-2xl text-left transition-all cursor-pointer border ${
            filterActionRequiredOnly
              ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 dark:border-amber-700 ring-2 ring-amber-400/40 shadow-xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300 shadow-xs'
          }`}
          title={language === 'bm' ? 'Klik untuk tapis murid dengan amaran (≥3)' : 'Click to filter warning students (≥3)'}
        >
          <div className="text-xs text-amber-700 dark:text-amber-400 font-medium flex items-center justify-between">
            <div className="flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Amaran Disiplin (≥3)' : 'Discipline Warning (≥3)'}</span>
            </div>
            {filterActionRequiredOnly && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-bold">
                ✓
              </span>
            )}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {summaryMetrics.studentsOnWarning}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
            {language === 'bm' ? 'mencapai had 3 kesalahan' : 'reached 3 offences limit'}
          </div>
        </button>

        <button
          type="button"
          id="btn-card-action-required"
          onClick={() => {
            setFilterActionRequiredOnly((prev) => !prev);
            setViewMode('students');
          }}
          className={`p-4 rounded-2xl text-left transition-all cursor-pointer relative overflow-hidden group border ${
            filterActionRequiredOnly
              ? 'bg-rose-100 dark:bg-rose-950/90 border-rose-500 shadow-md ring-2 ring-rose-400/50'
              : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 hover:bg-rose-100/70 dark:hover:bg-rose-950/60 hover:border-rose-300 shadow-xs'
          }`}
          title={
            filterActionRequiredOnly
              ? (language === 'bm' ? 'Klik untuk batal tapisan dan papar semua semula' : 'Click to reset filter and show all')
              : (language === 'bm' ? 'Klik untuk papar senarai murid perlu tindakan (≥3 kesalahan)' : 'Click to show students requiring action (≥3 offences)')
          }
        >
          <div className="text-xs text-rose-800 dark:text-rose-300 font-bold flex items-center justify-between">
            <div className="flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>{language === 'bm' ? 'Perlu Tindakan (≥3)' : 'Action Required (≥3)'}</span>
            </div>
            {filterActionRequiredOnly ? (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-600 text-white font-extrabold animate-pulse">
                {language === 'bm' ? '✓ Ditapis' : '✓ Active'}
              </span>
            ) : (
              <span className="text-[10px] text-rose-500 font-semibold group-hover:underline">
                {language === 'bm' ? 'Papar Senarai' : 'Show List'} →
              </span>
            )}
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1 flex items-baseline gap-2">
            <span>{summaryMetrics.studentsRequiringAction}</span>
            <span className="text-xs font-semibold text-rose-600/80">
              {language === 'bm' ? 'murid' : 'students'}
            </span>
          </div>
          <div className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5 flex items-center justify-between">
            <span>{language === 'bm' ? '≥ 3 kesalahan direkodkan' : '≥ 3 offences logged'}</span>
            {filterActionRequiredOnly && (
              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 underline">
                {language === 'bm' ? 'Batal' : 'Reset'}
              </span>
            )}
          </div>
        </button>

        {/* 5th Card: Same Day Duplicates / Repeated Offences Filter */}
        <button
          type="button"
          id="btn-card-same-day"
          onClick={() => {
            setSameDayFilter((prev) => (prev === 'ALL' ? 'ANY_SAME_DAY' : 'ALL'));
            setViewMode('students');
          }}
          className={`p-4 rounded-2xl text-left transition-all cursor-pointer relative overflow-hidden group border ${
            sameDayFilter !== 'ALL'
              ? 'bg-purple-100 dark:bg-purple-950/90 border-purple-500 shadow-md ring-2 ring-purple-400/50'
              : 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900/60 hover:bg-purple-100/70 dark:hover:bg-purple-950/60 hover:border-purple-300 shadow-xs'
          }`}
          title={
            sameDayFilter !== 'ALL'
              ? (language === 'bm' ? 'Klik untuk batal tapisan rekod hari sama' : 'Click to reset same-day records filter')
              : (language === 'bm' ? 'Klik untuk tapis murid dengan >1 rekod atau kesalahan sama pada hari yang sama' : 'Click to filter students with >1 record or same penalty on the same day')
          }
        >
          <div className="text-xs text-purple-800 dark:text-purple-300 font-bold flex items-center justify-between">
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{language === 'bm' ? 'Hari Sama (>1 / Sama)' : 'Same Day (>1 / Same)'}</span>
            </div>
            {sameDayFilter !== 'ALL' ? (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-purple-600 text-white font-extrabold animate-pulse">
                {language === 'bm' ? '✓ Ditapis' : '✓ Active'}
              </span>
            ) : (
              <span className="text-[10px] text-purple-500 font-semibold group-hover:underline">
                {language === 'bm' ? 'Tapis' : 'Filter'} →
              </span>
            )}
          </div>
          <div className="text-2xl sm:text-3xl font-black text-purple-600 dark:text-purple-400 mt-1 flex items-baseline gap-2">
            <span>{summaryMetrics.studentsWithSameDayIncidents}</span>
            <span className="text-xs font-semibold text-purple-600/80">
              {language === 'bm' ? 'murid' : 'students'}
            </span>
          </div>
          <div className="text-[11px] text-purple-700 dark:text-purple-300 mt-0.5 flex items-center justify-between">
            <span>{language === 'bm' ? '>1 rekod / kesalahan sama' : '>1 record / same offence'}</span>
            {sameDayFilter !== 'ALL' && (
              <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 underline">
                {language === 'bm' ? 'Batal' : 'Reset'}
              </span>
            )}
          </div>
        </button>
      </div>

      {/* 4. Search, Class Filter & Ranked Students Table */}
      <div className="space-y-4">
        {/* Main Controls Card: View Mode Switcher, Sorting Pills & Comprehensive Filters */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
          {/* Row 1: Header & View Mode Switcher */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <span>
                  {language === 'bm'
                    ? 'Senarai & Semakan Rekod Disiplin'
                    : 'Disciplinary Records & Review'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {filterActionRequiredOnly
                  ? (language === 'bm'
                      ? `Menapis: Menunjukkan ${rankedStudentStats.length} murid yang mempunyai 3 atau lebih kesalahan (≥3) dalam ${activePeriodTitle}.`
                      : `Filtered: Showing ${rankedStudentStats.length} students with 3 or more offences (≥3) in ${activePeriodTitle}.`)
                  : (language === 'bm'
                      ? `Menunjukkan ${rankedStudentStats.length} murid (${sortedPeriodRecords.length} rekod log) dalam ${activePeriodTitle}.`
                      : `Showing ${rankedStudentStats.length} students (${sortedPeriodRecords.length} log entries) in ${activePeriodTitle}.`)}
              </p>
            </div>

              {/* View Mode Switcher and Export PDF button */}
              <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
                <button
                  id="btn-export-search-results-table-card"
                  type="button"
                  onClick={() => setIsExportReportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors shadow-2xs cursor-pointer"
                  title={language === 'bm' ? 'Eksport senarai hasil tapisan semasa sebagai fail PDF rasmi' : 'Export current filtered search list as formatted PDF'}
                >
                  <Download className="w-3.5 h-3.5 text-blue-500" />
                  <span>{language === 'bm' ? 'Eksport PDF' : 'Export PDF'}</span>
                </button>

                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode('students')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      viewMode === 'students'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{language === 'bm' ? 'Ringkasan Murid' : 'Student Summary'}</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-mono">
                      {rankedStudentStats.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('records')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      viewMode === 'records'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                    <span>{language === 'bm' ? 'Semua Rekod Log' : 'All Logged Records'}</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono">
                      {sortedPeriodRecords.length}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Row 2: Sort By Controls (Study Year, Class, Jenis Kesalahan, etc.) */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-blue-500" />
                  <span>{t.sortByLabel || 'Susun Mengikut'}:</span>
                </span>

                {/* Sort Option 1: Study Year (Tingkatan / Tahun) */}
                <button
                  type="button"
                  onClick={() => {
                    if (sortBy === 'year') {
                      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortBy('year');
                      setSortDirection('asc');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'year'
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{t.sortByYear || 'Tingkatan / Tahun'}</span>
                  {sortBy === 'year' && (
                    <span>{sortDirection === 'asc' ? '▲' : '▼'}</span>
                  )}
                </button>

                {/* Sort Option 2: Class (Kelas) */}
                <button
                  type="button"
                  onClick={() => {
                    if (sortBy === 'class') {
                      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortBy('class');
                      setSortDirection('asc');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'class'
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <School className="w-3.5 h-3.5" />
                  <span>{t.sortByClass || 'Kelas'}</span>
                  {sortBy === 'class' && (
                    <span>{sortDirection === 'asc' ? '▲' : '▼'}</span>
                  )}
                </button>

                {/* Sort Option 3: Jenis Kesalahan (Offence Type) */}
                <button
                  type="button"
                  onClick={() => {
                    if (sortBy === 'offenceType') {
                      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortBy('offenceType');
                      setSortDirection('asc');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'offenceType'
                      ? 'bg-rose-600 text-white shadow-sm shadow-rose-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{t.sortByOffenceType || 'Jenis Kesalahan'}</span>
                  {sortBy === 'offenceType' && (
                    <span>{sortDirection === 'asc' ? '▲' : '▼'}</span>
                  )}
                </button>

                {/* Sort Option 4: Jumlah Kesalahan (Offences Count) */}
                <button
                  type="button"
                  onClick={() => {
                    if (sortBy === 'offences') {
                      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortBy('offences');
                      setSortDirection('desc');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'offences'
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>{t.sortByOffences || 'Jumlah Kesalahan'}</span>
                  {sortBy === 'offences' && (
                    <span>{sortDirection === 'desc' ? '▼' : '▲'}</span>
                  )}
                </button>

                {/* Sort Option 5: Student Name (Nama) */}
                <button
                  type="button"
                  onClick={() => {
                    if (sortBy === 'name') {
                      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortBy('name');
                      setSortDirection('asc');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    sortBy === 'name'
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{t.sortByName || 'Nama Murid'}</span>
                  {sortBy === 'name' && (
                    <span>{sortDirection === 'asc' ? '▲' : '▼'}</span>
                  )}
                </button>
              </div>

              {/* Sort Direction Toggle Button */}
              <button
                type="button"
                onClick={() => setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors cursor-pointer self-start lg:self-auto"
              >
                {sortDirection === 'asc' ? (
                  <>
                    <ArrowUp className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{t.sortAsc || 'Menaik (A-Z / Rendah-Tinggi)'}</span>
                  </>
                ) : (
                  <>
                    <ArrowDown className="w-3.5 h-3.5 text-rose-500" />
                    <span>{t.sortDesc || 'Menurun (Z-A / Tinggi-Rendah)'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Row 3: Comprehensive Multi-Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              {/* Search text input */}
              <div className="sm:col-span-2 lg:col-span-3 relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="search-student-rank-input"
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t.searchReportPlaceholder || (language === 'bm' ? 'Cari nama murid, kelas, jenis kesalahan, catatan atau keterangan...' : 'Search student, class, offence type, notes or description...')}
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

              {/* Study Year Dropdown Filter */}
              <div className="lg:col-span-2">
                <select
                  id="filter-study-year-select"
                  value={selectedYearFilter}
                  onChange={(e) => setSelectedYearFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">
                    🎓 {t.filterAllYears || 'Semua Tingkatan'}
                  </option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Class Dropdown Filter */}
              <div className="lg:col-span-2">
                <select
                  id="filter-class-select"
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">
                    🏫 {t.filterAllClasses || 'Semua Kelas'}
                  </option>
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              {/* Offence Type Dropdown Filter */}
              <div className="lg:col-span-2">
                <select
                  id="filter-offence-type-select"
                  value={selectedOffenceTypeFilter}
                  onChange={(e) => setSelectedOffenceTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer truncate"
                >
                  <option value="ALL">
                    ⚠️ {t.filterAllTypes || 'Semua Kesalahan'}
                  </option>
                  {availableOffenceTypes.map((typeName) => (
                    <option key={typeName} value={typeName}>
                      {typeName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Same Day Filter Dropdown */}
              <div className="lg:col-span-3">
                <select
                  id="filter-same-day-select"
                  value={sameDayFilter}
                  onChange={(e) => setSameDayFilter(e.target.value as SameDayFilterMode)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer truncate ${
                    sameDayFilter !== 'ALL'
                      ? 'bg-purple-50 dark:bg-purple-950/70 border-purple-400 dark:border-purple-600 text-purple-900 dark:text-purple-100 font-bold ring-1 ring-purple-400/40'
                      : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-purple-500'
                  }`}
                  title={language === 'bm' ? 'Tapis rekod pada hari yang sama' : 'Filter same-day penalty records'}
                >
                  <option value="ALL">
                    📅 {language === 'bm' ? 'Semua Rekod Harian' : 'All Daily Records'}
                  </option>
                  <option value="ANY_SAME_DAY">
                    ⚡ {language === 'bm' ? '>1 Rekod / Kesalahan Sama Hari Sama' : '>1 Record / Same Penalty Same Day'}
                  </option>
                  <option value="MULTIPLE_RECORDS">
                    📑 {language === 'bm' ? '>1 Rekod Log Pada Hari Yang Sama' : '>1 Record Logged on Same Day'}
                  </option>
                  <option value="SAME_PENALTY">
                    🔁 {language === 'bm' ? 'Kesalahan Sama Pada Hari Yang Sama' : 'Same Penalty on Same Day'}
                  </option>
                </select>
              </div>
            </div>

            {/* Active Filters Reset Indicator if any filter is applied */}
            {(searchTerm || selectedYearFilter !== 'ALL' || selectedClassFilter !== 'ALL' || selectedOffenceTypeFilter !== 'ALL' || filterActionRequiredOnly || sameDayFilter !== 'ALL') && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 flex-wrap">
                  <Filter className="w-3.5 h-3.5 text-blue-500" />
                  <span>Penapis Aktif:</span>
                  {filterActionRequiredOnly && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200 font-bold border border-rose-300 dark:border-rose-800 shadow-2xs">
                      <ShieldAlert className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      <span>{language === 'bm' ? 'Perlu Tindakan (≥3 Kesalahan)' : 'Action Required (≥3 Offences)'}</span>
                      <button
                        type="button"
                        onClick={() => setFilterActionRequiredOnly(false)}
                        className="ml-1 text-rose-600 hover:text-rose-900 dark:hover:text-rose-100 font-black cursor-pointer"
                        title={language === 'bm' ? 'Batal tapisan ini' : 'Remove filter'}
                      >
                        ✕
                      </button>
                    </span>
                  )}
                  {sameDayFilter !== 'ALL' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 font-bold border border-purple-300 dark:border-purple-800 shadow-2xs">
                      <Clock className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>
                        {sameDayFilter === 'MULTIPLE_RECORDS'
                          ? (language === 'bm' ? 'Hari Sama: >1 Rekod Log' : 'Same Day: >1 Records Logged')
                          : sameDayFilter === 'SAME_PENALTY'
                          ? (language === 'bm' ? 'Hari Sama: Kesalahan Sama' : 'Same Day: Same Penalty')
                          : (language === 'bm' ? 'Hari Sama: >1 Rekod / Kesalahan Sama' : 'Same Day: >1 Record / Same Penalty')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSameDayFilter('ALL')}
                        className="ml-1 text-purple-600 hover:text-purple-900 dark:hover:text-purple-100 font-black cursor-pointer"
                        title={language === 'bm' ? 'Batal tapisan ini' : 'Remove filter'}
                      >
                        ✕
                      </button>
                    </span>
                  )}
                  {selectedYearFilter !== 'ALL' && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200 dark:border-blue-800">
                      {selectedYearFilter}
                    </span>
                  )}
                  {selectedClassFilter !== 'ALL' && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200 dark:border-blue-800">
                      Kelas: {selectedClassFilter}
                    </span>
                  )}
                  {selectedOffenceTypeFilter !== 'ALL' && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-semibold border border-rose-200 dark:border-rose-800">
                      {selectedOffenceTypeFilter}
                    </span>
                  )}
                  {searchTerm && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                      "{searchTerm}"
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedYearFilter('ALL');
                    setSelectedClassFilter('ALL');
                    setSelectedOffenceTypeFilter('ALL');
                    setFilterActionRequiredOnly(false);
                    setSameDayFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Set Semula Penapis (Reset)</span>
                </button>
              </div>
            )}
          </div>

          {/* VIEW MODE 1: Student Summary View (with Group Headers for Year, Class, and Offence Type) */}
          {viewMode === 'students' ? (
            rankedStudentStats.length === 0 ? (
              /* Reassuring Zero-Offence / No Match Screen for Student Summary */
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 shadow-xs text-center space-y-4 max-w-2xl mx-auto my-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                    {filterActionRequiredOnly
                      ? (language === 'bm'
                          ? 'Tiada Murid Memerlukan Tindakan (≥3 Kesalahan)'
                          : 'No Students Requiring Action (≥3 Offences)')
                      : (language === 'bm'
                          ? 'Tiada Kesalahan Direkodkan'
                          : 'No Discipline Offences Recorded')}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    {filterActionRequiredOnly
                      ? (language === 'bm'
                          ? `Tiada murid yang mencapai atau melebihi had 3 kesalahan bagi ${activePeriodTitle}. Semua rekod disiplin berada di bawah had tindakan.`
                          : `No students have reached or exceeded 3 offences for ${activePeriodTitle}. All disciplinary records are within safe limits.`)
                      : selectedClassFilter !== 'ALL' || selectedYearFilter !== 'ALL' || selectedOffenceTypeFilter !== 'ALL' || searchTerm.trim()
                      ? (language === 'bm'
                          ? `Tiada rekod kesalahan dijumpai bagi tapisan semasa ${selectedClassFilter !== 'ALL' ? `(Kelas ${selectedClassFilter})` : ''} ${selectedYearFilter !== 'ALL' ? `(Tingkatan ${selectedYearFilter})` : ''} ${selectedOffenceTypeFilter !== 'ALL' ? `(${selectedOffenceTypeFilter})` : ''} dalam ${activePeriodTitle}. Pelajar dalam kumpulan ini mempunyai rekod disiplin yang bersih.`
                          : `No infraction records found for the selected filter criteria in ${activePeriodTitle}. Students in this category have clean disciplinary records.`)
                      : (language === 'bm'
                          ? `Tiada sebarang salah laku atau penalti direkodkan bagi ${activePeriodTitle}. Semua pelajar mempunyai rekod disiplin yang bersih untuk tempoh ini.`
                          : `No misconduct or penalties were recorded for ${activePeriodTitle}. All students have completely clean discipline records for this period.`)}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>
                      {language === 'bm' ? 'Status: Bersih & Terkawal' : 'Status: Clean & Compliant'}
                    </span>
                  </div>
                  {(selectedClassFilter !== 'ALL' || selectedYearFilter !== 'ALL' || selectedOffenceTypeFilter !== 'ALL' || searchTerm.trim() || filterActionRequiredOnly) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setSelectedYearFilter('ALL');
                        setSelectedClassFilter('ALL');
                        setSelectedOffenceTypeFilter('ALL');
                        setFilterActionRequiredOnly(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{language === 'bm' ? 'Set Semula Semua Penapis' : 'Reset All Filters'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Ranked Students List with Grouping */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[640px] overflow-y-auto pr-1">
                      {rankedStudentStats.map((item, index) => {
                      const isSelected = activeInspectedStudent?.id === item.student.id;
                      const rank = index + 1;

                      // Check for group dividers when sorting by year, class, or offence type
                      let showGroupHeader = false;
                      let groupTitle = '';
                      let groupIcon = <Award className="w-3.5 h-3.5" />;

                      if (sortBy === 'year') {
                        const currentYear = item.student.studyYear || (language === 'bm' ? 'Lain-lain' : 'Other');
                        const prevYear = index > 0 ? (rankedStudentStats[index - 1].student.studyYear || (language === 'bm' ? 'Lain-lain' : 'Other')) : null;
                        if (index === 0 || currentYear !== prevYear) {
                          showGroupHeader = true;
                          groupTitle = currentYear;
                          groupIcon = <GraduationCap className="w-4 h-4 text-blue-500" />;
                        }
                      } else if (sortBy === 'class') {
                        const currentClass = item.student.className || 'Kelas';
                        const prevClass = index > 0 ? rankedStudentStats[index - 1].student.className : null;
                        if (index === 0 || currentClass !== prevClass) {
                          showGroupHeader = true;
                          groupTitle = `Kelas ${currentClass}`;
                          groupIcon = <School className="w-4 h-4 text-blue-500" />;
                        }
                      } else if (sortBy === 'offenceType') {
                        const currentType = item.primaryOffenceName || 'Kesalahan';
                        const prevType = index > 0 ? rankedStudentStats[index - 1].primaryOffenceName : null;
                        if (index === 0 || currentType !== prevType) {
                          showGroupHeader = true;
                          groupTitle = currentType;
                          groupIcon = <AlertTriangle className="w-4 h-4 text-rose-500" />;
                        }
                      }

                      return (
                        <React.Fragment key={item.student.id}>
                          {/* Visual Group Divider Header */}
                          {showGroupHeader && (
                            <div className="sticky top-0 z-10 py-2 px-3 my-1 rounded-xl bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-xs border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs">
                              <div className="flex items-center gap-2">
                                {groupIcon}
                                <span>{groupTitle}</span>
                              </div>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                                {language === 'bm' ? 'Kumpulan Susunan' : 'Sorted Group'}
                              </span>
                            </div>
                          )}

                          <div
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

                                  {/* Study Year Badge */}
                                  {item.student.studyYear && (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                      {item.student.studyYear}
                                    </span>
                                  )}

                                  {/* Class Badge */}
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    {item.student.className}
                                  </span>
                                </div>

                                {/* Primary Offence & Warning / Action Required Pill */}
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  {item.primaryOffenceName && item.primaryOffenceName !== 'Tiada' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                                      <AlertTriangle className="w-2.5 h-2.5 text-rose-500" />
                                      <span className="truncate max-w-[150px] sm:max-w-[200px]">{item.primaryOffenceName}</span>
                                      <strong className="font-bold font-mono">({item.primaryOffenceCount}x)</strong>
                                    </span>
                                  )}

                                  {item.actionRequired ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900 animate-pulse">
                                      <ShieldAlert className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                      {language === 'bm' ? 'Perlu Tindakan (≥3 Kesalahan)' : 'Action Needed (≥3 Offences)'}
                                    </span>
                                  ) : item.hasWarning ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                      <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                      {language === 'bm' ? 'Amaran (≥3 Kesalahan)' : 'Warning (≥3 Offences)'}
                                    </span>
                                  ) : null}

                                  {/* Same-day multiple records / repeated penalty badge */}
                                  {item.sameDayIncidents && item.sameDayIncidents.length > 0 && (
                                    <span
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                                      title={
                                        item.sameDayIncidents
                                          .map(
                                            (inc) =>
                                              `${inc.date}: ${inc.recordCount} rekod, ${inc.totalOffences} kesalahan`
                                          )
                                          .join(' | ')
                                      }
                                    >
                                      <Clock className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                                      <span>
                                        {item.hasSameDayMultipleRecords && item.hasSameDaySamePenalty
                                          ? (language === 'bm' ? '>1 Rekod & Kesalahan Sama Hari Sama' : '>1 Record & Same Penalty')
                                          : item.hasSameDayMultipleRecords
                                          ? (language === 'bm' ? '>1 Rekod Hari Sama' : '>1 Record Same Day')
                                          : (language === 'bm' ? 'Kesalahan Sama Hari Sama' : 'Same Penalty Same Day')}
                                      </span>
                                      <span className="font-mono text-[9px] px-1 py-0.2 rounded bg-purple-200 dark:bg-purple-900 text-purple-900 dark:text-purple-100 font-bold">
                                        {item.sameDayIncidents.map((inc) => inc.date.slice(5)).join(', ')}
                                      </span>
                                    </span>
                                  )}

                                  <span className="text-[11px] text-slate-400">
                                    {language === 'bm' ? 'Bulan Ini:' : 'This Month:'}{' '}
                                    <strong className="text-slate-600 dark:text-slate-300 font-semibold">
                                      {item.monthlyLogCount} {language === 'bm' ? 'rekod' : 'logs'} ({item.monthlyOffenceCount} {language === 'bm' ? 'kesalahan' : 'offences'})
                                    </strong>
                                  </span>
                                </div>

                                {/* 3rd & 6th occurrence milestone dates in Filtered Action-Required View */}
                                {filterActionRequiredOnly && item.monthlyMilestones.length > 0 && (
                                  <div className="mt-2 pt-2 border-t border-amber-200/70 dark:border-amber-900/50 space-y-1.5">
                                    {item.monthlyMilestones.map((mBlock, mIdx) => (
                                      <div key={mIdx} className="text-[11px] leading-snug">
                                        <div className="underline font-medium text-slate-900 dark:text-slate-100">
                                          {mBlock.offenceName}
                                        </div>
                                        {mBlock.milestones.map((ms, msIdx) => (
                                          <div key={msIdx} className="text-slate-700 dark:text-slate-300">
                                            {ms.label}: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{ms.dateStr}</span>
                                          </div>
                                        ))}
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Matched note / description indicator when searching */}
                                {searchTerm.trim() && (() => {
                                  const q = searchTerm.toLowerCase().trim();
                                  const matchedRec = item.records.find(
                                    (r) =>
                                      (r.notes && r.notes.toLowerCase().includes(q)) ||
                                      (r.prefectName && r.prefectName.toLowerCase().includes(q))
                                  );
                                  if (matchedRec && matchedRec.notes && matchedRec.notes.toLowerCase().includes(q)) {
                                    return (
                                      <div className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900 max-w-md truncate">
                                        <FileText className="w-2.5 h-2.5 shrink-0 text-blue-500" />
                                        <span className="font-medium text-blue-600 dark:text-blue-400">
                                          {language === 'bm' ? 'Catatan:' : 'Note:'}
                                        </span>
                                        <span className="italic truncate">"{matchedRec.notes}"</span>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}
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
                        </React.Fragment>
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
                          ? 'PERHATIAN: 3 Atau Lebih Kesalahan (Perlu Tindakan)'
                          : 'ALERT: 3 Or More Offences (Action Required)'}
                      </span>
                    </div>
                    <p className="text-rose-700 dark:text-rose-400 leading-relaxed text-[11px]">
                      {language === 'bm'
                        ? `Murid ini telah mencatat ${inspectedStudentMonthlyStats.monthlyLogs} sesi (${inspectedStudentMonthlyStats.monthlyOffences} kesalahan) pada bulan ini. Telah mencapai atau melebihi had 3 kesalahan, tindakan disiplin atau kaunseling perlu diambil.`
                        : `This student has accumulated ${inspectedStudentMonthlyStats.monthlyLogs} log entries (${inspectedStudentMonthlyStats.monthlyOffences} offences) this month. Reached or exceeded 3 offences, formal disciplinary action or counselling is required.`}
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

                {/* Same-Day Records / Repeated Incident Alert Box */}
                {inspectedStudentSameDayIncidents.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 text-xs space-y-2">
                    <div className="flex items-center justify-between font-bold text-purple-900 dark:text-purple-200">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span>
                          {language === 'bm'
                            ? 'Rekod Hari Yang Sama Dikesan'
                            : 'Same-Day Multiple/Repeated Records'}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-purple-200 dark:bg-purple-900 text-purple-900 dark:text-purple-100 text-[10px] font-mono font-bold">
                        {inspectedStudentSameDayIncidents.length} {language === 'bm' ? 'tarikh' : 'date(s)'}
                      </span>
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {inspectedStudentSameDayIncidents.map((inc, i) => (
                        <div
                          key={i}
                          className="p-2 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-purple-200/70 dark:border-purple-900/50 text-[11px]"
                        >
                          <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-200">
                            <span className="font-mono text-purple-900 dark:text-purple-300">{inc.date}</span>
                            <span className="text-purple-700 dark:text-purple-300 font-semibold">
                              {inc.recordCount} {language === 'bm' ? 'rekod log' : 'logged entries'} ({inc.totalOffences}x {language === 'bm' ? 'kesalahan' : 'offences'})
                            </span>
                          </div>
                          {inc.repeatedOffences.length > 0 && (
                            <div className="mt-1 text-[10px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1 flex-wrap">
                              <span className="font-bold">⚠️ {language === 'bm' ? 'Kesalahan Berulang:' : 'Repeated Offence:'}</span>
                              {inc.repeatedOffences.map((r, ri) => (
                                <span key={ri} className="px-1.5 py-0.2 rounded bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-900 font-semibold">
                                  {r.typeName} (x{r.count})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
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
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {item.typeName}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold font-mono">
                            {item.count}x
                          </span>
                        </div>
                        {item.milestones.length > 0 && (
                          <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 space-y-0.5 text-[11px]">
                            <div className="underline font-medium text-slate-900 dark:text-slate-100">
                              {item.typeName}
                            </div>
                            {item.milestones.map((ms, msi) => (
                              <div key={msi} className="text-slate-600 dark:text-slate-400">
                                {ms.label}: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{ms.dateStr}</span>
                              </div>
                            ))}
                          </div>
                        )}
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
        )
      ) : (
        /* VIEW MODE 2: All Logged Records Table */
        sortedPeriodRecords.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 shadow-xs text-center space-y-4 max-w-2xl mx-auto my-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                {language === 'bm' ? 'Tiada Rekod Log Kesalahan' : 'No Offence Log Records'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {language === 'bm'
                  ? `Tiada rekod log kesalahan dijumpai bagi tapisan semasa ${selectedClassFilter !== 'ALL' ? `(Kelas ${selectedClassFilter})` : ''} ${selectedYearFilter !== 'ALL' ? `(Tingkatan ${selectedYearFilter})` : ''} dalam ${activePeriodTitle}.`
                  : `No infraction log entries found for the current filter criteria in ${activePeriodTitle}.`}
              </p>
            </div>
            {(selectedClassFilter !== 'ALL' || selectedYearFilter !== 'ALL' || selectedOffenceTypeFilter !== 'ALL' || searchTerm.trim()) && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedYearFilter('ALL');
                    setSelectedClassFilter('ALL');
                    setSelectedOffenceTypeFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{language === 'bm' ? 'Set Semula Semua Penapis' : 'Reset All Filters'}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <LayoutList className="w-4 h-4 text-blue-500" />
                  <span>{language === 'bm' ? 'Semua Rekod Log Kesalahan' : 'All Logged Infraction Records'}</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'bm'
                    ? `Menunjukkan ${sortedPeriodRecords.length} rekod log mengikut susunan dan tapisan semasa.`
                    : `Showing ${sortedPeriodRecords.length} log records according to current sort and filter criteria.`}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">{language === 'bm' ? 'Tarikh' : 'Date'}</th>
                    <th className="py-3 px-4">{language === 'bm' ? 'Nama Pelajar' : 'Student Name'}</th>
                    <th className="py-3 px-4">{language === 'bm' ? 'Tingkatan' : 'Year'}</th>
                    <th className="py-3 px-4">{language === 'bm' ? 'Kelas' : 'Class'}</th>
                    <th className="py-3 px-4">{language === 'bm' ? 'Kesalahan' : 'Offences'}</th>
                    <th className="py-3 px-4">{language === 'bm' ? 'Catatan / Dicatat Oleh' : 'Notes / Logged By'}</th>
                    <th className="py-3 px-4 text-right">{language === 'bm' ? 'Tindakan' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedPeriodRecords.map((record, index) => {
                    const student = students.find((s) => s.id === record.studentId);

                    return (
                      <tr
                        key={record.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-slate-400 font-medium">
                          {index + 1}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono font-semibold text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>{record.date}</span>
                            {(() => {
                              const sameDayRecs = periodRecords.filter(
                                (r) => r.studentId === record.studentId && r.date === record.date
                              );
                              if (sameDayRecs.length > 1) {
                                return (
                                  <span
                                    className="px-1.5 py-0.2 rounded text-[10px] bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold"
                                    title={`${sameDayRecs.length} rekod log bagi murid ini pada tarikh ini`}
                                  >
                                    ⚡ {sameDayRecs.length} rekod/hari
                                  </span>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                          {record.studentName}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
                            {student?.studyYear || record.studentClass}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            {record.studentClass}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            {record.items.map((it, i) => (
                              <div
                                key={i}
                                className="inline-flex items-center gap-1 mr-1.5 mb-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-medium border border-rose-200 dark:border-rose-900"
                              >
                                <span>{it.typeName}</span>
                                <span className="font-mono font-bold">(x{it.count})</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-[11px]">
                          {record.notes && <p className="italic">"{record.notes}"</p>}
                          {record.prefectName && (
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {language === 'bm' ? 'Pengawas:' : 'Prefect:'} {record.prefectName}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {student && (
                              <button
                                type="button"
                                onClick={() => {
                                 setStudentForModal(student);
                                 setIsPrintModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title={language === 'bm' ? 'Cetak Slip' : 'Print Slip'}
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setRecordToDelete(record)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                              title={language === 'bm' ? 'Padam Rekod' : 'Delete Record'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>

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
        initialYear={filterMode === 'year' ? selectedYear : selectedMonthYear}
      />

      {/* Filtered Search Report PDF Modal */}
      <ExportSearchReportModal
        isOpen={isExportReportModalOpen}
        onClose={() => setIsExportReportModalOpen(false)}
        activePeriodTitle={activePeriodTitle}
        filterMode={filterMode}
        selectedDate={selectedDate}
        weekRange={weekRange}
        selectedMonthIndex={selectedMonthIndex}
        selectedMonthYear={selectedMonthYear}
        selectedYear={selectedYear}
        appliedFilters={{
          yearFilter: selectedYearFilter,
          classFilter: selectedClassFilter,
          offenceTypeFilter: selectedOffenceTypeFilter,
          searchTerm: searchTerm,
          filterActionRequiredOnly: filterActionRequiredOnly,
          sameDayFilter: sameDayFilter,
          sortBy: sortBy,
          sortDirection: sortDirection,
          currentViewMode: viewMode,
        }}
        rankedStudentStats={rankedStudentStats}
        sortedPeriodRecords={sortedPeriodRecords}
        summaryMetrics={summaryMetrics}
        penaltyTypes={penaltyTypes}
        language={language}
      />
    </div>
  );
};
