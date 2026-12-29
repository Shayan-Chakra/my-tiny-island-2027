import * as chrono from 'chrono-node';
import { RRule, type Weekday } from 'rrule';
import { formatDateKey, getKolkataWallDate, pad2 } from './date';

export interface ParsedNlpEvent {
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  rrule?: string;
  summary: string;
}

export type NlpParseResult =
  | { ok: true; event: ParsedNlpEvent }
  | { ok: false; error: string };

const WEEKDAY_TOKENS: Array<{ regex: RegExp; rruleDay: Weekday; jsDay: number; label: string }> = [
  { regex: /\b(mon|monday|mondays)\b/i, rruleDay: RRule.MO, jsDay: 1, label: 'Monday' },
  { regex: /\b(tue|tues|tuesday|tuesdays)\b/i, rruleDay: RRule.TU, jsDay: 2, label: 'Tuesday' },
  { regex: /\b(wed|wednesday|wednesdays)\b/i, rruleDay: RRule.WE, jsDay: 3, label: 'Wednesday' },
  { regex: /\b(thu|thur|thurs|thursday|thursdays)\b/i, rruleDay: RRule.TH, jsDay: 4, label: 'Thursday' },
  { regex: /\b(fri|friday|fridays)\b/i, rruleDay: RRule.FR, jsDay: 5, label: 'Friday' },
  { regex: /\b(sat|saturday|saturdays)\b/i, rruleDay: RRule.SA, jsDay: 6, label: 'Saturday' },
  { regex: /\b(sun|sunday|sundays)\b/i, rruleDay: RRule.SU, jsDay: 0, label: 'Sunday' },
];

function extractRecurrence(input: string, anchor: Date): {
  rruleStr?: string;
  cleaned: string;
  impliedDate?: Date;
} {
  let cleaned = input;

  // "every weekday"
  if (/\bevery\s+weekdays?\b/i.test(cleaned)) {
    cleaned = cleaned.replace(/\bevery\s+weekdays?\b/gi, '').trim();
    const rule = new RRule({
      freq: RRule.WEEKLY,
      byweekday: [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR],
      dtstart: new Date(Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())),
    });
    return { rruleStr: rule.toString(), cleaned };
  }

  // "every weekend"
  if (/\bevery\s+weekends?\b/i.test(cleaned)) {
    cleaned = cleaned.replace(/\bevery\s+weekends?\b/gi, '').trim();
    const rule = new RRule({
      freq: RRule.WEEKLY,
      byweekday: [RRule.SA, RRule.SU],
      dtstart: new Date(Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())),
    });
    return { rruleStr: rule.toString(), cleaned };
  }

  // "every day" / "daily"
  if (/\b(every\s+day|daily)\b/i.test(cleaned)) {
    cleaned = cleaned.replace(/\b(every\s+day|daily)\b/gi, '').trim();
    const rule = new RRule({
      freq: RRule.DAILY,
      dtstart: new Date(Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())),
    });
    return { rruleStr: rule.toString(), cleaned };
  }

  // "every month on the 1st" / "monthly"
  const monthlyMatch = cleaned.match(/\bevery\s+month(?:\s+on\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?)?\b/i);
  if (monthlyMatch || /\bmonthly\b/i.test(cleaned)) {
    const dayNum = monthlyMatch?.[1] ? Math.max(1, Math.min(31, Number(monthlyMatch[1]))) : anchor.getDate();
    cleaned = cleaned
      .replace(/\bevery\s+month(?:\s+on\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?)?\b/gi, '')
      .replace(/\bmonthly\b/gi, '')
      .trim();
    const dtstart = new Date(Date.UTC(anchor.getFullYear(), anchor.getMonth(), dayNum));
    const rule = new RRule({
      freq: RRule.MONTHLY,
      bymonthday: [dayNum],
      dtstart,
    });
    const impliedDate = new Date(anchor.getFullYear(), anchor.getMonth(), dayNum);
    if (impliedDate < new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())) {
      impliedDate.setMonth(impliedDate.getMonth() + 1);
    }
    return { rruleStr: rule.toString(), cleaned, impliedDate };
  }

  // "every <weekday>"
  const everyWeekdayMatch = cleaned.match(/\bevery\s+([a-z]+)\b/i);
  if (everyWeekdayMatch) {
    const token = everyWeekdayMatch[1];
    const found = WEEKDAY_TOKENS.find((w) => w.regex.test(token));
    if (found) {
      cleaned = cleaned.replace(everyWeekdayMatch[0], '').trim();
      const delta = (found.jsDay - anchor.getDay() + 7) % 7;
      const next = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + delta);
      const rule = new RRule({
        freq: RRule.WEEKLY,
        byweekday: [found.rruleDay],
        dtstart: new Date(Date.UTC(next.getFullYear(), next.getMonth(), next.getDate())),
      });
      return { rruleStr: rule.toString(), cleaned, impliedDate: next };
    }
  }

  // "every week" / "weekly"
  if (/\b(every\s+week|weekly)\b/i.test(cleaned)) {
    cleaned = cleaned.replace(/\b(every\s+week|weekly)\b/gi, '').trim();
    const rule = new RRule({
      freq: RRule.WEEKLY,
      dtstart: new Date(Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())),
    });
    return { rruleStr: rule.toString(), cleaned };
  }

  return { cleaned };
}

/**
 * Parses natural-language event input anchored to real Asia/Kolkata date/time.
 * Fixes the original Jan 1 hardcoded offset bug.
 */
export function parseNaturalEvent(rawInput: string, now: Date = new Date()): NlpParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Type an event like "Study Banking tomorrow at 6pm".' };
  }

  const anchor = getKolkataWallDate(now);
  const { rruleStr, cleaned, impliedDate } = extractRecurrence(trimmed, anchor);

  const parseTarget = cleaned || trimmed;
  const results = chrono.parse(parseTarget, anchor, { forwardDate: true });
  const first = results[0];

  let dateStr = formatDateKey(anchor.getFullYear(), anchor.getMonth() + 1, anchor.getDate());
  let timeStr: string | undefined;
  let title = parseTarget;

  if (first) {
    const year = first.start.get('year') ?? anchor.getFullYear();
    const month = first.start.get('month') ?? anchor.getMonth() + 1;
    const day = first.start.get('day') ?? anchor.getDate();
    dateStr = formatDateKey(year, month, day);

    if (first.start.isCertain('hour')) {
      const hour = first.start.get('hour') ?? 9;
      const minute = first.start.get('minute') ?? 0;
      timeStr = `${pad2(hour)}:${pad2(minute)}`;
    }

    const before = parseTarget.slice(0, first.index).trim();
    const after = parseTarget.slice(first.index + first.text.length).trim();
    const stripped = `${before} ${after}`.replace(/\s+/g, ' ').replace(/\b(at|on)\s*$/i, '').trim();
    if (stripped.length > 0) {
      title = stripped;
    }
  } else if (impliedDate) {
    dateStr = formatDateKey(
      impliedDate.getFullYear(),
      impliedDate.getMonth() + 1,
      impliedDate.getDate()
    );
  }

  // Clean trailing connector words
  title = title.replace(/\s+/g, ' ').replace(/^(at|on)\s+/i, '').trim();
  if (!title) {
    return { ok: false, error: 'Please include an event title (e.g., "Lab prep tomorrow at 5pm").' };
  }

  const summary = [
    title,
    dateStr,
    timeStr ? `at ${timeStr}` : null,
    rruleStr ? '(recurring)' : null,
  ]
    .filter(Boolean)
    .join(' ');

  return {
    ok: true,
    event: {
      title,
      date: dateStr,
      time: timeStr,
      rrule: rruleStr,
      summary,
    },
  };
}
