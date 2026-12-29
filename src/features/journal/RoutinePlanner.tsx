import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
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
  Trash2,
} from 'lucide-react';
import { useIslandStore } from '../../state/useIslandStore';
import type { RoutineBlock } from '../../types/island';
import {
  addDaysToDateKey,
  detectRoutineConflicts,
  formatDisplayDate,
  formatShortDate,
  formatTime12h,
  getDayOfWeek,
  isStageB,
  minutesToTimeString,
  timeStringToMinutes,
} from '../../utils/date';
import { notifyActionSuccess, playTapFeedback } from '../workbench/workbenchUtils';

const DISABLED_PREFIX = '[DISABLED] ';
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const CATEGORY_COLORS: Record<RoutineBlock['category'], string> = {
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

export const RoutinePlanner: React.FC = () => {
  const routine = useIslandStore((s) => s.routine);
  const todayKey = useIslandStore((s) => s.today.dateKey);
  const calendar = useIslandStore((s) => s.calendar);

  const upsertRoutineBlock = useIslandStore((s) => s.upsertRoutineBlock);
  const deleteRoutineBlock = useIslandStore((s) => s.deleteRoutineBlock);
  const addCalendarEvent = useIslandStore((s) => s.addCalendarEvent);

  const currentIsStageB = isStageB(todayKey, routine.stageAEndDate);
  const [activeStage, setActiveStage] = useState<'A' | 'B'>(currentIsStageB ? 'B' : 'A');
  const [previewDate, setPreviewDate] = useState(
    todayKey < '2027-01-01' ? '2027-01-01' : todayKey
  );
  const [dayFilter, setDayFilter] = useState<'all' | number>('all');

  // Block form state
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:30');
  const [category, setCategory] = useState<RoutineBlock['category']>('banking');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [notes, setNotes] = useState('');

  const blocks = activeStage === 'A' ? routine.stageABlocks : routine.stageBBlocks;

  const sortedBlocks = useMemo(
    () =>
      [...blocks]
        .filter((b) => dayFilter === 'all' || blockAppliesToDay(b, dayFilter))
        .sort((a, b) => timeStringToMinutes(a.startTime) - timeStringToMinutes(b.startTime)),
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
    // Check conflicts across days so e.g. Mon-Fri vs Sat-Sun don't false-positive, while shared days do!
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

  const resetForm = () => {
    setEditingBlockId(null);
    setTitle('');
    setStartTime('08:30');
    setEndTime('09:30');
    setCategory('banking');
    setSelectedDays([]);
    setNotes('');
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
  };

  const handleToggleDay = (dow: number) => {
    setSelectedDays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow].sort()
    );
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (timeStringToMinutes(endTime) <= timeStringToMinutes(startTime)) {
      notifyActionSuccess(
        'Invalid time range',
        'End time must be after start time.',
        undefined,
        'warn'
      );
      return;
    }

    const existing = editingBlockId ? blocks.find((b) => b.id === editingBlockId) : undefined;
    const disabledPrefix = existing && isBlockDisabled(existing) ? DISABLED_PREFIX : '';

    upsertRoutineBlock(activeStage, {
      id: editingBlockId ?? undefined,
      title: title.trim(),
      startTime,
      endTime,
      category,
      editable: true,
      daysOfWeek: selectedDays.length > 0 ? selectedDays : undefined,
      notes: notes.trim() ? `${disabledPrefix}${notes.trim()}` : disabledPrefix || undefined,
    });

    notifyActionSuccess(
      editingBlockId ? 'Routine block updated' : 'Routine block added',
      `Stage ${activeStage} · ${formatTime12h(startTime)} – ${formatTime12h(endTime)}`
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
    const durB = Math.max(
      15,
      timeStringToMinutes(blockB.endTime) - timeStringToMinutes(blockB.startTime)
    );
    const newStartMin = timeStringToMinutes(blockA.endTime);
    const newEndMin = Math.min(23 * 60 + 55, newStartMin + durB);
    upsertRoutineBlock(activeStage, {
      ...blockB,
      startTime: minutesToTimeString(newStartMin),
      endTime: minutesToTimeString(newEndMin),
    });
    notifyActionSuccess(
      'Rescheduled cleanly',
      `${blockB.title} moved to ${formatTime12h(minutesToTimeString(newStartMin))}`
    );
  };

  const handleSyncDayToCalendar = () => {
    const stageBlocks = previewStage === 'A' ? routine.stageABlocks : routine.stageBBlocks;
    const dayBlocks = stageBlocks.filter(
      (b) => !isBlockDisabled(b) && blockAppliesToDay(b, previewDow)
    );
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
          notes: stripDisabledPrefix(blk.notes) || `Stage ${previewStage} routine block`,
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
    setPreviewDate(next);
    setActiveStage(isStageB(next, routine.stageAEndDate) ? 'B' : 'A');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Stage Selector */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Layers size={22} color="var(--acc)" />
              <h2 style={{ fontSize: 22 }}>Two-Stage Annual Routine</h2>
            </div>
            <p className="mut sm" style={{ marginTop: 4 }}>
              Stage A (Jan 1–18, 2027 pre-college prep) → Stage B (from Jan 19, 2027 college + 5 banking + SQLiteVerify + personal)
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn sm ${activeStage === 'A' ? '' : 'q'}`}
              onClick={() => {
                playTapFeedback();
                setActiveStage('A');
              }}
            >
              Stage A (Jan 1–18)
            </button>
            <button
              type="button"
              className={`btn sm ${activeStage === 'B' ? '' : 'q'}`}
              onClick={() => {
                playTapFeedback();
                setActiveStage('B');
              }}
            >
              Stage B (Jan 19+)
            </button>
          </div>
        </div>

        {/* Week-by-Week Adjustability Navigator */}
        <div
          style={{
            padding: 12,
            borderRadius: 'var(--r-in)',
            background: 'var(--in)',
            border: '1px solid var(--line)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <CalendarIcon size={16} color="var(--acc)" />
            <span className="sm">
              Preview Date: <strong>{formatDisplayDate(previewDate)}</strong> · Active:{' '}
              <strong>Stage {previewStage}</strong>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn ghost sm" onClick={() => shiftPreviewWeek(-7)}>
              <ChevronLeft size={14} /> Prev Week
            </button>
            <input
              className="field"
              type="date"
              style={{ width: 'auto', minHeight: 34, padding: '4px 10px' }}
              value={previewDate}
              onChange={(e) => {
                if (!e.target.value) return;
                setPreviewDate(e.target.value);
                setActiveStage(isStageB(e.target.value, routine.stageAEndDate) ? 'B' : 'A');
              }}
            />
            <button type="button" className="btn ghost sm" onClick={() => shiftPreviewWeek(7)}>
              Next Week <ChevronRight size={14} />
            </button>
            <button type="button" className="btn q sm" onClick={handleSyncDayToCalendar}>
              <CalendarPlus size={14} /> Sync Day
            </button>
          </div>
        </div>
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
            Overlapping routine blocks are never forced. Use one-click reschedule or adjust times below:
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ fontSize: 18 }}>
              Stage {activeStage} Blocks ({sortedBlocks.length})
            </h3>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn sm ${dayFilter === 'all' ? '' : 'q'}`}
                onClick={() => setDayFilter('all')}
              >
                All Days
              </button>
              {DAY_LABELS.map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  className={`btn sm ${dayFilter === idx ? '' : 'q'}`}
                  style={{ padding: '4px 9px' }}
                  onClick={() => setDayFilter(idx)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sortedBlocks.map((block) => {
              const disabled = isBlockDisabled(block);
              const cleanNotes = stripDisabledPrefix(block.notes);
              const color = CATEGORY_COLORS[block.category] ?? 'var(--acc)';

              return (
                <div
                  key={block.id}
                  style={{
                    padding: 12,
                    borderRadius: 'var(--r-in)',
                    background: 'var(--in)',
                    border: '1px solid var(--line)',
                    opacity: disabled ? 0.55 : 1,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span
                      style={{
                        width: 6,
                        height: 36,
                        borderRadius: 999,
                        background: color,
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, textDecoration: disabled ? 'line-through' : 'none' }}>
                        {block.title}
                      </div>
                      <div className="xs mut" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Clock size={12} />
                        {formatTime12h(block.startTime)} – {formatTime12h(block.endTime)} ·{' '}
                        <span style={{ textTransform: 'uppercase' }}>{block.category}</span>
                        {block.daysOfWeek && block.daysOfWeek.length > 0
                          ? ` · ${block.daysOfWeek.map((d) => DAY_LABELS[d]).join(', ')}`
                          : ' · Daily'}
                        {disabled && ' · DISABLED'}
                      </div>
                      {cleanNotes && <div className="xs mut">{cleanNotes}</div>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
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

          <select
            className="field"
            value={category}
            onChange={(e) => setCategory(e.target.value as RoutineBlock['category'])}
          >
            <option value="college">College</option>
            <option value="banking">Banking</option>
            <option value="research">Research (SQLiteVerify)</option>
            <option value="career">Career</option>
            <option value="rest">Afternoon Rest</option>
            <option value="dinner">Dinner</option>
            <option value="habit">Personal Habit</option>
            <option value="other">Other</option>
          </select>

          <div>
            <span className="xs mut">Weekdays (leave unselected for every day)</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
              {DAY_LABELS.map((lbl, idx) => {
                const active = selectedDays.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    className={`btn sm ${active ? '' : 'q'}`}
                    style={{ padding: '4px 9px' }}
                    onClick={() => handleToggleDay(idx)}
                  >
                    {lbl}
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
            Week preview active date: {formatShortDate(previewDate)} (Stage {previewStage}). Default 3:30–5:00 PM rest &amp; 7:30–8:00 PM dinner blocks remain fully editable or disableable.
          </p>
        </form>
      </div>
    </div>
  );
};
