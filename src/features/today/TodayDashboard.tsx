import React, { useMemo, useState } from 'react';
import {
  Check,
  CalendarClock,
  Plus,
  Minus,
  Settings2,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import type { BuildingId } from '../../types/island';
import {
  addDaysToDateKey,
  formatShortDate,
  formatTime12h,
  getKolkataDateKey,
  getKolkataParts,
} from '../../utils/date';
import { BUILDINGS_CATALOG, XP_AWARDS } from '../../utils/xp';
import { HabitModal } from './HabitModal';
import {
  BreathingCard,
  FocusTimerCard,
  MoodTrackerCard,
  SleepTrackerCard,
  WaterTrackerCard,
  emitIslandFeedback,
} from './TodaySubcards';

export interface TodayDashboardProps {
  onOpenQuickAdd: () => void;
  onOpenBuildingDrawer: (id: BuildingId) => void;
}

export const TodayDashboard: React.FC<TodayDashboardProps> = ({
  onOpenQuickAdd,
  onOpenBuildingDrawer,
}) => {
  const habits = useIslandStore((s) => s.habits);
  const today = useIslandStore((s) => s.today);
  const calendar = useIslandStore((s) => s.calendar);
  const xpLedger = useIslandStore((s) => s.xpLedger);

  const toggleHabit = useIslandStore((s) => s.toggleHabit);
  const incrementHabit = useIslandStore((s) => s.incrementHabit);
  const decrementHabit = useIslandStore((s) => s.decrementHabit);
  const setTop3Text = useIslandStore((s) => s.setTop3Text);
  const toggleTop3Done = useIslandStore((s) => s.toggleTop3Done);

  const [habitModalOpen, setHabitModalOpen] = useState(false);

  const habitsDoneCount = habits.filter(
    (h) => (today.habitProgress[h.id] ?? 0) >= h.target
  ).length;

  const habitXpEarnedToday = useMemo(() => {
    return xpLedger
      .filter(
        (entry) =>
          !entry.reversed &&
          entry.dateKey === today.dateKey &&
          entry.dedupeKey.startsWith('habit:')
      )
      .reduce((acc, e) => acc + e.amount, 0);
  }, [xpLedger, today.dateKey]);

  const nowParts = getKolkataParts(new Date());
  const realTodayKey = nowParts.dateKey;
  const tomorrowKey = addDaysToDateKey(realTodayKey, 1);

  const upcomingEvents = useMemo(() => {
    const currentHHmm = `${String(nowParts.hour).padStart(2, '0')}:${String(nowParts.minute).padStart(2, '0')}`;
    return calendar
      .filter((evt) => {
        if (evt.completed) return false;
        if (evt.date > realTodayKey) return true;
        if (evt.date === realTodayKey) {
          return !evt.time || evt.time >= currentHHmm;
        }
        return false;
      })
      .sort((a, b) => {
        const keyA = `${a.date} ${a.time ?? '23:59'}`;
        const keyB = `${b.date} ${b.time ?? '23:59'}`;
        return keyA.localeCompare(keyB);
      })
      .slice(0, 5);
  }, [calendar, realTodayKey, nowParts.hour, nowParts.minute]);

  const handleHabitPrimaryClick = (habitId: string) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;
    const prev = today.habitProgress[habitId] ?? 0;

    if (habit.mode === 'check') {
      toggleHabit(habitId);
      if (prev < habit.target) {
        emitIslandFeedback({
          xp: { amount: XP_AWARDS.HABIT_BINARY, label: habit.name },
          toast:
            habitsDoneCount + 1 === habits.length
              ? { title: 'All habits done!', subtitle: 'Your island is glowing today.', kind: 'success' }
              : undefined,
          confetti: habitsDoneCount + 1 === habits.length,
        });
      }
    } else {
      incrementHabit(habitId);
      if (prev < habit.target) {
        emitIslandFeedback({
          xp: { amount: XP_AWARDS.HABIT_INCREMENT, label: habit.name },
        });
      }
    }
  };

  const handleTop3Toggle = (idx: 0 | 1 | 2) => {
    const task = today.top3[idx];
    if (!task.text.trim()) {
      emitIslandFeedback({
        toast: { title: 'Write a task first', subtitle: `Fill in Priority #${idx + 1} before checking it off.`, kind: 'warn' },
      });
      return;
    }
    const wasDone = task.done;
    toggleTop3Done(idx);
    if (!wasDone) {
      const doneAfter = today.top3.filter((t, i) => (i === idx ? true : t.done)).length;
      emitIslandFeedback({
        xp: { amount: XP_AWARDS.TOP3_TASK, label: 'Top 3 priority' },
        toast:
          doneAfter === 3
            ? { title: 'Top 3 sweep!', subtitle: 'All 3 priorities complete (+18 warmth)', kind: 'success' }
            : undefined,
        confetti: doneAfter === 3,
      });
    }
  };

  const top3DoneCount = today.top3.filter((t) => t.done).length;

  return (
    <>
      <div className="grid" aria-label="Today dashboard">
        {/* 1. Daily Habits */}
        <section className="card c8" aria-label="Daily habits">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 21, display: 'flex', alignItems: 'center', gap: 8 }}>
                Daily habits
                <span className="chip" style={{ fontSize: 12, minHeight: 28, padding: '2px 10px' }}>
                  {habitsDoneCount}/{habits.length} done
                </span>
              </h2>
              <p className="xs mut">
                {habitXpEarnedToday > 0
                  ? `+${habitXpEarnedToday} XP earned from habits today`
                  : 'Tap to complete (+20 XP binary / +5 XP step) • Up to +56 warmth'}
              </p>
            </div>
            <button
              type="button"
              className="btn q sm"
              onClick={() => {
                audioEngine.playTap();
                setHabitModalOpen(true);
              }}
            >
              <Settings2 size={14} />
              Edit habits
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
            {habits.map((h) => {
              const progress = today.habitProgress[h.id] ?? 0;
              const isDone = progress >= h.target;
              const buildingMeta = BUILDINGS_CATALOG.find((b) => b.id === h.buildingId);

              return (
                <div
                  key={h.id}
                  style={{
                    padding: 12,
                    borderRadius: 18,
                    background: isDone ? `${h.color}20` : 'var(--in)',
                    border: isDone ? `1.5px solid ${h.color}` : '1px solid var(--line)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    transition: 'all 180ms ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => handleHabitPrimaryClick(h.id)}
                      aria-label={isDone ? `Undo ${h.name}` : `Complete ${h.name}`}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        background: isDone ? h.color : 'var(--card)',
                        color: isDone ? '#0b1220' : 'var(--ink)',
                        border: `1.5px solid ${h.color}`,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 18,
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      {h.customImage ? (
                        <img src={h.customImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : isDone ? (
                        <Check size={18} strokeWidth={3} />
                      ) : (
                        h.icon
                      )}
                    </button>

                    <div
                      style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                      onClick={() => handleHabitPrimaryClick(h.id)}
                    >
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          textDecoration: isDone ? 'line-through' : 'none',
                          opacity: isDone ? 0.85 : 1,
                        }}
                      >
                        {h.name} {isDone ? h.rewardIcon : ''}
                      </div>
                      <div className="xs mut" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span>🔥 {h.streak}d</span>
                        <span>
                          {h.mode === 'check'
                            ? isDone
                              ? '+20 XP'
                              : 'Tap to check'
                            : `${progress}/${h.target} ${h.unit}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <button
                      type="button"
                      className="xs mut"
                      onClick={() => {
                        audioEngine.playTap();
                        onOpenBuildingDrawer(h.buildingId);
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <ExternalLink size={11} />
                      {buildingMeta?.name ?? h.buildingId}
                    </button>

                    {h.mode === 'count' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          className="btn ghost sm"
                          style={{ minHeight: 26, padding: '2px 8px' }}
                          disabled={progress <= 0}
                          onClick={() => decrementHabit(h.id)}
                          aria-label={`Decrease ${h.name}`}
                        >
                          <Minus size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn sm"
                          style={{ minHeight: 26, padding: '2px 8px' }}
                          disabled={isDone}
                          onClick={() => handleHabitPrimaryClick(h.id)}
                          aria-label={`Increase ${h.name}`}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Water Tracker */}
        <WaterTrackerCard />

        {/* 3. Today's Top 3 */}
        <section className="card c7" aria-label="Today's Top 3">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: 18, display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={17} color="var(--gold)" />
                Today&apos;s Top 3
              </h3>
              <p className="xs mut">+{XP_AWARDS.TOP3_TASK} XP &amp; +6 warmth each • {top3DoneCount}/3 done</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {([0, 1, 2] as const).map((idx) => {
              const task = today.top3[idx];
              return (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '6px 10px',
                    borderRadius: 14,
                    background: task.done ? 'rgba(91, 224, 165, 0.12)' : 'var(--in)',
                    border: task.done ? '1px solid var(--ok)' : '1px solid var(--line)',
                  }}
                >
                  <button
                    type="button"
                    aria-label={task.done ? `Undo priority ${idx + 1}` : `Complete priority ${idx + 1}`}
                    onClick={() => handleTop3Toggle(idx)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 9,
                      background: task.done ? 'var(--ok)' : 'var(--card)',
                      color: task.done ? '#07121f' : 'var(--mut)',
                      border: '1px solid var(--line)',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {task.done ? <Check size={15} strokeWidth={3} /> : <span className="xs">{idx + 1}</span>}
                  </button>
                  <input
                    type="text"
                    value={task.text}
                    placeholder={`Priority #${idx + 1} for today...`}
                    onChange={(e) => setTop3Text(idx, e.target.value)}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      textDecoration: task.done ? 'line-through' : 'none',
                      opacity: task.done ? 0.72 : 1,
                      fontSize: 14,
                    }}
                  />
                  <span className="xs mut" style={{ whiteSpace: 'nowrap' }}>
                    {task.done ? 'Done' : '+15 XP'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Coming Up */}
        <section className="card c5" aria-label="Coming up events">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: 18, display: 'flex', alignItems: 'center', gap: 7 }}>
                <CalendarClock size={17} color="var(--acc)" />
                Coming up
              </h3>
              <p className="xs mut">Asia/Kolkata schedule ({getKolkataDateKey()})</p>
            </div>
            <button
              type="button"
              className="btn q sm"
              onClick={() => {
                audioEngine.playTap();
                onOpenQuickAdd();
              }}
            >
              <Plus size={14} />
              Add
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <div
              className="sm mut"
              style={{
                padding: 16,
                borderRadius: 14,
                background: 'var(--in)',
                textAlign: 'center',
              }}
            >
              Clear horizon ahead. Use <strong>+ Add</strong> to schedule something!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {upcomingEvents.map((evt) => {
                const dateLabel =
                  evt.date === realTodayKey
                    ? 'Today'
                    : evt.date === tomorrowKey
                      ? 'Tomorrow'
                      : formatShortDate(evt.date);
                return (
                  <div
                    key={evt.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 14,
                      background: 'var(--in)',
                      border: '1px solid var(--line)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {evt.title}
                      </div>
                      <div className="xs mut">
                        {dateLabel}
                        {evt.time ? ` • ${formatTime12h(evt.time)}` : ' • All day'}
                        {evt.category ? ` • ${evt.category}` : ''}
                      </div>
                    </div>
                    {evt.reminder && (
                      <span className="xs" title="Reminder active">🔔</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. Mood Tracker & 6. Sleep Tracker */}
        <MoodTrackerCard />
        <SleepTrackerCard />

        {/* 7. Focus Timer (Lock In) & 8. Breathing Exercise */}
        <FocusTimerCard />
        <BreathingCard />
      </div>

      <HabitModal open={habitModalOpen} onClose={() => setHabitModalOpen(false)} />
    </>
  );
};
