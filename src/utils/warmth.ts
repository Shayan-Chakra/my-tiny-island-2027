import type { Habit, ThemeMode, TodayState, VisualTheme } from '../types/island';

export function computeHabitAverage(habits: Habit[], habitProgress: Record<string, number>): number {
  if (habits.length === 0) return 0;
  let sum = 0;
  for (const h of habits) {
    const val = Math.max(0, habitProgress[h.id] ?? 0);
    const target = Math.max(1, h.target || 1);
    sum += Math.min(1, val / target);
  }
  return sum / habits.length;
}

/**
 * Exact Warmth formula:
 * Warmth = min(100, round(56 * habitAverage + 14 * water/8 + 6 * top3Completed + 8 * sleepLogged + 4 * moodLogged))
 */
export function computeWarmth(today: TodayState, habits: Habit[]): number {
  const habitAverage = computeHabitAverage(habits, today.habitProgress);
  const waterRatio = Math.max(0, Math.min(8, today.water)) / 8;
  const top3Completed = Math.min(3, today.top3.filter((t) => t.done).length);
  const sleepLogged = today.sleep > 0 ? 1 : 0;
  const moodLogged = today.mood !== null && today.mood >= 0 ? 1 : 0;

  const raw =
    56 * habitAverage +
    14 * waterRatio +
    6 * top3Completed +
    8 * sleepLogged +
    4 * moodLogged;

  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function getWarmthStatusLabel(warmth: number): string {
  if (warmth <= 0) return 'Freezing out here';
  if (warmth < 25) return 'A tiny spark';
  if (warmth < 50) return 'The snow is melting';
  if (warmth < 75) return 'Warming up nicely';
  if (warmth < 95) return 'Bright & golden';
  return 'Radiant island';
}

export function getWarmthTier(warmth: number): 'cold' | 'warming' | 'bright' | 'golden' {
  if (warmth < 25) return 'cold';
  if (warmth < 55) return 'warming';
  if (warmth < 85) return 'bright';
  return 'golden';
}

export function resolveVisualTheme(
  themeMode: ThemeMode,
  warmth: number,
  kolkataHour: number
): VisualTheme {
  if (themeMode === 'night') return 'cold';
  if (themeMode === 'day') return warmth >= 75 ? 'glow' : 'warm';

  // 'auto': combine daily warmth and Kolkata hour
  if (warmth >= 80) return 'glow';
  if (warmth >= 50) return 'warm';
  if (warmth >= 25 || (kolkataHour >= 6 && kolkataHour < 18)) return 'dawn';
  return 'cold';
}
