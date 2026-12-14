import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Student,
  PenaltyType,
  PenaltyRecord,
  DisciplinaryAction,
  Language,
  Theme,
  PeriodFilter,
  ActivePage,
  UserRole,
  AuthSettings,
} from '../types';
import {
  initialStudents,
  initialPenaltyTypes,
  initialPenaltyRecords,
  initialDisciplinaryActions,
  MOCK_STUDENT_IDS,
  MOCK_STUDENT_NAMES,
  MOCK_RECORD_IDS,
  MOCK_ACTION_IDS,
} from '../data/initialData';
import { translations } from '../translations';
import {
  testConnection,
  subscribeToStudents,
  subscribeToPenaltyTypes,
  subscribeToPenaltyRecords,
  subscribeToDisciplinaryActions,
  subscribeToAuthSettings,
  saveAuthSettingsToCloud,
  saveStudentToCloud,
  deleteStudentFromCloud,
  clearAllStudentsFromCloud,
  savePenaltyTypeToCloud,
  deletePenaltyTypeFromCloud,
  savePenaltyRecordToCloud,
  deletePenaltyRecordFromCloud,
  saveDisciplinaryActionToCloud,
  deleteDisciplinaryActionFromCloud,
  batchSaveStudents,
  batchSavePenaltyTypes,
  batchSavePenaltyRecords,
  batchSaveDisciplinaryActions,
  isCloudDatabaseEmpty,
  purgeMockSampleDataFromCloud,
} from '../services/firebase';

interface OffenceBreakdown {
  typeId: string;
  typeName: string;
  count: number;
  percentage: number;
}

interface MonthlyTrendItem {
  monthKey: string; // e.g. "2026-08"
  monthName: string; // e.g. "Ogos" or "August"
  count: number;
}

interface CloudStatus {
  isConnected: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  error: string | null;
}

interface AppContextType {
  // State
  language: Language;
  theme: Theme;
  activePage: ActivePage;
  selectedStudentId: string | null;
  students: Student[];
  penaltyTypes: PenaltyType[];
  penaltyRecords: PenaltyRecord[];
  disciplinaryActions: DisciplinaryAction[];
  cloudStatus: CloudStatus;

  // Role & Authentication State
  currentUserRole: UserRole | null;
  authSettings: AuthSettings;
  isChangePasswordOpen: boolean;

  // Translations
  t: (typeof translations)['bm'];

  // Actions
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setActivePage: (page: ActivePage) => void;
  setSelectedStudentId: (id: string | null) => void;
  setIsChangePasswordOpen: (open: boolean) => void;

  // Auth Actions
  login: (role: UserRole, passwordAttempt: string) => { success: boolean; error?: string };
  logout: () => void;
  updatePasswords: (newSettings: { adminPassword?: string; prefectPassword?: string }) => Promise<void>;

  // Student actions
  addStudent: (student: Omit<Student, 'id' | 'createdAt'>) => Student;
  bulkAddStudents: (newStudents: Array<{ name: string; className: string; studyYear: string }>) => number;
  updateStudent: (id: string, updated: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  clearAllStudents: () => Promise<void>;

  // Penalty Types actions
  addPenaltyType: (type: Omit<PenaltyType, 'id'>) => PenaltyType;
  updatePenaltyType: (id: string, updated: Partial<PenaltyType>) => void;
  deletePenaltyType: (id: string) => void;
  resetPenaltyTypesToDefault: () => void;

  // Penalty Records actions
  addPenaltyRecord: (record: Omit<PenaltyRecord, 'id' | 'createdAt'>) => PenaltyRecord;
  bulkAddPenaltyRecords: (records: Array<Omit<PenaltyRecord, 'id' | 'createdAt'>>) => PenaltyRecord[];
  updatePenaltyRecord: (id: string, updated: Partial<PenaltyRecord>) => void;
  removeOffenceFromRecord: (recordId: string, itemIndex: number) => void;
  deletePenaltyRecord: (id: string) => void;

  // Disciplinary Actions
  addDisciplinaryAction: (action: Omit<DisciplinaryAction, 'id' | 'createdAt'>) => DisciplinaryAction;
  deleteDisciplinaryAction: (id: string) => void;

  // Analytics & Warning helpers
  getStudentOffencesInPeriod: (
    studentId: string,
    period: PeriodFilter,
    customReferenceDate?: Date
  ) => {
    records: PenaltyRecord[];
    totalCount: number;
    breakdown: OffenceBreakdown[];
  };
  getStudentCurrentMonthCount: (studentId: string) => number;
  isStudentOnWarning: (studentId: string) => boolean;
  studentsOnWarningCount: number;
  todayTotalRecordsCount: number;
  getMonthlyTrendsForStudent: (studentId: string) => MonthlyTrendItem[];
  resetAllDataToSample: () => Promise<void>;
  forceCloudSync: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  LANG: 'prefect_hub_lang',
  THEME: 'prefect_hub_theme',
  ROLE: 'prefect_hub_role_v1',
  AUTH_SETTINGS: 'prefect_hub_auth_settings_v1',
  STUDENTS: 'prefect_hub_students_v1',
  TYPES: 'prefect_hub_types_v1',
  RECORDS: 'prefect_hub_records_v1',
  ACTIONS: 'prefect_hub_actions_v1',
};

const DEFAULT_AUTH_SETTINGS: AuthSettings = {
  adminPassword: 'admin123',
  prefectPassword: 'prefect123',
  updatedAt: new Date().toISOString(),
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Language state
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LANG);
    return saved === 'en' ? 'en' : 'bm'; // Default is Bahasa Malaysia
  });

  // 2. Theme state
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'light' ? 'light' : 'dark';
  });

  // 3. Role & Authentication state
  const [currentUserRole, setCurrentUserRole] = useState<UserRole | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.ROLE);
    if (saved === 'admin' || saved === 'prefect') {
      return saved;
    }
    return null; // Require password authentication on launch
  });

  const [authSettings, setAuthSettings] = useState<AuthSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTH_SETTINGS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_AUTH_SETTINGS;
  });

  const [isChangePasswordOpenState, setIsChangePasswordOpenState] = useState(false);
  const isChangePasswordOpen = currentUserRole === 'admin' ? isChangePasswordOpenState : false;

  const setIsChangePasswordOpen = useCallback((isOpen: boolean) => {
    if (isOpen && currentUserRole !== 'admin') {
      return;
    }
    setIsChangePasswordOpenState(isOpen);
  }, [currentUserRole]);

  // 4. Navigation state
  const [activePageState, setActivePageState] = useState<ActivePage>(() => {
    const savedRole = localStorage.getItem(STORAGE_KEYS.ROLE);
    if (savedRole === 'prefect') return 'record';
    return 'namelist';
  });

  // Guard activePage: Prefect role is strictly locked to 'record'
  const activePage: ActivePage = currentUserRole === 'prefect' ? 'record' : activePageState;

  const setActivePage = useCallback((page: ActivePage) => {
    if (currentUserRole === 'prefect') {
      // Force prefect to stay on record page only
      setActivePageState('record');
      return;
    }
    setActivePageState(page);
  }, [currentUserRole]);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  // 4. Data states initialized from local storage or initial defaults
  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STUDENTS);
      if (saved) {
        const parsed: Student[] = JSON.parse(saved);
        const filtered = parsed.filter(
          (s) => !MOCK_STUDENT_IDS.includes(s.id) && !MOCK_STUDENT_NAMES.includes(s.name)
        );
        return filtered;
      }
    } catch {}
    return [];
  });

  const [penaltyTypes, setPenaltyTypes] = useState<PenaltyType[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TYPES);
      if (saved) return JSON.parse(saved);
    } catch {}
    return initialPenaltyTypes;
  });

  const [penaltyRecords, setPenaltyRecords] = useState<PenaltyRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.RECORDS);
      if (saved) {
        const parsed: PenaltyRecord[] = JSON.parse(saved);
        const filtered = parsed.filter(
          (r) =>
            !MOCK_RECORD_IDS.includes(r.id) &&
            !MOCK_STUDENT_IDS.includes(r.studentId) &&
            !MOCK_STUDENT_NAMES.includes(r.studentName)
        );
        return filtered;
      }
    } catch {}
    return [];
  });

  const [disciplinaryActions, setDisciplinaryActions] = useState<DisciplinaryAction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIONS);
      if (saved) {
        const parsed: DisciplinaryAction[] = JSON.parse(saved);
        const filtered = parsed.filter(
          (a) =>
            !MOCK_ACTION_IDS.includes(a.id) &&
            !MOCK_STUDENT_IDS.includes(a.studentId) &&
            !MOCK_STUDENT_NAMES.includes(a.studentName)
        );
        return filtered;
      }
    } catch {}
    return [];
  });

  // 5. Cloud synchronization status
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>({
    isConnected: true,
    isSyncing: false,
    lastSyncedAt: null,
    error: null,
  });

  const isInitializedRef = useRef(false);

  // Setup Real-time Firestore Subscriptions & Initial Auto-Seed / Purge Mock Data
  useEffect(() => {
    let unsubs: Array<() => void> = [];

    const initializeCloud = async () => {
      setCloudStatus((prev) => ({ ...prev, isSyncing: true }));
      try {
        await testConnection();

        // 1. Permanently purge any pre-loaded demo mock records & mock students
        await purgeMockSampleDataFromCloud();

        const isEmpty = await isCloudDatabaseEmpty();
        if (isEmpty) {
          // Cloud database is brand new; save initial penalty types if present
          if (penaltyTypes.length > 0) {
            await batchSavePenaltyTypes(penaltyTypes);
          }
        }

        // Subscribe to real-time updates from cloud
        const unsubStudents = subscribeToStudents((cloudStudents) => {
          const validStudents = cloudStudents.filter(
            (s) => !MOCK_STUDENT_IDS.includes(s.id) && !MOCK_STUDENT_NAMES.includes(s.name)
          );
          setStudents(validStudents);
          localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(validStudents));

          setCloudStatus((prev) => ({
            ...prev,
            isConnected: true,
            isSyncing: false,
            lastSyncedAt: new Date(),
            error: null,
          }));
        });

        const unsubTypes = subscribeToPenaltyTypes((cloudTypes) => {
          if (cloudTypes.length > 0) {
            setPenaltyTypes(cloudTypes);
            localStorage.setItem(STORAGE_KEYS.TYPES, JSON.stringify(cloudTypes));
          }
          setCloudStatus((prev) => ({
            ...prev,
            isConnected: true,
            isSyncing: false,
            lastSyncedAt: new Date(),
          }));
        });

        const unsubRecords = subscribeToPenaltyRecords((cloudRecords) => {
          const validRecords = cloudRecords.filter(
            (r) =>
              !MOCK_RECORD_IDS.includes(r.id) &&
              !MOCK_STUDENT_IDS.includes(r.studentId) &&
              !MOCK_STUDENT_NAMES.includes(r.studentName)
          );
          setPenaltyRecords(validRecords);
          localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(validRecords));
          setCloudStatus((prev) => ({
            ...prev,
            isConnected: true,
            isSyncing: false,
            lastSyncedAt: new Date(),
          }));
        });

        const unsubActions = subscribeToDisciplinaryActions((cloudActions) => {
          const validActions = cloudActions.filter(
            (a) =>
              !MOCK_ACTION_IDS.includes(a.id) &&
              !MOCK_STUDENT_IDS.includes(a.studentId) &&
              !MOCK_STUDENT_NAMES.includes(a.studentName)
          );
          setDisciplinaryActions(validActions);
          localStorage.setItem(STORAGE_KEYS.ACTIONS, JSON.stringify(validActions));
          setCloudStatus((prev) => ({
            ...prev,
            isConnected: true,
            isSyncing: false,
            lastSyncedAt: new Date(),
          }));
        });

        const unsubAuth = subscribeToAuthSettings((cloudAuth) => {
          if (cloudAuth) {
            setAuthSettings(cloudAuth);
            localStorage.setItem(STORAGE_KEYS.AUTH_SETTINGS, JSON.stringify(cloudAuth));
          } else {
            // First time cloud initialization for auth
            saveAuthSettingsToCloud(DEFAULT_AUTH_SETTINGS).catch(console.error);
          }
        });

        unsubs = [unsubStudents, unsubTypes, unsubRecords, unsubActions, unsubAuth];
        isInitializedRef.current = true;
      } catch (err: any) {
        console.warn('Firebase initialization notice:', err);
        setCloudStatus((prev) => ({
          ...prev,
          isConnected: false,
          isSyncing: false,
          error: err?.message || 'Sync offline',
        }));
      }
    };

    initializeCloud();

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, []);

  // Update selectedStudentId if current selection is invalid
  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  // Persist language and theme to local storage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LANG, language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Synchronously persist core data entities to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TYPES, JSON.stringify(penaltyTypes));
  }, [penaltyTypes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(penaltyRecords));
  }, [penaltyRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIONS, JSON.stringify(disciplinaryActions));
  }, [disciplinaryActions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AUTH_SETTINGS, JSON.stringify(authSettings));
  }, [authSettings]);

  // Current translation getter
  const t = translations[language];

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'bm' ? 'en' : 'bm'));
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // --- Student operations (Optimistic + Cloud Firestore Sync) ---
  const addStudent = (studentData: Omit<Student, 'id' | 'createdAt'>): Student => {
    const newStudent: Student = {
      ...studentData,
      id: `std-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    // 1. Optimistic local update
    setStudents((prev) => [newStudent, ...prev]);
    // 2. Cloud Firestore write
    saveStudentToCloud(newStudent).catch((err) => {
      console.error('Failed to sync student to cloud:', err);
    });
    return newStudent;
  };

  const bulkAddStudents = (
    newStudents: Array<{ name: string; className: string; studyYear: string }>
  ): number => {
    if (!newStudents.length) return 0;
    const timestamp = new Date().toISOString();
    const createdList: Student[] = newStudents.map((s, index) => ({
      id: `std-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 6)}`,
      name: s.name.trim(),
      className: s.className.trim(),
      studyYear: s.studyYear.trim(),
      createdAt: timestamp,
    }));

    setStudents((prev) => [...createdList, ...prev]);
    batchSaveStudents(createdList).catch((err) => {
      console.error('Failed to batch sync students to cloud:', err);
    });
    return createdList.length;
  };

  const updateStudent = (id: string, updated: Partial<Student>) => {
    setStudents((prev) =>
      prev.map((student) => {
        if (student.id === id) {
          const updatedStudent = { ...student, ...updated };
          saveStudentToCloud(updatedStudent).catch((err) =>
            console.error('Failed to update student in cloud:', err)
          );

          if (updated.name || updated.className || updated.studyYear) {
            // Update records and actions snapshot for integrity
            setPenaltyRecords((recs) =>
              recs.map((r) => {
                if (r.studentId === id) {
                  const updatedRec = {
                    ...r,
                    studentName: updated.name ?? r.studentName,
                    studentClass: updated.className ?? r.studentClass,
                    studentYear: updated.studyYear ?? r.studentYear,
                  };
                  savePenaltyRecordToCloud(updatedRec).catch(console.error);
                  return updatedRec;
                }
                return r;
              })
            );
            setDisciplinaryActions((acts) =>
              acts.map((a) => {
                if (a.studentId === id) {
                  const updatedAct = { ...a, studentName: updated.name ?? a.studentName };
                  saveDisciplinaryActionToCloud(updatedAct).catch(console.error);
                  return updatedAct;
                }
                return a;
              })
            );
          }
          return updatedStudent;
        }
        return student;
      })
    );
  };

  const deleteStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
    deleteStudentFromCloud(id).catch((err) => console.error('Failed to delete student from cloud:', err));

    // Cascade delete associated penalty records
    penaltyRecords
      .filter((r) => r.studentId === id)
      .forEach((r) => deletePenaltyRecordFromCloud(r.id).catch(console.error));
    setPenaltyRecords((prev) => prev.filter((r) => r.studentId !== id));

    // Cascade delete associated disciplinary actions
    disciplinaryActions
      .filter((a) => a.studentId === id)
      .forEach((a) => deleteDisciplinaryActionFromCloud(a.id).catch(console.error));
    setDisciplinaryActions((prev) => prev.filter((a) => a.studentId !== id));

    if (selectedStudentId === id) {
      setSelectedStudentId(null);
    }
  };

  const clearAllStudents = async () => {
    setStudents([]);
    setPenaltyRecords([]);
    setDisciplinaryActions([]);
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.ACTIONS, JSON.stringify([]));
    setSelectedStudentId(null);
    try {
      await clearAllStudentsFromCloud();
    } catch (err) {
      console.error('Failed to clear students from cloud:', err);
    }
  };

  // --- Penalty Types operations ---
  const addPenaltyType = (typeData: Omit<PenaltyType, 'id'>): PenaltyType => {
    const newType: PenaltyType = {
      ...typeData,
      id: `type-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    };
    setPenaltyTypes((prev) => [...prev, newType]);
    savePenaltyTypeToCloud(newType).catch((err) => console.error('Failed to save penalty type to cloud:', err));
    return newType;
  };

  const updatePenaltyType = (id: string, updated: Partial<PenaltyType>) => {
    setPenaltyTypes((prev) =>
      prev.map((type) => {
        if (type.id === id) {
          const updatedType = { ...type, ...updated };
          savePenaltyTypeToCloud(updatedType).catch((err) =>
            console.error('Failed to update penalty type in cloud:', err)
          );
          return updatedType;
        }
        return type;
      })
    );
  };

  const deletePenaltyType = (id: string) => {
    setPenaltyTypes((prev) => prev.filter((t) => t.id !== id));
    deletePenaltyTypeFromCloud(id).catch((err) => console.error('Failed to delete penalty type from cloud:', err));
  };

  const resetPenaltyTypesToDefault = () => {
    setPenaltyTypes(initialPenaltyTypes);
    batchSavePenaltyTypes(initialPenaltyTypes).catch(console.error);
  };

  // --- Penalty Records operations ---
  const addPenaltyRecord = (
    recordData: Omit<PenaltyRecord, 'id' | 'createdAt'>
  ): PenaltyRecord => {
    const calculatedTotal = Array.isArray(recordData.items) && recordData.items.length > 0
      ? recordData.items.reduce((sum, item) => sum + (Number(item.count) || 1), 0)
      : Number(recordData.totalCount) || 1;

    const newRecord: PenaltyRecord = {
      ...recordData,
      totalCount: calculatedTotal,
      id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setPenaltyRecords((prev) => [newRecord, ...prev]);
    savePenaltyRecordToCloud(newRecord).catch((err) => console.error('Failed to save record to cloud:', err));
    return newRecord;
  };

  const bulkAddPenaltyRecords = (
    recordsData: Array<Omit<PenaltyRecord, 'id' | 'createdAt'>>
  ): PenaltyRecord[] => {
    if (recordsData.length === 0) return [];
    const nowStr = new Date().toISOString();
    const newRecords: PenaltyRecord[] = recordsData.map((recordData, idx) => {
      const calculatedTotal =
        Array.isArray(recordData.items) && recordData.items.length > 0
          ? recordData.items.reduce((sum, item) => sum + (Number(item.count) || 1), 0)
          : Number(recordData.totalCount) || 1;

      return {
        ...recordData,
        totalCount: calculatedTotal,
        id: `rec-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        createdAt: nowStr,
      };
    });

    setPenaltyRecords((prev) => [...newRecords, ...prev]);
    batchSavePenaltyRecords(newRecords).catch((err) =>
      console.error('Failed to save bulk records to cloud:', err)
    );
    return newRecords;
  };

  const updatePenaltyRecord = (id: string, updated: Partial<PenaltyRecord>) => {
    setPenaltyRecords((prev) =>
      prev.map((rec) => {
        if (rec.id === id) {
          const newItems = updated.items !== undefined ? updated.items : rec.items;
          const calculatedTotal = Array.isArray(newItems) && newItems.length > 0
            ? newItems.reduce((sum, item) => sum + (Number(item.count) || 1), 0)
            : Number(updated.totalCount ?? rec.totalCount) || 0;

          const updatedRec: PenaltyRecord = {
            ...rec,
            ...updated,
            items: newItems,
            totalCount: calculatedTotal,
          };

          savePenaltyRecordToCloud(updatedRec).catch((err) =>
            console.error('Failed to update penalty record in cloud:', err)
          );
          return updatedRec;
        }
        return rec;
      })
    );
  };

  const removeOffenceFromRecord = (recordId: string, itemIndex: number) => {
    setPenaltyRecords((prev) => {
      const target = prev.find((r) => r.id === recordId);
      if (!target) return prev;

      const newItems = target.items.filter((_, idx) => idx !== itemIndex);
      if (newItems.length === 0) {
        // If all offence items in the record are removed, delete the entire record
        deletePenaltyRecordFromCloud(recordId).catch((err) =>
          console.error('Failed to delete empty record from cloud:', err)
        );
        return prev.filter((r) => r.id !== recordId);
      }

      const calculatedTotal = newItems.reduce((acc, curr) => acc + (Number(curr.count) || 1), 0);
      const updatedRec: PenaltyRecord = {
        ...target,
        items: newItems,
        totalCount: calculatedTotal,
      };

      savePenaltyRecordToCloud(updatedRec).catch((err) =>
        console.error('Failed to update record in cloud after offence removal:', err)
      );
      return prev.map((r) => (r.id === recordId ? updatedRec : r));
    });
  };

  const deletePenaltyRecord = (id: string) => {
    setPenaltyRecords((prev) => prev.filter((r) => r.id !== id));
    deletePenaltyRecordFromCloud(id).catch((err) => console.error('Failed to delete record from cloud:', err));
  };

  // --- Disciplinary Actions operations ---
  const addDisciplinaryAction = (
    actionData: Omit<DisciplinaryAction, 'id' | 'createdAt'>
  ): DisciplinaryAction => {
    const newAction: DisciplinaryAction = {
      ...actionData,
      id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setDisciplinaryActions((prev) => [newAction, ...prev]);
    saveDisciplinaryActionToCloud(newAction).catch((err) =>
      console.error('Failed to save disciplinary action to cloud:', err)
    );
    return newAction;
  };

  const deleteDisciplinaryAction = (id: string) => {
    setDisciplinaryActions((prev) => prev.filter((a) => a.id !== id));
    deleteDisciplinaryActionFromCloud(id).catch((err) =>
      console.error('Failed to delete disciplinary action from cloud:', err)
    );
  };

  // --- Analytics & Period Helpers ---
  const getStudentOffencesInPeriod = (
    studentId: string,
    period: PeriodFilter,
    customRefDate = new Date()
  ) => {
    const studentRecords = penaltyRecords.filter((r) => r.studentId === studentId);

    const now = customRefDate;
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const filtered = studentRecords.filter((rec) => {
      if (!rec.date) return false;
      const parts = rec.date.split('-');
      if (parts.length < 2) return false;

      const recYear = parseInt(parts[0], 10);
      const recMonth = parseInt(parts[1], 10) - 1;

      if (period === 'year') {
        return recYear === currentYear;
      }

      if (period === 'month') {
        return recYear === currentYear && recMonth === currentMonth;
      }

      if (period === 'week') {
        const recDay = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
        const targetDate = new Date(recYear, recMonth, recDay);
        const diffTime = now.getTime() - targetDate.getTime();
        const diffDays = diffTime / (1000 * 3600 * 24);
        return diffDays >= -1 && diffDays <= 7;
      }

      return true;
    });

    // Group filtered records by date to enforce rule:
    // When in the same day, there are two (or more) of the same penalty, only count as one, while keeping all records!
    let totalCount = 0;
    const typeCountMap: Record<string, { name: string; count: number }> = {};

    const dateMap = new Map<string, PenaltyRecord[]>();
    filtered.forEach((rec) => {
      if (!rec.date) return;
      const l = dateMap.get(rec.date) || [];
      l.push(rec);
      dateMap.set(rec.date, l);
    });

    dateMap.forEach((dayRecs) => {
      const seenOnDay = new Set<string>();
      dayRecs.forEach((rec) => {
        if (Array.isArray(rec.items) && rec.items.length > 0) {
          rec.items.forEach((item) => {
            const key = item.typeId || item.typeName;
            if (!seenOnDay.has(key)) {
              seenOnDay.add(key);
              totalCount += 1;
              if (!typeCountMap[item.typeId]) {
                typeCountMap[item.typeId] = {
                  name: item.typeName,
                  count: 0,
                };
              }
              typeCountMap[item.typeId].count += 1;
            }
          });
        } else if (rec.notes || Number(rec.totalCount) > 0) {
          const key = rec.notes || 'general';
          if (!seenOnDay.has(key)) {
            seenOnDay.add(key);
            totalCount += 1;
          }
        }
      });
    });

    const breakdown: OffenceBreakdown[] = Object.entries(typeCountMap).map(
      ([typeId, data]) => ({
        typeId,
        typeName: data.name,
        count: data.count,
        percentage: totalCount > 0 ? Math.round((data.count / totalCount) * 100) : 0,
      })
    );

    breakdown.sort((a, b) => b.count - a.count);

    return {
      records: filtered,
      totalCount,
      breakdown,
    };
  };

  const getStudentCurrentMonthCount = (studentId: string): number => {
    const { totalCount } = getStudentOffencesInPeriod(studentId, 'month');
    return totalCount;
  };

  const isStudentOnWarning = (studentId: string): boolean => {
    return getStudentCurrentMonthCount(studentId) >= 3;
  };

  const studentsOnWarningCount = useMemo(() => {
    let count = 0;
    students.forEach((s) => {
      if (getStudentCurrentMonthCount(s.id) >= 3) {
        count++;
      }
    });
    return count;
  }, [students, penaltyRecords]);

  const todayTotalRecordsCount = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return penaltyRecords.filter((r) => r.date === todayStr).length;
  }, [penaltyRecords]);

  const getMonthlyTrendsForStudent = (studentId: string): MonthlyTrendItem[] => {
    const months = [
      { key: '01', bm: 'Jan', en: 'Jan' },
      { key: '02', bm: 'Feb', en: 'Feb' },
      { key: '03', bm: 'Mac', en: 'Mar' },
      { key: '04', bm: 'Apr', en: 'Apr' },
      { key: '05', bm: 'Mei', en: 'May' },
      { key: '06', bm: 'Jun', en: 'Jun' },
      { key: '07', bm: 'Jul', en: 'Jul' },
      { key: '08', bm: 'Ogos', en: 'Aug' },
      { key: '09', bm: 'Sep', en: 'Sep' },
      { key: '10', bm: 'Okt', en: 'Oct' },
      { key: '11', bm: 'Nov', en: 'Nov' },
      { key: '12', bm: 'Dis', en: 'Dec' },
    ];

    const currentYear = new Date().getFullYear().toString();
    const studentRecords = penaltyRecords.filter(
      (r) => r.studentId === studentId && r.date.startsWith(currentYear)
    );

    return months.map((m) => {
      const monthPrefix = `${currentYear}-${m.key}`;
      const matchingRecs = studentRecords.filter((r) => r.date.startsWith(monthPrefix));
      const mDateMap = new Map<string, PenaltyRecord[]>();
      matchingRecs.forEach((r) => {
        if (!r.date) return;
        const l = mDateMap.get(r.date) || [];
        l.push(r);
        mDateMap.set(r.date, l);
      });
      let monthTotal = 0;
      mDateMap.forEach((dayRecs) => {
        const seenOnDay = new Set<string>();
        dayRecs.forEach((r) => {
          if (Array.isArray(r.items) && r.items.length > 0) {
            r.items.forEach((it) => {
              const k = it.typeId || it.typeName;
              if (!seenOnDay.has(k)) {
                seenOnDay.add(k);
                monthTotal += 1;
              }
            });
          } else if (r.notes || Number(r.totalCount) > 0) {
            const k = r.notes || 'general';
            if (!seenOnDay.has(k)) {
              seenOnDay.add(k);
              monthTotal += 1;
            }
          }
        });
      });
      return {
        monthKey: monthPrefix,
        monthName: language === 'bm' ? m.bm : m.en,
        count: monthTotal,
      };
    });
  };

  const resetAllDataToSample = async () => {
    setStudents([]);
    setPenaltyTypes(initialPenaltyTypes);
    setPenaltyRecords([]);
    setDisciplinaryActions([]);

    await Promise.all([
      clearAllStudentsFromCloud(),
      batchSavePenaltyTypes(initialPenaltyTypes),
    ]);
  };

  const forceCloudSync = async () => {
    setCloudStatus((prev) => ({ ...prev, isSyncing: true }));
    try {
      await Promise.all([
        batchSaveStudents(students),
        batchSavePenaltyTypes(penaltyTypes),
        batchSavePenaltyRecords(penaltyRecords),
        batchSaveDisciplinaryActions(disciplinaryActions),
      ]);
      setCloudStatus((prev) => ({
        ...prev,
        isConnected: true,
        isSyncing: false,
        lastSyncedAt: new Date(),
        error: null,
      }));
    } catch (err: any) {
      setCloudStatus((prev) => ({
        ...prev,
        isSyncing: false,
        error: err?.message || 'Sync failed',
      }));
    }
  };

  // Authentication & Role Operations
  const login = (role: UserRole, passwordAttempt: string): { success: boolean; error?: string } => {
    const trimmedAttempt = passwordAttempt.trim();
    if (!trimmedAttempt) {
      return { success: false, error: language === 'bm' ? 'Sila masukkan kata laluan.' : 'Please enter password.' };
    }

    if (role === 'admin') {
      const correct = authSettings.adminPassword || DEFAULT_AUTH_SETTINGS.adminPassword;
      if (trimmedAttempt === correct) {
        setCurrentUserRole('admin');
        localStorage.setItem(STORAGE_KEYS.ROLE, 'admin');
        return { success: true };
      } else {
        return { success: false, error: t.invalidPassword };
      }
    } else if (role === 'prefect') {
      const correct = authSettings.prefectPassword || DEFAULT_AUTH_SETTINGS.prefectPassword;
      if (trimmedAttempt === correct) {
        setCurrentUserRole('prefect');
        localStorage.setItem(STORAGE_KEYS.ROLE, 'prefect');
        setActivePageState('record');
        return { success: true };
      } else {
        return { success: false, error: t.invalidPassword };
      }
    }

    return { success: false, error: t.invalidPassword };
  };

  const logout = () => {
    setCurrentUserRole(null);
    localStorage.removeItem(STORAGE_KEYS.ROLE);
  };

  const updatePasswords = async (newSettings: { adminPassword?: string; prefectPassword?: string }): Promise<void> => {
    if (currentUserRole !== 'admin') {
      throw new Error(t.adminOnlyAuthNotice);
    }

    const updated: AuthSettings = {
      adminPassword: newSettings.adminPassword !== undefined ? newSettings.adminPassword : authSettings.adminPassword,
      prefectPassword: newSettings.prefectPassword !== undefined ? newSettings.prefectPassword : authSettings.prefectPassword,
      updatedAt: new Date().toISOString(),
    };

    setAuthSettings(updated);
    localStorage.setItem(STORAGE_KEYS.AUTH_SETTINGS, JSON.stringify(updated));

    try {
      await saveAuthSettingsToCloud(updated);
    } catch (err) {
      console.error('Failed to sync auth settings to cloud:', err);
    }
  };

  return (
    <AppContext.Provider
      value={{
        language,
        theme,
        activePage,
        selectedStudentId,
        students,
        penaltyTypes,
        penaltyRecords,
        disciplinaryActions,
        cloudStatus,
        currentUserRole,
        authSettings,
        isChangePasswordOpen,
        t,
        setLanguage,
        toggleLanguage,
        setTheme,
        toggleTheme,
        setActivePage,
        setSelectedStudentId,
        setIsChangePasswordOpen,
        login,
        logout,
        updatePasswords,
        addStudent,
        bulkAddStudents,
        updateStudent,
        deleteStudent,
        clearAllStudents,
        addPenaltyType,
        updatePenaltyType,
        deletePenaltyType,
        resetPenaltyTypesToDefault,
        addPenaltyRecord,
        bulkAddPenaltyRecords,
        updatePenaltyRecord,
        removeOffenceFromRecord,
        deletePenaltyRecord,
        addDisciplinaryAction,
        deleteDisciplinaryAction,
        getStudentOffencesInPeriod,
        getStudentCurrentMonthCount,
        isStudentOnWarning,
        studentsOnWarningCount,
        todayTotalRecordsCount,
        getMonthlyTrendsForStudent,
        resetAllDataToSample,
        forceCloudSync,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
