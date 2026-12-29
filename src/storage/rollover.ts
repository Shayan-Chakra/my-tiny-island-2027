import type { DailyLogSnapshot, IslandState } from '../types/island';
import { addDaysToDateKey, get2027DayIndex, getKolkataDateKey } from '../utils/date';
import { computeWarmth } from '../utils/warmth';

export interface RolloverResult {
  state: IslandState;
  rolledOver: boolean;
  fromDateKey?: string;
  toDateKey?: string;
}

/**
 * Idempotent Asia/Kolkata midnight rollover.
 * - Archives yesterday's warmth, water, habits, sleep, mood into `dailyLogs` and `progression.log`.
 * - Resets `today` metrics for the new Kolkata date.
 * - Preserves cumulative XP, level, trophies, and all long-term planner tracks.
 */
export function checkAndRollover(state: IslandState, now: Date = new Date()): RolloverResult {
  const currentKolkataDateKey = getKolkataDateKey(now);
  const previousDateKey = state.today.dateKey;

  if (previousDateKey === currentKolkataDateKey) {
    return { state, rolledOver: false };
  }

  // Only roll forward if date moved forward (guard against clock drift backwards)
  if (previousDateKey > currentKolkataDateKey) {
    return { state, rolledOver: false };
  }

  const prevWarmth = computeWarmth(state.today, state.habits);
  const prevDayIndex = get2027DayIndex(previousDateKey);
  const habitsDone = state.habits.filter(
    (h) => (state.today.habitProgress[h.id] ?? 0) >= h.target
  ).length;
  const top3Done = state.today.top3.filter((t) => t.done).length;
  const prevXpEarned = state.xpLedger
    .filter((entry) => !entry.reversed && entry.dateKey === previousDateKey)
    .reduce((sum, entry) => sum + entry.amount, 0);

  const archivedLog: DailyLogSnapshot = {
    dateKey: previousDateKey,
    dayIndex: prevDayIndex,
    warmth: prevWarmth,
    habitsDone,
    habitsTotal: state.habits.length,
    water: state.today.water,
    top3Done,
    mood: state.today.mood,
    sleep: state.today.sleep,
    xpEarned: prevXpEarned,
  };

  const nextLog = { ...state.progression.log };
  if (prevDayIndex >= 1 && prevDayIndex <= 365) {
    nextLog[prevDayIndex] = prevWarmth;
  }

  const yesterdayFromCurrent = addDaysToDateKey(currentKolkataDateKey, -1);
  const nextHabits = state.habits.map((h) => {
    const keptStreak =
      h.lastCompletedDate === yesterdayFromCurrent || h.lastCompletedDate === currentKolkataDateKey;
    return keptStreak ? h : { ...h, streak: 0 };
  });

  const nextDayIndex = get2027DayIndex(currentKolkataDateKey);
  const canSpawnChest =
    state.progression.collectedGifts.length < 6 && nextDayIndex > 0;

  const nextState: IslandState = {
    ...state,
    progression: {
      ...state.progression,
      dayIndex: nextDayIndex,
      log: nextLog,
      hasBeachChest: state.progression.hasBeachChest || canSpawnChest,
    },
    dailyLogs: {
      ...state.dailyLogs,
      [previousDateKey]: archivedLog,
    },
    habits: nextHabits,
    today: {
      dateKey: currentKolkataDateKey,
      habitProgress: {},
      water: 0,
      top3: [
        { id: 'top-1', text: '', done: false },
        { id: 'top-2', text: '', done: false },
        { id: 'top-3', text: '', done: false },
      ],
      mood: null,
      sleep: 0,
      focusTimer: {
        ...state.today.focusTimer,
        remainingSeconds: state.today.focusTimer.durationSeconds,
        running: false,
        endTimestamp: null,
      },
    },
  };

  return {
    state: nextState,
    rolledOver: true,
    fromDateKey: previousDateKey,
    toDateKey: currentKolkataDateKey,
  };
}
