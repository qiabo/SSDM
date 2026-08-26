export type Language = 'bm' | 'en';
export type Theme = 'dark' | 'light';

export type SeverityLevel = 'low' | 'medium' | 'high';

export interface Student {
  id: string;
  name: string;
  className: string; // e.g. 5 Amanah, 4 Cemerlang
  studyYear: string; // e.g. Tingkatan 5, Tahun 6
  studentIdNumber?: string; // Optional matric/registry ID
  createdAt: string;
}

export interface PenaltyType {
  id: string;
  nameBm: string;
  nameEn: string;
  descriptionBm?: string;
  descriptionEn?: string;
  severity: SeverityLevel;
  demeritPoints?: number;
}

export interface PenaltyItemEntry {
  typeId: string;
  typeName: string;
  count: number;
  severity: SeverityLevel;
}

export interface PenaltyRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentClass: string;
  studentYear: string;
  date: string; // YYYY-MM-DD
  items: PenaltyItemEntry[];
  totalCount: number;
  notes?: string;
  prefectName?: string;
  session?: 'Pagi' | 'Petang' | 'Morning' | 'Afternoon';
  createdAt: string;
}

export interface DisciplinaryAction {
  id: string;
  studentId: string;
  studentName: string;
  date: string; // YYYY-MM-DD
  actionTypeBm: string;
  actionTypeEn: string;
  officerName: string; // Teacher or Head Prefect
  notes: string;
  status: 'pending' | 'resolved' | 'monitoring';
  createdAt: string;
}

export type PeriodFilter = 'week' | 'month' | 'year';

export type ActivePage = 'namelist' | 'types' | 'record' | 'report';

export type UserRole = 'admin' | 'prefect';

export interface AuthSettings {
  adminPassword: string;
  prefectPassword: string;
  updatedAt: string;
}
