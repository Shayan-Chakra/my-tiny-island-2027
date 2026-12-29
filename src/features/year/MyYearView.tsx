import React, { useMemo, useState } from 'react';
import { CalendarDays, Flame, Lock, Mail, Sparkles, Unlock } from 'lucide-react';
import { audioEngine } from '../../services/audio';
import { useIslandStore } from '../../state/useIslandStore';
import {
  dateKeyFrom2027DayIndex,
  diffDaysDateKey,
  formatDisplayDate,
  get2027DayIndex,
  getKolkataDateKey,
} from '../../utils/date';
import { computeWarmth, getWarmthStatusLabel, getWarmthTier } from '../../utils/warmth';

const MONTHS_2027 = [
  { name: 'Jan', days: 31 },
  { name: 'Feb', days: 28 },
  { name: 'Mar', days: 31 },
  { name: 'Apr', days: 30 },
  { name: 'May', days: 31 },
  { name: 'Jun', days: 30 },
  { name: 'Jul', days: 31 },
  { name: 'Aug', days: 31 },
  { name: 'Sep', days: 30 },
  { name: 'Oct', days: 31 },
  { name: 'Nov', days: 30 },
  { name: 'Dec', days: 31 },
];

const TIER_COLORS: Record<'cold' | 'warming' | 'bright' | 'golden', { bg: string; border: string; label: string }> = {
  cold: { bg: '#1e2c44', border: 'rgba(255,255,255,0.12)', label: 'Cold (0–24)' },
  warming: { bg: '#5b83c9', border: '#8ec5ff', label: 'Warming up (25–54)' },
  bright: { bg: '#ff8a5c', border: '#ffb28e', label: 'Bright (55–84)' },
  golden: { bg: '#ffd15c', border: '#fff2b2', label: 'Golden (85–100)' },
};

const MOOD_NAMES = ['Rough 😞', 'Low 😕', 'Okay 😐', 'Good 🙂', 'Great 😄'];

export const MyYearView: React.FC = () => {
  const progression = useIslandStore((s) => s.progression);
  const today = useIslandStore((s) => s.today);
  const habits = useIslandStore((s) => s.habits);
  const dailyLogs = useIslandStore((s) => s.dailyLogs);
  const xpLedger = useIslandStore((s) => s.xpLedger);
  const yearLetter = useIslandStore((s) => s.yearLetter);

  const setYearLetterBody = useIslandStore((s) => s.setYearLetterBody);
  const sealYearLetter = useIslandStore((s) => s.sealYearLetter);

  const realTodayKey = getKolkataDateKey();
  const realTodayIndex = get2027DayIndex(realTodayKey);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(
    realTodayIndex >= 1 ? realTodayIndex : 1
  );
  const [sealModalOpen, setSealModalOpen] = useState(false);

  const liveTodayWarmth = computeWarmth(today, habits);

  // Build month blocks with dayIndex 1..365
  const monthBlocks = useMemo(() => {
    let cursor = 1;
    return MONTHS_2027.map((m) => {
      const indices: number[] = [];
      for (let d = 0; d < m.days; d++) {
        indices.push(cursor);
        cursor += 1;
      }
      return { name: m.name, indices };
    });
  }, []);

  const getWarmthForDay = (dayIdx: number): number => {
    const dk = dateKeyFrom2027DayIndex(dayIdx);
    if (dk === today.dateKey) return liveTodayWarmth;
    if (progression.log[dayIdx] !== undefined) return progression.log[dayIdx];
    if (dailyLogs[dk]) return dailyLogs[dk].warmth;
    return 0;
  };

  // Year summary metrics
  const yearStats = useMemo(() => {
    let loggedCount = 0;
    let brightCount = 0;
    let sumWarmth = 0;
    let bestStreak = 0;
    let runningStreak = 0;

    for (let i = 1; i <= 365; i++) {
      const dk = dateKeyFrom2027DayIndex(i);
      const hasEntry =
        dk === today.dateKey || progression.log[i] !== undefined || Boolean(dailyLogs[dk]);
      const w = getWarmthForDay(i);
      if (hasEntry && w > 0) {
        loggedCount += 1;
        sumWarmth += w;
      }
      if (w >= 50) {
        brightCount += 1;
        runningStreak += 1;
        if (runningStreak > bestStreak) bestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
    }

    return {
      loggedCount,
      brightCount,
      bestStreak,
      avgWarmth: loggedCount > 0 ? Math.round(sumWarmth / loggedCount) : 0,
    };
  }, [progression.log, dailyLogs, today.dateKey, liveTodayWarmth]);

  const selectedDateKey = dateKeyFrom2027DayIndex(selectedDayIndex);
  const selectedSnapshot = dailyLogs[selectedDateKey];
  const isSelectedToday = selectedDateKey === today.dateKey;
  const selectedWarmth = getWarmthForDay(selectedDayIndex);
  const selectedTier = getWarmthTier(selectedWarmth);

  const selectedXpEarned = useMemo(() => {
    if (selectedSnapshot) return selectedSnapshot.xpEarned;
    return xpLedger
      .filter((e) => !e.reversed && e.dateKey === selectedDateKey)
      .reduce((acc, e) => acc + e.amount, 0);
  }, [selectedSnapshot, xpLedger, selectedDateKey]);

  const selectedHabitsDone = isSelectedToday
    ? habits.filter((h) => (today.habitProgress[h.id] ?? 0) >= h.target).length
    : selectedSnapshot?.habitsDone ?? 0;
  const selectedHabitsTotal = isSelectedToday
    ? habits.length
    : selectedSnapshot?.habitsTotal ?? habits.length;
  const selectedWater = isSelectedToday ? today.water : selectedSnapshot?.water ?? 0;
  const selectedTop3 = isSelectedToday
    ? today.top3.filter((t) => t.done).length
    : selectedSnapshot?.top3Done ?? 0;
  const selectedMood = isSelectedToday ? today.mood : selectedSnapshot?.mood ?? null;
  const selectedSleep = isSelectedToday ? today.sleep : selectedSnapshot?.sleep ?? 0;
  const hasDayData =
    isSelectedToday ||
    Boolean(selectedSnapshot) ||
    progression.log[selectedDayIndex] !== undefined ||
    selectedXpEarned > 0;

  const isLetterUnlocked = realTodayKey >= yearLetter.unlockDate;
  const daysToUnlock = Math.max(0, diffDaysDateKey(realTodayKey, yearLetter.unlockDate));

  const handleConfirmSeal = () => {
    sealYearLetter();
    setSealModalOpen(false);
    window.dispatchEvent(new CustomEvent('island:confetti'));
    window.dispatchEvent(
      new CustomEvent('island:toast', {
        detail: {
          title: 'Letter sealed until Dec 31, 2027',
          subtitle: 'Dear me trophy unlocked!',
          kind: 'success',
        },
      })
    );
  };

  return (
    <>
      <div className="grid" aria-label="My 2027 Year view">
        {/* 365-Day Warmth Heatmap */}
        <section className="card c8" aria-label="365-day 2027 warmth heatmap">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CalendarDays size={20} color="var(--gold)" />
                My 2027 in 365 Days
              </h2>
              <p className="xs mut">
                Click any day from Jan 1 to Dec 31 to inspect its warmth, habits, and XP.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="chip" style={{ fontSize: 12 }}>
                <Flame size={13} color="var(--hot)" /> {yearStats.brightCount} bright days
              </span>
              <span className="chip" style={{ fontSize: 12 }}>
                Best streak: {yearStats.bestStreak}d
              </span>
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {(['cold', 'warming', 'bright', 'golden'] as const).map((tier) => (
              <span key={tier} className="xs mut" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 4,
                    background: TIER_COLORS[tier].bg,
                    border: `1px solid ${TIER_COLORS[tier].border}`,
                  }}
                />
                {TIER_COLORS[tier].label}
              </span>
            ))}
          </div>

          {/* 12 Months Heatmap Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
            {monthBlocks.map((m) => (
              <div
                key={m.name}
                style={{
                  padding: 10,
                  borderRadius: 16,
                  background: 'var(--in)',
                  border: '1px solid var(--line)',
                }}
              >
                <div className="xs" style={{ fontWeight: 700, marginBottom: 6 }}>
                  {m.name}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
                  {m.indices.map((dayIdx) => {
                    const w = getWarmthForDay(dayIdx);
                    const tier = getWarmthTier(w);
                    const isSelected = dayIdx === selectedDayIndex;
                    const isTodayCell = dayIdx === realTodayIndex;

                    return (
                      <button
                        key={dayIdx}
                        type="button"
                        aria-label={`Day ${dayIdx} (${dateKeyFrom2027DayIndex(dayIdx)}), warmth ${w}`}
                        title={`${dateKeyFrom2027DayIndex(dayIdx)} — Warmth ${w}`}
                        onClick={() => {
                          audioEngine.playTap();
                          setSelectedDayIndex(dayIdx);
                        }}
                        style={{
                          width: '100%',
                          aspectRatio: '1',
                          minHeight: 14,
                          borderRadius: 4,
                          background: TIER_COLORS[tier].bg,
                          border: isSelected
                            ? '2px solid #ffffff'
                            : isTodayCell
                              ? '2px solid var(--acc)'
                              : `1px solid ${TIER_COLORS[tier].border}`,
                          transform: isSelected ? 'scale(1.18)' : 'none',
                          transition: 'transform 120ms ease',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Selected Day Inspector */}
        <section className="card c4" aria-label="Selected 2027 day summary">
          <div>
            <span className="xs mut">Day #{selectedDayIndex} of 365</span>
            <h3 style={{ fontSize: 20, marginTop: 2 }}>{formatDisplayDate(selectedDateKey)}</h3>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 18,
              background: 'var(--in)',
              border: `1.5px solid ${TIER_COLORS[selectedTier].border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div className="xs mut">Daily Warmth</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--gold)' }}>
                {selectedWarmth}
                <span className="sm mut" style={{ fontWeight: 400 }}>/100</span>
              </div>
              <div className="xs">{getWarmthStatusLabel(selectedWarmth)}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="xs mut">XP earned</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--acc)' }}>
                +{selectedXpEarned} XP
              </div>
            </div>
          </div>

          {!hasDayData ? (
            <div className="sm mut" style={{ padding: 14, borderRadius: 14, background: 'var(--in)' }}>
              {selectedDateKey > realTodayKey
                ? 'This day is still ahead of you in 2027.'
                : 'No activity recorded on this date.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 12, background: 'var(--in)' }}>
                <span className="sm mut">Daily habits</span>
                <strong>{selectedHabitsDone} / {selectedHabitsTotal}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 12, background: 'var(--in)' }}>
                <span className="sm mut">Top 3 priorities</span>
                <strong>{selectedTop3} / 3</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 12, background: 'var(--in)' }}>
                <span className="sm mut">Water glasses</span>
                <strong>{selectedWater} / 8</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 12, background: 'var(--in)' }}>
                <span className="sm mut">Sleep</span>
                <strong>{selectedSleep > 0 ? `${selectedSleep} hrs` : '—'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 12, background: 'var(--in)' }}>
                <span className="sm mut">Mood</span>
                <strong>{selectedMood !== null ? MOOD_NAMES[selectedMood] : '—'}</strong>
              </div>
            </div>
          )}

          <div className="xs mut" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
            Year average warmth: <strong>{yearStats.avgWarmth}</strong> across {yearStats.loggedCount} logged days
          </div>
        </section>

        {/* Letter to December You */}
        <section className="card c12" aria-label="Letter to December you">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Mail size={19} color="var(--gold)" />
                Letter to December You
              </h3>
              <p className="xs mut">
                {yearLetter.sealed
                  ? `Sealed on ${new Date(yearLetter.sealedAt ?? Date.now()).toLocaleDateString('en-IN')} • Unlocks Dec 31, 2027`
                  : 'Auto-saved locally as you write. Seal it when you are ready to lock it until Dec 31, 2027.'}
              </p>
            </div>
            {yearLetter.sealed && (
              <span className="chip" style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}>
                {isLetterUnlocked ? <Unlock size={14} /> : <Lock size={14} />}
                {isLetterUnlocked ? 'Unlocked!' : `${daysToUnlock} days until Dec 31, 2027`}
              </span>
            )}
          </div>

          {!yearLetter.sealed ? (
            <>
              <textarea
                className="field"
                style={{ minHeight: 170, lineHeight: 1.6 }}
                placeholder="Dear December 2027 Shayan, here is what I hope we built this year..."
                value={yearLetter.body}
                onChange={(e) => setYearLetterBody(e.target.value)}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <span className="xs mut">
                  ✓ Auto-saved • {yearLetter.body.length} characters
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={yearLetter.body.trim().length < 10}
                  onClick={() => {
                    audioEngine.playTap();
                    setSealModalOpen(true);
                  }}
                >
                  <Lock size={15} />
                  Seal it
                </button>
              </div>
            </>
          ) : isLetterUnlocked ? (
            <div
              style={{
                padding: 20,
                borderRadius: 18,
                background: 'var(--in)',
                border: '1.5px solid var(--gold)',
                whiteSpace: 'pre-wrap',
                lineHeight: 1.65,
              }}
            >
              {yearLetter.body}
            </div>
          ) : (
            <div
              style={{
                padding: 28,
                borderRadius: 20,
                background: 'var(--in)',
                border: '1.5px dashed var(--gold)',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ fontSize: 38 }}>💌</span>
              <strong style={{ fontSize: 18 }}>Your letter is safely sealed</strong>
              <p className="sm mut" style={{ maxWidth: 460 }}>
                It will remain locked and unread until <strong>December 31, 2027</strong>. Keep building your island until then!
              </p>
              <span className="chip" style={{ marginTop: 4 }}>
                <Sparkles size={13} color="var(--gold)" /> Dear me trophy earned
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Confirmation Modal for Sealing */}
      {sealModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm sealing letter"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSealModalOpen(false);
          }}
        >
          <div className="modal-card" style={{ width: 'min(480px, 100%)' }}>
            <h2 style={{ fontSize: 22, marginBottom: 8 }}>Seal your letter until Dec 31, 2027?</h2>
            <p className="sm mut" style={{ lineHeight: 1.55, marginBottom: 16 }}>
              Once sealed, this letter will be <strong>locked and hidden</strong> until{' '}
              <strong>December 31, 2027</strong>. You won&apos;t be able to edit or read it again until that date,
              and you&apos;ll earn the <strong>Dear me 💌</strong> trophy.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn ghost" onClick={() => setSealModalOpen(false)}>
                Keep writing
              </button>
              <button type="button" className="btn" onClick={handleConfirmSeal}>
                <Lock size={15} />
                Yes, seal it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
