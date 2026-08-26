import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import { EditStudentModal } from '../EditStudentModal';
import { ConfirmDeleteModal } from '../ConfirmDeleteModal';
import { ConfirmClearAllStudentsModal } from '../ConfirmClearAllStudentsModal';
import {
  detectStudyYearFromClass,
  sanitizeStudentName,
  TINGKATAN_3_CLASSES,
  TINGKATAN_4_ARTS_CLASSES,
  TINGKATAN_4_SCIENCE_CLASSES,
  TINGKATAN_5_ARTS_CLASSES,
  TINGKATAN_5_SCIENCE_CLASSES,
  ALL_SCHOOL_CLASSES,
  SAMPLE_CLASS_NAMES_TEXT,
  SAMPLE_BULK_DATA_TEXT,
} from '../../data/schoolClasses';
import {
  UserPlus,
  FileSpreadsheet,
  Search,
  Trash2,
  Edit2,
  AlertCircle,
  CheckCircle2,
  Users,
  ShieldAlert,
  Download,
  Filter,
  Sparkles,
  Info,
  GraduationCap,
  BookOpen,
  Check,
  ListPlus,
  School,
  ArrowRight,
} from 'lucide-react';

export const NamelistPage: React.FC = () => {
  const {
    t,
    language,
    students,
    addStudent,
    bulkAddStudents,
    deleteStudent,
    clearAllStudents,
    getStudentCurrentMonthCount,
    setSelectedStudentId,
    setActivePage,
  } = useApp();

  // Tab mode for adding: single or bulk
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('bulk');

  // Sub-mode for bulk: 'class-by-class' (no comma needed, user selects class first) vs 'mixed' (Name, Class)
  const [bulkMode, setBulkMode] = useState<'class-by-class' | 'mixed'>('class-by-class');

  // Single student form states
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [studyYear, setStudyYear] = useState('');
  const [singleSuccessMsg, setSingleSuccessMsg] = useState('');

  // Bulk Class-by-Class states
  const [selectedTargetClass, setSelectedTargetClass] = useState<string>('S51');
  const [customTargetClass, setCustomTargetClass] = useState<string>('');
  const [bulkNamesText, setBulkNamesText] = useState<string>('');
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState<string>('');
  const [bulkErrorMsg, setBulkErrorMsg] = useState<string>('');

  // Mixed Bulk states
  const [mixedBulkText, setMixedBulkText] = useState<string>('');
  const [mixedErrors, setMixedErrors] = useState<Array<{ line: number; text: string; reason: string }>>([]);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [selectedYearFilter, setSelectedYearFilter] = useState('all');

  // Modal for editing student
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  // Modal for delete confirmation (Sure / Cancel popup)
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  // Modal for clear all students confirmation
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);

  // Active target class for class-by-class bulk import
  const activeClass = customTargetClass.trim().toUpperCase() || selectedTargetClass;
  const activeClassDetection = useMemo(() => {
    return detectStudyYearFromClass(activeClass, language);
  }, [activeClass, language]);

  // When class name changes in single form, auto-detect study year
  const handleClassChange = (newClass: string) => {
    setClassName(newClass);
    const detection = detectStudyYearFromClass(newClass, language);
    if (detection.year) {
      setStudyYear(detection.year);
    }
  };

  // Derive unique class and year lists for filtering (combining school presets and existing records)
  const uniqueClasses = useMemo(() => {
    const set = new Set<string>();
    ALL_SCHOOL_CLASSES.forEach((c) => set.add(c));
    students.forEach((s) => {
      if (s.className) set.add(s.className.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students]);

  // Filtered students list
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchSearch =
        searchQuery.trim() === '' ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.className.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.studyYear.toLowerCase().includes(searchQuery.toLowerCase());

      const matchClass =
        selectedClassFilter === 'all' || s.className.toLowerCase() === selectedClassFilter.toLowerCase();

      const matchYear =
        selectedYearFilter === 'all' || s.studyYear.toLowerCase() === selectedYearFilter.toLowerCase();

      return matchSearch && matchClass && matchYear;
    });
  }, [students, searchQuery, selectedClassFilter, selectedYearFilter]);

  // Real-time parsed student names for class-by-class import
  const parsedClassNames = useMemo(() => {
    if (!bulkNamesText.trim()) return [];
    const lines = bulkNamesText.split('\n');
    const result: string[] = [];

    lines.forEach((line) => {
      const cleaned = sanitizeStudentName(line);
      if (cleaned.length > 0) {
        result.push(cleaned);
      }
    });

    return result;
  }, [bulkNamesText]);

  // Handle single student submit
  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !className.trim()) return;

    const detection = detectStudyYearFromClass(className, language);
    const finalClass = detection.normalizedClass || className.trim();
    const finalYear = studyYear.trim() || detection.year || 'Tingkatan 3';

    addStudent({
      name: name.trim(),
      className: finalClass,
      studyYear: finalYear,
    });

    setSingleSuccessMsg(
      language === 'bm'
        ? `Pelajar "${name.trim()}" (${finalClass} • ${finalYear}) berjaya didaftarkan!`
        : `Student "${name.trim()}" (${finalClass} • ${finalYear}) registered successfully!`
    );
    setName('');
    setClassName('');
    setStudyYear('');

    setTimeout(() => setSingleSuccessMsg(''), 4000);
  };

  // Handle Class-by-Class bulk import (NO COMMAS REQUIRED!)
  const handleClassByClassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBulkErrorMsg('');
    setBulkSuccessMsg('');

    if (!activeClass) {
      setBulkErrorMsg(t.bulkNoClassSelected || 'Sila pilih kelas sasaran terlebih dahulu.');
      return;
    }

    if (parsedClassNames.length === 0) {
      setBulkErrorMsg(t.bulkNoValidMsg || 'Sila masukkan sekurang-kurangnya satu nama pelajar.');
      return;
    }

    const finalYear = activeClassDetection.year || 'Tingkatan 3';
    const studentsToAdd = parsedClassNames.map((stdName) => ({
      name: stdName,
      className: activeClassDetection.normalizedClass || activeClass,
      studyYear: finalYear,
    }));

    const addedCount = bulkAddStudents(studentsToAdd);

    setBulkSuccessMsg(
      language === 'bm'
        ? `${addedCount} orang pelajar berjaya didaftarkan ke dalam Kelas ${activeClass} (${finalYear})!`
        : `${addedCount} students successfully registered into Class ${activeClass} (${finalYear})!`
    );

    setBulkNamesText('');
  };

  // Handle mixed bulk submit (Name, Class format)
  const handleMixedBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMixedErrors([]);
    setBulkSuccessMsg('');
    setBulkErrorMsg('');

    const lines = mixedBulkText.split('\n');
    const validEntries: Array<{ name: string; className: string; studyYear: string }> = [];
    const errors: Array<{ line: number; text: string; reason: string }> = [];

    lines.forEach((lineStr, index) => {
      const lineNum = index + 1;
      const trimmed = lineStr.trim();
      if (!trimmed) return;

      let parts: string[] = [];
      if (trimmed.includes('\t')) {
        parts = trimmed.split('\t').map((p) => p.trim());
      } else if (trimmed.includes(';')) {
        parts = trimmed.split(';').map((p) => p.trim());
      } else {
        parts = trimmed.split(',').map((p) => p.trim());
      }

      parts = parts.filter((p) => p.length > 0);

      if (parts.length < 2) {
        errors.push({
          line: lineNum,
          text: trimmed,
          reason:
            language === 'bm'
              ? 'Sila nyatakan sekurang-kurangnya: Nama, Kelas'
              : 'Format must be at least: Name, Class',
        });
        return;
      }

      const pName = sanitizeStudentName(parts[0]);
      const pClass = parts[1];
      const pYear = parts[2];

      if (!pName || !pClass) {
        errors.push({
          line: lineNum,
          text: trimmed,
          reason: language === 'bm' ? 'Nama atau Kelas kosong.' : 'Name or Class cannot be empty.',
        });
        return;
      }

      const detection = detectStudyYearFromClass(pClass, language);
      const normalizedClass = detection.normalizedClass || pClass;
      let finalYear = pYear ? pYear.trim() : detection.year || 'Tingkatan 3';

      validEntries.push({
        name: pName,
        className: normalizedClass,
        studyYear: finalYear,
      });
    });

    setMixedErrors(errors);

    if (validEntries.length > 0) {
      const added = bulkAddStudents(validEntries);
      setBulkSuccessMsg(
        language === 'bm'
          ? `${added} ${t.bulkSuccessMsg}`
          : `${added} ${t.bulkSuccessMsg}`
      );
      if (errors.length === 0) {
        setMixedBulkText('');
      }
    }
  };

  const handleDelete = (student: Student) => {
    setStudentToDelete(student);
  };

  // Export current list to CSV
  const handleExportCSV = () => {
    const headers = ['Nama', 'Kelas', 'Tahun/Tingkatan', 'Kesalahan Bulan Semasa'];
    const rows = filteredStudents.map((s) => [
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.className}"`,
      `"${s.studyYear}"`,
      getStudentCurrentMonthCount(s.id),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Namelist_Pelajar_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div id="page-namelist" className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-500" />
            <span>{t.namelistTitle}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t.namelistDesc}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-blue-500" />
            <span>Eksport CSV</span>
          </button>
        </div>
      </div>

      {/* Top Container: Toggle between Bulk Add (Class by Class) and Single Add */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-1.5">
          <button
            type="button"
            onClick={() => setAddMode('bulk')}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              addMode === 'bulk'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t.bulkAddTitle}</span>
          </button>

          <button
            type="button"
            onClick={() => setAddMode('single')}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              addMode === 'single'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.singleAddTitle}</span>
          </button>
        </div>

        {/* 1. BULK ADD TAB (CLASS-BY-CLASS NO COMMAS NEEDED) */}
        {addMode === 'bulk' ? (
          <div className="p-5 sm:p-6 space-y-5">
            {/* Mode Switcher: Class-by-Class (Default) vs Mixed */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span className="text-slate-500 dark:text-slate-400">Mod Import:</span>
                <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setBulkMode('class-by-class')}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer font-medium ${
                      bulkMode === 'class-by-class'
                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.bulkSelectClassModeTitle || 'Ikut Kelas (Tanpa Koma)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkMode('mixed')}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer font-medium ${
                      bulkMode === 'mixed'
                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.bulkMixedModeTitle || 'Format Campuran (Nama, Kelas)'}
                  </button>
                </div>
              </div>

              {bulkMode === 'class-by-class' && (
                <button
                  type="button"
                  onClick={() => setBulkNamesText(SAMPLE_CLASS_NAMES_TEXT)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-medium text-xs border border-blue-200 dark:border-blue-900 transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  <span>{t.loadSampleBulk || 'Isi Contoh Nama Murid'}</span>
                </button>
              )}
            </div>

            {/* CLASS-BY-CLASS FORM (THE USER-REQUESTED MODE) */}
            {bulkMode === 'class-by-class' ? (
              <form onSubmit={handleClassByClassSubmit} className="space-y-4">
                {/* Step 1: Select Target Class */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                        1
                      </div>
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                        {t.targetClassLabel || 'Pilih Kelas Sasaran (Target Class)'}
                      </h4>
                    </div>

                    {/* Active Selected Class Summary Badge */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Kelas Aktif:</span>
                      <span className="px-3 py-1 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs shadow-xs flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        <span>{activeClass}</span>
                        <span className="text-[11px] font-normal text-blue-100">
                          ({activeClassDetection.year || 'Tingkatan 3'})
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Grid of School Classes */}
                  <div className="space-y-2.5 pt-1">
                    {/* Tingkatan 3 (C30 - C39) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          Tingkatan 3 / Year 9 (C30 – C39):
                        </span>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                        {TINGKATAN_3_CLASSES.map((c) => {
                          const isSelected = selectedTargetClass === c && !customTargetClass;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setSelectedTargetClass(c);
                                setCustomTargetClass('');
                              }}
                              className={`py-1.5 px-1 rounded-lg text-xs font-mono font-bold text-center border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs scale-105 ring-2 ring-emerald-300 dark:ring-emerald-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300'
                              }`}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tingkatan 4 (A41-A45 & S41-S47) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400">
                          Tingkatan 4 (A41–A45 Sastera & S41–S47 Sains):
                        </span>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-12 gap-1.5">
                        {/* Arts */}
                        {TINGKATAN_4_ARTS_CLASSES.map((c) => {
                          const isSelected = selectedTargetClass === c && !customTargetClass;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setSelectedTargetClass(c);
                                setCustomTargetClass('');
                              }}
                              className={`py-1.5 px-1 rounded-lg text-xs font-mono font-bold text-center border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs scale-105 ring-2 ring-blue-300 dark:ring-blue-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300'
                              }`}
                              title="Tingkatan 4 - Sastera"
                            >
                              {c}
                            </button>
                          );
                        })}
                        {/* Science */}
                        {TINGKATAN_4_SCIENCE_CLASSES.map((c) => {
                          const isSelected = selectedTargetClass === c && !customTargetClass;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setSelectedTargetClass(c);
                                setCustomTargetClass('');
                              }}
                              className={`py-1.5 px-1 rounded-lg text-xs font-mono font-bold text-center border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs scale-105 ring-2 ring-blue-300 dark:ring-blue-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300'
                              }`}
                              title="Tingkatan 4 - Sains"
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tingkatan 5 (A51-A55 & S51-S57) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
                          Tingkatan 5 (A51–A55 Sastera & S51–S57 Sains):
                        </span>
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-12 gap-1.5">
                        {/* Arts */}
                        {TINGKATAN_5_ARTS_CLASSES.map((c) => {
                          const isSelected = selectedTargetClass === c && !customTargetClass;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setSelectedTargetClass(c);
                                setCustomTargetClass('');
                              }}
                              className={`py-1.5 px-1 rounded-lg text-xs font-mono font-bold text-center border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs scale-105 ring-2 ring-indigo-300 dark:ring-indigo-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:border-indigo-300'
                              }`}
                              title="Tingkatan 5 - Sastera"
                            >
                              {c}
                            </button>
                          );
                        })}
                        {/* Science */}
                        {TINGKATAN_5_SCIENCE_CLASSES.map((c) => {
                          const isSelected = selectedTargetClass === c && !customTargetClass;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setSelectedTargetClass(c);
                                setCustomTargetClass('');
                              }}
                              className={`py-1.5 px-1 rounded-lg text-xs font-mono font-bold text-center border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs scale-105 ring-2 ring-indigo-300 dark:ring-indigo-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:border-indigo-300'
                              }`}
                              title="Tingkatan 5 - Sains"
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Paste Student Names (NO COMMAS NEEDED) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                        2
                      </div>
                      <label className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        Tampal Senarai Nama Murid untuk Kelas{' '}
                        <span className="text-blue-600 font-mono underline">{activeClass}</span>
                      </label>
                    </div>

                    <span className="text-xs text-slate-500 font-medium">
                      {parsedClassNames.length} {t.bulkNamesDetected || 'nama murid dikesan'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.bulkInstruction ||
                      'Tampal atau taip satu nama pada setiap baris. Tiada tanda koma atau kod kelas diperlukan!'}
                  </p>

                  <textarea
                    rows={7}
                    value={bulkNamesText}
                    onChange={(e) => setBulkNamesText(e.target.value)}
                    placeholder={t.bulkPlaceholder}
                    className="w-full font-mono text-xs sm:text-sm p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-y"
                  />
                </div>

                {/* Live Name Preview Cards if names are entered */}
                {parsedClassNames.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-slate-800/60 border border-blue-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-blue-600" />
                        <span>
                          Pratonton ({parsedClassNames.length} murid akan didaftar ke{' '}
                          <strong>
                            {activeClass} • {activeClassDetection.year}
                          </strong>
                          ):
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1 pr-1">
                      {parsedClassNames.map((nm, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs border border-blue-100 dark:border-slate-750 shadow-2xs font-medium flex items-center gap-1"
                        >
                          <span className="text-[10px] text-slate-400 font-mono">{idx + 1}.</span>
                          <span>{nm}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Error Banner */}
                {bulkErrorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{bulkErrorMsg}</span>
                  </div>
                )}

                {/* Success Banner */}
                {bulkSuccessMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{bulkSuccessMsg}</span>
                  </div>
                )}

                {/* Submit Button */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500">
                    Sasaran: <strong>{activeClass}</strong> ({activeClassDetection.year || 'Tingkatan 3'})
                  </span>

                  <button
                    type="submit"
                    disabled={parsedClassNames.length === 0}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer"
                  >
                    <ListPlus className="w-4 h-4" />
                    <span>
                      {language === 'bm'
                        ? `Muat Naik ${parsedClassNames.length || ''} Murid ke Kelas ${activeClass}`
                        : `Import ${parsedClassNames.length || ''} Students into Class ${activeClass}`}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              /* MIXED FORMAT SUBMIT (Name, Class) */
              <form onSubmit={handleMixedBulkSubmit} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    Format: <strong>Nama, Kelas</strong> (cth. <code>Muhammad Danial, S51</code>).
                    Tingkatan 3/4/5 dikesan automatik mengikut kod kelas.
                  </div>
                </div>

                <textarea
                  rows={7}
                  value={mixedBulkText}
                  onChange={(e) => setMixedBulkText(e.target.value)}
                  placeholder={t.bulkMixedPlaceholder}
                  className="w-full font-mono text-xs sm:text-sm p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-y"
                />

                {mixedErrors.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-rose-800 dark:text-rose-300 font-bold text-xs">
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      <span>Ralat Format ({mixedErrors.length}):</span>
                    </div>
                    {mixedErrors.map((err, i) => (
                      <div key={i} className="text-[11px] text-rose-700 dark:text-rose-300">
                        Baris {err.line}: "{err.text}" — {err.reason}
                      </div>
                    ))}
                  </div>
                )}

                {bulkSuccessMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{bulkSuccessMsg}</span>
                  </div>
                )}

                <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="submit"
                    disabled={!mixedBulkText.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-all shadow-xs cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Muat Naik Pukal Campuran</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* 2. SINGLE STUDENT FORM */
          <form onSubmit={handleSingleSubmit} className="p-5 sm:p-6 space-y-4">
            {singleSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-xs flex items-center gap-2 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{singleSuccessMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Full Name */}
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.nameLabel} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              {/* Class Selection with Autocomplete */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>{t.classLabel} *</span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-normal">
                    (C30-C39, A41-A45, S41-S47, A51-A55, S51-S57)
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    list="school-class-options"
                    value={className}
                    onChange={(e) => handleClassChange(e.target.value.toUpperCase())}
                    placeholder={t.classPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono"
                    required
                  />
                  <datalist id="school-class-options">
                    <optgroup label="Tingkatan 3 / Year 9 (C30 - C39)">
                      {TINGKATAN_3_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c} (Tingkatan 3 / Year 9)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Tingkatan 4 Sastera (A41 - A45)">
                      {TINGKATAN_4_ARTS_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c} (Tingkatan 4 - Sastera)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Tingkatan 4 Sains (S41 - S47)">
                      {TINGKATAN_4_SCIENCE_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c} (Tingkatan 4 - Sains)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Tingkatan 5 Sastera (A51 - A55)">
                      {TINGKATAN_5_ARTS_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c} (Tingkatan 5 - Sastera)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Tingkatan 5 Sains (S51 - S57)">
                      {TINGKATAN_5_SCIENCE_CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c} (Tingkatan 5 - Sains)
                        </option>
                      ))}
                    </optgroup>
                  </datalist>
                </div>
              </div>

              {/* Study Year */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>{t.yearLabel} *</span>
                  {studyYear && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>{t.autoDetectedYear || 'Auto'}</span>
                    </span>
                  )}
                </label>
                <select
                  value={studyYear}
                  onChange={(e) => setStudyYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">-- Pilih Tingkatan / Tahun --</option>
                  <option value="Tingkatan 3">Tingkatan 3 / Year 9 (C30–C39)</option>
                  <option value="Tingkatan 4">Tingkatan 4 (A41–A45, S41–S47)</option>
                  <option value="Tingkatan 5">Tingkatan 5 (A51–A55, S51–S57)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-xs cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t.btnAddStudent}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-xs"
          />
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Year Filter Buttons */}
          <div className="flex items-center bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSelectedYearFilter('all')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                selectedYearFilter === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setSelectedYearFilter('Tingkatan 3')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                selectedYearFilter.toLowerCase().includes('tingkatan 3') ||
                selectedYearFilter.toLowerCase().includes('year 9')
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Tingkatan 3
            </button>
            <button
              type="button"
              onClick={() => setSelectedYearFilter('Tingkatan 4')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                selectedYearFilter.toLowerCase().includes('tingkatan 4')
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Tingkatan 4
            </button>
            <button
              type="button"
              onClick={() => setSelectedYearFilter('Tingkatan 5')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                selectedYearFilter.toLowerCase().includes('tingkatan 5')
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Tingkatan 5
            </button>
          </div>

          {/* Class Selector Dropdown */}
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="text-xs bg-transparent text-slate-700 dark:text-slate-300 font-medium focus:outline-hidden cursor-pointer"
            >
              <option value="all">{t.filterClassAll}</option>
              <optgroup label="Tingkatan 3 / Year 9">
                {TINGKATAN_3_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Tingkatan 4 Sastera (A41-A45)">
                {TINGKATAN_4_ARTS_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Tingkatan 4 Sains (S41-S47)">
                {TINGKATAN_4_SCIENCE_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Tingkatan 5 Sastera (A51-A55)">
                {TINGKATAN_5_ARTS_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Tingkatan 5 Sains (S51-S57)">
                {TINGKATAN_5_SCIENCE_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              {uniqueClasses
                .filter((c) => !ALL_SCHOOL_CLASSES.includes(c as any))
                .map((c) => (
                  <option key={c} value={c}>
                    {c} (Lain-lain)
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* Live-Updating Students Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {language === 'bm' ? 'Senarai Pelajar Berdaftar' : 'Registered Students Directory'}
            </h3>
            <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-400">
              {filteredStudents.length} {language === 'bm' ? 'orang' : 'students'}
            </span>
          </div>

          {students.length > 0 && (
            <button
              id="btn-clear-all-students-trigger"
              type="button"
              onClick={() => setIsClearAllModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/80 transition-colors shadow-xs cursor-pointer ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{language === 'bm' ? 'Kosongkan Semua Pelajar' : 'Clear All Students'}</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">{t.tableHeaderName}</th>
                <th className="py-3 px-4">{t.tableHeaderClass}</th>
                <th className="py-3 px-4">{t.tableHeaderYear}</th>
                <th className="py-3 px-4 text-center">{t.tableHeaderOffences}</th>
                <th className="py-3 px-4 text-right">{t.tableHeaderActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 dark:text-slate-500">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p>{t.noStudentsFound}</p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  const monthOffences = getStudentCurrentMonthCount(student.id);
                  const isWarning = monthOffences >= 3;

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        <div className="flex items-center gap-2">
                          <span>{student.name}</span>
                          {isWarning && (
                            <span
                              title={
                                language === 'bm'
                                  ? 'Amaran 3+ Kesalahan Bulan Ini'
                                  : '3+ Offences Warning'
                              }
                              className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-0.5"
                            >
                              <ShieldAlert className="w-3 h-3 text-amber-600" />
                              <span>3+</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 font-mono text-xs font-bold">
                          {student.className}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-medium">
                          {student.studyYear}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(student.id);
                            setActivePage('report');
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold transition-transform hover:scale-105 cursor-pointer ${
                            monthOffences > 0
                              ? isWarning
                                ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                                : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          }`}
                          title="Klik untuk semak laporan kesalahan"
                        >
                          {monthOffences} {language === 'bm' ? 'kesalahan' : 'offences'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingStudent(student)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t.btnEdit}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(student)}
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

      {/* Edit Student Modal */}
      <EditStudentModal
        student={editingStudent}
        isOpen={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
      />

      {/* Pop-up screen saying Sure or Cancel for Delete Student */}
      <ConfirmDeleteModal
        isOpen={Boolean(studentToDelete)}
        student={studentToDelete}
        language={language}
        onCancel={() => setStudentToDelete(null)}
        onConfirm={() => {
          if (studentToDelete) {
            deleteStudent(studentToDelete.id);
            setStudentToDelete(null);
          }
        }}
      />

      {/* Pop-up screen for Clearing All Students */}
      <ConfirmClearAllStudentsModal
        isOpen={isClearAllModalOpen}
        totalStudents={students.length}
        language={language}
        onCancel={() => setIsClearAllModalOpen(false)}
        onConfirm={async () => {
          await clearAllStudents();
          setIsClearAllModalOpen(false);
        }}
      />
    </div>
  );
};
