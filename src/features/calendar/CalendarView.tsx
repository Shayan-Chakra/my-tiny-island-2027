import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { RRule, rrulestr } from 'rrule';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import { CalendarEvent, LIFE_CATEGORIES } from '../../types/island';
import {
  addDaysToDateKey,
  formatDateKey,
  formatDisplayDate,
  formatTime12h,
  getDayOfWeek,
  getKolkataDateKey,
  getKolkataParts,
  parseDateKey,
} from '../../utils/date';
import { parseNaturalEvent } from '../../utils/nlp';

interface PresetChip {
  label: string;
  icon: string;
  category: string;
  defaultTime: string;
}

const PRESET_CHIPS_10: PresetChip[] = [
  { label: 'Study', icon: '📚', category: 'School', defaultTime: '18:00' },
  { label: 'Work', icon: '💼', category: 'Work', defaultTime: '10:00' },
  { label: 'Gym', icon: '🏋️', category: 'Body', defaultTime: '07:00' },
  { label: 'Dinner', icon: '🍽️', category: 'Fun', defaultTime: '19:30' },
  { label: 'Appointment', icon: '🩺', category: 'Body', defaultTime: '11:00' },
  { label: 'Birthday', icon: '🎂', category: 'People', defaultTime: '19:00' },
  { label: 'Date night', icon: '✨', category: 'People', defaultTime: '20:00' },
  { label: 'Pay bills', icon: '💳', category: 'Money', defaultTime: '12:00' },
  { label: 'Trip', icon: '🚆', category: 'Fun', defaultTime: '08:00' },
  { label: 'Personal time', icon: '🌿', category: 'Mind', defaultTime: '21:00' },
];

const NLP_SUGGESTIONS = [
  'Study Banking tomorrow at 6pm',
  'SQLiteVerify lab every weekday at 5pm',
  'Gym every Monday at 7am',
];

const CATEGORY_COLORS: Record<string, string> = {
  Home: '#ff8a5c',
  Body: '#4fc1b2',
  Mind: '#b9a2ff',
  Money: '#ffd15c',
  School: '#8ec5ff',
  People: '#ff7eb6',
  Work: '#5b83c9',
  Fun: '#5be0a5',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type RecurrenceChoice = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

function buildRRuleString(choice: RecurrenceChoice, dateKey: string): string | undefined {
  if (choice === 'none') return undefined;
  const { year, month, day } = parseDateKey(dateKey);
  const dtstart = new Date(Date.UTC(year, month - 1, day));
  if (choice === 'daily') {
    return new RRule({ freq: RRule.DAILY, dtstart }).toString();
  }
  if (choice === 'weekdays') {
    return new RRule({
      freq: RRule.WEEKLY,
      byweekday: [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR],
      dtstart,
    }).toString();
  }
  if (choice === 'weekly') {
    return new RRule({ freq: RRule.WEEKLY, dtstart }).toString();
  }
  return new RRule({ freq: RRule.MONTHLY, bymonthday: [day], dtstart }).toString();
}

function detectRecurrenceChoice(rrule?: string): RecurrenceChoice {
  if (!rrule) return 'none';
  if (rrule.includes('FREQ=DAILY')) return 'daily';
  if (rrule.includes('MO,TU,WE,TH,FR')) return 'weekdays';
  if (rrule.includes('FREQ=MONTHLY')) return 'monthly';
  return 'weekly';
}

function expandEventsForRange(
  events: CalendarEvent[],
  rangeStartKey: string,
  rangeEndKey: string
): Array<CalendarEvent & { displayDate: string; isRecurringInstance: boolean }> {
  const startP = parseDateKey(rangeStartKey);
  const endP = parseDateKey(rangeEndKey);
  const startUtc = new Date(Date.UTC(startP.year, startP.month - 1, startP.day, 0, 0, 0));
  const endUtc = new Date(Date.UTC(endP.year, endP.month - 1, endP.day, 23, 59, 59));

  const out: Array<CalendarEvent & { displayDate: string; isRecurringInstance: boolean }> = [];

  for (const evt of events) {
    if (!evt.rrule) {
      if (evt.date >= rangeStartKey && evt.date <= rangeEndKey) {
        out.push({ ...evt, displayDate: evt.date, isRecurringInstance: false });
      }
      continue;
    }

    try {
      const rule = rrulestr(evt.rrule);
      const dates = rule.between(startUtc, endUtc, true);
      const seen = new Set<string>();
      for (const dt of dates) {
        const key = formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
        if (!seen.has(key)) {
          seen.add(key);
          out.push({
            ...evt,
            displayDate: key,
            isRecurringInstance: key !== evt.date,
          });
        }
      }
      if (!seen.has(evt.date) && evt.date >= rangeStartKey && evt.date <= rangeEndKey) {
        out.push({ ...evt, displayDate: evt.date, isRecurringInstance: false });
      }
    } catch {
      if (evt.date >= rangeStartKey && evt.date <= rangeEndKey) {
        out.push({ ...evt, displayDate: evt.date, isRecurringInstance: false });
      }
    }
  }

  return out;
}

function getMondayOfWeek(dateKey: string): string {
  const dow = getDayOfWeek(dateKey); // 0=Sun..6=Sat
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDaysToDateKey(dateKey, offset);
}

export const CalendarView: React.FC = () => {
  const calendar = useIslandStore((s) => s.calendar);
  const addCalendarEvent = useIslandStore((s) => s.addCalendarEvent);
  const updateCalendarEvent = useIslandStore((s) => s.updateCalendarEvent);
  const moveCalendarEvent = useIslandStore((s) => s.moveCalendarEvent);
  const deleteCalendarEvent = useIslandStore((s) => s.deleteCalendarEvent);

  const realNowParts = getKolkataParts(new Date());
  const realTodayKey = realNowParts.dateKey;

  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [selectedDate, setSelectedDate] = useState<string>(realTodayKey);
  const [cursorYear, setCursorYear] = useState<number>(realNowParts.year);
  const [cursorMonth, setCursorMonth] = useState<number>(realNowParts.month); // 1..12

  // NLP Quick Add state
  const [nlpInput, setNlpInput] = useState('');
  const [nlpError, setNlpError] = useState('');

  // Manual/Edit Event form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(realTodayKey);
  const [formTime, setFormTime] = useState('18:00');
  const [formCategory, setFormCategory] = useState('School');
  const [formReminder, setFormReminder] = useState(true);
  const [formRecurrence, setFormRecurrence] = useState<RecurrenceChoice>('none');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  const liveNlpPreview = useMemo(() => {
    if (!nlpInput.trim()) return null;
    return parseNaturalEvent(nlpInput, new Date());
  }, [nlpInput]);

  // Month grid bounds (Monday-first 42 cells)
  const monthGridDays = useMemo(() => {
    const firstKey = formatDateKey(cursorYear, cursorMonth, 1);
    const firstDow = getDayOfWeek(firstKey); // 0=Sun..6=Sat
    const leadDays = firstDow === 0 ? 6 : firstDow - 1;
    const gridStart = addDaysToDateKey(firstKey, -leadDays);
    return Array.from({ length: 42 }, (_, i) => addDaysToDateKey(gridStart, i));
  }, [cursorYear, cursorMonth]);

  // Week grid days (Monday..Sunday containing selectedDate)
  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(selectedDate);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(monday, i));
  }, [selectedDate]);

  const visibleRangeStart = viewMode === 'month' ? monthGridDays[0] : weekDays[0];
  const visibleRangeEnd = viewMode === 'month' ? monthGridDays[41] : weekDays[6];

  const expandedVisible = useMemo(
    () => expandEventsForRange(calendar, visibleRangeStart, visibleRangeEnd),
    [calendar, visibleRangeStart, visibleRangeEnd]
  );

  const eventsByDate = useMemo(() => {
    const map: Record<string, Array<CalendarEvent & { displayDate: string; isRecurringInstance: boolean }>> = {};
    for (const evt of expandedVisible) {
      if (!map[evt.displayDate]) map[evt.displayDate] = [];
      map[evt.displayDate].push(evt);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => (a.time ?? '23:59').localeCompare(b.time ?? '23:59'));
    }
    return map;
  }, [expandedVisible]);

  const selectedDayEvents = useMemo(() => {
    return expandEventsForRange(calendar, selectedDate, selectedDate).sort((a, b) =>
      (a.time ?? '23:59').localeCompare(b.time ?? '23:59')
    );
  }, [calendar, selectedDate]);

  const handleNlpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseNaturalEvent(nlpInput, new Date());
    if (!res.ok) {
      setNlpError(res.error);
      return;
    }
    setNlpError('');
    addCalendarEvent({
      title: res.event.title,
      date: res.event.date,
      time: res.event.time,
      rrule: res.event.rrule,
      category: 'School',
      source: 'nlp',
      reminder: true,
    });
    audioEngine.playComplete();
    setSelectedDate(res.event.date);
    const p = parseDateKey(res.event.date);
    setCursorYear(p.year);
    setCursorMonth(p.month);
    setNlpInput('');
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: { title: 'Event scheduled', subtitle: res.event.summary, kind: 'success' },
      })
    );
  };

  const openNewEventForm = (dateKey: string, defaultTime = '18:00') => {
    setEditingId(null);
    setFormTitle('');
    setFormDate(dateKey);
    setFormTime(defaultTime);
    setFormCategory('School');
    setFormReminder(true);
    setFormRecurrence('none');
    setFormNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditEventForm = (evt: CalendarEvent) => {
    setEditingId(evt.id);
    setFormTitle(evt.title);
    setFormDate(evt.date);
    setFormTime(evt.time ?? '');
    setFormCategory(evt.category ?? 'School');
    setFormReminder(evt.reminder);
    setFormRecurrence(detectRecurrenceChoice(evt.rrule));
    setFormNotes(evt.notes ?? '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Please enter an event title.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(formDate)) {
      setFormError('Enter a valid date (YYYY-MM-DD).');
      return;
    }
    const rrule = buildRRuleString(formRecurrence, formDate);
    if (editingId) {
      updateCalendarEvent(editingId, {
        title: formTitle.trim(),
        date: formDate,
        time: formTime || undefined,
        category: formCategory,
        reminder: formReminder,
        rrule,
        notes: formNotes.trim() || undefined,
      });
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Event updated', subtitle: formTitle.trim(), kind: 'success' },
        })
      );
    } else {
      addCalendarEvent({
        title: formTitle.trim(),
        date: formDate,
        time: formTime || undefined,
        category: formCategory,
        source: 'manual',
        reminder: formReminder,
        rrule,
        notes: formNotes.trim() || undefined,
      });
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: { title: 'Event added', subtitle: formTitle.trim(), kind: 'success' },
        })
      );
    }
    audioEngine.playComplete();
    setSelectedDate(formDate);
    setFormOpen(false);
  };

  const handleNavigatePrev = () => {
    audioEngine.playTap();
    if (viewMode === 'month') {
      if (cursorMonth === 1) {
        setCursorYear((y) => y - 1);
        setCursorMonth(12);
      } else {
        setCursorMonth((m) => m - 1);
      }
    } else {
      const next = addDaysToDateKey(selectedDate, -7);
      setSelectedDate(next);
      const p = parseDateKey(next);
      setCursorYear(p.year);
      setCursorMonth(p.month);
    }
  };

  const handleNavigateNext = () => {
    audioEngine.playTap();
    if (viewMode === 'month') {
      if (cursorMonth === 12) {
        setCursorYear((y) => y + 1);
        setCursorMonth(1);
      } else {
        setCursorMonth((m) => m + 1);
      }
    } else {
      const next = addDaysToDateKey(selectedDate, 7);
      setSelectedDate(next);
      const p = parseDateKey(next);
      setCursorYear(p.year);
      setCursorMonth(p.month);
    }
  };

  const handleJumpToday = () => {
    audioEngine.playTap();
    const today = getKolkataDateKey();
    const p = parseDateKey(today);
    setSelectedDate(today);
    setCursorYear(p.year);
    setCursorMonth(p.month);
  };

  // Drag & Drop handlers
  const handleDragStartEvent = (e: React.DragEvent, evtId: string) => {
    e.dataTransfer.setData('application/x-island-event-id', evtId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragStartPreset = (e: React.DragEvent, preset: PresetChip) => {
    e.dataTransfer.setData('application/x-island-preset', JSON.stringify(preset));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDropOnTarget = (e: React.DragEvent, targetDate: string, targetTime?: string) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData('application/x-island-event-id');
    if (eventId) {
      moveCalendarEvent(eventId, targetDate, targetTime);
      audioEngine.playComplete();
      setSelectedDate(targetDate);
      window.dispatchEvent(
        new CustomEvent('island:toast', {
          detail: {
            title: 'Event rescheduled',
            subtitle: `${targetDate}${targetTime ? ` at ${formatTime12h(targetTime)}` : ''}`,
            kind: 'info',
          },
        })
      );
      return;
    }

    const presetRaw = e.dataTransfer.getData('application/x-island-preset');
    if (presetRaw) {
      try {
        const preset = JSON.parse(presetRaw) as PresetChip;
        addCalendarEvent({
          title: preset.label,
          date: targetDate,
          time: targetTime ?? preset.defaultTime,
          category: preset.category,
          source: 'preset',
          reminder: true,
        });
        audioEngine.playComplete();
        setSelectedDate(targetDate);
        window.dispatchEvent(
          new CustomEvent('island:toast', {
            detail: {
              title: `${preset.icon} ${preset.label} scheduled`,
              subtitle: `${targetDate} at ${formatTime12h(targetTime ?? preset.defaultTime)}`,
              kind: 'success',
            },
          })
        );
      } catch {
        // ignore invalid payload
      }
    }
  };

  const handlePresetClick = (preset: PresetChip) => {
    audioEngine.playTap();
    addCalendarEvent({
      title: preset.label,
      date: selectedDate,
      time: preset.defaultTime,
      category: preset.category,
      source: 'preset',
      reminder: true,
    });
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: `${preset.icon} ${preset.label} added`,
          subtitle: `${formatDisplayDate(selectedDate)} at ${formatTime12h(preset.defaultTime)}`,
          kind: 'success',
        },
      })
    );
  };

  const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 .. 23:00
  const currentKolkataHour = realNowParts.hour;
  const currentKolkataMin = realNowParts.minute;

  return (
    <div className="grid" aria-label="Calendar view">
      {/* NLP Quick-Add & Draggable Presets Bar */}
      <section className="card c12">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarIcon size={20} color="var(--acc)" />
              Calendar &amp; Schedule
            </h2>
            <p className="xs mut">
              Anchored to Asia/Kolkata ({realTodayKey}) • Drag preset chips onto any day or hour slot
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={viewMode === 'month' ? 'btn sm' : 'btn q sm'}
              onClick={() => {
                audioEngine.playTap();
                setViewMode('month');
              }}
            >
              Month
            </button>
            <button
              type="button"
              className={viewMode === 'week' ? 'btn sm' : 'btn q sm'}
              onClick={() => {
                audioEngine.playTap();
                setViewMode('week');
              }}
            >
              Week
            </button>
          </div>
        </div>

        {/* Natural Language Quick Add */}
        <form onSubmit={handleNlpSubmit} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="text"
            className="field"
            style={{ flex: 1, minWidth: 240 }}
            placeholder='Natural add: e.g., "Banking mock tomorrow at 6pm" or "Gym every Monday at 7am"'
            value={nlpInput}
            onChange={(e) => {
              setNlpInput(e.target.value);
              if (nlpError) setNlpError('');
            }}
          />
          <button type="submit" className="btn">
            <Sparkles size={15} />
            Quick add
          </button>
        </form>

        {nlpError && (
          <div className="xs" role="alert" style={{ color: 'var(--err)', fontWeight: 600 }}>
            {nlpError}
          </div>
        )}

        {liveNlpPreview?.ok && (
          <div className="xs" style={{ color: 'var(--ok)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            Parsed: <strong>{liveNlpPreview.event.summary}</strong>
          </div>
        )}

        {/* 3 NLP Suggestion Chips */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="xs mut">Try:</span>
          {NLP_SUGGESTIONS.map((sug) => (
            <button
              key={sug}
              type="button"
              className="chip"
              style={{ fontSize: 12, minHeight: 28, padding: '2px 10px' }}
              onClick={() => {
                audioEngine.playTap();
                setNlpInput(sug);
                setNlpError('');
              }}
            >
              {sug}
            </button>
          ))}
        </div>

        {/* 10 Draggable Preset Chips */}
        <div className="ideas" style={{ display: 'flex', gap: 7, flexWrap: 'wrap', paddingTop: 4 }}>
          {PRESET_CHIPS_10.map((preset) => (
            <button
              key={preset.label}
              type="button"
              draggable
              onDragStart={(e) => handleDragStartPreset(e, preset)}
              onClick={() => handlePresetClick(preset)}
              title={`Drag onto calendar or click to add on ${selectedDate}`}
              className="chip"
              style={{
                cursor: 'grab',
                fontSize: 12,
                minHeight: 32,
                padding: '4px 11px',
                whiteSpace: 'nowrap',
              }}
            >
              <span>{preset.icon}</span>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Main Calendar Area (Month or Week) */}
      <section className="card c8" aria-label={viewMode === 'month' ? 'Month view' : 'Week view'}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ fontSize: 20 }}>
            {viewMode === 'month'
              ? `${MONTH_NAMES[cursorMonth - 1]} ${cursorYear}`
              : `Week of ${formatDisplayDate(weekDays[0])}`}
          </h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn q sm" onClick={handleNavigatePrev} aria-label="Previous">
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="btn q sm" onClick={handleJumpToday}>
              Today
            </button>
            <button type="button" className="btn q sm" onClick={handleNavigateNext} aria-label="Next">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {viewMode === 'month' ? (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginBottom: 6 }}>
              {WEEKDAY_LABELS.map((w) => (
                <div key={w} className="xs mut" style={{ textAlign: 'center', fontWeight: 600 }}>
                  {w}
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
              {monthGridDays.map((dayKey) => {
                const { month, day } = parseDateKey(dayKey);
                const inMonth = month === cursorMonth;
                const isToday = dayKey === realTodayKey;
                const isSelected = dayKey === selectedDate;
                const isCollegeStart = dayKey === '2027-01-19';
                const dayEvents = eventsByDate[dayKey] ?? [];

                return (
                  <div
                    key={dayKey}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      audioEngine.playTap();
                      setSelectedDate(dayKey);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedDate(dayKey);
                      }
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropOnTarget(e, dayKey)}
                    style={{
                      minHeight: 74,
                      padding: 6,
                      borderRadius: 14,
                      background: isSelected
                        ? 'color-mix(in srgb, var(--acc) 20%, var(--in))'
                        : 'var(--in)',
                      border: isSelected
                        ? '1.5px solid var(--acc)'
                        : isToday
                          ? '1.5px solid var(--gold)'
                          : '1px solid var(--line)',
                      opacity: inMonth ? 1 : 0.45,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span
                        className="xs"
                        style={{
                          fontWeight: isToday || isSelected ? 700 : 500,
                          color: isToday ? 'var(--gold)' : 'var(--ink)',
                        }}
                      >
                        {day}
                      </span>
                      {isCollegeStart && (
                        <span className="xs" title="MSc Digital Forensics & SQLiteVerify Start (Jan 19, 2027)">
                          🎓
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {dayEvents.slice(0, 2).map((evt, idx) => {
                        const col = CATEGORY_COLORS[evt.category ?? 'School'] ?? 'var(--acc)';
                        return (
                          <div
                            key={`${evt.id}-${idx}`}
                            draggable={!evt.isRecurringInstance}
                            onDragStart={(e) => handleDragStartEvent(e, evt.id)}
                            title={evt.title}
                            style={{
                              fontSize: 11,
                              padding: '2px 5px',
                              borderRadius: 6,
                              background: `${col}2e`,
                              borderLeft: `3px solid ${col}`,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <span className="cal-cell-label">{evt.title}</span>
                            <span
                              className="cal-cell-bar"
                              style={{ display: 'none', background: col }}
                            />
                          </div>
                        );
                      })}
                      {dayEvents.length > 2 && (
                        <span className="xs mut" style={{ fontSize: 10 }}>
                          +{dayEvents.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Week View: 7-day horizontal hourly grid */
          <div style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: 640 }}>
              {/* Day headers */}
              <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(7, minmax(0, 1fr))', gap: 4, marginBottom: 6 }}>
                <div className="xs mut" style={{ paddingTop: 6 }}>IST</div>
                {weekDays.map((dk, idx) => {
                  const { day } = parseDateKey(dk);
                  const isToday = dk === realTodayKey;
                  const isSelected = dk === selectedDate;
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => setSelectedDate(dk)}
                      style={{
                        padding: '6px 4px',
                        borderRadius: 12,
                        background: isSelected ? 'var(--acc)' : 'var(--in)',
                        color: isSelected ? 'var(--on)' : isToday ? 'var(--gold)' : 'var(--ink)',
                        border: isToday && !isSelected ? '1px solid var(--gold)' : '1px solid var(--line)',
                        fontWeight: 700,
                        fontSize: 12,
                      }}
                    >
                      {WEEKDAY_LABELS[idx]} {day}
                    </button>
                  );
                })}
              </div>

              {/* Hourly Grid */}
              <div style={{ maxHeight: 460, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
                {HOURS.map((hr) => {
                  const hhStr = `${String(hr).padStart(2, '0')}:00`;
                  return (
                    <div
                      key={hr}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '56px repeat(7, minmax(0, 1fr))',
                        gap: 4,
                        minHeight: 42,
                      }}
                    >
                      <div className="xs mut" style={{ paddingTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                        {formatTime12h(hhStr).replace(':00 ', '')}
                      </div>
                      {weekDays.map((dk) => {
                        const slotEvents = (eventsByDate[dk] ?? []).filter((ev) => {
                          if (!ev.time) return hr === 8;
                          const evHour = Number(ev.time.split(':')[0]);
                          return evHour === hr;
                        });
                        const showNowLine = dk === realTodayKey && currentKolkataHour === hr;

                        return (
                          <div
                            key={`${dk}-${hr}`}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => handleDropOnTarget(e, dk, hhStr)}
                            onDoubleClick={() => openNewEventForm(dk, hhStr)}
                            style={{
                              position: 'relative',
                              borderRadius: 8,
                              background: 'var(--in)',
                              border: '1px solid var(--line)',
                              padding: 3,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 2,
                            }}
                          >
                            {showNowLine && (
                              <div
                                title={`Current Asia/Kolkata time: ${String(currentKolkataHour).padStart(2, '0')}:${String(currentKolkataMin).padStart(2, '0')}`}
                                style={{
                                  position: 'absolute',
                                  left: 0,
                                  right: 0,
                                  top: `${(currentKolkataMin / 60) * 100}%`,
                                  height: 2,
                                  background: '#ff5c5c',
                                  zIndex: 3,
                                  pointerEvents: 'none',
                                }}
                              />
                            )}
                            {slotEvents.map((ev, idx) => {
                              const col = CATEGORY_COLORS[ev.category ?? 'School'] ?? 'var(--acc)';
                              return (
                                <div
                                  key={`${ev.id}-${idx}`}
                                  draggable={!ev.isRecurringInstance}
                                  onDragStart={(e) => handleDragStartEvent(e, ev.id)}
                                  onClick={() => openEditEventForm(ev)}
                                  style={{
                                    fontSize: 11,
                                    padding: '2px 5px',
                                    borderRadius: 6,
                                    background: `${col}33`,
                                    borderLeft: `3px solid ${col}`,
                                    cursor: 'grab',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {ev.title}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Selected Day Detail Panel */}
      <section className="card c4" aria-label="Selected day details">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: 18 }}>{formatDisplayDate(selectedDate)}</h3>
            <p className="xs mut">
              {selectedDate === realTodayKey ? 'Today (Asia/Kolkata)' : `${selectedDayEvents.length} scheduled`}
            </p>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              audioEngine.playTap();
              openNewEventForm(selectedDate);
            }}
          >
            <Plus size={14} />
            Event
          </button>
        </div>

        {selectedDate === '2027-01-19' && (
          <div
            className="xs"
            style={{
              padding: '8px 12px',
              borderRadius: 12,
              background: 'rgba(142, 197, 255, 0.16)',
              border: '1px solid var(--acc)',
            }}
          >
            🎓 MSc Forensic Science (Digital Forensics) &amp; SQLiteVerify Research start date
          </div>
        )}

        {selectedDayEvents.length === 0 ? (
          <div className="sm mut" style={{ padding: 18, borderRadius: 14, background: 'var(--in)', textAlign: 'center' }}>
            Nothing scheduled on this day yet. Click <strong>+ Event</strong> or drag a preset chip onto the calendar.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedDayEvents.map((evt, idx) => {
              const col = CATEGORY_COLORS[evt.category ?? 'School'] ?? 'var(--acc)';
              return (
                <div
                  key={`${evt.id}-${idx}`}
                  style={{
                    padding: 10,
                    borderRadius: 14,
                    background: 'var(--in)',
                    borderLeft: `4px solid ${col}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, textDecoration: evt.completed ? 'line-through' : 'none' }}>
                        {evt.title}
                      </div>
                      <div className="xs mut" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span>{evt.time ? formatTime12h(evt.time) : 'All day'}</span>
                        <span>• {evt.category ?? 'General'}</span>
                        {evt.rrule && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Repeat size={11} /> Recurring
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn ghost sm"
                        style={{ minHeight: 28, padding: '2px 6px' }}
                        title={evt.reminder ? 'Disable reminder' : 'Enable reminder'}
                        onClick={() => updateCalendarEvent(evt.id, { reminder: !evt.reminder })}
                      >
                        {evt.reminder ? <Bell size={13} /> : <BellOff size={13} />}
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        style={{ minHeight: 28, padding: '2px 6px' }}
                        aria-label={`Edit ${evt.title}`}
                        onClick={() => openEditEventForm(evt)}
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn ghost sm"
                        style={{ minHeight: 28, padding: '2px 6px', color: 'var(--err)' }}
                        aria-label={`Delete ${evt.title}`}
                        onClick={() => {
                          audioEngine.playUndo();
                          deleteCalendarEvent(evt.id);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {evt.notes && <div className="xs mut">{evt.notes}</div>}
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Add/Edit Event Form */}
        {formOpen && (
          <form
            onSubmit={handleSaveEvent}
            style={{
              marginTop: 6,
              paddingTop: 12,
              borderTop: '1px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <h4 style={{ fontSize: 15 }}>{editingId ? 'Edit event' : 'New event'}</h4>
            <input
              type="text"
              className="field"
              placeholder="Event title"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="date"
                className="field"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
              />
              <input
                type="time"
                className="field"
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                className="field"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
              >
                {[...LIFE_CATEGORIES, 'Academic', 'Banking', 'Research', 'Career'].map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                className="field"
                value={formRecurrence}
                onChange={(e) => setFormRecurrence(e.target.value as RecurrenceChoice)}
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <input
              type="text"
              className="field"
              placeholder="Optional notes..."
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
            />
            <label className="xs" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={formReminder}
                onChange={(e) => setFormReminder(e.target.checked)}
              />
              Enable reminder notification
            </label>
            {formError && (
              <div className="xs" style={{ color: 'var(--err)', fontWeight: 600 }}>
                {formError}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
              <button type="button" className="btn ghost sm" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn sm">
                {editingId ? 'Save changes' : 'Add event'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
