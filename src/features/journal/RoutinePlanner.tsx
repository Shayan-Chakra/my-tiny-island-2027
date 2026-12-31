import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  BookOpen,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import type { RoutineBlock } from '../../types/island';
import {
  RESEARCH_ATTENDANCE_REMINDER,
  STAGE_B_BANKING_SUBJECTS,
} from '../../storage/defaults';
import {
  addDaysToDateKey,
  compareRoutineBlocks,
  detectRoutineConflicts,
  formatDisplayDate,
  formatShortDate,
  formatTime12h,
  getDayOfWeek,
  getRoutineBlockSpan,
  isStageB,
  minutesToTimeString,
  timeStringToMinutes,
} from '../../utils/date';
import { notifyActionSuccess, playTapFeedback } from '../workbench/workbenchUtils';

const DISABLED_PREFIX = '[DISABLED] ';
const DEFAULT_STAGE_B_DATE = '2027-01-19';
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const FULL_DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

const VERIFICATION_CHIPS = [
  { date: '2027-01-18', label: 'Jan 18 (A)' },
  { date: '2027-01-19', label: 'Tue 19' },
  { date: '2027-01-20', label: 'Wed 20' },
  { date: '2027-01-21', label: 'Thu 21' },
  { date: '2027-01-22', label: 'Fri 22' },
  { date: '2027-01-23', label: 'Sat 23' },
  { date: '2027-01-24', label: 'Sun 24' },
  { date: '2027-01-25', label: 'Mon 25' },
  { date: '2027-01-26', label: 'Tue 26' },
] as const;

const CATEGORY_COLORS: Record<RoutineBlock['category'], string> = {
  college: '#3b82f6',
  research: '#3b82f6',
  banking: '#ffd15c',
  career: '#4fc1b2',
  rest: '#9fb0c8',
  dinner: '#ff8a5c',
  habit: '#5be0a5',
  other: '#f8a5c2',
};

const STAGE_A_CATEGORY_COLORS: Record<RoutineBlock['category'], string> = {
  college: '#8ec5ff',
  research: '#b9a2ff',
  banking: '#ffd15c',
  career: '#4fc1b2',
  rest: '#9fb0c8',
  dinner: '#ff8a5c',
  habit: '#5be0a5',
  other: '#f8a5c2',
};

function isBlockDisabled(block: RoutineBlock): boolean {
  return Boolean(block.notes?.startsWith(DISABLED_PREFIX));
}

function toggleDisabledNote(notes?: string): string | undefined {
  if (!notes) return DISABLED_PREFIX;
  if (notes.startsWith(DISABLED_PREFIX)) {
    const cleaned = notes.slice(DISABLED_PREFIX.length).trim();
    return cleaned || undefined;
  }
  return `${DISABLED_PREFIX}${notes}`;
}

function stripDisabledPrefix(notes?: string): string {
  if (!notes) return '';
  return notes.startsWith(DISABLED_PREFIX) ? notes.slice(DISABLED_PREFIX.length) : notes;
}

function blockAppliesToDay(block: RoutineBlock, dow: number): boolean {
  if (!block.daysOfWeek || block.daysOfWeek.length === 0) return true;
  return block.daysOfWeek.includes(dow);
}

function isCollegeActivity(block: RoutineBlock, stage: 'A' | 'B'): boolean {
  if (
    block.collegeType === 'class' ||
    block.collegeType === 'research' ||
    block.collegeType === 'seminar'
  ) {
    return true;
  }
  return stage === 'B' && (block.category === 'college' || block.category === 'research');
}

function isResearchSession(block: RoutineBlock, stage: 'A' | 'B'): boolean {
  return block.collegeType === 'research' || (stage === 'B' && block.category === 'research');
}

function isSleepMilestone(block: RoutineBlock): boolean {
  return Boolean(block.isMilestone && block.startTime === block.endTime);
}

function formatBlockTimeRange(block: RoutineBlock): string {
  if (isSleepMilestone(block)) {
    return formatTime12h(block.startTime);
  }
  return `${formatTime12h(block.startTime)} – ${formatTime12h(block.endTime)}`;
}

export const RoutinePlanner: React.FC = () => {
  const routine = useIslandStore((s) => s.routine);
  const todayKey = useIslandStore((s) => s.today.dateKey);
  const calendar = useIslandStore((s) => s.calendar);

  const upsertRoutineBlock = useIslandStore((s) => s.upsertRoutineBlock);
  const deleteRoutineBlock = useIslandStore((s) => s.deleteRoutineBlock);
  const addCalendarEvent = useIslandStore((s) => s.addCalendarEvent);
  const applyUpdatedStageBTemplate = useIslandStore((s) => s.applyUpdatedStageBTemplate);
  const dismissStageBUpdate = useIslandStore((s) => s.dismissStageBUpdate);

  const currentIsStageB = isStageB(todayKey, routine.stageAEndDate);
  const initialStage: 'A' | 'B' = currentIsStageB ? 'B' : 'A';
  const initialPreviewDate =
    initialStage === 'B'
      ? todayKey < DEFAULT_STAGE_B_DATE
        ? DEFAULT_STAGE_B_DATE
        : todayKey
      : todayKey < '2027-01-01'
        ? '2027-01-01'
        : todayKey;

  const [activeStage, setActiveStage] = useState<'A' | 'B'>(initialStage);
  const [previewDate, setPreviewDate] = useState(initialPreviewDate);
  const [dayFilter, setDayFilter] = useState<'all' | number>(getDayOfWeek(initialPreviewDate));

  // Block form state
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:30');
  const [category, setCategory] = useState<RoutineBlock['category']>('banking');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [notes, setNotes] = useState('');
  const [formIsOvernight, setFormIsOvernight] = useState(false);
  const [formIsMilestone, setFormIsMilestone] = useState(false);
  const [formCollegeType, setFormCollegeType] = useState<RoutineBlock['collegeType']>(undefined);
  const [formAttendanceReminder, setFormAttendanceReminder] = useState<string | undefined>(
    undefined
  );
  const [formFixed, setFormFixed] = useState<boolean | undefined>(undefined);

  const blocks = activeStage === 'A' ? routine.stageABlocks : routine.stageBBlocks;

  const sortedBlocks = useMemo(
    () =>
      [...blocks]
        .filter((b) => dayFilter === 'all' || blockAppliesToDay(b, dayFilter))
        .sort(compareRoutineBlocks),
    [blocks, dayFilter]
  );

  // Conflict detection runs only on enabled blocks (and if dayFilter is 'all', checks per-day overlap cleanly)
  const activeEnabledBlocks = useMemo(
    () => sortedBlocks.filter((b) => !isBlockDisabled(b)),
    [sortedBlocks]
  );

  const stageConflicts = useMemo(() => {
    if (dayFilter !== 'all') {
      return detectRoutineConflicts(activeEnabledBlocks);
    }
    const seen = new Set<string>();
    const combined: ReturnType<typeof detectRoutineConflicts> = [];
    for (let dow = 0; dow < 7; dow += 1) {
      const dayBlocks = activeEnabledBlocks.filter((b) => blockAppliesToDay(b, dow));
      for (const c of detectRoutineConflicts(dayBlocks)) {
        const key = `${c.blockAId}:${c.blockBId}`;
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(c);
        }
      }
    }
    return combined;
  }, [activeEnabledBlocks, dayFilter]);

  const previewStage = isStageB(previewDate, routine.stageAEndDate) ? 'B' : 'A';
  const previewDow = getDayOfWeek(previewDate);
  const previewTemplateLabel = `${FULL_DAY_NAMES[previewDow]} Template`;

  const applyPreviewDate = (nextDate: string) => {
    setPreviewDate(nextDate);
    setActiveStage(isStageB(nextDate, routine.stageAEndDate) ? 'B' : 'A');
    setDayFilter(getDayOfWeek(nextDate));
  };

  const resetForm = () => {
    setEditingBlockId(null);
    setTitle('');
    setStartTime('08:30');
    setEndTime('09:30');
    setCategory('banking');
    setSelectedDays([]);
    setNotes('');
    setFormIsOvernight(false);
    setFormIsMilestone(false);
    setFormCollegeType(undefined);
    setFormAttendanceReminder(undefined);
    setFormFixed(undefined);
  };

  const handleEditBlock = (block: RoutineBlock) => {
    playTapFeedback();
    setEditingBlockId(block.id);
    setTitle(block.title);
    setStartTime(block.startTime);
    setEndTime(block.endTime);
    setCategory(block.category);
    setSelectedDays(block.daysOfWeek ?? []);
    setNotes(stripDisabledPrefix(block.notes));
    setFormIsOvernight(Boolean(block.isOvernight));
    setFormIsMilestone(Boolean(block.isMilestone));
    setFormCollegeType(block.collegeType);
    setFormAttendanceReminder(block.attendanceReminder);
    setFormFixed(block.fixed);
  };

  const handleToggleDay = (dow: number) => {
    setSelectedDays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow].sort()
    );
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const isMidnightEnd = endTime === '00:00' && startTime !== '00:00';
    const isMidnightMilestone = formIsMilestone || (startTime === '00:00' && endTime === '00:00');
    const isOvernightCandidate = formIsOvernight || isMidnightEnd;

    const candidate: RoutineBlock = {
      id: editingBlockId ?? 'temp',
      title: title.trim(),
      startTime,
      endTime,
      category,
      editable: true,
      collegeType: formCollegeType,
      attendanceReminder: formAttendanceReminder,
      isMilestone: isMidnightMilestone ? true : undefined,
      isOvernight: isOvernightCandidate || isMidnightMilestone ? true : undefined,
      fixed: formFixed,
    };

    const span = getRoutineBlockSpan(candidate);
    const isValidRange = isMidnightMilestone
      ? span.endMin === span.startMin
      : isOvernightCandidate
        ? span.endMin > span.startMin
        : timeStringToMinutes(endTime) > timeStringToMinutes(startTime);

    if (!isValidRange) {
      notifyActionSuccess(
        'Invalid time range',
        'End time must be after start time (or enable Overnight / Milestone).',
        undefined,
        'warn'
      );
      return;
    }

    const existing = editingBlockId ? blocks.find((b) => b.id === editingBlockId) : undefined;
    const disabledPrefix = existing && isBlockDisabled(existing) ? DISABLED_PREFIX : '';
    const effectiveReminder =
      formAttendanceReminder ??
      (formCollegeType === 'research' || (activeStage === 'B' && category === 'research')
        ? RESEARCH_ATTENDANCE_REMINDER
        : undefined);

    upsertRoutineBlock(activeStage, {
      id: editingBlockId ?? undefined,
      title: title.trim(),
      startTime,
      endTime,
      category,
      editable: true,
      daysOfWeek: selectedDays.length > 0 ? selectedDays : undefined,
      notes: notes.trim() ? `${disabledPrefix}${notes.trim()}` : disabledPrefix || undefined,
      collegeType: formCollegeType,
      attendanceReminder: effectiveReminder,
      isMilestone: isMidnightMilestone ? true : undefined,
      isOvernight: isOvernightCandidate || isMidnightMilestone ? true : undefined,
      fixed: formFixed,
    });

    notifyActionSuccess(
      editingBlockId ? 'Routine block updated' : 'Routine block added',
      `Stage ${activeStage} · ${formatBlockTimeRange(candidate)}`
    );
    resetForm();
  };

  const handleToggleBlockEnabled = (block: RoutineBlock) => {
    upsertRoutineBlock(activeStage, {
      ...block,
      notes: toggleDisabledNote(block.notes),
    });
    notifyActionSuccess(
      isBlockDisabled(block) ? 'Block enabled' : 'Block disabled',
      block.title,
      undefined,
      'info'
    );
  };

  const handleAutoRescheduleConflict = (blockAId: string, blockBId: string) => {
    const blockA = blocks.find((b) => b.id === blockAId);
    const blockB = blocks.find((b) => b.id === blockBId);
    if (!blockA || !blockB) return;
    const spanA = getRoutineBlockSpan(blockA);
    const spanB = getRoutineBlockSpan(blockB);
    const durB = Math.max(15, spanB.endMin - spanB.startMin);
    const newStartMin = Math.min(23 * 60 + 45, spanA.endMin);
    const newEndMin = Math.min(24 * 60, newStartMin + durB);
    const nextEndStr = newEndMin >= 1440 ? '00:00' : minutesToTimeString(newEndMin);
    upsertRoutineBlock(activeStage, {
      ...blockB,
      startTime: minutesToTimeString(newStartMin),
      endTime: nextEndStr,
      isOvernight: newEndMin >= 1440 ? true : blockB.isOvernight,
    });
    notifyActionSuccess(
      'Rescheduled cleanly',
      `${blockB.title} moved to ${formatTime12h(minutesToTimeString(newStartMin))}`
    );
  };

  const handleSyncDayToCalendar = () => {
    const stageBlocks = previewStage === 'A' ? routine.stageABlocks : routine.stageBBlocks;
    const dayBlocks = stageBlocks
      .filter((b) => !isBlockDisabled(b) && blockAppliesToDay(b, previewDow))
      .sort(compareRoutineBlocks);
    let added = 0;
    for (const blk of dayBlocks) {
      const exists = calendar.some(
        (ev) =>
          ev.source === 'routine' &&
          ev.date === previewDate &&
          ev.time === blk.startTime &&
          ev.title === blk.title
      );
      if (!exists) {
        addCalendarEvent({
          title: blk.title,
          date: previewDate,
          time: blk.startTime,
          endTime: blk.endTime,
          category: blk.category,
          source: 'routine',
          reminder: false,
          notes:
            stripDisabledPrefix(blk.notes) ||
            blk.attendanceReminder ||
            `Stage ${previewStage} routine block`,
        });
        added += 1;
      }
    }
    notifyActionSuccess(
      added > 0 ? `Synced ${added} routine block(s)` : 'Already synced for this date',
      formatDisplayDate(previewDate)
    );
  };

  const shiftPreviewWeek = (deltaDays: number) => {
    const next = addDaysToDateKey(previewDate, deltaDays);
    applyPreviewDate(next);
  };

  const handleSwitchStage = (stage: 'A' | 'B') => {
    playTapFeedback();
    setActiveStage(stage);
    if (stage === 'B') {
      const target =
        previewDate < DEFAULT_STAGE_B_DATE
          ? todayKey >= DEFAULT_STAGE_B_DATE
            ? todayKey
            : DEFAULT_STAGE_B_DATE
          : previewDate;
      setPreviewDate(target);
      setDayFilter(getDayOfWeek(target));
    } else {
      const target =
        previewDate > routine.stageAEndDate
          ? todayKey >= '2027-01-01' && todayKey <= routine.stageAEndDate
            ? todayKey
            : '2027-01-18'
          : previewDate;
      setPreviewDate(target);
      setDayFilter(getDayOfWeek(target));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Safe Custom-Routine Update Banner */}
      {routine.stageBUpdateAvailable && (
        <div className="card routine-update-banner" role="status">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <RefreshCw size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
              <strong style={{ fontSize: 15 }}>
                Updated Stage B College Timetable Available
              </strong>
              <p className="sm mut">
                Your customised Stage B schedule was safely preserved and not overwritten. You can
                apply the updated recurring college timetable (starting Tue, Jan 19, 2027) or keep
                your current custom blocks.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    playTapFeedback();
                    applyUpdatedStageBTemplate();
                    notifyActionSuccess(
                      'Updated Stage B timetable applied',
                      'Recurring Mon–Sun template loaded from Jan 19, 2027.'
                    );
                  }}
                >
                  Apply Updated Stage B Timetable
                </button>
                <button
                  type="button"
                  className="btn q sm"
                  onClick={() => {
                    playTapFeedback();
                    dismissStageBUpdate();
                    notifyActionSuccess(
                      'Custom schedule kept',
                      'Your existing Stage B blocks remain unchanged.',
                      undefined,
                      'info'
                    );
                  }}
                >
                  Keep My Custom Schedule
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header & Stage Selector */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Layers size={22} color="var(--acc)" />
              <h2 style={{ fontSize: 22 }}>Two-Stage Annual Routine</h2>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              Stage A (Jan 1–18, 2027 pre-college prep) → Stage B (from Tue, Jan 19, 2027 college +
              SQLiteVerify research + 4 banking subjects + Cybersecurity &amp; TryHackMe)
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn sm ${activeStage === 'A' ? '' : 'q'}`}
              onClick={() => handleSwitchStage('A')}
            >
              Stage A (Jan 1–18)
            </button>
            <button
              type="button"
              className={`btn sm ${activeStage === 'B' ? '' : 'q'}`}
              onClick={() => handleSwitchStage('B')}
            >
              Stage B (Jan 19+)
            </button>
          </div>
        </div>

        {/* Date, Weekday Template & Week-by-Week Navigator */}
        <div className="routine-nav-bar">
          <div className="routine-nav-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <CalendarIcon size={16} color="var(--acc)" />
              <span className="sm">
                Preview Date: <strong>{formatDisplayDate(previewDate)}</strong> · Active:{' '}
                <strong>Stage {previewStage}</strong>
              </span>
              <span className="routine-template-badge">{previewTemplateLabel}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => shiftPreviewWeek(-7)}
              >
                <ChevronLeft size={14} /> Prev Week
              </button>
              <input
                className="field"
                type="date"
                aria-label="Preview routine date"
                style={{ width: 'auto', minHeight: 34, padding: '4px 10px' }}
                value={previewDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  applyPreviewDate(e.target.value);
                }}
              />
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => shiftPreviewWeek(7)}
              >
                Next Week <ChevronRight size={14} />
              </button>
              <button type="button" className="btn q sm" onClick={handleSyncDayToCalendar}>
                <CalendarPlus size={14} /> Sync Day
              </button>
            </div>
          </div>

          <div className="routine-quick-jumps">
            <button
              type="button"
              className={`routine-jump-chip ${previewDate === DEFAULT_STAGE_B_DATE ? 'is-active' : ''}`}
              onClick={() => {
                playTapFeedback();
                applyPreviewDate(DEFAULT_STAGE_B_DATE);
              }}
            >
              Jump to Jan 19, 2027
            </button>
            {VERIFICATION_CHIPS.map((chip) => (
              <button
                key={chip.date}
                type="button"
                className={`routine-jump-chip ${previewDate === chip.date ? 'is-active' : ''}`}
                onClick={() => {
                  playTapFeedback();
                  applyPreviewDate(chip.date);
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stage B 4 Banking Subjects Panel */}
        {activeStage === 'B' && (
          <div className="routine-banking-strip" aria-label="Stage B Banking Subjects">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <BookOpen size={14} color="var(--gold)" />
              Stage B Banking Subjects (4):
            </div>
            {STAGE_B_BANKING_SUBJECTS.map((subj) => (
              <span key={subj} className="routine-banking-pill">
                {subj}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Automatic Conflict Warnings */}
      {stageConflicts.length > 0 && (
        <div
          className="card"
          style={{
            borderColor: 'var(--err)',
            background: 'color-mix(in srgb, var(--err) 10%, var(--card))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={18} color="var(--err)" />
            <h3 style={{ fontSize: 17 }}>
              Schedule Conflict Detected ({stageConflicts.length}) — Reschedule Recommended
            </h3>
          </div>
          <p className="xs mut">
            Overlapping routine blocks are never forced. Use one-click reschedule or adjust times
            below:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {stageConflicts.map((c) => {
              const blockB = blocks.find((b) => b.id === c.blockBId);
              return (
                <div
                  key={`${c.blockAId}-${c.blockBId}`}
                  style={{
                    padding: 10,
                    borderRadius: 'var(--r-in)',
                    background: 'var(--in)',
                    border: '1px solid var(--err)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <div className="sm">
                    <strong>{c.blockATitle}</strong> overlaps <strong>{c.blockBTitle}</strong> (
                    {formatTime12h(c.overlapStart)} – {formatTime12h(c.overlapEnd)})
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => handleAutoRescheduleConflict(c.blockAId, c.blockBId)}
                    >
                      Move After <ArrowRight size={13} />
                    </button>
                    {blockB && (
                      <>
                        <button
                          type="button"
                          className="btn q sm"
                          onClick={() => handleEditBlock(blockB)}
                        >
                          Edit Time
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => handleToggleBlockEnabled(blockB)}
                        >
                          Disable
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid">
        {/* Blocks List */}
        <div className="card c7">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div>
              <h3 style={{ fontSize: 18 }}>
                Stage {activeStage} Blocks ({sortedBlocks.length})
              </h3>
              <span className="xs mut">
                {dayFilter === 'all'
                  ? 'Showing all recurring weekly blocks'
                  : `Showing ${FULL_DAY_NAMES[dayFilter]} Template (incl. daily fixed routine)`}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn sm ${dayFilter === 'all' ? '' : 'q'}`}
                onClick={() => setDayFilter('all')}
              >
                All Days
              </button>
              {WEEKDAY_ORDER.map((dow) => (
                <button
                  key={DAY_LABELS[dow]}
                  type="button"
                  className={`btn sm ${dayFilter === dow ? '' : 'q'}`}
                  style={{ padding: '4px 9px' }}
                  onClick={() => setDayFilter(dow)}
                >
                  {DAY_LABELS[dow]}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sortedBlocks.map((block) => {
              const disabled = isBlockDisabled(block);
              const cleanNotes = stripDisabledPrefix(block.notes);
              const college = isCollegeActivity(block, activeStage);
              const research = isResearchSession(block, activeStage);
              const colorMap = activeStage === 'B' ? CATEGORY_COLORS : STAGE_A_CATEGORY_COLORS;
              const color = college ? '#3b82f6' : (colorMap[block.category] ?? 'var(--acc)');
              const reminderText =
                research ? block.attendanceReminder || RESEARCH_ATTENDANCE_REMINDER : undefined;

              return (
                <div
                  key={block.id}
                  className={`routine-block${college ? ' is-college' : ''}${disabled ? ' is-disabled' : ''}`}
                >
                  <div className="routine-block-main">
                    <span className="routine-accent-bar" style={{ background: color }} />
                    <div className="routine-block-body">
                      <div className="routine-block-header">
                        {college && <span className="college-badge">COLLEGE</span>}
                        <span
                          className="routine-block-title"
                          style={{ textDecoration: disabled ? 'line-through' : 'none' }}
                        >
                          {block.title}
                        </span>
                        {block.fixed && <span className="routine-pill-subtle">Fixed</span>}
                        {isSleepMilestone(block) && (
                          <span className="routine-pill-subtle">Milestone</span>
                        )}
                      </div>
                      <div className="xs mut routine-block-meta">
                        <Clock size={12} />
                        <span>{formatBlockTimeRange(block)}</span>
                        <span>·</span>
                        <span style={{ textTransform: 'uppercase' }}>{block.category}</span>
                        <span>·</span>
                        <span>
                          {block.daysOfWeek && block.daysOfWeek.length > 0
                            ? block.daysOfWeek.map((d) => DAY_LABELS[d]).join(', ')
                            : 'Daily'}
                        </span>
                        {disabled && <span>· DISABLED</span>}
                      </div>
                      {reminderText && (
                        <div className="research-reminder">
                          <BellRing size={13} style={{ flexShrink: 0, marginTop: 1 }} />
                          <span>{reminderText}</span>
                        </div>
                      )}
                      {cleanNotes && <div className="xs mut">{cleanNotes}</div>}
                    </div>
                  </div>

                  <div className="routine-block-actions">
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => handleToggleBlockEnabled(block)}
                      aria-label={disabled ? `Enable ${block.title}` : `Disable ${block.title}`}
                      title={disabled ? 'Enable block' : 'Disable block'}
                    >
                      {disabled ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      className="btn q sm"
                      onClick={() => handleEditBlock(block)}
                      aria-label={`Edit ${block.title}`}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => {
                        deleteRoutineBlock(activeStage, block.id);
                        notifyActionSuccess('Block removed', block.title, undefined, 'info');
                      }}
                      aria-label={`Delete ${block.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add / Edit Routine Block Form */}
        <form className="card c5" onSubmit={handleSaveBlock}>
          <h3 style={{ fontSize: 18 }}>
            {editingBlockId ? `Edit Stage ${activeStage} Block` : `Add Stage ${activeStage} Block`}
          </h3>
          <input
            className="field"
            placeholder="Block title (e.g. Afternoon Rest, Banking Quant)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">Start Time</span>
              <input
                className="field"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="xs mut">End Time</span>
              <input
                className="field"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="routine-checkbox-row">
            <label className="routine-checkbox-label">
              <input
                type="checkbox"
                checked={formIsOvernight}
                onChange={(e) => setFormIsOvernight(e.target.checked)}
              />
              Overnight (ends next day / midnight)
            </label>
            <label className="routine-checkbox-label">
              <input
                type="checkbox"
                checked={formIsMilestone}
                onChange={(e) => setFormIsMilestone(e.target.checked)}
              />
              Milestone (e.g. 12:00 AM Sleep)
            </label>
          </div>

          <select
            className="field"
            value={category}
            onChange={(e) => setCategory(e.target.value as RoutineBlock['category'])}
          >
            <option value="college">College</option>
            <option value="banking">Banking</option>
            <option value="research">Research (SQLiteVerify)</option>
            <option value="career">Career</option>
            <option value="rest">Rest / Break</option>
            <option value="dinner">Lunch / Dinner</option>
            <option value="habit">Personal Habit</option>
            <option value="other">Other</option>
          </select>

          <div>
            <span className="xs mut">Weekdays (leave unselected for every day)</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
              {WEEKDAY_ORDER.map((dow) => {
                const active = selectedDays.includes(dow);
                return (
                  <button
                    key={DAY_LABELS[dow]}
                    type="button"
                    className={`btn sm ${active ? '' : 'q'}`}
                    style={{ padding: '4px 9px' }}
                    onClick={() => handleToggleDay(dow)}
                  >
                    {DAY_LABELS[dow]}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            className="field"
            placeholder="Block notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn" style={{ flex: 1 }}>
              <Plus size={16} />
              {editingBlockId ? 'Update Block' : 'Add Block'}
            </button>
            {editingBlockId && (
              <button type="button" className="btn q" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
          <p className="xs mut">
            Week preview active date: {formatShortDate(previewDate)} ({previewTemplateLabel}, Stage{' '}
            {previewStage}). All blocks — including fixed daily anchors, college sessions, and Jan
            26 — remain fully editable or disableable.
          </p>
        </form>
      </div>
    </div>
  );
};
