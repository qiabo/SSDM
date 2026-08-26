import { Student, PenaltyType, PenaltyRecord, DisciplinaryAction } from '../types';

export const MOCK_STUDENT_IDS = [
  'std-1',
  'std-2',
  'std-3',
  'std-4',
  'std-5',
  'std-6',
  'std-7',
  'std-8',
];

export const MOCK_STUDENT_NAMES = [
  'Muhammad Danial bin Farhan',
  'Nurul Ain binti Zakaria',
  'Tan Wei Lun',
  'Kavitha a/p Maniam',
  'Ahmad Faiz bin Shahril',
  'Chloe Lim Jia Hui',
  'Harith Iskandar bin Zulkifli',
  'Siti Sarah binti Mustapha',
];

export const MOCK_RECORD_IDS = [
  'rec-1',
  'rec-2',
  'rec-3',
  'rec-4',
  'rec-5',
  'rec-6',
  'rec-7',
];

export const MOCK_ACTION_IDS = ['act-1'];

export const initialStudents: Student[] = [];

export const initialPenaltyTypes: PenaltyType[] = [
  {
    id: 'type-1',
    nameBm: 'Lewat ke sekolah',
    nameEn: 'Late to school',
    descriptionBm: 'Hadir ke kawasan sekolah selepas 7:30 pagi',
    descriptionEn: 'Arriving at school compound after 7:30 AM',
    severity: 'low',
    demeritPoints: 2,
  },
  {
    id: 'type-2',
    nameBm: 'Tidak pakai tag nama / tali leher',
    nameEn: 'Missing name tag / school tie',
    descriptionBm: 'Pakaian seragam tidak lengkap mengikut etika sekolah',
    descriptionEn: 'Incomplete school uniform etiquette',
    severity: 'low',
    demeritPoints: 1,
  },
  {
    id: 'type-3',
    nameBm: 'Ponteng kelas / perhimpunan',
    nameEn: 'Skipping class / assembly',
    descriptionBm: 'Tidak berada di dalam kelas tanpa kebenaran guru semasa pdpc',
    descriptionEn: 'Absence from classroom or assembly without teacher permission',
    severity: 'medium',
    demeritPoints: 5,
  },
  {
    id: 'type-4',
    nameBm: 'Rambut tidak kemas / berfesyen',
    nameEn: 'Untidy / non-compliant haircut',
    descriptionBm: 'Rambut panjang melebihi kolar atau berfesyen melampau',
    descriptionEn: 'Hair length exceeding collar or unauthorized styling',
    severity: 'low',
    demeritPoints: 2,
  },
  {
    id: 'type-5',
    nameBm: 'Penggunaan telefon tanpa kebenaran',
    nameEn: 'Unauthorized smartphone use',
    descriptionBm: 'Menggunakan peranti digital semasa sesi persekolahan',
    descriptionEn: 'Using digital device during school hours without permit',
    severity: 'medium',
    demeritPoints: 5,
  },
  {
    id: 'type-6',
    nameBm: 'Keluar kawasan sekolah tanpa izin',
    nameEn: 'Leaving school compound unauthorized',
    descriptionBm: 'Keluar dari pintu pagar sekolah semasa waktu persekolahan',
    descriptionEn: 'Leaving school premises during school hours without pass',
    severity: 'high',
    demeritPoints: 10,
  },
  {
    id: 'type-7',
    nameBm: 'Vape / Merokok',
    nameEn: 'Vaping / Smoking',
    descriptionBm: 'Membawa atau menggunakan rokok elektronik atau tembakau',
    descriptionEn: 'Possession or usage of e-cigarettes or tobacco',
    severity: 'high',
    demeritPoints: 15,
  },
];

// Helper to get formatted date string relative to current time (August 2026)
const todayStr = '2026-08-16';
const yesterdayStr = '2026-08-15';
const fiveDaysAgoStr = '2026-08-11';
const twoWeeksAgoStr = '2026-08-04';
const lastMonthStr = '2026-07-22';
const earlyYearStr = '2026-03-14';

export const initialPenaltyRecords: PenaltyRecord[] = [];

export const initialDisciplinaryActions: DisciplinaryAction[] = [];
