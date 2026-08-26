export interface SchoolClassInfo {
  code: string;
  year: 'Tingkatan 3' | 'Tingkatan 4' | 'Tingkatan 5';
  yearEn: 'Form 3 / Year 9' | 'Form 4 / Year 10' | 'Form 5 / Year 11';
  stream?: 'Arts / Sastera' | 'Science / Sains' | 'General';
  descriptionBm?: string;
  descriptionEn?: string;
}

// Tingkatan 3: C30 to C39 (10 classes)
export const TINGKATAN_3_CLASSES = [
  'C30',
  'C31',
  'C32',
  'C33',
  'C34',
  'C35',
  'C36',
  'C37',
  'C38',
  'C39',
] as const;

// Tingkatan 4: A41-A45 & S41-S47 (12 classes)
export const TINGKATAN_4_ARTS_CLASSES = ['A41', 'A42', 'A43', 'A44', 'A45'] as const;
export const TINGKATAN_4_SCIENCE_CLASSES = [
  'S41',
  'S42',
  'S43',
  'S44',
  'S45',
  'S46',
  'S47',
] as const;
export const TINGKATAN_4_CLASSES = [
  ...TINGKATAN_4_ARTS_CLASSES,
  ...TINGKATAN_4_SCIENCE_CLASSES,
] as const;

// Tingkatan 5: A51-A55 & S51-S57 (12 classes)
export const TINGKATAN_5_ARTS_CLASSES = ['A51', 'A52', 'A53', 'A54', 'A55'] as const;
export const TINGKATAN_5_SCIENCE_CLASSES = [
  'S51',
  'S52',
  'S53',
  'S54',
  'S55',
  'S56',
  'S57',
] as const;
export const TINGKATAN_5_CLASSES = [
  ...TINGKATAN_5_ARTS_CLASSES,
  ...TINGKATAN_5_SCIENCE_CLASSES,
] as const;

// All 34 standard school classes
export const ALL_SCHOOL_CLASSES = [
  ...TINGKATAN_3_CLASSES,
  ...TINGKATAN_4_CLASSES,
  ...TINGKATAN_5_CLASSES,
] as const;

/**
 * Automatically infers the Study Year from a Class code.
 * Example:
 *  - C30 -> 'Tingkatan 3'
 *  - A42 -> 'Tingkatan 4'
 *  - S45 -> 'Tingkatan 4'
 *  - A53 -> 'Tingkatan 5'
 *  - S57 -> 'Tingkatan 5'
 */
export function detectStudyYearFromClass(
  rawClassName: string,
  lang: 'bm' | 'en' = 'bm'
): { year: string; normalizedClass: string; isRecognized: boolean } {
  if (!rawClassName) {
    return { year: '', normalizedClass: '', isRecognized: false };
  }

  const clean = rawClassName.trim().toUpperCase().replace(/\s+/g, '');

  // Check C30 - C39 (Tingkatan 3 / Year 9)
  const c3Match = clean.match(/^C3([0-9])$/i);
  if (c3Match) {
    const digit = parseInt(c3Match[1], 10);
    if (digit >= 0 && digit <= 9) {
      return {
        normalizedClass: `C3${digit}`,
        year: lang === 'bm' ? 'Tingkatan 3' : 'Tingkatan 3 / Year 9',
        isRecognized: true,
      };
    }
  }

  // Check A41 - A45 (Tingkatan 4 Arts)
  const a4Match = clean.match(/^A4([1-5])$/i);
  if (a4Match) {
    return {
      normalizedClass: `A4${a4Match[1]}`,
      year: 'Tingkatan 4',
      isRecognized: true,
    };
  }

  // Check S41 - S47 (Tingkatan 4 Science)
  const s4Match = clean.match(/^S4([1-7])$/i);
  if (s4Match) {
    return {
      normalizedClass: `S4${s4Match[1]}`,
      year: 'Tingkatan 4',
      isRecognized: true,
    };
  }

  // Check A51 - A55 (Tingkatan 5 Arts)
  const a5Match = clean.match(/^A5([1-5])$/i);
  if (a5Match) {
    return {
      normalizedClass: `A5${a5Match[1]}`,
      year: 'Tingkatan 5',
      isRecognized: true,
    };
  }

  // Check S51 - S57 (Tingkatan 5 Science)
  const s5Match = clean.match(/^S5([1-7])$/i);
  if (s5Match) {
    return {
      normalizedClass: `S5${s5Match[1]}`,
      year: 'Tingkatan 5',
      isRecognized: true,
    };
  }

  // Heuristic for general Form 3, 4, 5
  if (clean.includes('3') || clean.includes('T3') || clean.includes('F3')) {
    return { normalizedClass: rawClassName.trim(), year: 'Tingkatan 3', isRecognized: false };
  }
  if (clean.includes('4') || clean.includes('T4') || clean.includes('F4')) {
    return { normalizedClass: rawClassName.trim(), year: 'Tingkatan 4', isRecognized: false };
  }
  if (clean.includes('5') || clean.includes('T5') || clean.includes('F5')) {
    return { normalizedClass: rawClassName.trim(), year: 'Tingkatan 5', isRecognized: false };
  }

  return {
    normalizedClass: rawClassName.trim(),
    year: '',
    isRecognized: false,
  };
}

/**
 * Cleans a line of raw text into a purified student name by stripping:
 * - Leading numbering: '1.', '1)', '1 -', '01.', '#1'
 * - Leading bullets: '•', '-', '*', '→'
 * - Trailing punctuation/spaces
 */
export function sanitizeStudentName(rawLine: string): string {
  if (!rawLine) return '';
  let cleaned = rawLine.trim();

  // Strip leading bullets/dashes
  cleaned = cleaned.replace(/^[\s•\-*→#]+\s*/, '');

  // Strip leading numbers e.g. "1.", "1)", "1 - ", "01.", "1/ "
  cleaned = cleaned.replace(/^\d+[\.\)\/\-:]\s*/, '');

  // Strip leading numbering without dot if followed by space and letters e.g. "1 Ahmad"
  cleaned = cleaned.replace(/^\d+\s+/, '');

  return cleaned.trim();
}

export const SAMPLE_CLASS_NAMES_TEXT = `Muhammad Danial bin Farhan
Ahmad Faiz bin Shahril
Nurul Ain binti Zakaria
Tan Wei Lun
Kavitha a/p Maniam
Chloe Lim Jia Hui
Harith Iskandar bin Zulkifli
Siti Sarah binti Mustapha
Adam Rayyan bin Haziq
Darren Tan Jing Sheng
Nur Irdina binti Roslan
Alif Firdaus bin Zamri`;

export const SAMPLE_BULK_DATA_TEXT = `Muhammad Danial bin Farhan, S51
Nurul Ain binti Zakaria, A41
Tan Wei Lun, S42
Kavitha a/p Maniam, C32
Ahmad Faiz bin Shahril, S51
Chloe Lim Jia Hui, A45
Harith Iskandar bin Zulkifli, C35
Siti Sarah binti Mustapha, C30
Adam Rayyan bin Haziq, S47
Darren Tan Jing Sheng, A54
Nur Irdina binti Roslan, C38
Alif Firdaus bin Zamri, S56`;
