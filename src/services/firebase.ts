import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch,
  getDocs,
  Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Student, PenaltyType, PenaltyRecord, DisciplinaryAction, AuthSettings } from '../types';
import {
  MOCK_STUDENT_IDS,
  MOCK_STUDENT_NAMES,
  MOCK_RECORD_IDS,
  MOCK_ACTION_IDS,
} from '../data/initialData';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection test on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline, using offline cache.');
      return false;
    }
    // Expected if 'test/connection' does not exist, connection is still active
    return true;
  }
}

// Collection Names
export const COLLECTIONS = {
  STUDENTS: 'students',
  PENALTY_TYPES: 'penaltyTypes',
  PENALTY_RECORDS: 'penaltyRecords',
  DISCIPLINARY_ACTIONS: 'disciplinaryActions',
  SYSTEM_CONFIG: 'systemConfig',
} as const;

// Firestore real-time listeners
export function subscribeToStudents(
  onSuccess: (students: Student[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = COLLECTIONS.STUDENTS;
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: Student[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Student);
      });
      // Sort by createdAt descending
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onSuccess(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError) onError(e as Error);
      }
    }
  );
}

export function subscribeToPenaltyTypes(
  onSuccess: (types: PenaltyType[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = COLLECTIONS.PENALTY_TYPES;
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: PenaltyType[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as PenaltyType);
      });
      onSuccess(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError) onError(e as Error);
      }
    }
  );
}

export function subscribeToPenaltyRecords(
  onSuccess: (records: PenaltyRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = COLLECTIONS.PENALTY_RECORDS;
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: PenaltyRecord[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as PenaltyRecord);
      });
      // Sort by createdAt / date descending
      list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
      onSuccess(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError) onError(e as Error);
      }
    }
  );
}

export function subscribeToDisciplinaryActions(
  onSuccess: (actions: DisciplinaryAction[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = COLLECTIONS.DISCIPLINARY_ACTIONS;
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: DisciplinaryAction[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as DisciplinaryAction);
      });
      list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
      onSuccess(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError) onError(e as Error);
      }
    }
  );
}

// Mutation Helpers
export async function saveStudentToCloud(student: Student): Promise<void> {
  const path = `${COLLECTIONS.STUDENTS}/${student.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.STUDENTS, student.id), student);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentFromCloud(studentId: string): Promise<void> {
  const path = `${COLLECTIONS.STUDENTS}/${studentId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.STUDENTS, studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllStudentsFromCloud(): Promise<void> {
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.STUDENTS));
    if (snap.empty) return;
    const docs = snap.docs;
    const batchSize = 400;
    for (let i = 0; i < docs.length; i += batchSize) {
      const batch = writeBatch(db);
      const chunk = docs.slice(i, i + batchSize);
      chunk.forEach((d) => {
        batch.delete(d.ref);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, COLLECTIONS.STUDENTS);
  }
}

export async function savePenaltyTypeToCloud(type: PenaltyType): Promise<void> {
  const path = `${COLLECTIONS.PENALTY_TYPES}/${type.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.PENALTY_TYPES, type.id), type);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePenaltyTypeFromCloud(typeId: string): Promise<void> {
  const path = `${COLLECTIONS.PENALTY_TYPES}/${typeId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.PENALTY_TYPES, typeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePenaltyRecordToCloud(record: PenaltyRecord): Promise<void> {
  const path = `${COLLECTIONS.PENALTY_RECORDS}/${record.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.PENALTY_RECORDS, record.id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePenaltyRecordFromCloud(recordId: string): Promise<void> {
  const path = `${COLLECTIONS.PENALTY_RECORDS}/${recordId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.PENALTY_RECORDS, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveDisciplinaryActionToCloud(action: DisciplinaryAction): Promise<void> {
  const path = `${COLLECTIONS.DISCIPLINARY_ACTIONS}/${action.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.DISCIPLINARY_ACTIONS, action.id), action);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDisciplinaryActionFromCloud(actionId: string): Promise<void> {
  const path = `${COLLECTIONS.DISCIPLINARY_ACTIONS}/${actionId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.DISCIPLINARY_ACTIONS, actionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Bulk seed or import helpers
export async function batchSaveStudents(students: Student[]): Promise<void> {
  if (students.length === 0) return;
  const batch = writeBatch(db);
  students.forEach((student) => {
    const ref = doc(db, COLLECTIONS.STUDENTS, student.id);
    batch.set(ref, student);
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.STUDENTS);
  }
}

export async function batchSavePenaltyTypes(types: PenaltyType[]): Promise<void> {
  if (types.length === 0) return;
  const batch = writeBatch(db);
  types.forEach((item) => {
    const ref = doc(db, COLLECTIONS.PENALTY_TYPES, item.id);
    batch.set(ref, item);
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.PENALTY_TYPES);
  }
}

export async function batchSavePenaltyRecords(records: PenaltyRecord[]): Promise<void> {
  if (records.length === 0) return;
  const batch = writeBatch(db);
  records.forEach((item) => {
    const ref = doc(db, COLLECTIONS.PENALTY_RECORDS, item.id);
    batch.set(ref, item);
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.PENALTY_RECORDS);
  }
}

export async function batchSaveDisciplinaryActions(actions: DisciplinaryAction[]): Promise<void> {
  if (actions.length === 0) return;
  const batch = writeBatch(db);
  actions.forEach((item) => {
    const ref = doc(db, COLLECTIONS.DISCIPLINARY_ACTIONS, item.id);
    batch.set(ref, item);
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.DISCIPLINARY_ACTIONS);
  }
}

// Auth Settings (Passcodes for Admin & Office-Bearing Prefects)
export const AUTH_SETTINGS_DOC_ID = 'authSettings';

export function subscribeToAuthSettings(
  onSuccess: (settings: AuthSettings | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = COLLECTIONS.SYSTEM_CONFIG;
  const docRef = doc(db, path, AUTH_SETTINGS_DOC_ID);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        onSuccess(snapshot.data() as AuthSettings);
      } else {
        onSuccess(null);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        if (onError) onError(e as Error);
      }
    }
  );
}

export async function saveAuthSettingsToCloud(settings: AuthSettings): Promise<void> {
  const path = COLLECTIONS.SYSTEM_CONFIG;
  try {
    await setDoc(doc(db, path, AUTH_SETTINGS_DOC_ID), settings);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Check if database is initialized
export async function isCloudDatabaseEmpty(): Promise<boolean> {
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.STUDENTS));
    return snap.empty;
  } catch (error) {
    console.error('Error checking cloud database count:', error);
    return false;
  }
}

// Permanently purge any preloaded mock sample students and mock penalty records
export async function purgeMockSampleDataFromCloud(): Promise<void> {
  try {
    // 1. Purge Mock Students
    const studentSnap = await getDocs(collection(db, COLLECTIONS.STUDENTS));
    const mockStudentDocIdsToDelete = new Set<string>();

    studentSnap.docs.forEach((d) => {
      const data = d.data() as Student;
      if (
        MOCK_STUDENT_IDS.includes(d.id) ||
        MOCK_STUDENT_IDS.includes(data.id) ||
        MOCK_STUDENT_NAMES.includes(data.name)
      ) {
        mockStudentDocIdsToDelete.add(d.id);
      }
    });

    for (const docId of mockStudentDocIdsToDelete) {
      await deleteDoc(doc(db, COLLECTIONS.STUDENTS, docId)).catch(() => {});
    }

    // 2. Purge Mock Records
    const recordSnap = await getDocs(collection(db, COLLECTIONS.PENALTY_RECORDS));
    const mockRecordDocIdsToDelete = new Set<string>();

    recordSnap.docs.forEach((d) => {
      const data = d.data() as PenaltyRecord;
      if (
        MOCK_RECORD_IDS.includes(d.id) ||
        MOCK_RECORD_IDS.includes(data.id) ||
        mockStudentDocIdsToDelete.has(data.studentId) ||
        MOCK_STUDENT_IDS.includes(data.studentId) ||
        MOCK_STUDENT_NAMES.includes(data.studentName)
      ) {
        mockRecordDocIdsToDelete.add(d.id);
      }
    });

    for (const docId of mockRecordDocIdsToDelete) {
      await deleteDoc(doc(db, COLLECTIONS.PENALTY_RECORDS, docId)).catch(() => {});
    }

    // 3. Purge Mock Disciplinary Actions
    const actionSnap = await getDocs(collection(db, COLLECTIONS.DISCIPLINARY_ACTIONS));
    const mockActionDocIdsToDelete = new Set<string>();

    actionSnap.docs.forEach((d) => {
      const data = d.data() as DisciplinaryAction;
      if (
        MOCK_ACTION_IDS.includes(d.id) ||
        MOCK_ACTION_IDS.includes(data.id) ||
        mockStudentDocIdsToDelete.has(data.studentId) ||
        MOCK_STUDENT_IDS.includes(data.studentId) ||
        MOCK_STUDENT_NAMES.includes(data.studentName)
      ) {
        mockActionDocIdsToDelete.add(d.id);
      }
    });

    for (const docId of mockActionDocIdsToDelete) {
      await deleteDoc(doc(db, COLLECTIONS.DISCIPLINARY_ACTIONS, docId)).catch(() => {});
    }
  } catch (error) {
    console.warn('Notice while purging mock sample data from cloud:', error);
  }
}
