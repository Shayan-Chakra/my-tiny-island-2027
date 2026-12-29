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
import { createInitialIslandState } from '../storage/defaults';
import {
  STORAGE_KEYS,
  readBackupBeforeOverwrite,
  readRawState,
} from '../storage/localStorage';
import { migrateIslandState } from '../storage/migrations';
import { checkAndRollover } from '../storage/rollover';
import { useIslandStore } from '../state/useIslandStore';
import { JOB_PIPELINE_STAGES, SCHEMA_VERSION } from '../types/island';
import { detectRoutineConflicts, isStageB } from '../utils/date';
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
    expect(stageBBlocks.some((b) => b.category === 'college')).toBe(true);
    expect(stageBBlocks.some((b) => b.startTime === '15:30' && b.endTime === '17:00')).toBe(true);
    expect(stageBBlocks.some((b) => b.startTime === '19:30' && b.endTime === '20:00')).toBe(true);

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
