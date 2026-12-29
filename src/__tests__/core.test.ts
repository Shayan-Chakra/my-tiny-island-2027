import { beforeEach, describe, expect, it } from 'vitest';
import {
  exportAcademicCsv,
  exportBankingCsv,
  exportCalendarCsv,
  exportCareerCsv,
  exportResearchCsv,
  exportStateToJson,
  importBackupJson,
  previewBackupJson,
} from '../storage/backup';
import { createInitialIslandState } from '../storage/defaults';
import { checkAndRollover } from '../storage/rollover';
import { useIslandStore } from '../state/useIslandStore';
import {
  daysUntil2027,
  detectRoutineConflicts,
  get2027DayIndex,
  getKolkataDateKey,
  isPre2027PrepMode,
  isStageB,
} from '../utils/date';
import { parseNaturalEvent } from '../utils/nlp';
import { computeWarmth } from '../utils/warmth';
import { BUILDING_THRESHOLDS, grow, XP_AWARDS } from '../utils/xp';

describe('Core Schema, Defaults & Formulas', () => {
  beforeEach(() => {
    useIslandStore.getState().resetAll(new Date('2026-12-29T10:00:00Z'));
  });

  it('prepopulates Shayan 2027 defaults without Volatility or EnCase', () => {
    const s = createInitialIslandState(new Date('2026-12-29T10:00:00Z'));
    expect(s.schemaVersion).toBe(2);
    expect(s.profile.name).toBe('Shayan');
    expect(s.profile.timezone).toBe('Asia/Kolkata');
    expect(s.profile.currency).toBe('INR');
    expect(s.buildingData.quickAddAmounts).toEqual([100, 500, 1000]);
    expect(s.academic.startDate).toBe('2027-01-19');
    expect(s.banking.subjects).toHaveLength(5);
    expect(s.banking.dailyTargetMinutes).toBe(60);
    expect(s.research.projects[0].title).toContain('SQLiteVerify');
    expect(s.research.projects[0].startDate).toBe('2027-01-19');

    const skillNames = s.career.skills.map((k) => k.name.toLowerCase());
    expect(skillNames).toContain('ftk imager');
    expect(skillNames).toContain('magnet axiom');
    expect(skillNames).toContain('cyberchef');
    expect(skillNames).toContain('wazuh');
    expect(skillNames).not.toContain('volatility');
    expect(skillNames).not.toContain('encase');
  });

  it('computes exact Asia/Kolkata date keys, prep mode, and 2027 day index', () => {
    // 2026-12-29 20:00 UTC is 2026-12-30 01:30 IST
    const istMidnightPlus = new Date('2026-12-29T20:00:00Z');
    expect(getKolkataDateKey(istMidnightPlus)).toBe('2026-12-30');
    expect(isPre2027PrepMode('2026-12-29')).toBe(true);
    expect(daysUntil2027('2026-12-29')).toBe(3);
    expect(get2027DayIndex('2026-12-29')).toBe(0);
    expect(get2027DayIndex('2027-01-01')).toBe(1);
    expect(get2027DayIndex('2027-12-31')).toBe(365);
    expect(isStageB('2027-01-18')).toBe(false);
    expect(isStageB('2027-01-19')).toBe(true);
  });

  it('computes exact Warmth formula and grow(xp) curve', () => {
    const s = createInitialIslandState();
    // 2 of 4 habits = 28, water 4/8 = 7, 1 top3 = 6, sleep 7.5 = 8, mood 3 = 4 -> 53
    s.today.habitProgress = { 'hab-bed': 1, 'hab-walk': 1 };
    s.today.water = 4;
    s.today.top3[0] = { id: 'top-1', text: 'Finish lab', done: true };
    s.today.sleep = 7.5;
    s.today.mood = 3;
    expect(computeWarmth(s.today, s.habits)).toBe(53);

    expect(BUILDING_THRESHOLDS.home).toBe(150);
    expect(BUILDING_THRESHOLDS.goal).toBe(26000);
    expect(grow(0)).toBe(0);
    expect(grow(45000)).toBe(1);
    expect(grow(60000)).toBe(1);
  });

  it('prevents duplicate XP and supports clean reversal on undo', () => {
    const store = useIslandStore.getState();
    store.toggleHabit('hab-bed');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.HABIT_BINARY);

    // Calling incrementHabit again at target does not double-award
    store.incrementHabit('hab-bed');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.HABIT_BINARY);

    // Toggling off reverses XP cleanly
    store.toggleHabit('hab-bed');
    expect(useIslandStore.getState().progression.xp).toBe(0);
  });

  it('anchors NLP parsing to real current Asia/Kolkata date and validates empty input', () => {
    const emptyRes = parseNaturalEvent('   ');
    expect(emptyRes.ok).toBe(false);

    // 2026-12-29T10:00:00Z -> 15:30 IST on Dec 29, 2026 -> tomorrow is 2026-12-30
    const res = parseNaturalEvent(
      'Coffee with Sam tomorrow at 6pm',
      new Date('2026-12-29T10:00:00Z')
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.event.date).toBe('2026-12-30');
      expect(res.event.time).toBe('18:00');
      expect(res.event.title).toContain('Coffee with Sam');
    }

    const rec = parseNaturalEvent(
      'Gym every monday at 5pm',
      new Date('2027-01-04T06:00:00Z')
    );
    expect(rec.ok).toBe(true);
    if (rec.ok) {
      expect(rec.event.rrule).toContain('FREQ=WEEKLY');
      expect(rec.event.rrule).toContain('BYDAY=MO');
    }
  });

  it('performs idempotent midnight rollover preserving cumulative XP', () => {
    const s = createInitialIslandState(new Date('2027-01-01T06:00:00Z'));
    s.progression.xp = 250;
    s.today.water = 8;
    s.today.sleep = 8;

    const first = checkAndRollover(s, new Date('2027-01-02T06:00:00Z'));
    expect(first.rolledOver).toBe(true);
    expect(first.state.progression.xp).toBe(250);
    expect(first.state.today.dateKey).toBe('2027-01-02');
    expect(first.state.today.water).toBe(0);
    expect(first.state.progression.log[1]).toBe(22); // 14 water + 8 sleep

    // Second rollover on same day is a no-op
    const second = checkAndRollover(first.state, new Date('2027-01-02T12:00:00Z'));
    expect(second.rolledOver).toBe(false);
  });

  it('detects routine block overlaps', () => {
    const conflicts = detectRoutineConflicts([
      { id: '1', title: 'Class', startTime: '14:00', endTime: '16:00', category: 'college', editable: true },
      { id: '2', title: 'Rest', startTime: '15:30', endTime: '17:00', category: 'rest', editable: true },
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].overlapStart).toBe('15:30');
    expect(conflicts[0].overlapEnd).toBe('16:00');
  });

  it('supports JSON backup preview/import and CSV exports', () => {
    const s = createInitialIslandState();
    s.progression.xp = 1234;
    const json = exportStateToJson(s);
    const preview = previewBackupJson(json);
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.preview.xp).toBe(1234);
    }

    const imported = importBackupJson(json, createInitialIslandState());
    expect(imported.ok).toBe(true);

    expect(exportCalendarCsv(s.calendar)).toContain('ID,Title,Date');
    expect(exportBankingCsv(s.banking)).toContain('Subject,Duration (min)');
    expect(exportResearchCsv(s.research)).toContain('Project,Date');
    expect(exportCareerCsv(s.career)).toContain('Company,Role,Domain');
    expect(exportAcademicCsv(s.academic)).toContain('Record ID,Date,Subject');
  });
});
