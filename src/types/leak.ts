export type LeakStatus = 'pending' | 'in_progress' | 'resolved';

export type LeakSeverity = 'low' | 'moderate' | 'critical' | 'resolved';

export type PhotoStage = 'before' | 'during' | 'after';

export interface LeakPhoto {
  id: string;
  url: string;
  stage: PhotoStage;
  caption: string;
  addedAt: string;
  driveFileId?: string;
  driveUrl?: string;
}

export interface LeakPoint {
  id: string;
  dma: string;
  no: string;
  workDetails: string;
  pipeType?: string;
  pipeSize?: string;
  pipeSpec: string;
  repairMethod: string;
  locationName: string;
  lat: number | null;
  lng: number | null;
  status?: LeakStatus;
  severity: LeakSeverity;
  technician: string;
  photos: LeakPhoto[];
  reportDate: string;
  reportedAt: string;
  updatedAt: string;
}

export const DMA_OPTIONS: string[] = Array.from(
  {length: 20},
  (_, i) => `DMA-${String(i + 1).padStart(2, '0')}`
);

export const TECHNICIAN_TEAM_OPTIONS: string[] = Array.from(
  {length: 26},
  (_, i) => `ทีมช่างซ่อม ${String.fromCharCode(65 + i)}`
);

export const PIPE_TYPE_OPTIONS = [
  'PB',
  'A/C',
  'HDPE',
  'SP',
  'PVC',
  'G/S',
] as const;

export const PIPE_SIZE_OPTIONS = [
  '20 มม.',
  '25 มม.',
  '40 มม.',
  '50 มม.',
  '63 มม.',
  '100 มม.',
  '110 มม.',
  '150 มม.',
  '160 มม.',
  '200 มม.',
  '225 มม.',
  '250 มม.',
  '300 มม.',
  '315 มม.',
  '400 มม.',
  '450 มม.',
  '500 มม.',
  '560 มม.',
  '630 มม.',
  '710 มม.',
  '800 มม.',
] as const;

export const SEVERITY_ORDER: LeakSeverity[] = [
  'low',
  'moderate',
  'critical',
  'resolved',
];

export const ACTIVE_SEVERITY_ORDER: LeakSeverity[] = [
  'low',
  'moderate',
  'critical',
];

export const SEVERITY_LABELS: Record<LeakSeverity, string> = {
  low: 'ต่ำ (ซึมเล็กน้อย)',
  moderate: 'ปานกลาง (มีน้ำซึมขัง)',
  critical: 'วิกฤต (น้ำพุ่งแรง)',
  resolved: 'ซ่อมแล้วเสร็จ',
};

export const SEVERITY_SHORT_LABELS: Record<LeakSeverity, string> = {
  low: 'ต่ำ (ซึมเล็กน้อย)',
  moderate: 'ปานกลาง (มีน้ำซึมขัง)',
  critical: 'วิกฤต (น้ำพุ่งแรง)',
  resolved: 'ซ่อมแล้วเสร็จ',
};

export const PHOTO_STAGE_LABELS: Record<PhotoStage, string> = {
  before: 'ก่อนซ่อม',
  during: 'ระหว่างซ่อม',
  after: 'หลังซ่อม',
};

export const SEVERITY_COLORS: Record<
  LeakSeverity,
  {
    pinBg: string;
    pinBorder: string;
    pinGlyphColor: string;
    hex: string;
    text: string;
    dot: string;
    badge: string;
  }
> = {
  low: {
    pinBg: '#EAB308',
    pinBorder: '#A16207',
    pinGlyphColor: '#FFFFFF',
    hex: '#EAB308',
    text: 'text-yellow-700',
    dot: 'bg-yellow-500',
    badge: 'bg-yellow-50 border-yellow-300 text-yellow-800',
  },
  moderate: {
    pinBg: '#F97316',
    pinBorder: '#C2410C',
    pinGlyphColor: '#FFFFFF',
    hex: '#F97316',
    text: 'text-orange-700',
    dot: 'bg-orange-500',
    badge: 'bg-orange-50 border-orange-300 text-orange-800',
  },
  critical: {
    pinBg: '#DC2626',
    pinBorder: '#991B1B',
    pinGlyphColor: '#FFFFFF',
    hex: '#DC2626',
    text: 'text-red-700',
    dot: 'bg-red-600',
    badge: 'bg-red-50 border-red-300 text-red-700',
  },
  resolved: {
    pinBg: '#16A34A',
    pinBorder: '#166534',
    pinGlyphColor: '#FFFFFF',
    hex: '#16A34A',
    text: 'text-emerald-700',
    dot: 'bg-emerald-600',
    badge: 'bg-emerald-50 border-emerald-300 text-emerald-700',
  },
};

export function formatPipeSpec(pipeType?: string, pipeSize?: string): string {
  const t = (pipeType || '').trim();
  const s = (pipeSize || '').trim();
  if (t && s) return `${t} · ${s}`;
  return t || s || '';
}

export function parsePipeSpec(
  pipeSpec?: string,
  existingType?: string,
  existingSize?: string
): {pipeType: string; pipeSize: string} {
  let pipeType = (existingType || '').trim();
  let pipeSize = (existingSize || '').trim();
  const raw = (pipeSpec || '').trim();

  if (!pipeType && raw) {
    const upper = raw.toUpperCase();
    for (const candidate of PIPE_TYPE_OPTIONS) {
      if (upper.includes(candidate)) {
        pipeType = candidate;
        break;
      }
    }
  }

  if (!pipeSize && raw) {
    const numMatch = raw.match(/(\d{2,3})\s*(?:มม\.|mm)?/i);
    if (numMatch) {
      const candidateSize = `${numMatch[1]} มม.`;
      if ((PIPE_SIZE_OPTIONS as readonly string[]).includes(candidateSize)) {
        pipeSize = candidateSize;
      }
    }
  }

  return {pipeType, pipeSize};
}

const THAI_MONTH_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTH_MAP: Array<[string, number]> = [
  ['มกราคม', 1],
  ['ม.ค.', 1],
  ['มค', 1],
  ['กุมภาพันธ์', 2],
  ['ก.พ.', 2],
  ['กพ', 2],
  ['มีนาคม', 3],
  ['มี.ค.', 3],
  ['มีค', 3],
  ['เมษายน', 4],
  ['เม.ย.', 4],
  ['เมย', 4],
  ['พฤษภาคม', 5],
  ['พ.ค.', 5],
  ['พค', 5],
  ['มิถุนายน', 6],
  ['มิ.ย.', 6],
  ['มิย', 6],
  ['กรกฎาคม', 7],
  ['ก.ค.', 7],
  ['กค', 7],
  ['สิงหาคม', 8],
  ['ส.ค.', 8],
  ['สค', 8],
  ['กันยายน', 9],
  ['ก.ย.', 9],
  ['กย', 9],
  ['ตุลาคม', 10],
  ['ต.ค.', 10],
  ['ตค', 10],
  ['พฤศจิกายน', 11],
  ['พ.ย.', 11],
  ['พย', 11],
  ['ธันวาคม', 12],
  ['ธ.ค.', 12],
  ['ธค', 12],
];

function normalizeYear(rawYear: number): number {
  if (rawYear >= 2400) return rawYear - 543;
  if (rawYear < 100) return 2000 + rawYear;
  return rawYear;
}

export function extractYearMonth(
  reportDate?: string,
  fallbackIso?: string
): string {
  const candidates = [(reportDate || '').trim(), (fallbackIso || '').trim()];

  for (const raw of candidates) {
    if (!raw) continue;

    // 1) ISO YYYY-MM-DD or YYYY/MM/DD or YYYY-MM
    const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/);
    if (isoMatch) {
      const y = normalizeYear(parseInt(isoMatch[1], 10));
      const m = parseInt(isoMatch[2], 10);
      if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12) {
        return `${y}-${String(m).padStart(2, '0')}`;
      }
    }

    // 2) DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY
    const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
    if (dmyMatch) {
      const m = parseInt(dmyMatch[2], 10);
      const y = normalizeYear(parseInt(dmyMatch[3], 10));
      if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12) {
        return `${y}-${String(m).padStart(2, '0')}`;
      }
    }

    // 3) Thai month name + year (e.g. "29 พ.ย. 2569")
    for (const [token, m] of THAI_MONTH_MAP) {
      if (raw.includes(token)) {
        const yearMatch = raw.match(/(\d{4})/);
        if (yearMatch) {
          const y = normalizeYear(parseInt(yearMatch[1], 10));
          if (y >= 1990 && y <= 2100) {
            return `${y}-${String(m).padStart(2, '0')}`;
          }
        }
      }
    }

    // 4) Fallback Date.parse
    const ts = Date.parse(raw);
    if (Number.isFinite(ts)) {
      const d = new Date(ts);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12) {
        return `${y}-${String(m).padStart(2, '0')}`;
      }
    }
  }

  return '';
}

export function extractIsoDate(
  reportDate?: string,
  fallbackIso?: string
): string {
  const candidates = [(reportDate || '').trim(), (fallbackIso || '').trim()];

  for (const raw of candidates) {
    if (!raw) continue;

    // 1) ISO YYYY-MM-DD or YYYY/MM/DD
    const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      const y = normalizeYear(parseInt(isoMatch[1], 10));
      const m = parseInt(isoMatch[2], 10);
      const d = parseInt(isoMatch[3], 10);
      if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }

    // 2) DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY
    const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
    if (dmyMatch) {
      const d = parseInt(dmyMatch[1], 10);
      const m = parseInt(dmyMatch[2], 10);
      const y = normalizeYear(parseInt(dmyMatch[3], 10));
      if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }

    // 3) Thai date string (e.g. "29 พ.ย. 2569")
    for (const [token, m] of THAI_MONTH_MAP) {
      if (raw.includes(token)) {
        const yearMatch = raw.match(/(\d{4})/);
        const dayMatch = raw.match(/^\s*(\d{1,2})\b/);
        if (yearMatch) {
          const y = normalizeYear(parseInt(yearMatch[1], 10));
          const d = dayMatch ? parseInt(dayMatch[1], 10) : 1;
          if (y >= 1990 && y <= 2100 && d >= 1 && d <= 31) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          }
        }
      }
    }

    // 4) Fallback Date.parse
    const ts = Date.parse(raw);
    if (Number.isFinite(ts)) {
      const dt = new Date(ts);
      const y = dt.getFullYear();
      const m = dt.getMonth() + 1;
      const d = dt.getDate();
      if (y >= 1990 && y <= 2100) {
        return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }
  }

  return '';
}

export function formatThaiDateLabel(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const yearCe = parseInt(match[1], 10);
  const monthNum = parseInt(match[2], 10);
  const dayNum = parseInt(match[3], 10);
  const thaiMonth = THAI_MONTH_SHORT[monthNum - 1] || match[2];
  return `${dayNum} ${thaiMonth} ${yearCe + 543}`;
}

export function formatThaiYearMonthLabel(ym: string): string {
  const match = ym.match(/^(\d{4})-(\d{2})$/);
  if (!match) return ym;
  const yearCe = parseInt(match[1], 10);
  const monthNum = parseInt(match[2], 10);
  const thaiMonth = THAI_MONTH_SHORT[monthNum - 1] || match[2];
  return `${thaiMonth} ${yearCe + 543}`;
}

export function buildYearMonthOptions(
  leaks: LeakPoint[]
): Array<{value: string; label: string}> {
  const ymSet = new Set<string>();
  const currentYear = new Date().getFullYear();
  let minYear = currentYear - 1;
  let maxYear = currentYear;

  for (const item of leaks) {
    const ym = extractYearMonth(item.reportDate, item.reportedAt || item.updatedAt);
    if (ym) {
      ymSet.add(ym);
      const y = parseInt(ym.slice(0, 4), 10);
      if (Number.isFinite(y)) {
        if (y < minYear) minYear = y;
        if (y > maxYear) maxYear = y;
      }
    }
  }

  for (let y = minYear; y <= maxYear; y++) {
    for (let m = 1; m <= 12; m++) {
      ymSet.add(`${y}-${String(m).padStart(2, '0')}`);
    }
  }

  return Array.from(ymSet)
    .sort()
    .reverse()
    .map((ym) => ({
      value: ym,
      label: formatThaiYearMonthLabel(ym),
    }));
}
