import { create } from 'zustand';
import { audioEngine } from '../services/audio';
import {
  STAGE_B_TEMPLATE_VERSION,
  createDefaultStageBBlocks,
  createInitialIslandState,
  generateFriendCode,
} from '../storage/defaults';
import { clearIndexedDbSnapshots, saveSnapshotToIndexedDb } from '../storage/indexedDb';
import {
  clearAllPlannerStorage,
  consumeResetQueryParam,
  readRawState,
  subscribeCrossTabSync,
  writePrimaryState,
} from '../storage/localStorage';
import { migrateIslandState } from '../storage/migrations';
import { checkAndRollover } from '../storage/rollover';
import type {
  AcademicAssignment,
  AcademicExam,
  AcademicSubject,
  AppTab,
  AttendanceStatus,
  AuditEntry,
  AvatarAndPetState,
  BankingSession,
  BeachGiftId,
  CalendarEvent,
  CareerSkill,
  FriendIsland,
  FriendsState,
  Goal,
  Habit,
  IslandState,
  JobApplication,
  JobPipelineStage,
  JournalEntry,
  LifeCategory,
  MoodLevel,
  PetType,
  PlannerNote,
  ProfileState,
  ResearchAttendanceEntry,
  ResearchProject,
  RoutineBlock,
  RoutineConflict,
  SettingsState,
  TimetableSlot,
  TrophyId,
  VisualTheme,
  XpLedgerEntry,
} from '../types/island';
import {
  compareRoutineBlocks,
  detectRoutineConflicts,
  getDayOfWeek,
  getKolkataDateKey,
  getKolkataParts,
  isStageB,
} from '../utils/date';
import { computeWarmth, resolveVisualTheme } from '../utils/warmth';
import {
  BEACH_GIFTS_CATALOG,
  XP_AWARDS,
  evaluateTrophies,
  getLevelForXp,
  type LevelDef,
} from '../utils/xp';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function persistState(state: IslandState): void {
  writePrimaryState(state);
  void saveSnapshotToIndexedDb('primary', state);
}

function applyXpGain(
  state: IslandState,
  dedupeKey: string,
  amount: number,
  source: string
): IslandState {
  if (amount <= 0) return state;
  const alreadyActive = state.xpLedger.some(
    (entry) => entry.dedupeKey === dedupeKey && !entry.reversed
  );
  if (alreadyActive) return state;

  const nextXp = state.progression.xp + amount;
  const nextLevel = getLevelForXp(nextXp).level;
  const entry: XpLedgerEntry = {
    id: uid('xp'),
    dedupeKey,
    source,
    amount,
    dateKey: state.today.dateKey,
    timestamp: Date.now(),
  };

  return {
    ...state,
    progression: {
      ...state.progression,
      xp: nextXp,
      level: nextLevel,
    },
    xpLedger: [...state.xpLedger, entry],
  };
}

function applyXpReversal(state: IslandState, dedupeKey: string): IslandState {
  const idx = [...state.xpLedger]
    .reverse()
    .findIndex((entry) => entry.dedupeKey === dedupeKey && !entry.reversed);
  if (idx === -1) return state;

  const realIdx = state.xpLedger.length - 1 - idx;
  const target = state.xpLedger[realIdx];
  const nextXp = Math.max(0, state.progression.xp - target.amount);
  const nextLevel = getLevelForXp(nextXp).level;

  const nextLedger = state.xpLedger.map((entry, i) =>
    i === realIdx ? { ...entry, reversed: true, reversedAt: Date.now() } : entry
  );

  return {
    ...state,
    progression: {
      ...state.progression,
      xp: nextXp,
      level: nextLevel,
    },
    xpLedger: nextLedger,
  };
}

function syncTrophiesAndDailyLog(state: IslandState): {
  state: IslandState;
  newTrophies: TrophyId[];
  leveledUpTo: number | null;
} {
  const warmth = computeWarmth(state.today, state.habits);
  const newTrophies = evaluateTrophies(state, warmth);

  const nextTrophies = { ...state.progression.trophies };
  for (const id of newTrophies) {
    nextTrophies[id] = true;
  }

  const nextLog = { ...state.progression.log };
  if (state.progression.dayIndex >= 1 && state.progression.dayIndex <= 365) {
    nextLog[state.progression.dayIndex] = warmth;
  }

  return {
    state: {
      ...state,
      progression: {
        ...state.progression,
        trophies: nextTrophies,
        log: nextLog,
      },
    },
    newTrophies,
    leveledUpTo: null,
  };
}

export interface IslandStore extends IslandState {
  // Ephemeral UI notifications for level-up / trophies
  lastAwardedTrophies: TrophyId[];
  lastLeveledUpTo: number | null;
  clearNotifications: () => void;

  // Derived getters
  getWarmth: () => number;
  getLevelInfo: () => LevelDef;
  getVisualTheme: (now?: Date) => VisualTheme;
  getTodayRoutineBlocks: (dateKey?: string) => RoutineBlock[];
  getTodayRoutineConflicts: (dateKey?: string) => RoutineConflict[];

  // Lifecycle & persistence
  hydrateStore: (now?: Date) => void;
  checkRollover: (now?: Date) => boolean;
  resetAll: (now?: Date) => void;
  replaceState: (nextState: IslandState) => void;

  // Onboarding & Profile
  updateProfile: (patch: Partial<ProfileState>) => void;
  setOnboardingStep: (step: number) => void;
  completeOnboarding: (payload?: {
    name?: string;
    identities?: string[];
    obstacles?: string[];
    mainGoalTitle?: string;
    habits?: Habit[];
    petType?: PetType;
    petName?: string;
    avatar?: Partial<AvatarAndPetState>;
  }) => void;
  markIntroSeen: () => void;

  // Today Dashboard
  toggleHabit: (habitId: string) => void;
  incrementHabit: (habitId: string) => void;
  decrementHabit: (habitId: string) => void;
  addHabit: (habit: Omit<Habit, 'id' | 'streak'>) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  removeHabit: (id: string) => void;
  pourWater: () => void;
  removeWater: () => void;
  setTop3Text: (index: 0 | 1 | 2, text: string) => void;
  toggleTop3Done: (index: 0 | 1 | 2) => void;
  setMood: (mood: MoodLevel | null) => void;
  setSleep: (hours: number) => void;
  startFocusTimer: (durationSeconds?: number) => void;
  pauseFocusTimer: () => void;
  resetFocusTimer: () => void;
  tickFocusTimer: (nowMs?: number) => void;

  // Building Interiors & Collectibles
  addBook: (title: string, author?: string, color?: string) => void;
  toggleBookFinished: (bookId: string) => void;
  removeBook: (bookId: string) => void;
  toggleWeeklyWorkout: (dayIndex: 0 | 1 | 2 | 3 | 4 | 5 | 6) => void;
  checkOnPerson: (name: string) => void;
  addSavings: (amount: number, note?: string) => void;
  setSavingsGoal: (goalAmount: number) => void;
  setQuickAddAmounts: (amounts: number[]) => void;
  openBeachChest: () => BeachGiftId | 'bonus_xp' | null;

  // Calendar
  addCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => string;
  updateCalendarEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  moveCalendarEvent: (id: string, newDate: string, newTime?: string) => void;
  deleteCalendarEvent: (id: string) => void;

  // Goals & Life Wheel
  setLifeWheelScore: (category: LifeCategory, score: number) => void;
  addGoal: (goal: Omit<Goal, 'id' | 'createdAt'>) => string;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  toggleGoalStep: (goalId: string, stepId: string) => void;
  adjustGoalNumber: (goalId: string, delta: number) => void;

  // Avatar, Pet & Friends
  updateAvatarAndPet: (patch: Partial<AvatarAndPetState>) => void;
  addFriendByCode: (code: string, name?: string) => { ok: boolean; error?: string };
  removeFriend: (id: string) => void;
  waveAtFriend: (id: string) => void;
  sendWarmthToFriend: (id: string) => void;
  updateFriendsSettings: (
    patch: Partial<
      Pick<FriendsState, 'visibility' | 'hideColdDays' | 'showFriendIslands' | 'weeklyRaceOptIn'>
    >
  ) => void;

  // Academic
  setAttendanceThreshold: (percent: number) => void;
  addAcademicSubject: (subject: Omit<AcademicSubject, 'id'>) => string;
  updateAcademicSubject: (id: string, patch: Partial<AcademicSubject>) => void;
  deleteAcademicSubject: (id: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => string;
  deleteTimetableSlot: (id: string) => void;
  markAttendance: (input: {
    dateKey: string;
    subjectId: string;
    slotId?: string;
    status: AttendanceStatus;
    notes?: string;
    reason?: string;
  }) => void;
  addAcademicAssignment: (assignment: Omit<AcademicAssignment, 'id'>) => string;
  updateAcademicAssignment: (id: string, patch: Partial<AcademicAssignment>) => void;
  deleteAcademicAssignment: (id: string) => void;
  addAcademicExam: (exam: Omit<AcademicExam, 'id'>) => string;
  updateAcademicExam: (id: string, patch: Partial<AcademicExam>) => void;
  deleteAcademicExam: (id: string) => void;

  // Banking
  renameBankingSubject: (id: string, name: string) => void;
  setBankingDailyTarget: (minutes: number) => void;
  logBankingSession: (session: Omit<BankingSession, 'id' | 'createdAt'>) => string;
  deleteBankingSession: (id: string) => void;

  // Research
  addResearchProject: (project: Omit<ResearchProject, 'id'>) => string;
  updateResearchProject: (id: string, patch: Partial<ResearchProject>) => void;
  toggleResearchChecklistItem: (projectId: string, itemId: string) => void;
  addResearchChecklistItem: (projectId: string, title: string, phase: string) => void;
  removeResearchChecklistItem: (projectId: string, itemId: string) => void;
  startResearchStopwatch: (projectId: string, workLabel?: string) => void;
  pauseResearchStopwatch: (nowMs?: number) => void;
  resumeResearchStopwatch: (nowMs?: number) => void;
  stopAndSaveResearchStopwatch: (notes?: string, nowMs?: number) => void;
  addManualResearchAttendance: (
    entry: Omit<ResearchAttendanceEntry, 'id' | 'createdAt' | 'mode'>
  ) => string;
  editResearchAttendanceEntry: (
    id: string,
    patch: Partial<ResearchAttendanceEntry>,
    reason: string
  ) => void;

  // Career
  addJobApplication: (job: Omit<JobApplication, 'id' | 'updatedAt'>) => string;
  updateJobApplication: (id: string, patch: Partial<JobApplication>) => void;
  moveJobStage: (id: string, stage: JobPipelineStage) => void;
  deleteJobApplication: (id: string) => void;
  upsertCareerSkill: (skill: Omit<CareerSkill, 'id'> & { id?: string }) => void;
  deleteCareerSkill: (id: string) => void;

  // Routine, Journal, Notes, Letter & Settings
  upsertRoutineBlock: (stage: 'A' | 'B', block: Omit<RoutineBlock, 'id'> & { id?: string }) => void;
  deleteRoutineBlock: (stage: 'A' | 'B', id: string) => void;
  applyUpdatedStageBTemplate: () => void;
  dismissStageBUpdate: () => void;
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;
  addPlannerNote: (note: Omit<PlannerNote, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updatePlannerNote: (id: string, patch: Partial<PlannerNote>) => void;
  deletePlannerNote: (id: string) => void;
  setYearLetterBody: (body: string) => void;
  sealYearLetter: () => void;
  updateSettings: (patch: Partial<SettingsState>) => void;
  setActiveTab: (tab: AppTab) => void;
}

function extractIslandState(store: IslandStore): IslandState {
  return {
    schemaVersion: store.schemaVersion,
    profile: store.profile,
    onboarding: store.onboarding,
    progression: store.progression,
    today: store.today,
    dailyLogs: store.dailyLogs,
    habits: store.habits,
    calendar: store.calendar,
    goals: store.goals,
    lifeWheel: store.lifeWheel,
    buildingData: store.buildingData,
    avatarAndPet: store.avatarAndPet,
    friends: store.friends,
    academic: store.academic,
    banking: store.banking,
    research: store.research,
    career: store.career,
    routine: store.routine,
    journal: store.journal,
    notes: store.notes,
    xpLedger: store.xpLedger,
    yearLetter: store.yearLetter,
    settings: store.settings,
  };
}

function loadInitialHydratedState(): IslandState {
  const wasReset = consumeResetQueryParam();
  if (wasReset) {
    const fresh = createInitialIslandState();
    writePrimaryState(fresh);
    return fresh;
  }

  const raw = readRawState();
  const migrated = raw ? migrateIslandState(raw) : createInitialIslandState();
  const rolled = checkAndRollover(migrated).state;
  writePrimaryState(rolled);
  return rolled;
}

const initialData = loadInitialHydratedState();

export const useIslandStore = create<IslandStore>((set, get) => {
  const commit = (
    updater: (prev: IslandState) => IslandState,
    options?: { playCompleteOnXpGain?: boolean }
  ) => {
    set((store) => {
      const prev = extractIslandState(store);
      const prevLevel = prev.progression.level;
      const prevXp = prev.progression.xp;

      const updated = updater(prev);
      const synced = syncTrophiesAndDailyLog(updated);
      const nextState = synced.state;
      const leveledUp = nextState.progression.level > prevLevel;

      persistState(nextState);

      if (leveledUp) {
        audioEngine.playLevelUp();
      } else if (options?.playCompleteOnXpGain && nextState.progression.xp > prevXp) {
        audioEngine.playComplete();
      }

      return {
        ...nextState,
        lastAwardedTrophies:
          synced.newTrophies.length > 0 ? synced.newTrophies : store.lastAwardedTrophies,
        lastLeveledUpTo: leveledUp ? nextState.progression.level : store.lastLeveledUpTo,
      };
    });
  };

  return {
    ...initialData,
    lastAwardedTrophies: [],
    lastLeveledUpTo: null,

    clearNotifications: () => set({ lastAwardedTrophies: [], lastLeveledUpTo: null }),

    getWarmth: () => {
      const s = get();
      return computeWarmth(s.today, s.habits);
    },

    getLevelInfo: () => {
      const s = get();
      return getLevelForXp(s.progression.xp);
    },

    getVisualTheme: (now = new Date()) => {
      const s = get();
      const warmth = computeWarmth(s.today, s.habits);
      const { hour } = getKolkataParts(now);
      return resolveVisualTheme(s.settings.themeMode, warmth, hour);
    },

    getTodayRoutineBlocks: (dateKey) => {
      const s = get();
      const key = dateKey ?? s.today.dateKey;
      const source = s.routine.overridesByDate[key]
        ? s.routine.overridesByDate[key]
        : isStageB(key, s.routine.stageAEndDate)
          ? s.routine.stageBBlocks
          : s.routine.stageABlocks;
      const dow = getDayOfWeek(key);
      return source
        .filter(
          (block) =>
            !block.daysOfWeek ||
            block.daysOfWeek.length === 0 ||
            block.daysOfWeek.includes(dow)
        )
        .sort(compareRoutineBlocks);
    },

    getTodayRoutineConflicts: (dateKey) => {
      const blocks = get()
        .getTodayRoutineBlocks(dateKey)
        .filter((b) => !b.title.startsWith('[DISABLED] '));
      return detectRoutineConflicts(blocks);
    },

    hydrateStore: (now = new Date()) => {
      const wasReset = consumeResetQueryParam();
      if (wasReset) {
        const fresh = createInitialIslandState(now);
        persistState(fresh);
        set({ ...fresh, lastAwardedTrophies: [], lastLeveledUpTo: null });
        return;
      }
      const raw = readRawState();
      const migrated = raw ? migrateIslandState(raw, now) : createInitialIslandState(now);
      const rolled = checkAndRollover(migrated, now).state;
      audioEngine.setMusicEnabled(rolled.settings.musicOn);
      audioEngine.setSfxEnabled(rolled.settings.tapSoundsOn);
      persistState(rolled);
      set({ ...rolled });
    },

    checkRollover: (now = new Date()) => {
      const prev = extractIslandState(get());
      const res = checkAndRollover(prev, now);
      if (!res.rolledOver) return false;
      persistState(res.state);
      set({ ...res.state });
      return true;
    },

    resetAll: (now = new Date()) => {
      clearAllPlannerStorage();
      void clearIndexedDbSnapshots();
      const fresh = createInitialIslandState(now);
      persistState(fresh);
      set({ ...fresh, lastAwardedTrophies: [], lastLeveledUpTo: null });
    },

    replaceState: (nextState) => {
      const migrated = migrateIslandState(nextState);
      persistState(migrated);
      set({ ...migrated, lastAwardedTrophies: [], lastLeveledUpTo: null });
    },

    updateProfile: (patch) =>
      commit((s) => ({
        ...s,
        profile: { ...s.profile, ...patch, timezone: 'Asia/Kolkata', currency: 'INR' },
      })),

    setOnboardingStep: (step) =>
      commit((s) => ({
        ...s,
        onboarding: { ...s.onboarding, step: Math.max(1, Math.min(8, step)) },
      })),

    completeOnboarding: (payload) =>
      commit((s) => {
        const nextGoals = [...s.goals];
        if (payload?.mainGoalTitle && payload.mainGoalTitle.trim()) {
          const title = payload.mainGoalTitle.trim();
          const hasMain = nextGoals.some((g) => g.title.toLowerCase() === title.toLowerCase());
          if (!hasMain) {
            nextGoals.unshift({
              id: uid('goal'),
              title,
              category: 'Work',
              icon: '🚨',
              deadline: '2027-12-31',
              measureMode: 'steps',
              steps: [
                { id: uid('step'), text: 'First milestone', done: false },
                { id: uid('step'), text: 'Halfway checkpoint', done: false },
                { id: uid('step'), text: 'Final completion', done: false },
              ],
              numberTarget: { have: 0, goal: 1, unit: 'goal' },
              visual: 'mountain',
              why: 'My 2027 Lighthouse goal.',
              createdAt: Date.now(),
            });
          }
        }

        return {
          ...s,
          profile: {
            ...s.profile,
            name: payload?.name?.trim() || s.profile.name,
            identities: payload?.identities ?? s.profile.identities,
            obstacles: payload?.obstacles ?? s.profile.obstacles,
          },
          habits: payload?.habits && payload.habits.length > 0 ? payload.habits : s.habits,
          goals: nextGoals,
          avatarAndPet: {
            ...s.avatarAndPet,
            ...(payload?.avatar ?? {}),
            petType: payload?.petType ?? s.avatarAndPet.petType,
            petName: payload?.petName ?? s.avatarAndPet.petName,
          },
          onboarding: {
            ...s.onboarding,
            completed: true,
            step: 8,
            completedAt: Date.now(),
          },
        };
      }),

    markIntroSeen: () =>
      commit((s) => ({
        ...s,
        onboarding: { ...s.onboarding, introSeen: true },
      })),

    toggleHabit: (habitId) => {
      const s = get();
      const habit = s.habits.find((h) => h.id === habitId);
      if (!habit) return;
      const current = s.today.habitProgress[habitId] ?? 0;

      if (habit.mode === 'check') {
        if (current >= habit.target) {
          get().decrementHabit(habitId);
        } else {
          get().incrementHabit(habitId);
        }
      } else {
        if (current >= habit.target) {
          get().decrementHabit(habitId);
        } else {
          get().incrementHabit(habitId);
        }
      }
    },

    incrementHabit: (habitId) =>
      commit(
        (s) => {
          const habit = s.habits.find((h) => h.id === habitId);
          if (!habit) return s;

          const prevVal = s.today.habitProgress[habitId] ?? 0;
          if (prevVal >= habit.target) return s;

          const nextVal = Math.min(habit.target, prevVal + Math.max(1, habit.step));
          const completedNow = prevVal < habit.target && nextVal >= habit.target;

          const nextHabits = s.habits.map((h) => {
            if (h.id !== habitId) return h;
            if (!completedNow) return h;
            const alreadyCountedToday = h.lastCompletedDate === s.today.dateKey;
            return {
              ...h,
              streak: alreadyCountedToday ? h.streak : h.streak + 1,
              lastCompletedDate: s.today.dateKey,
            };
          });

          let next: IslandState = {
            ...s,
            habits: nextHabits,
            today: {
              ...s.today,
              habitProgress: {
                ...s.today.habitProgress,
                [habitId]: nextVal,
              },
            },
          };

          if (habit.mode === 'check') {
            next = applyXpGain(
              next,
              `habit:${s.today.dateKey}:${habitId}`,
              XP_AWARDS.HABIT_BINARY,
              `Habit: ${habit.name}`
            );
          } else {
            next = applyXpGain(
              next,
              `habit:${s.today.dateKey}:${habitId}:step:${nextVal}`,
              XP_AWARDS.HABIT_INCREMENT,
              `Habit step: ${habit.name}`
            );
          }

          return next;
        },
        { playCompleteOnXpGain: true }
      ),

    decrementHabit: (habitId) =>
      commit((s) => {
        const habit = s.habits.find((h) => h.id === habitId);
        if (!habit) return s;
        const prevVal = s.today.habitProgress[habitId] ?? 0;
        if (prevVal <= 0) return s;

        const nextVal = Math.max(0, prevVal - Math.max(1, habit.step));
        const wasCompleted = prevVal >= habit.target && nextVal < habit.target;

        const nextHabits = s.habits.map((h) => {
          if (h.id !== habitId || !wasCompleted) return h;
          return {
            ...h,
            streak: Math.max(0, h.streak - 1),
            lastCompletedDate:
              h.lastCompletedDate === s.today.dateKey ? undefined : h.lastCompletedDate,
          };
        });

        let next: IslandState = {
          ...s,
          habits: nextHabits,
          today: {
            ...s.today,
            habitProgress: {
              ...s.today.habitProgress,
              [habitId]: nextVal,
            },
          },
        };

        if (habit.mode === 'check') {
          next = applyXpReversal(next, `habit:${s.today.dateKey}:${habitId}`);
        } else {
          next = applyXpReversal(next, `habit:${s.today.dateKey}:${habitId}:step:${prevVal}`);
        }

        audioEngine.playUndo();
        return next;
      }),

    addHabit: (habit) =>
      commit((s) => ({
        ...s,
        habits: [...s.habits, { ...habit, id: uid('hab'), streak: 0 }],
      })),

    updateHabit: (id, patch) =>
      commit((s) => ({
        ...s,
        habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      })),

    removeHabit: (id) =>
      commit((s) => {
        const nextProgress = { ...s.today.habitProgress };
        delete nextProgress[id];
        return {
          ...s,
          habits: s.habits.filter((h) => h.id !== id),
          today: { ...s.today, habitProgress: nextProgress },
        };
      }),

    pourWater: () =>
      commit(
        (s) => {
          if (s.today.water >= 8) return s;
          const nextWater = s.today.water + 1;
          const nextState: IslandState = {
            ...s,
            today: { ...s.today, water: nextWater },
          };
          return applyXpGain(
            nextState,
            `water:${s.today.dateKey}:${nextWater}`,
            XP_AWARDS.WATER_GLASS,
            `Water glass #${nextWater}`
          );
        },
        { playCompleteOnXpGain: true }
      ),

    removeWater: () =>
      commit((s) => {
        if (s.today.water <= 0) return s;
        const prevWater = s.today.water;
        const nextState: IslandState = {
          ...s,
          today: { ...s.today, water: prevWater - 1 },
        };
        audioEngine.playUndo();
        return applyXpReversal(nextState, `water:${s.today.dateKey}:${prevWater}`);
      }),

    setTop3Text: (index, text) =>
      commit((s) => {
        const nextTop3 = [...s.today.top3] as IslandState['today']['top3'];
        const trimmedEmpty = text.trim().length === 0;
        const wasDone = nextTop3[index].done;
        nextTop3[index] = {
          ...nextTop3[index],
          text,
          done: trimmedEmpty ? false : nextTop3[index].done,
        };
        let next: IslandState = {
          ...s,
          today: { ...s.today, top3: nextTop3 },
        };
        if (trimmedEmpty && wasDone) {
          next = applyXpReversal(next, `top3:${s.today.dateKey}:${index}`);
        }
        return next;
      }),

    toggleTop3Done: (index) =>
      commit(
        (s) => {
          const task = s.today.top3[index];
          if (!task.text.trim()) return s;

          const nextDone = !task.done;
          const nextTop3 = [...s.today.top3] as IslandState['today']['top3'];
          nextTop3[index] = { ...task, done: nextDone };

          const nextState: IslandState = {
            ...s,
            today: { ...s.today, top3: nextTop3 },
          };

          const dedupeKey = `top3:${s.today.dateKey}:${index}`;
          if (nextDone) {
            return applyXpGain(nextState, dedupeKey, XP_AWARDS.TOP3_TASK, `Top 3: ${task.text}`);
          }
          audioEngine.playUndo();
          return applyXpReversal(nextState, dedupeKey);
        },
        { playCompleteOnXpGain: true }
      ),

    setMood: (mood) =>
      commit(
        (s) => {
          const dedupeKey = `mood:${s.today.dateKey}`;
          const nextState: IslandState = {
            ...s,
            today: { ...s.today, mood },
          };
          if (mood === null) {
            audioEngine.playUndo();
            return applyXpReversal(nextState, dedupeKey);
          }
          return applyXpGain(nextState, dedupeKey, XP_AWARDS.MOOD_LOG, 'Daily mood check-in');
        },
        { playCompleteOnXpGain: true }
      ),

    setSleep: (hours) =>
      commit(
        (s) => {
          const clamped = Math.max(0, Math.min(14, Math.round(hours * 2) / 2));
          const dedupeKey = `sleep:${s.today.dateKey}`;
          const nextState: IslandState = {
            ...s,
            today: { ...s.today, sleep: clamped },
          };
          if (clamped <= 0) {
            return applyXpReversal(nextState, dedupeKey);
          }
          return applyXpGain(nextState, dedupeKey, XP_AWARDS.SLEEP_LOG, `Sleep: ${clamped}h`);
        },
        { playCompleteOnXpGain: true }
      ),

    startFocusTimer: (durationSeconds) =>
      commit((s) => {
        const ft = s.today.focusTimer;
        const baseRemaining =
          typeof durationSeconds === 'number'
            ? durationSeconds
            : ft.remainingSeconds > 0
              ? ft.remainingSeconds
              : ft.durationSeconds;
        return {
          ...s,
          today: {
            ...s.today,
            focusTimer: {
              ...ft,
              durationSeconds: durationSeconds ?? ft.durationSeconds,
              remainingSeconds: baseRemaining,
              running: true,
              endTimestamp: Date.now() + baseRemaining * 1000,
            },
          },
        };
      }),

    pauseFocusTimer: () =>
      commit((s) => {
        const ft = s.today.focusTimer;
        if (!ft.running || !ft.endTimestamp) return s;
        const rem = Math.max(0, Math.ceil((ft.endTimestamp - Date.now()) / 1000));
        return {
          ...s,
          today: {
            ...s.today,
            focusTimer: {
              ...ft,
              remainingSeconds: rem,
              running: false,
              endTimestamp: null,
            },
          },
        };
      }),

    resetFocusTimer: () =>
      commit((s) => {
        const ft = s.today.focusTimer;
        return {
          ...s,
          today: {
            ...s.today,
            focusTimer: {
              ...ft,
              remainingSeconds: ft.durationSeconds,
              running: false,
              endTimestamp: null,
            },
          },
        };
      }),

    tickFocusTimer: (nowMs = Date.now()) => {
      const ft = get().today.focusTimer;
      if (!ft.running || !ft.endTimestamp) return;
      const rem = Math.max(0, Math.ceil((ft.endTimestamp - nowMs) / 1000));
      if (rem > 0) {
        set((store) => ({
          today: {
            ...store.today,
            focusTimer: { ...store.today.focusTimer, remainingSeconds: rem },
          },
        }));
        return;
      }

      commit((s) => {
        const prevFt = s.today.focusTimer;
        const session = {
          id: uid('focus'),
          startedAt: (prevFt.endTimestamp ?? nowMs) - prevFt.durationSeconds * 1000,
          endedAt: nowMs,
          durationSeconds: prevFt.durationSeconds,
          completed: true,
        };
        audioEngine.playComplete();
        return {
          ...s,
          today: {
            ...s.today,
            focusTimer: {
              ...prevFt,
              remainingSeconds: prevFt.durationSeconds,
              running: false,
              endTimestamp: null,
              completedCount: prevFt.completedCount + 1,
              history: [session, ...prevFt.history],
            },
          },
        };
      });
    },

    addBook: (title, author, color = '#5b83c9') =>
      commit((s) => {
        const clean = title.trim();
        if (!clean) return s;
        return {
          ...s,
          buildingData: {
            ...s.buildingData,
            books: [
              ...s.buildingData.books,
              {
                id: uid('book'),
                title: clean,
                author: author?.trim() || undefined,
                finished: false,
                color,
                addedAt: s.today.dateKey,
              },
            ],
          },
        };
      }),

    toggleBookFinished: (bookId) =>
      commit(
        (s) => {
          const book = s.buildingData.books.find((b) => b.id === bookId);
          if (!book) return s;
          const nextFinished = !book.finished;
          const nextState: IslandState = {
            ...s,
            buildingData: {
              ...s.buildingData,
              books: s.buildingData.books.map((b) =>
                b.id === bookId
                  ? {
                      ...b,
                      finished: nextFinished,
                      finishedAt: nextFinished ? s.today.dateKey : undefined,
                    }
                  : b
              ),
            },
          };
          const dedupeKey = `book:${bookId}`;
          if (nextFinished) {
            return applyXpGain(nextState, dedupeKey, XP_AWARDS.BOOK_FINISHED, `Finished book: ${book.title}`);
          }
          audioEngine.playUndo();
          return applyXpReversal(nextState, dedupeKey);
        },
        { playCompleteOnXpGain: true }
      ),

    removeBook: (bookId) =>
      commit((s) => ({
        ...s,
        buildingData: {
          ...s.buildingData,
          books: s.buildingData.books.filter((b) => b.id !== bookId),
        },
      })),

    toggleWeeklyWorkout: (dayIndex) =>
      commit((s) => {
        const nextWork = [...s.buildingData.weeklyWorkouts] as IslandState['buildingData']['weeklyWorkouts'];
        nextWork[dayIndex] = !nextWork[dayIndex];
        return {
          ...s,
          buildingData: { ...s.buildingData, weeklyWorkouts: nextWork },
        };
      }),

    checkOnPerson: (name) =>
      commit((s) => {
        const clean = name.trim();
        if (!clean) return s;
        const existing = s.buildingData.peopleCheckedOn.find(
          (p) => p.name.toLowerCase() === clean.toLowerCase()
        );
        const palette = ['#ffd3b8', '#ffe2a8', '#cfe8e4', '#f8d6e0', '#d9ddf6'];
        const nextPeople = existing
          ? s.buildingData.peopleCheckedOn.map((p) =>
              p.id === existing.id
                ? { ...p, lastCheckedAt: s.today.dateKey, count: p.count + 1 }
                : p
            )
          : [
              ...s.buildingData.peopleCheckedOn,
              {
                id: uid('person'),
                name: clean,
                lastCheckedAt: s.today.dateKey,
                count: 1,
                color: palette[s.buildingData.peopleCheckedOn.length % palette.length],
              },
            ];
        audioEngine.playTap();
        return {
          ...s,
          buildingData: { ...s.buildingData, peopleCheckedOn: nextPeople },
        };
      }),

    addSavings: (amount, note) =>
      commit((s) => {
        if (!Number.isFinite(amount) || amount === 0) return s;
        const nextSaved = Math.max(0, s.buildingData.savedAmount + amount);
        audioEngine.playTap();
        return {
          ...s,
          buildingData: {
            ...s.buildingData,
            savedAmount: nextSaved,
            savingsHistory: [
              {
                id: uid('sav'),
                amount,
                note: note?.trim() || undefined,
                timestamp: new Date().toISOString(),
              },
              ...s.buildingData.savingsHistory,
            ],
          },
        };
      }),

    setSavingsGoal: (goalAmount) =>
      commit((s) => ({
        ...s,
        buildingData: {
          ...s.buildingData,
          saveGoal: Math.max(100, Math.round(goalAmount)),
        },
      })),

    setQuickAddAmounts: (amounts) =>
      commit((s) => ({
        ...s,
        buildingData: {
          ...s.buildingData,
          quickAddAmounts: amounts.filter((a) => Number.isFinite(a) && a > 0),
        },
      })),

    openBeachChest: () => {
      let result: BeachGiftId | 'bonus_xp' | null = null;
      commit(
        (s) => {
          if (!s.progression.hasBeachChest) return s;
          const nextGift = BEACH_GIFTS_CATALOG.find(
            (g) => !s.progression.collectedGifts.includes(g.id)
          );
          if (nextGift) {
            result = nextGift.id;
            return {
              ...s,
              progression: {
                ...s.progression,
                collectedGifts: [...s.progression.collectedGifts, nextGift.id],
                hasBeachChest: false,
              },
            };
          }
          result = 'bonus_xp';
          const cleared: IslandState = {
            ...s,
            progression: { ...s.progression, hasBeachChest: false },
          };
          return applyXpGain(
            cleared,
            `beach-chest:${s.today.dateKey}:${s.xpLedger.length}`,
            XP_AWARDS.BEACH_CHEST,
            'Beach chest treasure'
          );
        },
        { playCompleteOnXpGain: true }
      );
      return result;
    },

    addCalendarEvent: (event) => {
      const id = uid('evt');
      commit((s) => ({
        ...s,
        calendar: [...s.calendar, { ...event, id }],
      }));
      return id;
    },

    updateCalendarEvent: (id, patch) =>
      commit((s) => ({
        ...s,
        calendar: s.calendar.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      })),

    moveCalendarEvent: (id, newDate, newTime) =>
      commit((s) => ({
        ...s,
        calendar: s.calendar.map((e) =>
          e.id === id ? { ...e, date: newDate, time: newTime ?? e.time } : e
        ),
      })),

    deleteCalendarEvent: (id) =>
      commit((s) => ({
        ...s,
        calendar: s.calendar.filter((e) => e.id !== id),
      })),

    setLifeWheelScore: (category, score) =>
      commit((s) => ({
        ...s,
        lifeWheel: {
          ...s.lifeWheel,
          [category]: Math.max(0, Math.min(10, Math.round(score))),
        },
      })),

    addGoal: (goal) => {
      const id = uid('goal');
      commit((s) => ({
        ...s,
        goals: [...s.goals, { ...goal, id, createdAt: Date.now() }],
      }));
      return id;
    },

    updateGoal: (id, patch) =>
      commit((s) => ({
        ...s,
        goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      })),

    deleteGoal: (id) =>
      commit((s) => ({
        ...s,
        goals: s.goals.filter((g) => g.id !== id),
      })),

    toggleGoalStep: (goalId, stepId) =>
      commit(
        (s) => {
          const goal = s.goals.find((g) => g.id === goalId);
          if (!goal) return s;
          const step = goal.steps.find((st) => st.id === stepId);
          if (!step) return s;

          const nextDone = !step.done;
          const nextSteps = goal.steps.map((st) =>
            st.id === stepId ? { ...st, done: nextDone } : st
          );
          const allDone = nextSteps.length > 0 && nextSteps.every((st) => st.done);

          let next: IslandState = {
            ...s,
            goals: s.goals.map((g) =>
              g.id === goalId
                ? {
                    ...g,
                    steps: nextSteps,
                    completedAt: allDone ? g.completedAt ?? Date.now() : undefined,
                  }
                : g
            ),
          };

          const dedupeKey = `goal-step:${goalId}:${stepId}`;
          if (nextDone) {
            next = applyXpGain(next, dedupeKey, XP_AWARDS.GOAL_MILESTONE, `Goal step: ${step.text}`);
          } else {
            audioEngine.playUndo();
            next = applyXpReversal(next, dedupeKey);
          }
          return next;
        },
        { playCompleteOnXpGain: true }
      ),

    adjustGoalNumber: (goalId, delta) =>
      commit(
        (s) => {
          const goal = s.goals.find((g) => g.id === goalId);
          if (!goal) return s;
          const nextHave = Math.max(0, goal.numberTarget.have + delta);
          const isComplete = nextHave >= goal.numberTarget.goal;

          let next: IslandState = {
            ...s,
            goals: s.goals.map((g) =>
              g.id === goalId
                ? {
                    ...g,
                    numberTarget: { ...g.numberTarget, have: nextHave },
                    completedAt: isComplete ? g.completedAt ?? Date.now() : undefined,
                  }
                : g
            ),
          };

          const dedupeKey = `goal-done:${goalId}`;
          if (isComplete) {
            next = applyXpGain(next, dedupeKey, XP_AWARDS.GOAL_MILESTONE, `Goal completed: ${goal.title}`);
          } else {
            next = applyXpReversal(next, dedupeKey);
          }
          return next;
        },
        { playCompleteOnXpGain: true }
      ),

    updateAvatarAndPet: (patch) =>
      commit((s) => ({
        ...s,
        avatarAndPet: { ...s.avatarAndPet, ...patch },
      })),

    addFriendByCode: (code, name) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode || cleanCode.length < 4) {
        return { ok: false, error: 'Enter a valid island code (at least 4 characters).' };
      }
      const existing = get().friends;
      if (cleanCode === existing.myCode) {
        return { ok: false, error: 'That is your own island code!' };
      }
      if (existing.list.some((f) => f.code === cleanCode)) {
        return { ok: false, error: 'This friend is already on your horizon.' };
      }

      const friend: FriendIsland = {
        id: uid('pal'),
        code: cleanCode,
        name: name?.trim() || `Islander ${cleanCode.slice(0, 4)}`,
        xp: 1800,
        level: 4,
        todayWarmth: 64,
        weeklyWarmth: 380,
        petType: 'dog',
        avatarColor: '#8ec5ff',
        warmthSentCount: 0,
      };

      commit((s) => ({
        ...s,
        friends: {
          ...s.friends,
          list: [...s.friends.list, friend],
        },
      }));
      return { ok: true };
    },

    removeFriend: (id) =>
      commit((s) => ({
        ...s,
        friends: {
          ...s.friends,
          list: s.friends.list.filter((f) => f.id !== id),
        },
      })),

    waveAtFriend: (id) =>
      commit((s) => {
        audioEngine.playTap();
        return {
          ...s,
          friends: {
            ...s.friends,
            list: s.friends.list.map((f) =>
              f.id === id ? { ...f, lastWavedAt: new Date().toISOString() } : f
            ),
          },
        };
      }),

    sendWarmthToFriend: (id) =>
      commit((s) => {
        audioEngine.playComplete();
        return {
          ...s,
          friends: {
            ...s.friends,
            list: s.friends.list.map((f) =>
              f.id === id
                ? {
                    ...f,
                    todayWarmth: Math.min(100, f.todayWarmth + 5),
                    warmthSentCount: f.warmthSentCount + 1,
                  }
                : f
            ),
          },
        };
      }),

    updateFriendsSettings: (patch) =>
      commit((s) => ({
        ...s,
        friends: { ...s.friends, ...patch },
      })),

    setAttendanceThreshold: (percent) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          attendanceThresholdPercent: Math.max(50, Math.min(100, Math.round(percent))),
        },
      })),

    addAcademicSubject: (subject) => {
      const id = uid('sub');
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          subjects: [...s.academic.subjects, { ...subject, id }],
        },
      }));
      return id;
    },

    updateAcademicSubject: (id, patch) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          subjects: s.academic.subjects.map((sub) => (sub.id === id ? { ...sub, ...patch } : sub)),
        },
      })),

    deleteAcademicSubject: (id) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          subjects: s.academic.subjects.filter((sub) => sub.id !== id),
          timetable: s.academic.timetable.filter((t) => t.subjectId !== id),
        },
      })),

    addTimetableSlot: (slot) => {
      const id = uid('slot');
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          timetable: [...s.academic.timetable, { ...slot, id }],
        },
      }));
      return id;
    },

    deleteTimetableSlot: (id) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          timetable: s.academic.timetable.filter((t) => t.id !== id),
        },
      })),

    markAttendance: ({ dateKey, subjectId, slotId, status, notes, reason }) =>
      commit(
        (s) => {
          const existing = s.academic.attendanceRecords.find(
            (r) => r.dateKey === dateKey && r.subjectId === subjectId && r.slotId === slotId
          );
          const timestamp = new Date().toISOString();

          let nextRecords: IslandState['academic']['attendanceRecords'];
          if (existing) {
            const audit: AuditEntry = {
              id: uid('aud'),
              timestamp,
              action: 'status_updated',
              previousValue: existing.status,
              newValue: status,
              reason: reason?.trim() || 'Manual update',
            };
            nextRecords = s.academic.attendanceRecords.map((r) =>
              r.id === existing.id
                ? { ...r, status, notes: notes ?? r.notes, auditTrail: [...r.auditTrail, audit] }
                : r
            );
          } else {
            const audit: AuditEntry = {
              id: uid('aud'),
              timestamp,
              action: 'marked',
              newValue: status,
              reason: reason?.trim() || 'Initial attendance entry',
            };
            nextRecords = [
              ...s.academic.attendanceRecords,
              {
                id: uid('att'),
                dateKey,
                subjectId,
                slotId,
                status,
                notes,
                auditTrail: [audit],
              },
            ];
          }

          let next: IslandState = {
            ...s,
            academic: { ...s.academic, attendanceRecords: nextRecords },
          };

          const dedupeKey = `acad-att:${dateKey}:${subjectId}:${slotId ?? 'day'}`;
          if (status === 'present' || status === 'late') {
            next = applyXpGain(
              next,
              dedupeKey,
              XP_AWARDS.ACADEMIC_ATTENDANCE,
              'Academic class attendance'
            );
          } else {
            next = applyXpReversal(next, dedupeKey);
          }

          return next;
        },
        { playCompleteOnXpGain: true }
      ),

    addAcademicAssignment: (assignment) => {
      const id = uid('asg');
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          assignments: [...s.academic.assignments, { ...assignment, id }],
        },
      }));
      return id;
    },

    updateAcademicAssignment: (id, patch) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          assignments: s.academic.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        },
      })),

    deleteAcademicAssignment: (id) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          assignments: s.academic.assignments.filter((a) => a.id !== id),
        },
      })),

    addAcademicExam: (exam) => {
      const id = uid('exm');
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          exams: [...s.academic.exams, { ...exam, id }],
        },
      }));
      return id;
    },

    updateAcademicExam: (id, patch) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          exams: s.academic.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        },
      })),

    deleteAcademicExam: (id) =>
      commit((s) => ({
        ...s,
        academic: {
          ...s.academic,
          exams: s.academic.exams.filter((e) => e.id !== id),
        },
      })),

    renameBankingSubject: (id, name) =>
      commit((s) => ({
        ...s,
        banking: {
          ...s.banking,
          subjects: s.banking.subjects.map((sub) =>
            sub.id === id ? { ...sub, name: name.trim() || sub.name } : sub
          ),
        },
      })),

    setBankingDailyTarget: (minutes) =>
      commit((s) => ({
        ...s,
        banking: {
          ...s.banking,
          dailyTargetMinutes: Math.max(15, Math.min(600, Math.round(minutes))),
        },
      })),

    logBankingSession: (session) => {
      const id = uid('bses');
      commit(
        (s) => {
          const nextState: IslandState = {
            ...s,
            banking: {
              ...s.banking,
              sessions: [{ ...session, id, createdAt: Date.now() }, ...s.banking.sessions],
            },
          };
          return applyXpGain(
            nextState,
            `banking:${id}`,
            XP_AWARDS.BANKING_SESSION,
            `Banking study (${session.durationMinutes}m)`
          );
        },
        { playCompleteOnXpGain: true }
      );
      return id;
    },

    deleteBankingSession: (id) =>
      commit((s) => {
        const nextState: IslandState = {
          ...s,
          banking: {
            ...s.banking,
            sessions: s.banking.sessions.filter((ses) => ses.id !== id),
          },
        };
        return applyXpReversal(nextState, `banking:${id}`);
      }),

    addResearchProject: (project) => {
      const id = uid('res');
      commit((s) => ({
        ...s,
        research: {
          ...s.research,
          projects: [...s.research.projects, { ...project, id }],
        },
      }));
      return id;
    },

    updateResearchProject: (id, patch) =>
      commit((s) => ({
        ...s,
        research: {
          ...s.research,
          projects: s.research.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        },
      })),

    toggleResearchChecklistItem: (projectId, itemId) =>
      commit(
        (s) => {
          const project = s.research.projects.find((p) => p.id === projectId);
          const item = project?.checklist.find((c) => c.id === itemId);
          if (!project || !item) return s;

          const nextDone = !item.done;
          const nextState: IslandState = {
            ...s,
            research: {
              ...s.research,
              projects: s.research.projects.map((p) =>
                p.id === projectId
                  ? {
                      ...p,
                      checklist: p.checklist.map((c) =>
                        c.id === itemId
                          ? {
                              ...c,
                              done: nextDone,
                              completedAt: nextDone ? s.today.dateKey : undefined,
                            }
                          : c
                      ),
                    }
                  : p
              ),
            },
          };

          const dedupeKey = `research-chk:${projectId}:${itemId}`;
          if (nextDone) {
            return applyXpGain(
              nextState,
              dedupeKey,
              XP_AWARDS.RESEARCH_CHECKLIST,
              `Research milestone: ${item.title}`
            );
          }
          audioEngine.playUndo();
          return applyXpReversal(nextState, dedupeKey);
        },
        { playCompleteOnXpGain: true }
      ),

    addResearchChecklistItem: (projectId, title, phase) =>
      commit((s) => ({
        ...s,
        research: {
          ...s.research,
          projects: s.research.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  checklist: [
                    ...p.checklist,
                    { id: uid('rchk'), title: title.trim(), phase: phase.trim() || 'Custom', done: false },
                  ],
                }
              : p
          ),
        },
      })),

    removeResearchChecklistItem: (projectId, itemId) =>
      commit((s) => ({
        ...s,
        research: {
          ...s.research,
          projects: s.research.projects.map((p) =>
            p.id === projectId
              ? { ...p, checklist: p.checklist.filter((c) => c.id !== itemId) }
              : p
          ),
        },
      })),

    startResearchStopwatch: (projectId, workLabel = 'SQLiteVerify Lab Session') =>
      commit((s) => {
        const now = Date.now();
        return {
          ...s,
          research: {
            ...s.research,
            activeSession: {
              id: uid('rsw'),
              projectId,
              startedAt: now,
              accumulatedSeconds: 0,
              running: true,
              lastResumedAt: now,
              workLabel,
            },
          },
        };
      }),

    pauseResearchStopwatch: (nowMs = Date.now()) =>
      commit((s) => {
        const active = s.research.activeSession;
        if (!active || !active.running || !active.lastResumedAt) return s;
        const elapsed = Math.max(0, Math.floor((nowMs - active.lastResumedAt) / 1000));
        return {
          ...s,
          research: {
            ...s.research,
            activeSession: {
              ...active,
              accumulatedSeconds: active.accumulatedSeconds + elapsed,
              running: false,
              lastResumedAt: null,
            },
          },
        };
      }),

    resumeResearchStopwatch: (nowMs = Date.now()) =>
      commit((s) => {
        const active = s.research.activeSession;
        if (!active || active.running) return s;
        return {
          ...s,
          research: {
            ...s.research,
            activeSession: {
              ...active,
              running: true,
              lastResumedAt: nowMs,
            },
          },
        };
      }),

    stopAndSaveResearchStopwatch: (notes, nowMs = Date.now()) =>
      commit(
        (s) => {
          const active = s.research.activeSession;
          if (!active) return s;
          const runningSeconds =
            active.running && active.lastResumedAt
              ? Math.max(0, Math.floor((nowMs - active.lastResumedAt) / 1000))
              : 0;
          const totalSeconds = active.accumulatedSeconds + runningSeconds;
          const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));

          const entryId = uid('ratt');
          const entry: ResearchAttendanceEntry = {
            id: entryId,
            projectId: active.projectId,
            dateKey: getKolkataDateKey(new Date(nowMs)),
            durationMinutes,
            mode: 'stopwatch',
            workDone: active.workLabel,
            notes: notes?.trim() || undefined,
            createdAt: nowMs,
          };

          const nextState: IslandState = {
            ...s,
            research: {
              ...s.research,
              activeSession: null,
              attendanceLedger: [entry, ...s.research.attendanceLedger],
            },
          };

          return applyXpGain(
            nextState,
            `research-ses:${entryId}`,
            XP_AWARDS.RESEARCH_SESSION,
            `Research session (${durationMinutes}m)`
          );
        },
        { playCompleteOnXpGain: true }
      ),

    addManualResearchAttendance: (entry) => {
      const id = uid('ratt');
      commit(
        (s) => {
          const fullEntry: ResearchAttendanceEntry = {
            ...entry,
            id,
            mode: 'manual',
            createdAt: Date.now(),
          };
          const audit: AuditEntry = {
            id: uid('aud'),
            timestamp: new Date().toISOString(),
            action: 'manual_research_entry_added',
            newValue: `${entry.dateKey} (${entry.durationMinutes}m): ${entry.workDone}`,
            reason: 'Manual research attendance log',
          };
          const nextState: IslandState = {
            ...s,
            research: {
              ...s.research,
              attendanceLedger: [fullEntry, ...s.research.attendanceLedger],
              manualEditHistory: [audit, ...s.research.manualEditHistory],
            },
          };
          return applyXpGain(
            nextState,
            `research-ses:${id}`,
            XP_AWARDS.RESEARCH_SESSION,
            `Research log (${entry.durationMinutes}m)`
          );
        },
        { playCompleteOnXpGain: true }
      );
      return id;
    },

    editResearchAttendanceEntry: (id, patch, reason) =>
      commit((s) => {
        const existing = s.research.attendanceLedger.find((e) => e.id === id);
        if (!existing) return s;

        const audit: AuditEntry = {
          id: uid('aud'),
          timestamp: new Date().toISOString(),
          action: 'manual_research_entry_edited',
          previousValue: `${existing.dateKey} (${existing.durationMinutes}m): ${existing.workDone}`,
          newValue: `${patch.dateKey ?? existing.dateKey} (${patch.durationMinutes ?? existing.durationMinutes}m): ${patch.workDone ?? existing.workDone}`,
          reason: reason.trim() || 'Manual correction',
        };

        return {
          ...s,
          research: {
            ...s.research,
            attendanceLedger: s.research.attendanceLedger.map((e) =>
              e.id === id ? { ...e, ...patch } : e
            ),
            manualEditHistory: [audit, ...s.research.manualEditHistory],
          },
        };
      }),

    addJobApplication: (job) => {
      const id = uid('job');
      commit(
        (s) => {
          const nextState: IslandState = {
            ...s,
            career: {
              ...s.career,
              pipeline: [{ ...job, id, updatedAt: Date.now() }, ...s.career.pipeline],
            },
          };
          if (job.stage !== 'Saved') {
            return applyXpGain(
              nextState,
              `career-app:${id}`,
              XP_AWARDS.CAREER_APPLICATION,
              `Applied: ${job.company}`
            );
          }
          return nextState;
        },
        { playCompleteOnXpGain: true }
      );
      return id;
    },

    updateJobApplication: (id, patch) =>
      commit((s) => ({
        ...s,
        career: {
          ...s.career,
          pipeline: s.career.pipeline.map((j) =>
            j.id === id ? { ...j, ...patch, updatedAt: Date.now() } : j
          ),
        },
      })),

    moveJobStage: (id, stage) =>
      commit(
        (s) => {
          const nextState: IslandState = {
            ...s,
            career: {
              ...s.career,
              pipeline: s.career.pipeline.map((j) =>
                j.id === id ? { ...j, stage, updatedAt: Date.now() } : j
              ),
            },
          };
          if (stage === 'Applied') {
            const job = s.career.pipeline.find((j) => j.id === id);
            return applyXpGain(
              nextState,
              `career-app:${id}`,
              XP_AWARDS.CAREER_APPLICATION,
              `Applied: ${job?.company ?? id}`
            );
          }
          return nextState;
        },
        { playCompleteOnXpGain: true }
      ),

    deleteJobApplication: (id) =>
      commit((s) => ({
        ...s,
        career: {
          ...s.career,
          pipeline: s.career.pipeline.filter((j) => j.id !== id),
        },
      })),

    upsertCareerSkill: (skill) =>
      commit((s) => {
        if (skill.id) {
          return {
            ...s,
            career: {
              ...s.career,
              skills: s.career.skills.map((sk) =>
                sk.id === skill.id ? { ...sk, ...skill } : sk
              ),
            },
          };
        }
        return {
          ...s,
          career: {
            ...s.career,
            skills: [...s.career.skills, { ...skill, id: uid('sk') }],
          },
        };
      }),

    deleteCareerSkill: (id) =>
      commit((s) => ({
        ...s,
        career: {
          ...s.career,
          skills: s.career.skills.filter((sk) => sk.id !== id),
        },
      })),

    upsertRoutineBlock: (stage, block) =>
      commit((s) => {
        const key = stage === 'A' ? 'stageABlocks' : 'stageBBlocks';
        const list = s.routine[key];
        const nextList = block.id
          ? list.map((b) => (b.id === block.id ? { ...b, ...block } : b))
          : [...list, { ...block, id: uid('rt') }];
        return {
          ...s,
          routine: { ...s.routine, [key]: nextList },
        };
      }),

    deleteRoutineBlock: (stage, id) =>
      commit((s) => {
        const key = stage === 'A' ? 'stageABlocks' : 'stageBBlocks';
        return {
          ...s,
          routine: {
            ...s.routine,
            [key]: s.routine[key].filter((b) => b.id !== id),
          },
        };
      }),

    applyUpdatedStageBTemplate: () =>
      commit((s) => ({
        ...s,
        routine: {
          ...s.routine,
          stageBBlocks: createDefaultStageBBlocks(),
          stageBTemplateVersion: STAGE_B_TEMPLATE_VERSION,
          stageBUpdateAvailable: false,
        },
      })),

    dismissStageBUpdate: () =>
      commit((s) => ({
        ...s,
        routine: {
          ...s.routine,
          stageBUpdateAvailable: false,
        },
      })),

    addJournalEntry: (entry) => {
      const id = uid('jrn');
      const now = Date.now();
      commit(
        (s) => {
          const nextState: IslandState = {
            ...s,
            journal: [{ ...entry, id, createdAt: now, updatedAt: now }, ...s.journal],
          };
          return applyXpGain(
            nextState,
            `journal:${entry.dateKey}`,
            XP_AWARDS.JOURNAL_ENTRY,
            'Daily journal reflection'
          );
        },
        { playCompleteOnXpGain: true }
      );
      return id;
    },

    updateJournalEntry: (id, patch) =>
      commit((s) => ({
        ...s,
        journal: s.journal.map((j) =>
          j.id === id ? { ...j, ...patch, updatedAt: Date.now() } : j
        ),
      })),

    deleteJournalEntry: (id) =>
      commit((s) => ({
        ...s,
        journal: s.journal.filter((j) => j.id !== id),
      })),

    addPlannerNote: (note) => {
      const id = uid('note');
      const now = Date.now();
      commit((s) => ({
        ...s,
        notes: [{ ...note, id, createdAt: now, updatedAt: now }, ...s.notes],
      }));
      return id;
    },

    updatePlannerNote: (id, patch) =>
      commit((s) => ({
        ...s,
        notes: s.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n
        ),
      })),

    deletePlannerNote: (id) =>
      commit((s) => ({
        ...s,
        notes: s.notes.filter((n) => n.id !== id),
      })),

    setYearLetterBody: (body) =>
      commit((s) => {
        if (s.yearLetter.sealed) return s;
        return {
          ...s,
          yearLetter: { ...s.yearLetter, body },
        };
      }),

    sealYearLetter: () =>
      commit((s) => {
        if (s.yearLetter.sealed) return s;
        audioEngine.playComplete();
        return {
          ...s,
          yearLetter: {
            ...s.yearLetter,
            sealed: true,
            sealedAt: Date.now(),
          },
        };
      }),

    updateSettings: (patch) =>
      commit((s) => {
        const nextSettings = { ...s.settings, ...patch };
        if (patch.musicOn !== undefined) {
          audioEngine.setMusicEnabled(patch.musicOn);
        }
        if (patch.tapSoundsOn !== undefined) {
          audioEngine.setSfxEnabled(patch.tapSoundsOn);
        }
        return {
          ...s,
          settings: nextSettings,
        };
      }),

    setActiveTab: (tab) =>
      commit((s) => ({
        ...s,
        settings: { ...s.settings, activeTab: tab },
      })),
  };
});

// Keep tabs synchronized automatically via localStorage `storage` events
if (typeof window !== 'undefined') {
  subscribeCrossTabSync((raw) => {
    const migrated = migrateIslandState(raw);
    const rolled = checkAndRollover(migrated).state;
    useIslandStore.setState({ ...rolled });
  });
}

export { generateFriendCode };
