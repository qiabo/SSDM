import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { PenaltyItemEntry, PenaltyRecord, Student } from '../../types';
import { ConfirmDeleteRecordModal } from '../ConfirmDeleteRecordModal';
import { EditPenaltyRecordModal } from '../EditPenaltyRecordModal';
import {
  PenSquare,
  Search,
  Calendar,
  CalendarDays,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  User,
  History,
  AlertCircle,
  FileText,
  RotateCcw,
  Sparkles,
  Filter,
  Pencil,
  Users,
  CheckSquare,
  Square,
  Lock,
  X,
  SlidersHorizontal,
} from 'lucide-react';

export type RecentLogsSortMode = 'date' | 'week' | 'month' | 'year';

// Helper to accurately get the total offence count from a record (calculating from items or fallback)
const getRecordTotalCount = (rec: PenaltyRecord): number => {
  if (Array.isArray(rec.items) && rec.items.length > 0) {
    return rec.items.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
  }
  return Number(rec.totalCount) || 0;
};

export const RecordPenaltyPage: React.FC = () => {
  const {
    t,
    language,
    students,
    penaltyTypes,
    penaltyRecords,
    addPenaltyRecord,
    bulkAddPenaltyRecords,
    updatePenaltyRecord,
    deletePenaltyRecord,
    removeOffenceFromRecord,
    getStudentCurrentMonthCount,
  } = useApp();

  // Mode Toggle: Bulk import mode (Guna Tarikh, Sesi & Pengawas Sama untuk Semua)
  const [isBulkMode, setIsBulkMode] = useState<boolean>(false);

  // Form states - Single mode
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Form states - Bulk mode
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [bulkStudentSearchTerm, setBulkStudentSearchTerm] = useState('');
  const [bulkSelectedClassFilter, setBulkSelectedClassFilter] = useState('ALL');

  // Toggle for same penalty types across all selected students in bulk mode
  const [useSameOffencesForAll, setUseSameOffencesForAll] = useState<boolean>(true);

  // Per-student customized offence items when useSameOffencesForAll is false
  const [studentCustomItems, setStudentCustomItems] = useState<
    Record<string, Array<{ typeId: string; count: number }>>
  >({});

  // Close single-select dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Date defaults to today's date formatted as YYYY-MM-DD
  const todayFormatted = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [recordDate, setRecordDate] = useState(todayFormatted);
  const [session, setSession] = useState<'Pagi' | 'Petang'>('Pagi');
  const [prefectName, setPrefectName] = useState('Amir Hakim (Ketua Pengawas)');
  const [notes, setNotes] = useState('');

  // Selected offence items with individual quantity counters (common / default)
  const [selectedItems, setSelectedItems] = useState<Array<{ typeId: string; count: number }>>([
    { typeId: penaltyTypes[0]?.id || '', count: 1 },
  ]);

  const [successToast, setSuccessToast] = useState<{ show: boolean; msg: string; studentName: string; count: number } | null>(null);
  const [formError, setFormError] = useState('');
  const [recordToDelete, setRecordToDelete] = useState<PenaltyRecord | null>(null);
  const [recordToEdit, setRecordToEdit] = useState<PenaltyRecord | null>(null);

  // Unique list of classes for bulk filter
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.className && s.className.trim()) {
        set.add(s.className.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students]);

  // Bulk Mode: Filtered students by class and search keyword
  const bulkFilteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (bulkSelectedClassFilter !== 'ALL' && s.className !== bulkSelectedClassFilter) {
        return false;
      }
      if (bulkStudentSearchTerm.trim()) {
        const term = bulkStudentSearchTerm.trim().toLowerCase();
        const matchName = s.name.toLowerCase().includes(term);
        const matchClass = s.className.toLowerCase().includes(term);
        const matchYear = s.studyYear.toLowerCase().includes(term);
        const matchId = s.studentIdNumber && s.studentIdNumber.toLowerCase().includes(term);
        if (!matchName && !matchClass && !matchYear && !matchId) {
          return false;
        }
      }
      return true;
    });
  }, [students, bulkSelectedClassFilter, bulkStudentSearchTerm]);

  // Bulk Mode: Selected Student Objects
  const selectedStudentObjects = useMemo(() => {
    const idMap = new Map(students.map((s) => [s.id, s]));
    return selectedStudentIds
      .map((id) => idMap.get(id))
      .filter((s): s is Student => s !== undefined);
  }, [students, selectedStudentIds]);

  // Single Mode: Filter students only when user types search term
  const filteredStudents = useMemo(() => {
    const term = studentSearchTerm.trim().toLowerCase();
    if (!term) return [];
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.className.toLowerCase().includes(term) ||
        (s.studentIdNumber && s.studentIdNumber.toLowerCase().includes(term))
    );
  }, [students, studentSearchTerm]);

  // Single Mode: The currently selected student object
  const currentStudent = useMemo(() => {
    return students.find((s) => s.id === selectedStudentId);
  }, [students, selectedStudentId]);

  // Total count calculation for common items = sum of all item counts
  const totalCount = useMemo(() => {
    return selectedItems.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
  }, [selectedItems]);

  // Quick date setters
  const setDateToday = () => setRecordDate(todayFormatted);
  const setDateYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    setRecordDate(d.toISOString().split('T')[0]);
  };

  // Add another offence item row to common items
  const handleAddItemRow = () => {
    const available = penaltyTypes.find(
      (pt) => !selectedItems.some((si) => si.typeId === pt.id)
    );
    setSelectedItems((prev) => [
      ...prev,
      { typeId: available ? available.id : penaltyTypes[0]?.id || '', count: 1 },
    ]);
  };

  // Remove offence item row from common items
  const handleRemoveItemRow = (index: number) => {
    if (selectedItems.length <= 1) return;
    setSelectedItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Update item type for common items
  const handleItemTypeChange = (index: number, newTypeId: string) => {
    setSelectedItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, typeId: newTypeId } : item))
    );
  };

  // Update item count with stepper (+ / -) for common items
  const handleItemCountChange = (index: number, delta: number) => {
    setSelectedItems((prev) =>
      prev.map((item, i) => {
        if (i === index) {
          const newCount = Math.max(1, item.count + delta);
          return { ...item, count: newCount };
        }
        return item;
      })
    );
  };

  // Bulk Mode: Multi-select helper functions
  const handleToggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      if (prev.includes(studentId)) {
        return prev.filter((id) => id !== studentId);
      } else {
        return [...prev, studentId];
      }
    });
  };

  const handleSelectAllFiltered = () => {
    const set = new Set(selectedStudentIds);
    bulkFilteredStudents.forEach((s) => set.add(s.id));
    setSelectedStudentIds(Array.from(set));
  };

  const handleDeselectAll = () => {
    setSelectedStudentIds([]);
  };

  const handleRemoveSelectedChip = (studentId: string) => {
    setSelectedStudentIds((prev) => prev.filter((id) => id !== studentId));
  };

  // Per-student custom offences helpers
  const getItemsForStudent = (studentId: string): Array<{ typeId: string; count: number }> => {
    if (studentCustomItems[studentId] && studentCustomItems[studentId].length > 0) {
      return studentCustomItems[studentId];
    }
    return selectedItems;
  };

  const handleStudentItemTypeChange = (
    studentId: string,
    index: number,
    newTypeId: string
  ) => {
    const current = getItemsForStudent(studentId);
    const updated = current.map((it, i) => (i === index ? { ...it, typeId: newTypeId } : it));
    setStudentCustomItems((prev) => ({ ...prev, [studentId]: updated }));
  };

  const handleStudentItemCountChange = (
    studentId: string,
    index: number,
    delta: number
  ) => {
    const current = getItemsForStudent(studentId);
    const updated = current.map((it, i) => {
      if (i === index) {
        return { ...it, count: Math.max(1, it.count + delta) };
      }
      return it;
    });
    setStudentCustomItems((prev) => ({ ...prev, [studentId]: updated }));
  };

  const handleAddStudentItemRow = (studentId: string) => {
    const current = getItemsForStudent(studentId);
    const available = penaltyTypes.find((pt) => !current.some((si) => si.typeId === pt.id));
    const updated = [
      ...current,
      { typeId: available ? available.id : penaltyTypes[0]?.id || '', count: 1 },
    ];
    setStudentCustomItems((prev) => ({ ...prev, [studentId]: updated }));
  };

  const handleRemoveStudentItemRow = (studentId: string, index: number) => {
    const current = getItemsForStudent(studentId);
    if (current.length <= 1) return;
    const updated = current.filter((_, i) => i !== index);
    setStudentCustomItems((prev) => ({ ...prev, [studentId]: updated }));
  };

  const handleCopyCommonOffencesToAll = () => {
    const newMap: Record<string, Array<{ typeId: string; count: number }>> = {};
    selectedStudentIds.forEach((id) => {
      newMap[id] = selectedItems.map((item) => ({ ...item }));
    });
    setStudentCustomItems(newMap);
  };

  // Handle submit record (handles both Single mode and Bulk mode)
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const penaltyTypeMap = new Map<string, (typeof penaltyTypes)[0]>(
      penaltyTypes.map((pt) => [pt.id, pt])
    );

    if (isBulkMode) {
      // BULK MODE SUBMIT
      if (selectedStudentIds.length === 0) {
        setFormError(
          language === 'bm'
            ? 'Sila pilih sekurang-kurangnya seorang pelajar daripada senarai.'
            : 'Please select at least one student from directory.'
        );
        return;
      }

      const recordsToCreate: Array<Omit<PenaltyRecord, 'id' | 'createdAt'>> = [];

      for (const student of selectedStudentObjects) {
        const itemsToUse = useSameOffencesForAll
          ? selectedItems
          : getItemsForStudent(student.id);

        if (itemsToUse.length === 0) {
          setFormError(
            language === 'bm'
              ? `Sila pilih sekurang-kurangnya satu jenis kesalahan untuk ${student.name}.`
              : `Please select at least one penalty type for ${student.name}.`
          );
          return;
        }

        const compiledItems: PenaltyItemEntry[] = itemsToUse
          .map((item) => {
            const pType = penaltyTypeMap.get(item.typeId);
            if (!pType) return null;
            return {
              typeId: pType.id,
              typeName: language === 'bm' ? pType.nameBm : pType.nameEn || pType.nameBm,
              count: item.count,
              severity: pType.severity,
            };
          })
          .filter((it): it is PenaltyItemEntry => it !== null);

        if (compiledItems.length === 0) {
          setFormError(`Ralat jenis kesalahan bagi ${student.name}. Sila cuba lagi.`);
          return;
        }

        const recTotal = compiledItems.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);

        recordsToCreate.push({
          studentId: student.id,
          studentName: student.name,
          studentClass: student.className,
          studentYear: student.studyYear,
          date: recordDate,
          items: compiledItems,
          totalCount: recTotal,
          notes: notes.trim(),
          prefectName: prefectName.trim(),
          session,
        });
      }

      // Save bulk records to app state and cloud Firestore
      bulkAddPenaltyRecords(recordsToCreate);

      const totalCreatedOffences = recordsToCreate.reduce((sum, r) => sum + r.totalCount, 0);
      const studentNamesSummary =
        recordsToCreate.map((r) => r.studentName).slice(0, 3).join(', ') +
        (recordsToCreate.length > 3 ? ` + ${recordsToCreate.length - 3} lagi` : '');

      setSuccessToast({
        show: true,
        msg: `${t.bulkRecordSuccessMsg} ${recordsToCreate.length} ${t.studentsCountSuffix}!`,
        studentName: studentNamesSummary,
        count: totalCreatedOffences,
      });

      // Clear student selection for next entry, maintain common date/prefect
      setSelectedStudentIds([]);
      setStudentCustomItems({});
      setNotes('');

      setTimeout(() => {
        setSuccessToast(null);
      }, 5000);
    } else {
      // SINGLE MODE SUBMIT
      if (!selectedStudentId || !currentStudent) {
        setFormError(
          language === 'bm'
            ? 'Sila pilih seorang pelajar daripada senarai.'
            : 'Please select a student from directory.'
        );
        return;
      }

      if (selectedItems.length === 0) {
        setFormError(
          language === 'bm'
            ? 'Sila pilih sekurang-kurangnya satu jenis kesalahan.'
            : 'Please select at least one penalty type.'
        );
        return;
      }

      const compiledItems: PenaltyItemEntry[] = selectedItems
        .map((item) => {
          const pType = penaltyTypeMap.get(item.typeId);
          if (!pType) return null;
          return {
            typeId: pType.id,
            typeName: language === 'bm' ? pType.nameBm : pType.nameEn || pType.nameBm,
            count: item.count,
            severity: pType.severity,
          };
        })
        .filter((it): it is PenaltyItemEntry => it !== null);

      if (compiledItems.length === 0) {
        setFormError('Ralat jenis kesalahan. Sila cuba lagi.');
        return;
      }

      addPenaltyRecord({
        studentId: currentStudent.id,
        studentName: currentStudent.name,
        studentClass: currentStudent.className,
        studentYear: currentStudent.studyYear,
        date: recordDate,
        items: compiledItems,
        totalCount,
        notes: notes.trim(),
        prefectName: prefectName.trim(),
        session,
      });

      setSuccessToast({
        show: true,
        msg: t.recordSuccessMsg,
        studentName: currentStudent.name,
        count: totalCount,
      });

      setSelectedStudentId('');
      setStudentSearchTerm('');
      setNotes('');
      setSelectedItems([{ typeId: penaltyTypes[0]?.id || '', count: 1 }]);

      setTimeout(() => {
        setSuccessToast(null);
      }, 4500);
    }
  };

  // Handle undo / delete recently logged entry with confirmation modal
  const handleUndoRecord = (record: PenaltyRecord) => {
    setRecordToDelete(record);
  };

  // -------------------------------------------------------------
  // Filter & Sorting for Recently Logged Entries: Date, Week, Month, Year
  // -------------------------------------------------------------
  const [logsFilterMode, setLogsFilterMode] = useState<RecentLogsSortMode>('date');
  const [selectedLogsDate, setSelectedLogsDate] = useState<string>(todayFormatted);

  // Default week: most recent Sunday
  const [selectedLogsWeekDate, setSelectedLogsWeekDate] = useState<string>(() => {
    const d = new Date();
    const dayOfWeek = d.getDay(); // 0 is Sunday
    d.setDate(d.getDate() - dayOfWeek);
    return d.toISOString().split('T')[0];
  });

  const initialYear = useMemo(() => new Date().getFullYear(), []);
  const initialMonth = useMemo(() => new Date().getMonth(), []); // 0-11
  const [selectedLogsMonthYear, setSelectedLogsMonthYear] = useState<number>(initialYear);
  const [selectedLogsMonthIndex, setSelectedLogsMonthIndex] = useState<number>(initialMonth);
  const [selectedLogsYear, setSelectedLogsYear] = useState<number>(initialYear);
  const [logsSearchTerm, setLogsSearchTerm] = useState('');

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

  // Week calculation (Sunday to Thursday)
  const logsWeekRange = useMemo(() => {
    const sunday = new Date(selectedLogsWeekDate);
    if (isNaN(sunday.getTime())) {
      const fallback = new Date();
      fallback.setDate(fallback.getDate() - fallback.getDay());
      return {
        startDate: fallback.toISOString().split('T')[0],
        endDate: new Date(fallback.getTime() + 4 * 86400000).toISOString().split('T')[0],
        label: 'Sunday - Thursday',
      };
    }

    const day = sunday.getDay();
    if (day !== 0) {
      sunday.setDate(sunday.getDate() - day);
    }

    const thursday = new Date(sunday.getTime() + 4 * 86400000);
    const startStr = sunday.toISOString().split('T')[0];
    const endStr = thursday.toISOString().split('T')[0];

    const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
    const locale = language === 'bm' ? 'ms-MY' : 'en-US';
    const label = `${sunday.toLocaleDateString(locale, options)} (${language === 'bm' ? 'Ahad' : 'Sun'}) - ${thursday.toLocaleDateString(locale, options)} (${language === 'bm' ? 'Khamis' : 'Thu'})`;

    return {
      startDate: startStr,
      endDate: endStr,
      label,
    };
  }, [selectedLogsWeekDate, language]);

  const handleShiftLogsWeek = (weeks: number) => {
    const current = new Date(selectedLogsWeekDate);
    if (isNaN(current.getTime())) return;
    current.setDate(current.getDate() + weeks * 7);
    setSelectedLogsWeekDate(current.toISOString().split('T')[0]);
  };

  // Active Period Title description
  const activeLogsPeriodTitle = useMemo(() => {
    const locale = language === 'bm' ? 'ms-MY' : 'en-US';
    if (logsFilterMode === 'date') {
      const d = new Date(selectedLogsDate);
      if (isNaN(d.getTime())) return selectedLogsDate;
      return d.toLocaleDateString(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }

    if (logsFilterMode === 'week') {
      return logsWeekRange.label;
    }

    if (logsFilterMode === 'month') {
      const mObj = monthNames.find((m) => m.id === selectedLogsMonthIndex);
      const mName = language === 'bm' ? mObj?.bm : mObj?.en;
      return `${mName} ${selectedLogsMonthYear}`;
    }

    if (logsFilterMode === 'year') {
      return `${language === 'bm' ? 'Tahun Persekolahan' : 'Academic Year'} ${selectedLogsYear}`;
    }

    return '';
  }, [
    logsFilterMode,
    selectedLogsDate,
    logsWeekRange,
    selectedLogsMonthIndex,
    selectedLogsMonthYear,
    selectedLogsYear,
    language,
    monthNames,
  ]);

  // Filtered recent logs according to selected date / week / month / year & search keyword
  const filteredRecentLogs = useMemo(() => {
    const validStudentIds = new Set(students.map((s) => s.id));
    const filtered = penaltyRecords.filter((rec) => {
      if (!rec.date) return false;
      if (!validStudentIds.has(rec.studentId)) return false;
      if (getRecordTotalCount(rec) <= 0) return false;

      // 1. Time range check
      let matchesTime = false;
      if (logsFilterMode === 'date') {
        matchesTime = rec.date === selectedLogsDate;
      } else if (logsFilterMode === 'week') {
        matchesTime = rec.date >= logsWeekRange.startDate && rec.date <= logsWeekRange.endDate;
      } else if (logsFilterMode === 'month') {
        const parts = rec.date.split('-');
        if (parts.length >= 2) {
          const recYear = parseInt(parts[0], 10);
          const recMonth = parseInt(parts[1], 10) - 1;
          matchesTime = recYear === selectedLogsMonthYear && recMonth === selectedLogsMonthIndex;
        }
      } else if (logsFilterMode === 'year') {
        const parts = rec.date.split('-');
        if (parts.length >= 1) {
          const recYear = parseInt(parts[0], 10);
          matchesTime = recYear === selectedLogsYear;
        }
      }

      if (!matchesTime) return false;

      // 2. Search keyword check
      if (logsSearchTerm.trim()) {
        const term = logsSearchTerm.trim().toLowerCase();
        const matchesStudent =
          rec.studentName.toLowerCase().includes(term) ||
          rec.studentClass.toLowerCase().includes(term) ||
          rec.studentYear.toLowerCase().includes(term);
        const matchesPrefect = rec.prefectName && rec.prefectName.toLowerCase().includes(term);
        const matchesNotes = rec.notes && rec.notes.toLowerCase().includes(term);
        const matchesItems = rec.items.some((it) => it.typeName.toLowerCase().includes(term));
        return matchesStudent || matchesPrefect || matchesNotes || matchesItems;
      }

      return true;
    });

    // Sort newest logs first
    return filtered.sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return (b.timestamp || 0) - (a.timestamp || 0);
    });
  }, [
    penaltyRecords,
    students,
    logsFilterMode,
    selectedLogsDate,
    logsWeekRange,
    selectedLogsMonthYear,
    selectedLogsMonthIndex,
    selectedLogsYear,
    logsSearchTerm,
  ]);

  // Accurate sum of total offences in current period
  const totalPeriodOffences = useMemo(() => {
    return filteredRecentLogs.reduce((sum, r) => sum + getRecordTotalCount(r), 0);
  }, [filteredRecentLogs]);

  return (
    <div id="page-record-penalty" className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.recordTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t.recordDesc}
          </p>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center justify-between shadow-md animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm">
                {t.recordSuccessMsg}
              </h4>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                {successToast.studentName} • {successToast.count}{' '}
                {language === 'bm' ? 'kesalahan ditambah' : 'offence count added'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Form Box */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {formError && (
            <div className="p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* BULK MODE TOGGLE BANNER */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              isBulkMode
                ? 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/80 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isBulkMode
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label
                      htmlFor="toggle-bulk-mode"
                      className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 cursor-pointer select-none"
                    >
                      {t.bulkModeToggleLabel}
                    </label>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        isBulkMode
                          ? 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isBulkMode ? t.bulkModeActiveBadge : t.singleModeActiveBadge}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.bulkModeToggleDesc}
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <div className="flex items-center gap-3 self-end sm:self-center">
                <label
                  htmlFor="toggle-bulk-mode"
                  className="relative inline-flex items-center cursor-pointer select-none"
                >
                  <input
                    id="toggle-bulk-mode"
                    type="checkbox"
                    checked={isBulkMode}
                    onChange={(e) => {
                      const nextVal = e.target.checked;
                      setIsBulkMode(nextVal);
                      if (nextVal && selectedStudentId && !selectedStudentIds.includes(selectedStudentId)) {
                        setSelectedStudentIds([selectedStudentId]);
                      } else if (!nextVal && selectedStudentIds.length > 0) {
                        setSelectedStudentId(selectedStudentIds[0]);
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6.5 bg-slate-300 dark:bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[4px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
          </div>

          {/* 1. STUDENT SELECTION SECTION */}
          {!isBulkMode ? (
            /* SINGLE STUDENT SELECTION */
            <div className="relative" ref={searchContainerRef}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-blue-500" />
                  <span>{t.selectStudentLabel} *</span>
                </span>
                {currentStudent && (
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {currentStudent.className} • {currentStudent.studyYear} (Bulan ini:{' '}
                    <strong className="text-rose-600 dark:text-rose-400">
                      {getStudentCurrentMonthCount(currentStudent.id)} kesalahan
                    </strong>
                    )
                  </span>
                )}
              </label>

              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={currentStudent ? `${currentStudent.name} (${currentStudent.className})` : studentSearchTerm}
                  onFocus={() => {
                    if (currentStudent) {
                      setSelectedStudentId('');
                      setStudentSearchTerm('');
                      setIsDropdownOpen(false);
                    } else if (studentSearchTerm.trim().length > 0) {
                      setIsDropdownOpen(true);
                    }
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStudentSearchTerm(val);
                    setSelectedStudentId('');
                    setIsDropdownOpen(val.trim().length > 0);
                  }}
                  placeholder={t.selectStudentPlaceholder}
                  className="w-full pl-9 pr-10 py-3 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                />

                {(currentStudent || studentSearchTerm) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentId('');
                      setStudentSearchTerm('');
                      setIsDropdownOpen(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Dropdown Options Box */}
              {isDropdownOpen && studentSearchTerm.trim().length > 0 && !selectedStudentId && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-20 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/50">
                  {filteredStudents.length === 0 ? (
                    <div className="p-3 text-xs text-center text-slate-400">
                      {t.studentNotFound}
                    </div>
                  ) : (
                    filteredStudents.map((s) => {
                      const monthCount = getStudentCurrentMonthCount(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(s.id);
                            setStudentSearchTerm('');
                            setIsDropdownOpen(false);
                          }}
                          className="w-full text-left p-3 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-between cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {s.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {s.className} • {s.studyYear}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              monthCount >= 3
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {monthCount} {language === 'bm' ? 'kesalahan' : 'offences'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ) : (
            /* BULK MULTI-STUDENT SELECTION WITH CHECKBOXES */
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
              {/* Header with Search and Class Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-blue-500" />
                  <label className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {t.selectMultipleStudentsLabel} *
                  </label>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    {selectedStudentIds.length} {t.selectedStudentsCount}
                  </span>
                </div>

                {/* Class Filter selector */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {t.bulkFilterClassLabel}
                  </span>
                  <select
                    value={bulkSelectedClassFilter}
                    onChange={(e) => setBulkSelectedClassFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-850 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  >
                    <option value="ALL">{t.allClassesOption}</option>
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Search bar & quick select actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={bulkStudentSearchTerm}
                    onChange={(e) => setBulkStudentSearchTerm(e.target.value)}
                    placeholder={t.selectMultipleStudentsPlaceholder}
                    className="w-full pl-8 pr-8 py-2 rounded-lg text-xs bg-white dark:bg-slate-850 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                  {bulkStudentSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setBulkStudentSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors"
                  >
                    {t.selectAllFiltered} ({bulkFilteredStudents.length})
                  </button>
                  {selectedStudentIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-200 dark:bg-slate-750 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
                    >
                      {t.deselectAll}
                    </button>
                  )}
                </div>
              </div>

              {/* Selected Student Chips Badges */}
              {selectedStudentObjects.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-h-32 overflow-y-auto">
                  {selectedStudentObjects.map((s) => {
                    const monthCount = getStudentCurrentMonthCount(s.id);
                    return (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-900"
                      >
                        <span>{s.name}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-200 dark:bg-blue-900 text-blue-800 dark:text-blue-300 font-mono">
                          {s.className}
                        </span>
                        {monthCount >= 3 && (
                          <span className="text-[10px] px-1 py-0.2 rounded bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200 font-bold">
                            ⚠️ {monthCount}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveSelectedChip(s.id)}
                          className="w-4 h-4 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950"
                        >
                          ✕
                        </button>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  <span>{t.noStudentsSelectedMsg}</span>
                </div>
              )}

              {/* Scrollable Student List with Checkboxes */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {bulkFilteredStudents.length === 0 ? (
                  <div className="p-4 text-xs text-center text-slate-400">
                    {t.studentNotFound}
                  </div>
                ) : (
                  bulkFilteredStudents.map((s) => {
                    const isSelected = selectedStudentIds.includes(s.id);
                    const monthCount = getStudentCurrentMonthCount(s.id);
                    return (
                      <div
                        key={s.id}
                        onClick={() => handleToggleStudent(s.id)}
                        className={`p-2.5 sm:px-3 flex items-center justify-between cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70 dark:hover:bg-blue-950/60'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}} // Handled by container click
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-600 dark:bg-slate-750 cursor-pointer"
                          />
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {s.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {s.className} • {s.studyYear}
                              {s.studentIdNumber ? ` • ID: ${s.studentIdNumber}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              monthCount >= 3
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {monthCount} {language === 'bm' ? 'kesalahan' : 'offences'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 2. SHARED DETAILS SECTION (TARIKH, SESI, PENGAWAS, CATATAN) */}
          <div
            className={`p-4 rounded-xl border space-y-4 ${
              isBulkMode
                ? 'bg-gradient-to-br from-indigo-50/50 via-slate-50 to-blue-50/50 dark:from-slate-850 dark:via-slate-900 dark:to-indigo-950/20 border-indigo-200 dark:border-indigo-900/60 shadow-2xs'
                : 'bg-transparent border-transparent p-0'
            }`}
          >
            {isBulkMode && (
              <div className="flex items-start gap-2.5 border-b border-indigo-100 dark:border-indigo-900/60 pb-3">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t.sharedMetaSectionTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.sharedMetaSectionDesc}
                  </p>
                </div>
              </div>
            )}

            {/* Date, Session, & Prefect Meta Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.dateLabel} *
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={setDateToday}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {t.btnToday}
                    </button>
                    <button
                      type="button"
                      onClick={setDateYesterday}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                    >
                      {t.btnYesterday}
                    </button>
                  </div>
                </div>
                <input
                  type="date"
                  value={recordDate}
                  onChange={(e) => setRecordDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.sessionLabel}
                </label>
                <select
                  value={session}
                  onChange={(e) => setSession(e.target.value as 'Pagi' | 'Petang')}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="Pagi">{t.sessionMorning}</option>
                  <option value="Petang">{t.sessionAfternoon}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.prefectNameLabel}
                </label>
                <input
                  type="text"
                  value={prefectName}
                  onChange={(e) => setPrefectName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Notes / Location */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.notesLabel}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* 3. JENIS KESALAHAN & KUANTITI SECTION */}
          {!isBulkMode ? (
            /* SINGLE STUDENT OFFENCE BUILDER */
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-500" />
                    <span>{t.penaltyItemsTitle} *</span>
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.penaltyItemsDesc}
                  </p>
                </div>

                {/* Total Calculation Tag */}
                <div className="px-3 py-1.5 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-900 text-xs font-bold flex items-center gap-2">
                  <span>{t.totalOffenceCount}:</span>
                  <span className="text-base font-black text-blue-600 dark:text-blue-400">
                    {totalCount}
                  </span>
                </div>
              </div>

              {/* List of item rows */}
              <div className="space-y-2.5 pt-1">
                {selectedItems.map((item, index) => (
                  <div
                    key={index}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
                  >
                    {/* Offence Type Dropdown */}
                    <div className="flex-1">
                      <select
                        value={item.typeId}
                        onChange={(e) => handleItemTypeChange(index, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                      >
                        {penaltyTypes.map((pt) => (
                          <option key={pt.id} value={pt.id}>
                            {language === 'bm' ? pt.nameBm : pt.nameEn || pt.nameBm}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quantity Stepper */}
                    <div className="flex items-center justify-between sm:justify-start gap-2">
                      <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => handleItemCountChange(index, -1)}
                          className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 py-1 text-xs font-bold font-mono text-slate-900 dark:text-slate-100 min-w-[28px] text-center">
                          x{item.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleItemCountChange(index, 1)}
                          className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Delete item row button */}
                      {selectedItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(index)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Padam baris kesalahan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add row button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.btnAddItemRow}</span>
                </button>
              </div>
            </div>
          ) : (
            /* BULK OFFENCE BUILDER WITH OPTIONAL "SAME OFFENCE FOR ALL" TOGGLE */
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-4">
              {/* Toggle for Same Offence For All */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <input
                    id="toggle-same-offence"
                    type="checkbox"
                    checked={useSameOffencesForAll}
                    onChange={(e) => setUseSameOffencesForAll(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-600 cursor-pointer"
                  />
                  <div>
                    <label
                      htmlFor="toggle-same-offence"
                      className="text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer select-none"
                    >
                      {t.sameOffenceForAllToggleLabel}
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.sameOffenceForAllDesc}
                    </p>
                  </div>
                </div>

                {!useSameOffencesForAll && (
                  <button
                    type="button"
                    onClick={handleCopyCommonOffencesToAll}
                    className="text-xs px-2.5 py-1 rounded-lg font-semibold bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors self-start sm:self-auto cursor-pointer"
                  >
                    {t.copyCommonToAllBtn}
                  </button>
                )}
              </div>

              {useSameOffencesForAll ? (
                /* IDENTICAL OFFENCES FOR ALL SELECTED STUDENTS */
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-blue-500" />
                        <span>{t.penaltyItemsTitle}</span>
                      </label>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {language === 'bm'
                          ? `Akan diterapkan kepada semua ${selectedStudentIds.length} murid yang dipilih.`
                          : `Will be applied identically to all ${selectedStudentIds.length} selected students.`}
                      </p>
                    </div>

                    {/* Total Calculation Tag */}
                    <div className="px-3 py-1.5 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-900 text-xs font-bold flex items-center gap-2">
                      <span>{t.totalOffenceCount}:</span>
                      <span className="text-base font-black text-blue-600 dark:text-blue-400">
                        {totalCount}
                      </span>
                    </div>
                  </div>

                  {/* List of item rows */}
                  <div className="space-y-2.5 pt-1">
                    {selectedItems.map((item, index) => (
                      <div
                        key={index}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
                      >
                        {/* Offence Type Dropdown */}
                        <div className="flex-1">
                          <select
                            value={item.typeId}
                            onChange={(e) => handleItemTypeChange(index, e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                          >
                            {penaltyTypes.map((pt) => (
                              <option key={pt.id} value={pt.id}>
                                {language === 'bm' ? pt.nameBm : pt.nameEn || pt.nameBm}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Quantity Stepper */}
                        <div className="flex items-center justify-between sm:justify-start gap-2">
                          <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleItemCountChange(index, -1)}
                              className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 py-1 text-xs font-bold font-mono text-slate-900 dark:text-slate-100 min-w-[28px] text-center">
                              x{item.count}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleItemCountChange(index, 1)}
                              className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Delete item row button */}
                          {selectedItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItemRow(index)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Padam baris kesalahan"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add row button */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleAddItemRow}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t.btnAddItemRow}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* PER-STUDENT CUSTOMIZED OFFENCES */
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t.customOffencesTitle}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.customOffencesDesc}
                    </p>
                  </div>

                  {selectedStudentObjects.length === 0 ? (
                    <div className="p-4 text-xs text-center text-slate-400 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      {t.noStudentsSelectedMsg}
                    </div>
                  ) : (
                    selectedStudentObjects.map((student) => {
                      const studentItems = getItemsForStudent(student.id);
                      const studentTotal = studentItems.reduce(
                        (sum, it) => sum + (Number(it.count) || 1),
                        0
                      );

                      return (
                        <div
                          key={student.id}
                          className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {student.name}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                                {student.className}
                              </span>
                            </div>

                            <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/70 px-2 py-0.5 rounded-lg border border-blue-200 dark:border-blue-900">
                              {studentTotal} {language === 'bm' ? 'kesalahan' : 'offences'}
                            </div>
                          </div>

                          {/* Student Offence Rows */}
                          <div className="space-y-2">
                            {studentItems.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-750"
                              >
                                <div className="flex-1">
                                  <select
                                    value={item.typeId}
                                    onChange={(e) =>
                                      handleStudentItemTypeChange(student.id, idx, e.target.value)
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                                  >
                                    {penaltyTypes.map((pt) => (
                                      <option key={pt.id} value={pt.id}>
                                        {language === 'bm' ? pt.nameBm : pt.nameEn || pt.nameBm}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="flex items-center justify-between sm:justify-start gap-2">
                                  <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStudentItemCountChange(student.id, idx, -1)
                                      }
                                      className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="px-2.5 py-0.5 text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                                      x{item.count}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStudentItemCountChange(student.id, idx, 1)
                                      }
                                      className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>

                                  {studentItems.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveStudentItemRow(student.id, idx)
                                      }
                                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div>
                            <button
                              type="button"
                              onClick={() => handleAddStudentItemRow(student.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{t.btnAddItemRow}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Submit Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
            {isBulkMode && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {selectedStudentIds.length > 0 ? (
                  <span>
                    {language === 'bm'
                      ? `Sedia untuk menjana ${selectedStudentIds.length} rekod berasingan serentak.`
                      : `Ready to generate ${selectedStudentIds.length} separate records simultaneously.`}
                  </span>
                ) : (
                  <span className="text-rose-500 dark:text-rose-400">
                    {t.noStudentsSelectedMsg}
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isBulkMode && selectedStudentIds.length === 0}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white transition-all shadow-md cursor-pointer ${
                isBulkMode && selectedStudentIds.length === 0
                  ? 'bg-slate-400 cursor-not-allowed opacity-60'
                  : 'bg-blue-600 hover:bg-blue-700 active:scale-98 shadow-blue-500/20'
              }`}
            >
              <PenSquare className="w-4 h-4" />
              <span>
                {isBulkMode
                  ? `${t.btnSubmitBulkRecord} ${selectedStudentIds.length} ${t.studentsCountSuffix}`
                  : t.btnSubmitRecord}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Recently Logged Entries Section (with Date, Week, Month, Year sorting and filters) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden space-y-4 p-4 sm:p-5">
        {/* Header and Filter Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                  {t.recentLogsTitle}
                </h3>
                <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                  {filteredRecentLogs.length} {language === 'bm' ? 'rekod' : 'records'}
                </span>
                <span className="px-2.5 py-0.5 text-xs rounded-full bg-rose-50 dark:bg-rose-950/60 font-bold text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/80 shadow-2xs">
                  {language === 'bm' ? 'Jumlah Kesalahan: ' : 'Total Offences: '}
                  <span className="text-rose-600 dark:text-rose-400 font-black">
                    {totalPeriodOffences}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-400 font-normal">
                {t.recentLogsDesc}
              </p>
            </div>
          </div>

          {/* Sort / Filter Mode Tabs: Date, Week, Month, Year */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80">
            <button
              id="tab-recent-sort-date"
              type="button"
              onClick={() => setLogsFilterMode('date')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                logsFilterMode === 'date'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Tarikh (Date)' : 'Date'}</span>
            </button>

            <button
              id="tab-recent-sort-week"
              type="button"
              onClick={() => setLogsFilterMode('week')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                logsFilterMode === 'week'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Minggu (Ahad-Khamis)' : 'Week (Sun-Thu)'}</span>
            </button>

            <button
              id="tab-recent-sort-month"
              type="button"
              onClick={() => setLogsFilterMode('month')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                logsFilterMode === 'month'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Bulan (Month)' : 'Month'}</span>
            </button>

            <button
              id="tab-recent-sort-year"
              type="button"
              onClick={() => setLogsFilterMode('year')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                logsFilterMode === 'year'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Tahun (Year)' : 'Year'}</span>
            </button>
          </div>
        </div>

        {/* Dynamic Period Control Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            {/* A. Date Mode */}
            {logsFilterMode === 'date' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === 'bm' ? 'Pilih Tarikh:' : 'Select Date:'}
                </label>
                <input
                  id="filter-recent-date-input"
                  type="date"
                  value={selectedLogsDate}
                  onChange={(e) => setSelectedLogsDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setSelectedLogsDate(todayFormatted)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                >
                  {language === 'bm' ? 'Hari Ini' : 'Today'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 1);
                    setSelectedLogsDate(d.toISOString().split('T')[0]);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                >
                  {language === 'bm' ? 'Semalam' : 'Yesterday'}
                </button>
              </div>
            )}

            {/* B. Week Mode */}
            {logsFilterMode === 'week' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="btn-recent-prev-week"
                  type="button"
                  onClick={() => handleShiftLogsWeek(-1)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Minggu Sebelumnya (Previous Week)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Mula (Ahad):' : 'Start (Sun):'}
                  </label>
                  <input
                    id="filter-recent-week-input"
                    type="date"
                    value={selectedLogsWeekDate}
                    onChange={(e) => setSelectedLogsWeekDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  />
                </div>

                <button
                  id="btn-recent-next-week"
                  type="button"
                  onClick={() => handleShiftLogsWeek(1)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Minggu Seterusnya (Next Week)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* C. Month Mode */}
            {logsFilterMode === 'month' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Bulan:' : 'Month:'}
                  </label>
                  <select
                    id="filter-recent-month-select"
                    value={selectedLogsMonthIndex}
                    onChange={(e) => setSelectedLogsMonthIndex(parseInt(e.target.value, 10))}
                    className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  >
                    {monthNames.map((m) => (
                      <option key={m.id} value={m.id}>
                        {language === 'bm' ? m.bm : m.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === 'bm' ? 'Tahun:' : 'Year:'}
                  </label>
                  <select
                    id="filter-recent-month-year-select"
                    value={selectedLogsMonthYear}
                    onChange={(e) => setSelectedLogsMonthYear(parseInt(e.target.value, 10))}
                    className="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  >
                    {[2024, 2025, 2026, 2027, 2028].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* D. Year Mode */}
            {logsFilterMode === 'year' && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === 'bm' ? 'Tahun Persekolahan:' : 'Academic Year:'}
                </label>
                <select
                  id="filter-recent-year-select"
                  value={selectedLogsYear}
                  onChange={(e) => setSelectedLogsYear(parseInt(e.target.value, 10))}
                  className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                >
                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Active Period Indicator Badge & Quick Search */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
              <span>{activeLogsPeriodTitle}</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={logsSearchTerm}
                onChange={(e) => setLogsSearchTerm(e.target.value)}
                placeholder={language === 'bm' ? 'Cari murid/kelas/kesalahan...' : 'Search logs...'}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 w-44 sm:w-56"
              />
            </div>
          </div>
        </div>

        {/* Logs Table */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">{t.tableHeaderDate}</th>
                  <th className="py-3 px-4">{t.tableHeaderName}</th>
                  <th className="py-3 px-4">{t.tableHeaderItems}</th>
                  <th className="py-3 px-4 text-center">{t.tableHeaderTotal}</th>
                  <th className="py-3 px-4">{language === 'bm' ? 'Pengawas / Catatan' : 'Prefect / Notes'}</th>
                  <th className="py-3 px-4 text-right">{t.tableHeaderActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRecentLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="font-semibold text-slate-600 dark:text-slate-400">
                        {language === 'bm'
                          ? `Tiada rekod kesalahan untuk ${activeLogsPeriodTitle}.`
                          : `No disciplinary records found for ${activeLogsPeriodTitle}.`}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'bm'
                          ? 'Gunakan borang di atas untuk mendaftar rekod baharu atau tukar tempoh semakan.'
                          : 'Use the form above to log a new record or switch the active period tab.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecentLogs.map((record) => (
                    <tr
                      key={record.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium">
                        <div>{record.date}</div>
                        {record.session && (
                          <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium">
                            {record.session}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <div>{record.studentName}</div>
                        <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span className="px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-800 font-mono text-[10px]">
                            {record.studentClass}
                          </span>
                          <span>•</span>
                          <span>{record.studentYear}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-1.5 my-0.5">
                          {record.items.map((it, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-1.5 text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/60 px-2 py-1 rounded-lg border border-slate-200/60 dark:border-slate-700/60 text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
                                <span className="font-medium truncate">{it.typeName}</span>
                                <span className="font-mono font-bold text-slate-500 dark:text-slate-400">
                                  (x{it.count})
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeOffenceFromRecord(record.id, idx)}
                                className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer shrink-0 inline-flex items-center gap-0.5"
                                title={
                                  language === 'bm'
                                    ? 'Padam jenis kesalahan ini jika salah taip'
                                    : 'Delete this wrong typed offence'
                                }
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                                <span>{language === 'bm' ? 'Padam' : 'Del'}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                          +{getRecordTotalCount(record)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs">
                        {record.prefectName && (
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {record.prefectName}
                          </div>
                        )}
                        <div className="truncate text-slate-700 dark:text-slate-300">
                          {record.notes || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRecordToEdit(record)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors cursor-pointer border border-blue-200 dark:border-blue-800/80 shadow-2xs"
                            title={language === 'bm' ? 'Sunting rekod / jenis kesalahan' : 'Edit record / offences'}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{language === 'bm' ? 'Sunting' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUndoRecord(record)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/60 shadow-2xs"
                            title={t.btnUndo}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{language === 'bm' ? 'Padam' : 'Delete'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal for Editing Penalty Record */}
      <EditPenaltyRecordModal
        isOpen={Boolean(recordToEdit)}
        record={recordToEdit}
        students={students}
        penaltyTypes={penaltyTypes}
        language={language}
        onClose={() => setRecordToEdit(null)}
        onSave={(recId, updatedData) => {
          updatePenaltyRecord(recId, updatedData);
          setRecordToEdit(null);
          setSuccessToast({
            show: true,
            msg:
              language === 'bm'
                ? 'Rekod kesalahan berjaya dikemaskini!'
                : 'Penalty record updated successfully!',
            studentName: updatedData.studentName || recordToEdit?.studentName || '',
            count: updatedData.totalCount || 0,
          });
          setTimeout(() => {
            setSuccessToast(null);
          }, 4000);
        }}
      />

      {/* Confirmation Modal for Undo / Delete Logged Record */}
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
    </div>
  );
};
