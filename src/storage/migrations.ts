import { SCHEMA_VERSION, type IslandState, type Top3Task } from '../types/island';
import { getLevelForXp } from '../utils/xp';
import {
  STAGE_B_TEMPLATE_VERSION,
  createDefaultStageBBlocks,
  createInitialIslandState,
  isLegacyDefaultStageBBlocks,
} from './defaults';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Safely migrates persisted v1/partial/v2 payloads to SCHEMA_VERSION = 2,
 * preserving user data while guaranteeing all required fields exist.
 */
export function migrateIslandState(raw: unknown, now: Date = new Date()): IslandState {
  const base = createInitialIslandState(now);
  if (!isRecord(raw)) return base;

  const rawProfile = isRecord(raw.profile) ? raw.profile : {};
  const rawOnboarding = isRecord(raw.onboarding) ? raw.onboarding : {};
  const rawProgression = isRecord(raw.progression) ? raw.progression : {};
  const rawToday = isRecord(raw.today) ? raw.today : {};
  const rawBuildingData = isRecord(raw.buildingData) ? raw.buildingData : {};
  const rawAvatar = isRecord(raw.avatarAndPet) ? raw.avatarAndPet : {};
  const rawFriends = isRecord(raw.friends) ? raw.friends : {};
  const rawAcademic = isRecord(raw.academic) ? raw.academic : {};
  const rawBanking = isRecord(raw.banking) ? raw.banking : {};
  const rawResearch = isRecord(raw.research) ? raw.research : {};
  const rawCareer = isRecord(raw.career) ? raw.career : {};
  const rawRoutine = isRecord(raw.routine) ? raw.routine : {};
  const rawYearLetter = isRecord(raw.yearLetter) ? raw.yearLetter : {};
  const rawSettings = isRecord(raw.settings) ? raw.settings : {};

  // Support v1 top3 tuple format `[string, boolean][]` or v2 `{ id, text, done }[]`
  let top3 = base.today.top3;
  if (Array.isArray(rawToday.top3)) {
    const normalized: Top3Task[] = [0, 1, 2].map((idx) => {
      const item = rawToday.top3 && (rawToday.top3 as unknown[])[idx];
      if (Array.isArray(item)) {
        return {
          id: `top-${idx + 1}`,
          text: typeof item[0] === 'string' ? item[0] : '',
          done: Boolean(item[1]),
        };
      }
      if (isRecord(item)) {
        return {
          id: typeof item.id === 'string' ? item.id : `top-${idx + 1}`,
          text: typeof item.text === 'string' ? item.text : '',
          done: Boolean(item.done),
        };
      }
      return base.today.top3[idx];
    });
    top3 = [normalized[0], normalized[1], normalized[2]];
  }

  const xp = typeof rawProgression.xp === 'number' && Number.isFinite(rawProgression.xp)
    ? Math.max(0, rawProgression.xp)
    : base.progression.xp;

  const rawFocus = isRecord(rawToday.focusTimer) ? rawToday.focusTimer : {};

  const rawTemplateVersion =
    typeof rawRoutine.stageBTemplateVersion === 'number'
      ? rawRoutine.stageBTemplateVersion
      : 0;
  const hasRawStageB = Array.isArray(rawRoutine.stageBBlocks);

  let migratedStageBBlocks = base.routine.stageBBlocks;
  let stageBTemplateVersion = STAGE_B_TEMPLATE_VERSION;
  let stageBUpdateAvailable = false;

  if (rawTemplateVersion >= STAGE_B_TEMPLATE_VERSION) {
    migratedStageBBlocks = hasRawStageB
      ? (rawRoutine.stageBBlocks as IslandState['routine']['stageBBlocks'])
      : base.routine.stageBBlocks;
    stageBTemplateVersion = rawTemplateVersion;
    stageBUpdateAvailable = Boolean(rawRoutine.stageBUpdateAvailable);
  } else if (
    !hasRawStageB ||
    isLegacyDefaultStageBBlocks(
      rawRoutine.stageBBlocks as IslandState['routine']['stageBBlocks']
    )
  ) {
    migratedStageBBlocks = createDefaultStageBBlocks();
    stageBTemplateVersion = STAGE_B_TEMPLATE_VERSION;
    stageBUpdateAvailable = false;
  } else {
    migratedStageBBlocks = rawRoutine.stageBBlocks as IslandState['routine']['stageBBlocks'];
    stageBTemplateVersion = STAGE_B_TEMPLATE_VERSION;
    stageBUpdateAvailable = true;
  }

  const migrated: IslandState = {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      ...base.profile,
      ...rawProfile,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      identities: Array.isArray(rawProfile.identities)
        ? (rawProfile.identities as string[])
        : base.profile.identities,
      obstacles: Array.isArray(rawProfile.obstacles)
        ? (rawProfile.obstacles as string[])
        : base.profile.obstacles,
    },
    onboarding: {
      ...base.onboarding,
      ...rawOnboarding,
    },
    progression: {
      ...base.progression,
      ...rawProgression,
      xp,
      level: getLevelForXp(xp).level,
      log: isRecord(rawProgression.log)
        ? (rawProgression.log as Record<number, number>)
        : base.progression.log,
      trophies: isRecord(rawProgression.trophies)
        ? { ...base.progression.trophies, ...(rawProgression.trophies as Record<string, boolean>) }
        : base.progression.trophies,
      unlockedItems: Array.isArray(rawProgression.unlockedItems)
        ? (rawProgression.unlockedItems as string[])
        : base.progression.unlockedItems,
      collectedGifts: Array.isArray(rawProgression.collectedGifts)
        ? (rawProgression.collectedGifts as IslandState['progression']['collectedGifts'])
        : base.progression.collectedGifts,
    },
    today: {
      ...base.today,
      ...rawToday,
      habitProgress: isRecord(rawToday.habitProgress)
        ? (rawToday.habitProgress as Record<string, number>)
        : base.today.habitProgress,
      water: typeof rawToday.water === 'number' ? Math.max(0, Math.min(8, rawToday.water)) : 0,
      top3,
      mood: typeof rawToday.mood === 'number' ? (rawToday.mood as IslandState['today']['mood']) : null,
      sleep: typeof rawToday.sleep === 'number' ? Math.max(0, Math.min(14, rawToday.sleep)) : 0,
      focusTimer: {
        ...base.today.focusTimer,
        ...rawFocus,
        history: Array.isArray(rawFocus.history)
          ? (rawFocus.history as IslandState['today']['focusTimer']['history'])
          : base.today.focusTimer.history,
      },
    },
    dailyLogs: isRecord(raw.dailyLogs)
      ? (raw.dailyLogs as IslandState['dailyLogs'])
      : base.dailyLogs,
    habits: Array.isArray(raw.habits) ? (raw.habits as IslandState['habits']) : base.habits,
    calendar: Array.isArray(raw.calendar)
      ? (raw.calendar as IslandState['calendar'])
      : base.calendar,
    goals: Array.isArray(raw.goals) ? (raw.goals as IslandState['goals']) : base.goals,
    lifeWheel: isRecord(raw.lifeWheel)
      ? { ...base.lifeWheel, ...(raw.lifeWheel as Partial<IslandState['lifeWheel']>) }
      : base.lifeWheel,
    buildingData: {
      ...base.buildingData,
      ...rawBuildingData,
      books: Array.isArray(rawBuildingData.books)
        ? (rawBuildingData.books as IslandState['buildingData']['books'])
        : base.buildingData.books,
      weeklyWorkouts:
        Array.isArray(rawBuildingData.weeklyWorkouts) && rawBuildingData.weeklyWorkouts.length === 7
          ? (rawBuildingData.weeklyWorkouts as IslandState['buildingData']['weeklyWorkouts'])
          : base.buildingData.weeklyWorkouts,
      peopleCheckedOn: Array.isArray(rawBuildingData.peopleCheckedOn)
        ? (rawBuildingData.peopleCheckedOn as IslandState['buildingData']['peopleCheckedOn'])
        : base.buildingData.peopleCheckedOn,
      quickAddAmounts:
        Array.isArray(rawBuildingData.quickAddAmounts) && rawBuildingData.quickAddAmounts.length > 0
          ? (rawBuildingData.quickAddAmounts as number[])
          : base.buildingData.quickAddAmounts,
      savingsHistory: Array.isArray(rawBuildingData.savingsHistory)
        ? (rawBuildingData.savingsHistory as IslandState['buildingData']['savingsHistory'])
        : base.buildingData.savingsHistory,
    },
    avatarAndPet: {
      ...base.avatarAndPet,
      ...rawAvatar,
    },
    friends: {
      ...base.friends,
      ...rawFriends,
      mode: 'local',
      list: Array.isArray(rawFriends.list) ? (rawFriends.list as IslandState['friends']['list']) : base.friends.list,
      rewardsClaimed: Array.isArray(rawFriends.rewardsClaimed)
        ? (rawFriends.rewardsClaimed as number[])
        : base.friends.rewardsClaimed,
    },
    academic: {
      ...base.academic,
      ...rawAcademic,
      subjects: Array.isArray(rawAcademic.subjects)
        ? (rawAcademic.subjects as IslandState['academic']['subjects'])
        : base.academic.subjects,
      timetable: Array.isArray(rawAcademic.timetable)
        ? (rawAcademic.timetable as IslandState['academic']['timetable'])
        : base.academic.timetable,
      attendanceRecords: Array.isArray(rawAcademic.attendanceRecords)
        ? (rawAcademic.attendanceRecords as IslandState['academic']['attendanceRecords'])
        : base.academic.attendanceRecords,
      assignments: Array.isArray(rawAcademic.assignments)
        ? (rawAcademic.assignments as IslandState['academic']['assignments'])
        : base.academic.assignments,
      exams: Array.isArray(rawAcademic.exams)
        ? (rawAcademic.exams as IslandState['academic']['exams'])
        : base.academic.exams,
    },
    banking: {
      ...base.banking,
      ...rawBanking,
      subjects:
        Array.isArray(rawBanking.subjects) && rawBanking.subjects.length > 0
          ? (rawBanking.subjects as IslandState['banking']['subjects'])
          : base.banking.subjects,
      sessions: Array.isArray(rawBanking.sessions)
        ? (rawBanking.sessions as IslandState['banking']['sessions'])
        : base.banking.sessions,
    },
    research: {
      ...base.research,
      ...rawResearch,
      projects:
        Array.isArray(rawResearch.projects) && rawResearch.projects.length > 0
          ? (rawResearch.projects as IslandState['research']['projects'])
          : base.research.projects,
      attendanceLedger: Array.isArray(rawResearch.attendanceLedger)
        ? (rawResearch.attendanceLedger as IslandState['research']['attendanceLedger'])
        : base.research.attendanceLedger,
      manualEditHistory: Array.isArray(rawResearch.manualEditHistory)
        ? (rawResearch.manualEditHistory as IslandState['research']['manualEditHistory'])
        : base.research.manualEditHistory,
    },
    career: {
      ...base.career,
      ...rawCareer,
      targetRoles: Array.isArray(rawCareer.targetRoles)
        ? (rawCareer.targetRoles as string[])
        : base.career.targetRoles,
      preferredLocations: Array.isArray(rawCareer.preferredLocations)
        ? (rawCareer.preferredLocations as string[])
        : base.career.preferredLocations,
      pipeline: Array.isArray(rawCareer.pipeline)
        ? (rawCareer.pipeline as IslandState['career']['pipeline'])
        : base.career.pipeline,
      skills:
        Array.isArray(rawCareer.skills) && rawCareer.skills.length > 0
          ? (rawCareer.skills as IslandState['career']['skills'])
          : base.career.skills,
    },
    routine: {
      ...base.routine,
      ...rawRoutine,
      stageABlocks: Array.isArray(rawRoutine.stageABlocks)
        ? (rawRoutine.stageABlocks as IslandState['routine']['stageABlocks'])
        : base.routine.stageABlocks,
      stageBBlocks: migratedStageBBlocks,
      overridesByDate: isRecord(rawRoutine.overridesByDate)
        ? (rawRoutine.overridesByDate as IslandState['routine']['overridesByDate'])
        : base.routine.overridesByDate,
      stageBTemplateVersion,
      stageBUpdateAvailable,
    },
    journal: Array.isArray(raw.journal) ? (raw.journal as IslandState['journal']) : base.journal,
    notes: Array.isArray(raw.notes) ? (raw.notes as IslandState['notes']) : base.notes,
    xpLedger: Array.isArray(raw.xpLedger) ? (raw.xpLedger as IslandState['xpLedger']) : base.xpLedger,
    yearLetter: {
      ...base.yearLetter,
      ...rawYearLetter,
      unlockDate:
        typeof rawYearLetter.unlockDate === 'string'
          ? rawYearLetter.unlockDate
          : base.yearLetter.unlockDate,
    },
    settings: {
      ...base.settings,
      ...rawSettings,
    },
  };

  return migrated;
}
