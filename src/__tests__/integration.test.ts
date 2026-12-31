// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  computeAttendanceSummary,
  computeBankingOverview,
  getAcademicReadinessStatus,
} from '../features/workbench/workbenchUtils';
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
import {
  RESEARCH_ATTENDANCE_REMINDER,
  STAGE_B_BANKING_SUBJECTS,
  STAGE_B_TEMPLATE_VERSION,
  createDefaultStageABlocks,
  createDefaultStageBBlocks,
  createInitialIslandState,
  isLegacyDefaultStageBBlocks,
} from '../storage/defaults';
import {
  STORAGE_KEYS,
  readBackupBeforeOverwrite,
  readRawState,
} from '../storage/localStorage';
import { migrateIslandState } from '../storage/migrations';
import { checkAndRollover } from '../storage/rollover';
import { useIslandStore } from '../state/useIslandStore';
import { JOB_PIPELINE_STAGES, SCHEMA_VERSION, type RoutineBlock } from '../types/island';
import {
  compareRoutineBlocks,
  detectRoutineConflicts,
  formatTime12h,
  getDayOfWeek,
  getRoutineBlockSpan,
  isStageB,
} from '../utils/date';
import { parseNaturalEvent } from '../utils/nlp';
import { computeWarmth } from '../utils/warmth';
import {
  BUILDING_THRESHOLDS,
  LEVELS,
  XP_AWARDS,
  getLevelForXp,
  grow,
  isBuildingUnlocked,
} from '../utils/xp';

describe('Comprehensive Functional & Persistence Integration Suite', () => {
  const FIXED_NOW = new Date('2026-12-29T10:00:00Z'); // 15:30 IST on Dec 29, 2026

  beforeAll(() => {
    if (typeof window !== 'undefined' && !window.localStorage) {
      const storeMap = new Map<string, string>();
      const memoryStorage: Storage = {
        get length() {
          return storeMap.size;
        },
        clear() {
          storeMap.clear();
        },
        getItem(key: string) {
          return storeMap.has(key) ? storeMap.get(key)! : null;
        },
        key(index: number) {
          return Array.from(storeMap.keys())[index] ?? null;
        },
        removeItem(key: string) {
          storeMap.delete(key);
        },
        setItem(key: string, value: string) {
          storeMap.set(key, String(value));
        },
      };
      Object.defineProperty(window, 'localStorage', {
        value: memoryStorage,
        configurable: true,
      });
    }
  });

  beforeEach(() => {
    window.localStorage?.clear();
    useIslandStore.getState().resetAll(FIXED_NOW);
  });

  it('completes onboarding, persists profile, and hydrates from localStorage', () => {
    const store = useIslandStore.getState();
    store.setOnboardingStep(5);
    expect(useIslandStore.getState().onboarding.step).toBe(5);

    store.completeOnboarding({
      name: 'Shayan Chakraborty',
      identities: ['Research excellence', 'Career growth'],
      obstacles: ['Context switching'],
      mainGoalTitle: 'Finish MSc Digital Forensics & SQLiteVerify',
      petType: 'fox',
      petName: 'Maple',
      avatar: { gender: 'guy', outfit: 'hoodie', hat: 'beanie' },
    });
    store.markIntroSeen();

    const s = useIslandStore.getState();
    expect(s.onboarding.completed).toBe(true);
    expect(s.onboarding.step).toBe(8);
    expect(s.onboarding.introSeen).toBe(true);
    expect(s.profile.name).toBe('Shayan Chakraborty');
    expect(s.profile.timezone).toBe('Asia/Kolkata');
    expect(s.profile.currency).toBe('INR');
    expect(s.avatarAndPet.petType).toBe('fox');
    expect(s.avatarAndPet.petName).toBe('Maple');
    expect(s.goals[0].title).toBe('Finish MSc Digital Forensics & SQLiteVerify');

    // Verify persisted in localStorage and re-hydrated cleanly
    const persisted = readRawState() as Record<string, unknown>;
    expect(persisted).not.toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.PRIMARY)).toContain('Shayan Chakraborty');

    useIslandStore.getState().updateProfile({ name: 'TempName' });
    // Restore original persisted snapshot to verify hydrateStore
    window.localStorage.setItem(STORAGE_KEYS.PRIMARY, JSON.stringify(s));
    useIslandStore.getState().hydrateStore(FIXED_NOW);
    expect(useIslandStore.getState().profile.name).toBe('Shayan Chakraborty');
    expect(useIslandStore.getState().onboarding.completed).toBe(true);
  });

  it('handles habit creation, binary & numeric completion, anti-duplicate XP ledger, and undo reversal', () => {
    const store = useIslandStore.getState();
    store.addHabit({
      name: 'Read Forensic Papers',
      icon: '📖',
      color: '#8ec5ff',
      rewardIcon: '🌟',
      buildingId: 'library',
      mode: 'count',
      target: 15,
      unit: 'pages',
      step: 5,
    });

    const added = useIslandStore.getState().habits.find((h) => h.name === 'Read Forensic Papers');
    expect(added).toBeDefined();
    const numericId = added!.id;

    // Binary habit: +20 XP once
    store.toggleHabit('hab-bed');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.HABIT_BINARY);
    expect(useIslandStore.getState().habits.find((h) => h.id === 'hab-bed')?.streak).toBe(1);

    // Duplicate call to incrementHabit does not double-award
    store.incrementHabit('hab-bed');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.HABIT_BINARY);

    // Numeric habit: 3 increments of step=5 -> target=15 (+5 XP per step = +15 XP)
    store.incrementHabit(numericId);
    store.incrementHabit(numericId);
    store.incrementHabit(numericId);
    expect(useIslandStore.getState().today.habitProgress[numericId]).toBe(15);
    expect(useIslandStore.getState().habits.find((h) => h.id === numericId)?.streak).toBe(1);
    expect(useIslandStore.getState().progression.xp).toBe(
      XP_AWARDS.HABIT_BINARY + XP_AWARDS.HABIT_INCREMENT * 3
    );

    // Calling incrementHabit at target is a no-op
    store.incrementHabit(numericId);
    expect(useIslandStore.getState().today.habitProgress[numericId]).toBe(15);
    expect(useIslandStore.getState().progression.xp).toBe(
      XP_AWARDS.HABIT_BINARY + XP_AWARDS.HABIT_INCREMENT * 3
    );

    // Undo numeric step & binary habit cleanly reverses XP and streak
    store.decrementHabit(numericId);
    expect(useIslandStore.getState().today.habitProgress[numericId]).toBe(10);
    expect(useIslandStore.getState().habits.find((h) => h.id === numericId)?.streak).toBe(0);
    expect(useIslandStore.getState().progression.xp).toBe(
      XP_AWARDS.HABIT_BINARY + XP_AWARDS.HABIT_INCREMENT * 2
    );

    store.toggleHabit('hab-bed');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.HABIT_INCREMENT * 2);
    expect(useIslandStore.getState().habits.find((h) => h.id === 'hab-bed')?.streak).toBe(0);

    // Check reversed flag in xpLedger
    const reversedEntries = useIslandStore.getState().xpLedger.filter((e) => e.reversed);
    expect(reversedEntries.length).toBe(2);
  });

  it('tracks Water (0-8 bounds + XP), Top 3 (+15 XP, +6 warmth), Mood (+5 XP), Sleep (+10 XP), and Focus Timer', () => {
    const store = useIslandStore.getState();

    // Water bounds: cannot go below 0 or above 8
    store.removeWater();
    expect(useIslandStore.getState().today.water).toBe(0);
    for (let i = 0; i < 10; i++) store.pourWater();
    expect(useIslandStore.getState().today.water).toBe(8);
    expect(useIslandStore.getState().progression.xp).toBe(8 * XP_AWARDS.WATER_GLASS);
    expect(useIslandStore.getState().progression.trophies.hydrated).toBe(true);

    // Undo 1 water glass reverses 5 XP
    store.removeWater();
    expect(useIslandStore.getState().today.water).toBe(7);
    expect(useIslandStore.getState().progression.xp).toBe(7 * XP_AWARDS.WATER_GLASS);

    // Top 3 tasks: empty text cannot be toggled done
    store.toggleTop3Done(0);
    expect(useIslandStore.getState().today.top3[0].done).toBe(false);

    store.setTop3Text(0, 'Submit SQLiteVerify abstract');
    store.toggleTop3Done(0);
    expect(useIslandStore.getState().today.top3[0].done).toBe(true);
    const xpAfterTop3 = 7 * XP_AWARDS.WATER_GLASS + XP_AWARDS.TOP3_TASK;
    expect(useIslandStore.getState().progression.xp).toBe(xpAfterTop3);

    // Mood +5 XP (changing mood doesn't duplicate XP; clearing reverses)
    store.setMood(3);
    expect(useIslandStore.getState().progression.xp).toBe(xpAfterTop3 + XP_AWARDS.MOOD_LOG);
    store.setMood(4);
    expect(useIslandStore.getState().progression.xp).toBe(xpAfterTop3 + XP_AWARDS.MOOD_LOG);

    // Sleep +10 XP and Well Rested trophy at >= 8h
    store.setSleep(8);
    expect(useIslandStore.getState().progression.xp).toBe(
      xpAfterTop3 + XP_AWARDS.MOOD_LOG + XP_AWARDS.SLEEP_LOG
    );
    expect(useIslandStore.getState().progression.trophies.wellRested).toBe(true);

    // Warmth check: 0 habits (0) + 7/8 water (12.25) + 1 top3 (6) + sleep (8) + mood (4) = 30.25 -> 30
    expect(useIslandStore.getState().getWarmth()).toBe(30);

    // Mood reversal
    store.setMood(null);
    expect(useIslandStore.getState().progression.xp).toBe(xpAfterTop3 + XP_AWARDS.SLEEP_LOG);

    // Focus timer start -> pause -> resume -> complete
    store.startFocusTimer(60);
    expect(useIslandStore.getState().today.focusTimer.running).toBe(true);
    store.pauseFocusTimer();
    expect(useIslandStore.getState().today.focusTimer.running).toBe(false);
    store.startFocusTimer(10);
    const endTs = useIslandStore.getState().today.focusTimer.endTimestamp!;
    useIslandStore.getState().tickFocusTimer(endTs + 1000);
    expect(useIslandStore.getState().today.focusTimer.running).toBe(false);
    expect(useIslandStore.getState().today.focusTimer.completedCount).toBe(1);
    expect(useIslandStore.getState().progression.trophies.lockedIn).toBe(true);
  });

  it('computes exact Warmth formula (0..100) and grow(xp) curve across all 12 levels', () => {
    const s = createInitialIslandState(FIXED_NOW);
    expect(computeWarmth(s.today, s.habits)).toBe(0);

    // Full completion: 4/4 habits (56) + 8/8 water (14) + 3 top3 (18) + sleep (8) + mood (4) = 100
    for (const h of s.habits) s.today.habitProgress[h.id] = h.target;
    s.today.water = 8;
    s.today.top3 = [
      { id: '1', text: 'A', done: true },
      { id: '2', text: 'B', done: true },
      { id: '3', text: 'C', done: true },
    ];
    s.today.sleep = 8;
    s.today.mood = 4;
    expect(computeWarmth(s.today, s.habits)).toBe(100);

    // Verify all 12 level thresholds and monotonically increasing grow(xp)
    expect(LEVELS).toHaveLength(12);
    const expectedThresholds = [0, 150, 450, 1000, 2500, 4500, 7500, 12000, 18000, 26000, 35000, 45000];
    expect(LEVELS.map((l) => l.xp)).toEqual(expectedThresholds);

    let prevGrow = -1;
    for (const lvl of LEVELS) {
      expect(getLevelForXp(lvl.xp).level).toBe(lvl.level);
      const g = grow(lvl.xp);
      expect(g).toBeGreaterThan(prevGrow);
      expect(g).toBeLessThanOrEqual(1);
      prevGrow = g;
    }
    expect(grow(0)).toBe(0);
    expect(grow(45000)).toBe(1);
    expect(grow(100000)).toBe(1);
  });

  it('verifies building unlock thresholds and all building interior mutations', () => {
    expect(BUILDING_THRESHOLDS).toEqual({
      home: 150,
      library: 2500,
      gym: 2500,
      cafe: 7500,
      sky: 12000,
      money: 18000,
      goal: 26000,
    });

    expect(isBuildingUnlocked('home', 149)).toBe(false);
    expect(isBuildingUnlocked('home', 150)).toBe(true);
    expect(isBuildingUnlocked('library', 2499)).toBe(false);
    expect(isBuildingUnlocked('library', 2500)).toBe(true);
    expect(isBuildingUnlocked('gym', 2500)).toBe(true);
    expect(isBuildingUnlocked('cafe', 7500)).toBe(true);
    expect(isBuildingUnlocked('sky', 12000)).toBe(true);
    expect(isBuildingUnlocked('money', 18000)).toBe(true);
    expect(isBuildingUnlocked('goal', 26000)).toBe(true);

    const store = useIslandStore.getState();

    // Library: add book & mark finished (+60 XP) and undo
    store.addBook('Android Internals Vol 1', 'Jonathan Levin', '#5b83c9');
    const bookId = useIslandStore.getState().buildingData.books[0].id;
    store.toggleBookFinished(bookId);
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.BOOK_FINISHED);
    store.toggleBookFinished(bookId);
    expect(useIslandStore.getState().progression.xp).toBe(0);

    // Gym: 7-day workout grid
    store.toggleWeeklyWorkout(0);
    store.toggleWeeklyWorkout(3);
    expect(useIslandStore.getState().buildingData.weeklyWorkouts[0]).toBe(true);
    expect(useIslandStore.getState().buildingData.weeklyWorkouts[3]).toBe(true);

    // Café: check on 5 people unlocks Good Friend trophy
    ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan'].forEach((p) => store.checkOnPerson(p));
    expect(useIslandStore.getState().buildingData.peopleCheckedOn).toHaveLength(5);
    expect(useIslandStore.getState().progression.trophies.goodFriend).toBe(true);

    // Greenhouse: INR savings & goal
    store.setSavingsGoal(50000);
    store.addSavings(500, 'Skipped impulse order');
    store.addSavings(1000, 'Tutoring payout');
    expect(useIslandStore.getState().buildingData.savedAmount).toBe(1500);
    expect(useIslandStore.getState().buildingData.saveGoal).toBe(50000);
    expect(useIslandStore.getState().buildingData.savingsHistory).toHaveLength(2);

    // Lighthouse: goal milestone (+100 XP & milestone trophy)
    const goalId = store.addGoal({
      title: 'Publish SQLiteVerify Notes',
      category: 'School',
      icon: '🔬',
      deadline: '2027-06-30',
      measureMode: 'steps',
      steps: [{ id: 'st-1', text: 'Draft protocol', done: false }],
      numberTarget: { have: 0, goal: 1, unit: 'draft' },
      visual: 'mountain',
      why: 'Dissertation rigor',
    });
    store.toggleGoalStep(goalId, 'st-1');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.GOAL_MILESTONE);
    expect(useIslandStore.getState().progression.trophies.milestone).toBe(true);
  });

  it('creates/moves/deletes Calendar events with recurrence and anchors NLP to real Asia/Kolkata date', () => {
    const store = useIslandStore.getState();

    // Anchor at 2026-12-29T20:00:00Z -> 2026-12-30 01:30 IST -> "tomorrow" MUST be 2026-12-31, NOT Jan 2
    const istDec30 = new Date('2026-12-29T20:00:00Z');
    const parsed = parseNaturalEvent('Banking Quant Mock tomorrow at 9am', istDec30);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.event.date).toBe('2026-12-31');
      expect(parsed.event.time).toBe('09:00');
      const evtId = store.addCalendarEvent({
        title: parsed.event.title,
        date: parsed.event.date,
        time: parsed.event.time,
        source: 'nlp',
        reminder: true,
      });
      expect(useIslandStore.getState().calendar).toHaveLength(1);
      store.moveCalendarEvent(evtId, '2027-01-02', '10:30');
      expect(useIslandStore.getState().calendar[0].date).toBe('2027-01-02');
      expect(useIslandStore.getState().calendar[0].time).toBe('10:30');
      store.deleteCalendarEvent(evtId);
      expect(useIslandStore.getState().calendar).toHaveLength(0);
    }

    // Recurring weekday NLP
    const recParsed = parseNaturalEvent('Wireshark lab every weekday at 5pm', istDec30);
    expect(recParsed.ok).toBe(true);
    if (recParsed.ok) {
      expect(recParsed.event.rrule).toContain('FREQ=WEEKLY');
      expect(recParsed.event.rrule).toContain('BYDAY=MO,TU,WE,TH,FR');
    }
  });

  it('supports Banking 5 renameable subjects, 60m default target, session logging & accuracy', () => {
    const store = useIslandStore.getState();
    expect(store.banking.subjects).toHaveLength(5);
    expect(store.banking.dailyTargetMinutes).toBe(60);

    const firstId = store.banking.subjects[0].id;
    store.renameBankingSubject(firstId, 'Quantitative Aptitude');
    store.setBankingDailyTarget(75);
    expect(useIslandStore.getState().banking.subjects[0].name).toBe('Quantitative Aptitude');
    expect(useIslandStore.getState().banking.dailyTargetMinutes).toBe(75);

    const sesId = store.logBankingSession({
      dateKey: useIslandStore.getState().today.dateKey,
      subjectId: firstId,
      durationMinutes: 65,
      topics: ['Data Interpretation'],
      chapters: ['Ratio & Percentage'],
      questionsAttempted: 40,
      questionsCorrect: 34,
      pyqsSolved: 15,
      mocksCompleted: 1,
      accuracyPercent: 85,
      mistakesCount: 6,
      mistakeNotes: 'Silly calculation errors under timer',
      revisionsCount: 2,
    });

    const state = useIslandStore.getState();
    expect(state.banking.sessions).toHaveLength(1);
    expect(state.progression.xp).toBe(XP_AWARDS.BANKING_SESSION);

    const overview = computeBankingOverview(state.banking, state.today.dateKey);
    expect(overview.todayMinutes).toBe(65);
    expect(overview.todayTargetTotal).toBe(5 * 75);
    expect(overview.overallAccuracy).toBe(85);

    store.deleteBankingSession(sesId);
    expect(useIslandStore.getState().banking.sessions).toHaveLength(0);
    expect(useIslandStore.getState().progression.xp).toBe(0);
  });

  it('enforces Academic Jan 19 2027 gate, attendance audit trail, and configurable threshold', () => {
    const store = useIslandStore.getState();
    expect(store.academic.startDate).toBe('2027-01-19');
    expect(store.academic.attendanceThresholdPercent).toBe(75);

    // Pre-college readiness on 2026-12-29
    const preReady = getAcademicReadinessStatus(store.academic, '2026-12-29');
    expect(preReady.isPreCollege).toBe(true);
    expect(preReady.daysUntilStart).toBe(21);

    const postReady = getAcademicReadinessStatus(store.academic, '2027-01-19');
    expect(postReady.isPreCollege).toBe(false);
    expect(postReady.daysUntilStart).toBe(0);

    const subId = store.addAcademicSubject({
      code: 'DF-501',
      name: 'Mobile & SQLite Forensics',
      credits: 4,
      type: 'practical',
      color: '#8ec5ff',
    });
    store.setAttendanceThreshold(80);
    expect(useIslandStore.getState().academic.attendanceThresholdPercent).toBe(80);

    // Mark absent then update to present -> audit trail + XP award
    store.markAttendance({
      dateKey: '2027-01-19',
      subjectId: subId,
      status: 'absent',
      reason: 'Initial roll call',
    });
    expect(useIslandStore.getState().progression.xp).toBe(0);

    store.markAttendance({
      dateKey: '2027-01-19',
      subjectId: subId,
      status: 'present',
      reason: 'Lab session verified by faculty',
    });

    const records = useIslandStore.getState().academic.attendanceRecords;
    expect(records).toHaveLength(1);
    expect(records[0].status).toBe('present');
    expect(records[0].auditTrail).toHaveLength(2);
    expect(records[0].auditTrail[1].previousValue).toBe('absent');
    expect(records[0].auditTrail[1].newValue).toBe('present');
    expect(records[0].auditTrail[1].reason).toBe('Lab session verified by faculty');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.ACADEMIC_ATTENDANCE);

    const summary = computeAttendanceSummary(
      useIslandStore.getState().academic.subjects,
      records,
      useIslandStore.getState().academic.attendanceThresholdPercent
    );
    expect(summary.overallPercent).toBe(100);
    expect(summary.belowThresholdCount).toBe(0);
  });

  it('tracks Research SQLiteVerify (Jan 19 gate, stopwatch, manual ledger & edit history)', () => {
    const store = useIslandStore.getState();
    const project = store.research.projects[0];
    expect(project.title).toContain('SQLiteVerify');
    expect(project.startDate).toBe('2027-01-19');

    // Toggle checklist item (+30 XP)
    store.toggleResearchChecklistItem(project.id, project.checklist[0].id);
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.RESEARCH_CHECKLIST);

    // Stopwatch start -> pause -> resume -> stopAndSave
    store.startResearchStopwatch(project.id, 'WAL/SHM diff test');
    const startedAt = useIslandStore.getState().research.activeSession!.startedAt;
    store.pauseResearchStopwatch(startedAt + 120_000);
    expect(useIslandStore.getState().research.activeSession?.accumulatedSeconds).toBe(120);
    store.resumeResearchStopwatch(startedAt + 180_000);
    store.stopAndSaveResearchStopwatch('Verified WAL frame commit', startedAt + 300_000);

    let resState = useIslandStore.getState().research;
    expect(resState.activeSession).toBeNull();
    expect(resState.attendanceLedger).toHaveLength(1);
    expect(resState.attendanceLedger[0].mode).toBe('stopwatch');
    expect(resState.attendanceLedger[0].durationMinutes).toBe(4); // 120s + 120s = 240s = 4m
    expect(useIslandStore.getState().progression.xp).toBe(
      XP_AWARDS.RESEARCH_CHECKLIST + XP_AWARDS.RESEARCH_SESSION
    );

    // Manual entry + edit history audit trail
    const manId = store.addManualResearchAttendance({
      projectId: project.id,
      dateKey: '2027-01-20',
      durationMinutes: 45,
      workDone: 'SHA-256 verification script',
    });
    store.editResearchAttendanceEntry(manId, { durationMinutes: 60 }, 'Included documentation time');

    resState = useIslandStore.getState().research;
    expect(resState.attendanceLedger).toHaveLength(2);
    expect(resState.manualEditHistory.length).toBeGreaterThanOrEqual(2);
    expect(resState.manualEditHistory[0].reason).toBe('Included documentation time');
  });

  it('tracks Career 9-stage pipeline & initial skills (no Volatility/EnCase; CyberChef & Wazuh planned)', () => {
    const store = useIslandStore.getState();
    expect(JOB_PIPELINE_STAGES).toEqual([
      'Saved',
      'Preparing',
      'Applied',
      'Assessment',
      'Interview 1',
      'Interview 2+',
      'Offer',
      'Rejected',
      'Withdrawn',
    ]);

    const usedSkills = store.career.skills.filter((s) => s.status === 'used').map((s) => s.name);
    const plannedSkills = store.career.skills.filter((s) => s.status === 'planned').map((s) => s.name);
    expect(usedSkills).toContain('FTK Imager');
    expect(usedSkills).toContain('Magnet AXIOM');
    expect(usedSkills).toContain('Burp Suite');
    expect(plannedSkills).toEqual(['CyberChef', 'Wazuh']);
    const allLower = store.career.skills.map((s) => s.name.toLowerCase());
    expect(allLower).not.toContain('volatility');
    expect(allLower).not.toContain('encase');

    const jobId = store.addJobApplication({
      company: 'KPMG India',
      role: 'Cybersecurity Analyst - DFIR',
      domain: 'Digital Forensics',
      location: 'Kolkata',
      remoteType: 'Hybrid',
      stage: 'Saved',
    });
    expect(useIslandStore.getState().progression.xp).toBe(0);

    store.moveJobStage(jobId, 'Applied');
    expect(useIslandStore.getState().career.pipeline[0].stage).toBe('Applied');
    expect(useIslandStore.getState().progression.xp).toBe(XP_AWARDS.CAREER_APPLICATION);
  });

  it('distinguishes Routine Stage A (Jan 1-18) vs Stage B (Jan 19+) and detects conflicts', () => {
    const store = useIslandStore.getState();
    expect(isStageB('2027-01-01', store.routine.stageAEndDate)).toBe(false);
    expect(isStageB('2027-01-18', store.routine.stageAEndDate)).toBe(false);
    expect(isStageB('2027-01-19', store.routine.stageAEndDate)).toBe(true);

    const stageABlocks = store.getTodayRoutineBlocks('2027-01-10');
    const stageBBlocks = store.getTodayRoutineBlocks('2027-01-20');
    expect(stageABlocks.some((b) => b.category === 'college')).toBe(false);
    expect(stageABlocks.some((b) => b.startTime === '15:30' && b.endTime === '17:00')).toBe(true);
    expect(stageABlocks.some((b) => b.startTime === '19:30' && b.endTime === '20:00')).toBe(true);
    expect(stageBBlocks.some((b) => b.category === 'college')).toBe(true);
    expect(stageBBlocks.some((b) => b.startTime === '15:45' && b.endTime === '17:00')).toBe(true);
    expect(stageBBlocks.some((b) => b.startTime === '22:00' && b.endTime === '23:00')).toBe(true);

    // Default blocks have 0 conflicts
    expect(detectRoutineConflicts(stageABlocks)).toHaveLength(0);
    expect(detectRoutineConflicts(stageBBlocks)).toHaveLength(0);

    // Adding overlapping block creates conflict
    store.upsertRoutineBlock('A', {
      title: 'Extra Mock Test',
      startTime: '16:00',
      endTime: '18:00',
      category: 'banking',
      editable: true,
    });
    const conflicts = useIslandStore.getState().getTodayRoutineConflicts('2027-01-10');
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].overlapStart).toBe('16:00');
  });

  it('migrates v1 -> v2 schema, validates JSON backup/restore, exports CSVs, and runs idempotent IST rollover', () => {
    // v1 payload with tuple top3 and missing workbench sections
    const v1Payload = {
      schemaVersion: 1,
      profile: { name: 'Shayan V1' },
      progression: { xp: 2600 },
      today: {
        dateKey: '2027-01-05',
        water: 6,
        top3: [
          ['Task A', true],
          ['Task B', false],
          ['', false],
        ],
        mood: 4,
        sleep: 7.5,
      },
    };

    const migrated = migrateIslandState(v1Payload, new Date('2027-01-05T06:00:00Z'));
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.profile.name).toBe('Shayan V1');
    expect(migrated.progression.level).toBe(5); // 2600 XP -> Level 5 Harbor
    expect(migrated.today.top3[0]).toEqual({ id: 'top-1', text: 'Task A', done: true });
    expect(migrated.banking.subjects).toHaveLength(5);
    expect(migrated.research.projects[0].title).toContain('SQLiteVerify');

    // JSON export & invalid JSON handling
    expect(previewBackupJson('{bad json').ok).toBe(false);
    expect(previewBackupJson('{"foo":"bar"}').ok).toBe(false);

    const exported = exportStateToJson(migrated);
    const current = createInitialIslandState(new Date('2027-01-05T06:00:00Z'));
    current.progression.xp = 999;

    const imported = importBackupJson(exported, current, new Date('2027-01-05T06:00:00Z'));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.progression.xp).toBe(2600);
      expect(imported.state.profile.name).toBe('Shayan V1');
    }
    // Pre-overwrite safety backup saved
    const preBackup = readBackupBeforeOverwrite() as { progression?: { xp?: number } } | null;
    expect(preBackup?.progression?.xp).toBe(999);

    // CSV exports
    expect(exportCalendarCsv(migrated.calendar)).toContain('ID,Title,Date');
    expect(exportBankingCsv(migrated.banking)).toContain('Questions Attempted');
    expect(exportResearchCsv(migrated.research)).toContain('Entry ID,Project');
    expect(exportCareerCsv(migrated.career)).toContain('Company,Role,Domain');
    expect(exportAcademicCsv(migrated.academic)).toContain('Record ID,Date,Subject');

    // Idempotent Asia/Kolkata midnight rollover
    const roll1 = checkAndRollover(migrated, new Date('2027-01-06T00:05:00+05:30'));
    expect(roll1.rolledOver).toBe(true);
    expect(roll1.state.today.dateKey).toBe('2027-01-06');
    expect(roll1.state.progression.xp).toBe(2600); // Cumulative XP preserved
    expect(roll1.state.dailyLogs['2027-01-05']).toBeDefined();
    expect(roll1.state.progression.log[5]).toBeGreaterThan(0);

    const roll2 = checkAndRollover(roll1.state, new Date('2027-01-06T18:00:00+05:30'));
    expect(roll2.rolledOver).toBe(false);
  });
});

describe('Updated Stage B College Routine & Migration Suite', () => {
  const FIXED_NOW = new Date('2026-12-31T10:00:00Z'); // Dec 31, 2026 15:30 IST

  const LEGACY_STAGE_B_BLOCKS: RoutineBlock[] = [
    {
      id: 'rb-1',
      title: 'MSc Digital Forensics Classes & Practicals',
      startTime: '10:00',
      endTime: '15:00',
      category: 'college',
      editable: true,
      daysOfWeek: [1, 2, 3, 4, 5],
    },
    {
      id: 'rb-2',
      title: 'Afternoon Rest & Decompress',
      startTime: '15:30',
      endTime: '17:00',
      category: 'rest',
      editable: true,
    },
    {
      id: 'rb-3',
      title: 'SQLiteVerify Research Session',
      startTime: '17:15',
      endTime: '18:30',
      category: 'research',
      editable: true,
    },
    {
      id: 'rb-4',
      title: 'Banking Exam Study (60m Target)',
      startTime: '18:30',
      endTime: '19:30',
      category: 'banking',
      editable: true,
    },
    {
      id: 'rb-5',
      title: 'Dinner Break',
      startTime: '19:30',
      endTime: '20:00',
      category: 'dinner',
      editable: true,
    },
    {
      id: 'rb-6',
      title: 'Career Prep / Job Pipeline / Lab Practice',
      startTime: '20:30',
      endTime: '21:30',
      category: 'career',
      editable: true,
    },
  ];

  type ExpectedSlot = [
    start: string,
    end: string,
    title: string,
    category: RoutineBlock['category'],
    collegeType?: RoutineBlock['collegeType'],
  ];

  const MORNING_FIXED: ExpectedSlot[] = [
    ['06:15', '06:30', 'Wake Up', 'habit'],
    ['06:30', '07:30', 'Gym / Exercise', 'habit'],
    ['07:30', '08:00', 'Freshen Up + Breakfast', 'habit'],
  ];

  const NIGHT_FIXED: ExpectedSlot[] = [
    ['22:00', '23:00', 'Dinner + Miscellaneous Work', 'dinner'],
    ['23:00', '00:00', 'Partner Call', 'other'],
    ['00:00', '00:00', 'Sleep', 'rest'],
  ];

  const EXPECTED_WEEK_SLOTS: Record<number, ExpectedSlot[]> = {
    // Monday
    1: [
      ...MORNING_FIXED,
      ['08:00', '08:45', 'Banking Awareness', 'banking'],
      ['08:45', '09:00', 'Travel to College', 'other'],
      ['09:00', '09:50', 'COLLEGE — FAO/CRCAI Class', 'college', 'class'],
      ['09:50', '10:45', 'College Gap — Break / Independent Study', 'other'],
      ['10:45', '11:00', 'Research Attendance Buffer', 'other'],
      ['11:00', '11:55', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['11:55', '12:00', 'Short Break', 'rest'],
      ['12:00', '12:50', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['12:50', '13:40', 'Lunch', 'dinner'],
      ['13:40', '14:35', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['14:35', '14:40', 'Short Break', 'rest'],
      ['14:40', '15:30', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['15:30', '15:45', 'Return to PG', 'other'],
      ['15:45', '17:00', 'Afternoon Rest', 'rest'],
      ['17:15', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
    // Tuesday
    2: [
      ...MORNING_FIXED,
      ['08:00', '09:00', 'Banking Mock Test', 'banking'],
      ['09:00', '09:45', 'Mock Test Analysis', 'banking'],
      ['09:45', '11:00', 'Preparation + Travel', 'other'],
      ['11:00', '11:55', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['11:55', '12:00', 'Short Break', 'rest'],
      ['12:00', '12:50', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['12:50', '13:40', 'Lunch', 'dinner'],
      ['13:40', '14:35', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['14:35', '14:40', 'Short Break', 'rest'],
      ['14:40', '15:30', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['15:30', '15:40', 'Transition to Class', 'other'],
      ['15:40', '16:30', 'COLLEGE — FAO/CRCAI Class', 'college', 'class'],
      ['16:30', '16:45', 'Return to PG', 'other'],
      ['16:45', '17:30', 'Rest', 'rest'],
      ['17:30', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
    // Wednesday
    3: [
      ...MORNING_FIXED,
      ['08:00', '09:30', 'Reasoning Preparation', 'banking'],
      ['09:30', '10:15', 'English Practice', 'banking'],
      ['10:15', '11:00', 'Preparation + Travel', 'other'],
      ['11:00', '11:55', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['11:55', '12:00', 'Short Break', 'rest'],
      ['12:00', '12:50', 'COLLEGE — FAO/CRCAI Class', 'college', 'class'],
      ['12:50', '13:40', 'Lunch', 'dinner'],
      ['13:40', '14:35', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['14:35', '14:40', 'Short Break', 'rest'],
      ['14:40', '15:30', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['15:30', '15:45', 'Return to PG', 'other'],
      ['15:45', '17:00', 'Rest', 'rest'],
      ['17:15', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
    // Thursday
    4: [
      ...MORNING_FIXED,
      ['08:00', '09:30', 'Quant Preparation', 'banking'],
      ['09:30', '10:15', 'Banking Awareness', 'banking'],
      ['10:15', '11:00', 'Preparation + Travel', 'other'],
      ['11:00', '11:55', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['11:55', '12:00', 'Short Break', 'rest'],
      ['12:00', '12:50', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['12:50', '13:40', 'Lunch', 'dinner'],
      ['13:40', '14:35', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['14:35', '14:40', 'Short Break', 'rest'],
      ['14:40', '15:30', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['15:30', '15:45', 'Return to PG', 'other'],
      ['15:45', '17:00', 'Rest', 'rest'],
      ['17:15', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
    // Friday
    5: [
      ...MORNING_FIXED,
      ['08:00', '09:30', 'English Preparation', 'banking'],
      ['09:30', '10:00', 'Travel', 'other'],
      ['10:00', '11:25', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['11:25', '11:30', 'Short Break', 'rest'],
      ['11:30', '12:50', 'COLLEGE — SQLiteVerify Research', 'research', 'research'],
      ['12:50', '13:40', 'Lunch', 'dinner'],
      ['13:40', '14:40', 'Banking Mock Test', 'banking'],
      ['14:40', '15:25', 'Mock Test Analysis', 'banking'],
      ['15:25', '15:40', 'Preparation for Class', 'other'],
      ['15:40', '16:30', 'COLLEGE — FAO/CRCAI Class', 'college', 'class'],
      ['16:30', '16:45', 'Return to PG', 'other'],
      ['16:45', '17:30', 'Rest', 'rest'],
      ['17:30', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
    // Saturday
    6: [
      ...MORNING_FIXED,
      ['08:00', '09:00', 'Travel + College Preparation', 'other'],
      ['09:00', '10:20', 'COLLEGE — Seminar', 'college', 'seminar'],
      ['10:20', '10:30', 'Break', 'rest'],
      ['10:30', '11:50', 'COLLEGE — Seminar', 'college', 'seminar'],
      ['11:50', '12:00', 'Break', 'rest'],
      ['12:00', '12:50', 'COLLEGE — Seminar', 'college', 'seminar'],
      ['12:50', '13:40', 'Lunch', 'dinner'],
      ['13:40', '13:55', 'Return to PG', 'other'],
      ['13:55', '14:55', 'Banking Mock Test', 'banking'],
      ['14:55', '15:40', 'Mock Test Analysis', 'banking'],
      ['15:40', '17:00', 'Rest', 'rest'],
      ['17:15', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
    // Sunday
    0: [
      ...MORNING_FIXED,
      ['08:00', '09:30', 'Quant Preparation', 'banking'],
      ['09:30', '11:00', 'Reasoning Preparation', 'banking'],
      ['11:00', '12:30', 'English Preparation', 'banking'],
      ['12:30', '13:30', 'Bath + Lunch', 'dinner'],
      ['13:30', '14:30', 'Banking Mock Test', 'banking'],
      ['14:30', '15:30', 'Banking Awareness', 'banking'],
      ['15:30', '17:00', 'Rest', 'rest'],
      ['17:15', '18:15', 'Cybersecurity Preparation', 'career'],
      ['18:15', '19:00', 'TryHackMe Lab', 'career'],
      ['19:00', '19:45', 'Quant Practice', 'banking'],
      ['19:45', '20:30', 'English Practice', 'banking'],
      ['20:30', '21:15', 'Banking Awareness', 'banking'],
      ['21:15', '22:00', 'Reasoning Practice', 'banking'],
      ...NIGHT_FIXED,
    ],
  };

  beforeEach(() => {
    window.localStorage?.clear();
    useIslandStore.getState().resetAll(FIXED_NOW);
  });

  it('preserves Stage A completely unchanged and starts Stage B on Tuesday 2027-01-19', () => {
    const state = useIslandStore.getState();
    expect(state.routine.stageAEndDate).toBe('2027-01-18');
    expect(isStageB('2027-01-18', state.routine.stageAEndDate)).toBe(false);
    expect(isStageB('2027-01-19', state.routine.stageAEndDate)).toBe(true);
    expect(getDayOfWeek('2027-01-19')).toBe(2); // Tuesday

    const stageA = state.routine.stageABlocks;
    expect(stageA).toHaveLength(6);
    expect(stageA.map((b) => [b.id, b.startTime, b.endTime, b.category])).toEqual([
      ['ra-1', '07:30', '08:30', 'habit'],
      ['ra-2', '09:30', '11:30', 'banking'],
      ['ra-3', '12:00', '13:30', 'research'],
      ['ra-4', '15:30', '17:00', 'rest'],
      ['ra-5', '17:30', '19:00', 'career'],
      ['ra-6', '19:30', '20:00', 'dinner'],
    ]);
    expect(STAGE_B_BANKING_SUBJECTS).toEqual([
      'Quantitative Aptitude',
      'Reasoning',
      'English',
      'Banking Awareness',
    ]);
    expect(state.routine.stageBTemplateVersion).toBe(STAGE_B_TEMPLATE_VERSION);
    expect(state.routine.stageBUpdateAvailable).toBe(false);
  });

  it('matches every exact slot across all 7 weekday templates (Mon–Sun) with zero conflicts', () => {
    const store = useIslandStore.getState();
    const dateByDow: Record<number, string> = {
      0: '2027-01-24', // Sun
      1: '2027-01-25', // Mon
      2: '2027-01-19', // Tue
      3: '2027-01-20', // Wed
      4: '2027-01-21', // Thu
      5: '2027-01-22', // Fri
      6: '2027-01-23', // Sat
    };

    for (let dow = 0; dow < 7; dow += 1) {
      const dateKey = dateByDow[dow];
      expect(getDayOfWeek(dateKey)).toBe(dow);

      const blocks = store.getTodayRoutineBlocks(dateKey);
      const actual: ExpectedSlot[] = blocks.map((b) =>
        b.collegeType
          ? [b.startTime, b.endTime, b.title, b.category, b.collegeType]
          : [b.startTime, b.endTime, b.title, b.category]
      );
      expect(actual, `Mismatch on dow=${dow} (${dateKey})`).toEqual(EXPECTED_WEEK_SLOTS[dow]);

      // Zero overlaps on every single weekday
      expect(detectRoutineConflicts(blocks), `Conflicts on dow=${dow}`).toHaveLength(0);
      expect(store.getTodayRoutineConflicts(dateKey), `Store conflicts on ${dateKey}`).toHaveLength(0);

      // Every day has cybersecurity + TryHackMe and NO General Awareness in titles
      expect(blocks.some((b) => b.title === 'Cybersecurity Preparation')).toBe(true);
      expect(blocks.some((b) => b.title === 'TryHackMe Lab')).toBe(true);
      expect(blocks.some((b) => /general awareness/i.test(b.title))).toBe(false);
    }
  });

  it('keeps Monday FAO/CRCAI class strictly 09:00–09:50 and gap 09:50–10:45 separate (non-college)', () => {
    const monBlocks = useIslandStore.getState().getTodayRoutineBlocks('2027-01-25');
    const monClass = monBlocks.find((b) => b.startTime === '09:00' && b.endTime === '09:50');
    const monGap = monBlocks.find((b) => b.startTime === '09:50' && b.endTime === '10:45');
    const monBuffer = monBlocks.find((b) => b.startTime === '10:45' && b.endTime === '11:00');

    expect(monClass).toBeDefined();
    expect(monClass?.category).toBe('college');
    expect(monClass?.collegeType).toBe('class');

    expect(monGap).toBeDefined();
    expect(monGap?.title).toBe('College Gap — Break / Independent Study');
    expect(monGap?.category).toBe('other');
    expect(monGap?.category).not.toBe('research');
    expect(monGap?.category).not.toBe('college');
    expect(monGap?.collegeType).toBeUndefined();

    expect(monBuffer).toBeDefined();
    expect(monBuffer?.title).toBe('Research Attendance Buffer');
    expect(monBuffer?.category).toBe('other');
    expect(monBuffer?.collegeType).toBeUndefined();
  });

  it('removes legacy rb-3 17:15–18:30 SQLiteVerify block and sets exact attendance reminder on every research block', () => {
    const allStageB = createDefaultStageBBlocks();
    expect(allStageB.find((b) => b.id === 'rb-3')).toBeUndefined();
    expect(
      allStageB.find(
        (b) =>
          b.category === 'research' &&
          b.startTime === '17:15' &&
          b.endTime === '18:30'
      )
    ).toBeUndefined();

    const researchBlocks = allStageB.filter(
      (b) => b.collegeType === 'research' || b.category === 'research'
    );
    expect(researchBlocks.length).toBeGreaterThanOrEqual(17); // 4+4+3+4+2 = 17
    for (const rb of researchBlocks) {
      expect(rb.collegeType).toBe('research');
      expect(rb.category).toBe('research');
      expect(rb.attendanceReminder).toBe(RESEARCH_ATTENDANCE_REMINDER);
      expect(rb.attendanceReminder).toBe(
        'Mark attendance within 15 minutes of the scheduled research start.'
      );
    }

    const nonResearchBlocks = allStageB.filter((b) => b.collegeType !== 'research');
    for (const nr of nonResearchBlocks) {
      expect(nr.attendanceReminder).toBeUndefined();
    }
  });

  it('handles overnight Partner Call (23:00–00:00) and Sleep milestone (00:00) sorting and formatting cleanly', () => {
    expect(formatTime12h('24:00')).toBe('12:00 AM');
    expect(formatTime12h('00:00')).toBe('12:00 AM');
    expect(formatTime12h('23:00')).toBe('11:00 PM');

    const tueBlocks = useIslandStore.getState().getTodayRoutineBlocks('2027-01-19');
    const dinner = tueBlocks[tueBlocks.length - 3];
    const partnerCall = tueBlocks[tueBlocks.length - 2];
    const sleep = tueBlocks[tueBlocks.length - 1];

    expect(dinner.title).toBe('Dinner + Miscellaneous Work');
    expect(partnerCall.title).toBe('Partner Call');
    expect(partnerCall.startTime).toBe('23:00');
    expect(partnerCall.endTime).toBe('00:00');
    expect(partnerCall.isOvernight).toBe(true);
    expect(getRoutineBlockSpan(partnerCall)).toEqual({ startMin: 1380, endMin: 1440 });

    expect(sleep.title).toBe('Sleep');
    expect(sleep.startTime).toBe('00:00');
    expect(sleep.endTime).toBe('00:00');
    expect(sleep.isMilestone).toBe(true);
    expect(sleep.isOvernight).toBe(true);
    expect(getRoutineBlockSpan(sleep)).toEqual({ startMin: 1440, endMin: 1440 });

    expect(compareRoutineBlocks(tueBlocks[0], partnerCall)).toBeLessThan(0);
    expect(compareRoutineBlocks(partnerCall, sleep)).toBeLessThan(0);
    expect(detectRoutineConflicts([dinner, partnerCall, sleep])).toHaveLength(0);
  });

  it('maps Jan 19–31, 2027 (incl. editable Jan 26) and subsequent months cleanly', () => {
    const store = useIslandStore.getState();
    const expectedJan: Array<[string, number, string]> = [
      ['2027-01-19', 2, 'COLLEGE — FAO/CRCAI Class'], // Tue
      ['2027-01-20', 3, 'Reasoning Preparation'], // Wed
      ['2027-01-21', 4, 'Quant Preparation'], // Thu
      ['2027-01-22', 5, 'English Preparation'], // Fri
      ['2027-01-23', 6, 'COLLEGE — Seminar'], // Sat
      ['2027-01-24', 0, 'Bath + Lunch'], // Sun
      ['2027-01-25', 1, 'College Gap — Break / Independent Study'], // Mon
      ['2027-01-26', 2, 'COLLEGE — FAO/CRCAI Class'], // Tue (editable, NOT holiday)
      ['2027-01-27', 3, 'Reasoning Preparation'], // Wed
      ['2027-01-28', 4, 'Quant Preparation'], // Thu
      ['2027-01-29', 5, 'English Preparation'], // Fri
      ['2027-01-30', 6, 'COLLEGE — Seminar'], // Sat
      ['2027-01-31', 0, 'Bath + Lunch'], // Sun
    ];

    for (const [dateKey, dow, sentinelTitle] of expectedJan) {
      expect(getDayOfWeek(dateKey)).toBe(dow);
      const blocks = store.getTodayRoutineBlocks(dateKey);
      expect(blocks.some((b) => b.title === sentinelTitle), `Missing on ${dateKey}`).toBe(true);
      expect(blocks.some((b) => /holiday/i.test(b.title))).toBe(false);
    }

    // Subsequent months resolve cleanly
    expect(getDayOfWeek('2027-02-01')).toBe(1); // Mon
    expect(
      store.getTodayRoutineBlocks('2027-02-01').some((b) => b.title === 'Travel to College')
    ).toBe(true);
    expect(getDayOfWeek('2027-03-06')).toBe(6); // Sat
    expect(
      store.getTodayRoutineBlocks('2027-03-06').filter((b) => b.collegeType === 'seminar')
    ).toHaveLength(3);
  });

  it('safely migrates legacy default Stage B, protects customised Stage B, and runs only once', () => {
    expect(isLegacyDefaultStageBBlocks(LEGACY_STAGE_B_BLOCKS)).toBe(true);

    // 1. Legacy default 6-block Stage B -> upgrades cleanly & preserves all other user data
    const stageAOriginal = createDefaultStageABlocks();
    const legacyPayload = {
      schemaVersion: 2,
      profile: { name: 'Shayan Legacy' },
      progression: { xp: 4200, level: 5 },
      goals: [{ id: 'g-1', title: 'Keep This Goal', category: 'School', icon: '🎯', deadline: '2027-12-31', measureMode: 'steps', steps: [], numberTarget: { have: 0, goal: 1, unit: 'x' }, visual: 'mountain', why: 'Test' }],
      habits: [{ id: 'h-1', name: 'Keep Habit', icon: '✅', color: '#4fc1b2', rewardIcon: '✨', buildingId: 'home', mode: 'check', target: 1, unit: 'done', step: 1, streak: 7 }],
      journal: [{ id: 'j-1', dateKey: '2027-01-02', title: 'Keep Journal', body: 'Preserved journal entry', mood: 4, tags: ['prep'], createdAt: 1000, updatedAt: 1000 }],
      today: { dateKey: '2027-01-02', mood: 4, water: 5, sleep: 7.5, top3: [{ id: 't1', text: 'Keep task', done: false }, { id: 't2', text: '', done: false }, { id: 't3', text: '', done: false }] },
      buildingData: { savedAmount: 12500, saveGoal: 50000 },
      settings: { themeMode: 'day' },
      routine: {
        stageAEndDate: '2027-01-18',
        stageABlocks: stageAOriginal,
        stageBBlocks: LEGACY_STAGE_B_BLOCKS,
        overridesByDate: {},
      },
    };

    const migratedDefault = migrateIslandState(legacyPayload, FIXED_NOW);
    expect(migratedDefault.routine.stageBTemplateVersion).toBe(STAGE_B_TEMPLATE_VERSION);
    expect(migratedDefault.routine.stageBUpdateAvailable).toBe(false);
    expect(migratedDefault.routine.stageBBlocks.length).toBeGreaterThan(100);
    expect(migratedDefault.routine.stageBBlocks.find((b) => b.id === 'rb-3')).toBeUndefined();
    expect(migratedDefault.routine.stageABlocks).toEqual(stageAOriginal);
    expect(migratedDefault.progression.xp).toBe(4200);
    expect(migratedDefault.goals[0].title).toBe('Keep This Goal');
    expect(migratedDefault.habits[0].name).toBe('Keep Habit');
    expect(migratedDefault.journal[0].body).toBe('Preserved journal entry');
    expect(migratedDefault.today.mood).toBe(4);
    expect(migratedDefault.buildingData.savedAmount).toBe(12500);
    expect(migratedDefault.settings.themeMode).toBe('day');

    // 2. Customised Stage B -> NOT silently overwritten, offers explicit banner flag
    const customBlocks: RoutineBlock[] = [
      ...LEGACY_STAGE_B_BLOCKS.slice(0, 5),
      {
        id: 'rb-6',
        title: 'Custom Evening Robotics Lab',
        startTime: '20:30',
        endTime: '22:00',
        category: 'career',
        editable: true,
      },
    ];
    expect(isLegacyDefaultStageBBlocks(customBlocks)).toBe(false);

    const customPayload = {
      ...legacyPayload,
      routine: {
        stageAEndDate: '2027-01-18',
        stageABlocks: stageAOriginal,
        stageBBlocks: customBlocks,
        overridesByDate: {},
      },
    };
    const migratedCustom = migrateIslandState(customPayload, FIXED_NOW);
    expect(migratedCustom.routine.stageBTemplateVersion).toBe(STAGE_B_TEMPLATE_VERSION);
    expect(migratedCustom.routine.stageBUpdateAvailable).toBe(true);
    expect(migratedCustom.routine.stageBBlocks).toEqual(customBlocks);

    // 3. Re-running migration on already-v2 state does NOT re-trigger or overwrite
    const rerunCustom = migrateIslandState(
      {
        ...migratedCustom,
        routine: {
          ...migratedCustom.routine,
          stageBUpdateAvailable: false,
        },
      },
      FIXED_NOW
    );
    expect(rerunCustom.routine.stageBTemplateVersion).toBe(STAGE_B_TEMPLATE_VERSION);
    expect(rerunCustom.routine.stageBUpdateAvailable).toBe(false);
    expect(rerunCustom.routine.stageBBlocks).toEqual(customBlocks);

    // 4. Store actions: dismissStageBUpdate & applyUpdatedStageBTemplate
    window.localStorage.setItem(STORAGE_KEYS.PRIMARY, JSON.stringify(migratedCustom));
    useIslandStore.getState().hydrateStore(FIXED_NOW);
    expect(useIslandStore.getState().routine.stageBUpdateAvailable).toBe(true);

    useIslandStore.getState().dismissStageBUpdate();
    expect(useIslandStore.getState().routine.stageBUpdateAvailable).toBe(false);
    expect(useIslandStore.getState().routine.stageBBlocks).toEqual(customBlocks);

    useIslandStore.getState().applyUpdatedStageBTemplate();
    expect(useIslandStore.getState().routine.stageBUpdateAvailable).toBe(false);
    expect(useIslandStore.getState().routine.stageBTemplateVersion).toBe(STAGE_B_TEMPLATE_VERSION);
    expect(useIslandStore.getState().routine.stageBBlocks.length).toBeGreaterThan(100);
    expect(
      useIslandStore
        .getState()
        .routine.stageBBlocks.some((b) => b.title === 'Custom Evening Robotics Lab')
    ).toBe(false);
  });
});
