import type { RoutineBlock, RoutineConflict } from '../types/island';

export const PLANNER_TIMEZONE = 'Asia/Kolkata' as const;
export const PLANNER_YEAR = 2027 as const;
export const STAGE_A_END_DATE = '2027-01-18' as const;
export const ACADEMIC_START_DATE = '2027-01-19' as const;

export interface KolkataDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun .. 6 = Sat
  dateKey: string; // YYYY-MM-DD
}

const WEEKDAY_MAP: Record<string, 0 | 1 | 2 | 3 | 4 | 5 | 6> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const kolkataFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: PLANNER_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function getKolkataParts(now: Date = new Date()): KolkataDateParts {
  const parts = kolkataFormatter.formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const weekday = WEEKDAY_MAP[map.weekday] ?? 0;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateKey: formatDateKey(year, month, day),
  };
}

export function getKolkataDateKey(now: Date = new Date()): string {
  return getKolkataParts(now).dateKey;
}

export function getKolkataWallDate(now: Date = new Date()): Date {
  const p = getKolkataParts(now);
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : PLANNER_YEAR,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  };
}

export function isValidDateKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const { year, month, day } = parseDateKey(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDaysDateKey(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

export function getDayOfWeek(dateKey: string): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  const { year, month, day } = parseDateKey(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

/**
 * Returns 1..365 for dates inside 2027, 0 for pre-2027 prep days,
 * and 365 for dates after 2027-12-31.
 */
export function get2027DayIndex(dateKey: string = getKolkataDateKey()): number {
  if (dateKey < '2027-01-01') return 0;
  if (dateKey > '2027-12-31') return 365;
  return diffDaysDateKey('2027-01-01', dateKey) + 1;
}

export function dateKeyFrom2027DayIndex(dayIndex: number): string {
  const clamped = Math.max(1, Math.min(365, Math.floor(dayIndex)));
  return addDaysToDateKey('2027-01-01', clamped - 1);
}

export function isPre2027PrepMode(dateKey: string = getKolkataDateKey()): boolean {
  return dateKey < '2027-01-01';
}

export function daysUntil2027(dateKey: string = getKolkataDateKey()): number {
  const diff = diffDaysDateKey(dateKey, '2027-01-01');
  return Math.max(0, diff);
}

export function isStageB(
  dateKey: string = getKolkataDateKey(),
  stageAEndDate: string = STAGE_A_END_DATE
): boolean {
  return dateKey > stageAEndDate;
}

export function getGreetingForKolkata(now: Date = new Date()): string {
  const { hour } = getKolkataParts(now);
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatDisplayDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const dow = getDayOfWeek(dateKey);
  return `${SHORT_WEEKDAYS[dow]}, ${SHORT_MONTHS[month - 1]} ${day}, ${year}`;
}

export function formatShortDate(dateKey: string): string {
  const { month, day } = parseDateKey(dateKey);
  return `${SHORT_MONTHS[month - 1]} ${day}`;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const normH = h === 24 ? 0 : h;
  const suffix = normH >= 12 ? 'PM' : 'AM';
  const h12 = normH % 12 === 0 ? 12 : normH % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function timeStringToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function minutesToTimeString(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function getRoutineBlockSpan(block: RoutineBlock): { startMin: number; endMin: number } {
  if (block.isMilestone && block.startTime === '00:00' && block.endTime === '00:00') {
    return { startMin: 1440, endMin: 1440 };
  }

  const startMin = timeStringToMinutes(block.startTime);
  const rawEnd = block.endTime === '24:00' ? 1440 : timeStringToMinutes(block.endTime);

  let endMin: number;
  if (block.endTime === '24:00' || (block.endTime === '00:00' && startMin > 0)) {
    endMin = 1440;
  } else if (rawEnd < startMin || (block.isOvernight && rawEnd <= startMin)) {
    endMin = rawEnd + 1440;
  } else {
    endMin = rawEnd;
  }

  return { startMin, endMin };
}

export function compareRoutineBlocks(a: RoutineBlock, b: RoutineBlock): number {
  const spanA = getRoutineBlockSpan(a);
  const spanB = getRoutineBlockSpan(b);
  if (spanA.startMin !== spanB.startMin) {
    return spanA.startMin - spanB.startMin;
  }
  return spanA.endMin - spanB.endMin;
}

export function detectRoutineConflicts(blocks: RoutineBlock[]): RoutineConflict[] {
  const sorted = [...blocks].sort(compareRoutineBlocks);
  const conflicts: RoutineConflict[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    const { startMin: aStart, endMin: aEnd } = getRoutineBlockSpan(a);
    if (aEnd <= aStart) continue;

    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      const { startMin: bStart, endMin: bEnd } = getRoutineBlockSpan(b);
      if (bEnd <= bStart) continue;

      if (bStart >= aEnd) break;

      const overlapStart = Math.max(aStart, bStart);
      const overlapEnd = Math.min(aEnd, bEnd);
      if (overlapEnd > overlapStart) {
        conflicts.push({
          blockAId: a.id,
          blockBId: b.id,
          blockATitle: a.title,
          blockBTitle: b.title,
          overlapStart: minutesToTimeString(overlapStart),
          overlapEnd: minutesToTimeString(overlapEnd),
        });
      }
    }
  }

  return conflicts;
}
