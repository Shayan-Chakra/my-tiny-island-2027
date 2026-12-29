import type { BeachGiftId, BuildingId, IslandState, TrophyId } from '../types/island';

export interface LevelDef {
  level: number;
  name: string;
  xp: number;
  unlocks: string;
}

export const LEVELS: LevelDef[] = [
  { level: 1, name: 'Frozen', xp: 0, unlocks: 'Campfire & tent' },
  { level: 2, name: 'First Light', xp: 150, unlocks: 'Your home' },
  { level: 3, name: 'Campfire', xp: 450, unlocks: 'Pine grove & warm paths' },
  { level: 4, name: 'Early Dawn', xp: 1000, unlocks: 'Upper hill tier & steps' },
  { level: 5, name: 'Harbor', xp: 2500, unlocks: 'The library & The gym' },
  { level: 6, name: 'Boardwalk', xp: 4500, unlocks: 'Wooden dock & neighbor cottages' },
  { level: 7, name: 'Garden Town', xp: 7500, unlocks: 'The café & cherry blossoms' },
  { level: 8, name: 'Golden Hour', xp: 12000, unlocks: 'The observatory' },
  { level: 9, name: 'Hillside', xp: 18000, unlocks: 'The greenhouse & Windmill' },
  { level: 10, name: 'Skyline', xp: 26000, unlocks: 'The lighthouse' },
  { level: 11, name: 'Festival', xp: 35000, unlocks: 'Glowing Ferris Wheel' },
  { level: 12, name: 'Legend', xp: 45000, unlocks: 'Full 2027 Island Town' },
];

export const BUILDING_THRESHOLDS: Record<BuildingId, number> = {
  home: 150,
  library: 2500,
  gym: 2500,
  cafe: 7500,
  sky: 12000,
  money: 18000,
  goal: 26000,
};

export const LANDMARK_THRESHOLDS = {
  windmill: 18000,
  ferrisWheel: 35000,
  legend: 45000,
} as const;

export interface BuildingMeta {
  id: BuildingId;
  name: string;
  unlockXp: number;
  unlockLevel: number;
  subtitle: string;
  accentColor: string;
}

export const BUILDINGS_CATALOG: BuildingMeta[] = [
  {
    id: 'home',
    name: 'Your home',
    unlockXp: 150,
    unlockLevel: 2,
    subtitle: 'Sleep & daily home habits',
    accentColor: '#e8604c',
  },
  {
    id: 'library',
    name: 'The library',
    unlockXp: 2500,
    unlockLevel: 5,
    subtitle: 'Bookshelf & study reading',
    accentColor: '#5b83c9',
  },
  {
    id: 'gym',
    name: 'The gym',
    unlockXp: 2500,
    unlockLevel: 5,
    subtitle: 'Weekly workout grid',
    accentColor: '#3f9a9a',
  },
  {
    id: 'cafe',
    name: 'The café',
    unlockXp: 7500,
    unlockLevel: 7,
    subtitle: 'People you checked on',
    accentColor: '#e8604c',
  },
  {
    id: 'sky',
    name: 'The observatory',
    unlockXp: 12000,
    unlockLevel: 8,
    subtitle: '28-night warmth constellation',
    accentColor: '#b9a2ff',
  },
  {
    id: 'money',
    name: 'The greenhouse',
    unlockXp: 18000,
    unlockLevel: 9,
    subtitle: 'INR savings jar & money habits',
    accentColor: '#4fc1b2',
  },
  {
    id: 'goal',
    name: 'The lighthouse',
    unlockXp: 26000,
    unlockLevel: 10,
    subtitle: 'Primary 2027 lighthouse goal',
    accentColor: '#ffd15c',
  },
];

export const XP_AWARDS = {
  HABIT_BINARY: 20,
  HABIT_INCREMENT: 5,
  WATER_GLASS: 5,
  TOP3_TASK: 15,
  MOOD_LOG: 5,
  SLEEP_LOG: 10,
  BOOK_FINISHED: 60,
  GOAL_MILESTONE: 100,
  BEACH_CHEST: 200,
  // Supplementary life-track actions
  ACADEMIC_ATTENDANCE: 10,
  BANKING_SESSION: 20,
  RESEARCH_CHECKLIST: 30,
  RESEARCH_SESSION: 25,
  CAREER_APPLICATION: 20,
  JOURNAL_ENTRY: 15,
} as const;

export function grow(xp: number): number {
  const safe = Math.max(0, xp);
  return Math.min(1, Math.pow(safe / 45000, 0.55));
}

export function getLevelForXp(xp: number): LevelDef {
  let current = LEVELS[0];
  for (const lvl of LEVELS) {
    if (xp >= lvl.xp) current = lvl;
  }
  return current;
}

export function getNextLevel(xp: number): LevelDef | null {
  const current = getLevelForXp(xp);
  return LEVELS.find((l) => l.level === current.level + 1) ?? null;
}

export function isBuildingUnlocked(buildingId: BuildingId, xp: number): boolean {
  return xp >= BUILDING_THRESHOLDS[buildingId];
}

export interface TrophyDef {
  id: TrophyId;
  name: string;
  description: string;
  icon: string;
  unlockHint?: string;
}

export const TROPHIES_CATALOG: TrophyDef[] = [
  { id: 'firstLight', name: 'First light', description: 'Reach Level 2 (150 XP) and unlock Your home.', icon: '🕯️' },
  { id: 'wholeIsland', name: 'Whole island', description: 'Reach 100 Warmth in a single day.', icon: '☀️' },
  { id: 'hydrated', name: 'Hydrated', description: 'Drink all 8 glasses of water in one day.', icon: '💧' },
  { id: 'sevenBright', name: 'Seven bright days', description: 'Log 7 days with warmth 50 or higher.', icon: '🌟' },
  { id: 'bookworm', name: 'Bookworm', description: 'Finish 5 books in The Library.', icon: '📚', unlockHint: 'Unlocks Graduation cap' },
  { id: 'goodFriend', name: 'Good friend', description: 'Check on 5 people in The Café.', icon: '☕' },
  { id: 'myCrew', name: 'My crew', description: 'Add 3 friends across the water.', icon: '⛵' },
  { id: 'cleanSweep', name: 'Clean sweep', description: 'Finish every daily habit and Top 3 task in one day.', icon: '✨' },
  { id: 'beachcomber', name: 'Beachcomber', description: 'Collect all 6 washed-up beach gifts.', icon: '🐚' },
  { id: 'wellRested', name: 'Well rested', description: 'Log 8 or more hours of sleep.', icon: '🌙' },
  { id: 'milestone', name: 'Milestone', description: 'Complete a goal step or reach a goal target.', icon: '🚩' },
  { id: 'lockedIn', name: 'Locked in', description: 'Finish a 25-minute Lock In focus session.', icon: '🎧', unlockHint: 'Unlocks Headphones' },
  { id: 'dearMe', name: 'Dear me', description: 'Seal your letter to December you.', icon: '💌' },
  { id: 'thirtyDays', name: 'Thirty days', description: 'Log 30 days with warmth 50 or higher.', icon: '🔥' },
  { id: 'legend', name: 'Legend', description: 'Reach Level 12 (45,000 XP).', icon: '👑', unlockHint: 'Unlocks Starlight halo' },
];

export interface ClosetItemDef {
  id: string;
  name: string;
  starter: boolean;
  unlockType: 'starter' | 'level' | 'trophy' | 'friend' | 'beach';
  unlockRequirement?: number | TrophyId | BeachGiftId;
  unlockLabel: string;
}

export const OUTFITS_CATALOG: ClosetItemDef[] = [
  { id: 'hoodie', name: 'Hoodie', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'tshirt', name: 'T-shirt', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'button', name: 'Button shirt', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'jersey', name: 'Jersey', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'biker', name: 'Biker jacket', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'puffer', name: 'Puffer vest', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'overalls', name: 'Overalls', starter: false, unlockType: 'level', unlockRequirement: 2, unlockLabel: 'Reach Level 2' },
  { id: 'cardigan', name: 'Cozy cardigan', starter: false, unlockType: 'level', unlockRequirement: 3, unlockLabel: 'Reach Level 3' },
  { id: 'trench', name: 'Trench coat', starter: false, unlockType: 'level', unlockRequirement: 4, unlockLabel: 'Reach Level 4' },
  { id: 'varsity', name: 'Varsity jacket', starter: false, unlockType: 'level', unlockRequirement: 5, unlockLabel: 'Reach Level 5' },
  { id: 'kimono', name: 'Lounge robe', starter: false, unlockType: 'level', unlockRequirement: 6, unlockLabel: 'Reach Level 6' },
  { id: 'parka', name: 'Winter parka', starter: false, unlockType: 'level', unlockRequirement: 7, unlockLabel: 'Reach Level 7' },
  { id: 'apron', name: 'Café apron', starter: false, unlockType: 'trophy', unlockRequirement: 'goodFriend', unlockLabel: 'Good friend trophy' },
  { id: 'blazer', name: 'Sharp blazer', starter: false, unlockType: 'level', unlockRequirement: 8, unlockLabel: 'Reach Level 8' },
  { id: 'tracksuit', name: 'Tracksuit', starter: false, unlockType: 'trophy', unlockRequirement: 'cleanSweep', unlockLabel: 'Clean sweep trophy' },
  { id: 'labcoat', name: 'Forensic coat', starter: false, unlockType: 'trophy', unlockRequirement: 'bookworm', unlockLabel: 'Bookworm trophy' },
  { id: 'astronaut', name: 'Stargazer suit', starter: false, unlockType: 'level', unlockRequirement: 9, unlockLabel: 'Reach Level 9' },
  { id: 'gardener', name: 'Greenhouse kit', starter: false, unlockType: 'level', unlockRequirement: 10, unlockLabel: 'Reach Level 10' },
  { id: 'bestfriends', name: 'Best friends tee', starter: false, unlockType: 'friend', unlockRequirement: 1, unlockLabel: 'Add 1 friend' },
  { id: 'lighthouse', name: 'Keeper coat', starter: false, unlockType: 'level', unlockRequirement: 11, unlockLabel: 'Reach Level 11' },
  { id: 'legendcape', name: 'Legend cape', starter: false, unlockType: 'level', unlockRequirement: 12, unlockLabel: 'Reach Level 12' },
];

export const HATS_CATALOG: ClosetItemDef[] = [
  { id: 'none', name: 'No hat', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'beanie', name: 'Beanie', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'cap', name: 'Baseball cap', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'bucket', name: 'Bucket hat', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'beret', name: 'Beret', starter: false, unlockType: 'level', unlockRequirement: 3, unlockLabel: 'Reach Level 3' },
  { id: 'visor', name: 'Sport visor', starter: false, unlockType: 'level', unlockRequirement: 4, unlockLabel: 'Reach Level 4' },
  { id: 'gradcap', name: 'Graduation cap', starter: false, unlockType: 'trophy', unlockRequirement: 'bookworm', unlockLabel: 'Finish 5 books' },
  { id: 'headphones', name: 'Headphones', starter: false, unlockType: 'trophy', unlockRequirement: 'lockedIn', unlockLabel: 'Finish Lock in' },
  { id: 'heartband', name: 'Heart headband', starter: false, unlockType: 'friend', unlockRequirement: 3, unlockLabel: 'Add 3 friends' },
  { id: 'chef', name: 'Baker hat', starter: false, unlockType: 'level', unlockRequirement: 6, unlockLabel: 'Reach Level 6' },
  { id: 'flower', name: 'Flower crown', starter: false, unlockType: 'level', unlockRequirement: 7, unlockLabel: 'Reach Level 7' },
  { id: 'cowboy', name: 'Sun hat', starter: false, unlockType: 'level', unlockRequirement: 8, unlockLabel: 'Reach Level 8' },
  { id: 'wizard', name: 'Star hat', starter: false, unlockType: 'level', unlockRequirement: 9, unlockLabel: 'Reach Level 9' },
  { id: 'sailor', name: 'Sailor cap', starter: false, unlockType: 'beach', unlockRequirement: 'sailboat', unlockLabel: 'Beach gift' },
  { id: 'crown', name: 'Gold crown', starter: false, unlockType: 'beach', unlockRequirement: 'crown', unlockLabel: 'Beach gift' },
  { id: 'party', name: 'Party hat', starter: false, unlockType: 'beach', unlockRequirement: 'party', unlockLabel: 'Beach gift' },
  { id: 'halo', name: 'Starlight halo', starter: false, unlockType: 'trophy', unlockRequirement: 'legend', unlockLabel: 'Legend trophy' },
];

export const EXTRAS_CATALOG: ClosetItemDef[] = [
  { id: 'none', name: 'None', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'glasses', name: 'Round glasses', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'scarf', name: 'Warm scarf', starter: true, unlockType: 'starter', unlockLabel: 'Unlocked' },
  { id: 'sunglasses', name: 'Shades', starter: false, unlockType: 'level', unlockRequirement: 3, unlockLabel: 'Reach Level 3' },
  { id: 'backpack', name: 'Explorer pack', starter: false, unlockType: 'level', unlockRequirement: 4, unlockLabel: 'Reach Level 4' },
  { id: 'book', name: 'Hardcover book', starter: false, unlockType: 'level', unlockRequirement: 5, unlockLabel: 'Reach Level 5' },
  { id: 'coffee', name: 'Iced latte', starter: false, unlockType: 'level', unlockRequirement: 7, unlockLabel: 'Reach Level 7' },
  { id: 'camera', name: 'Field camera', starter: false, unlockType: 'level', unlockRequirement: 8, unlockLabel: 'Reach Level 8' },
  { id: 'magnifier', name: 'Forensic lens', starter: false, unlockType: 'trophy', unlockRequirement: 'milestone', unlockLabel: 'Milestone trophy' },
  { id: 'balloons', name: 'Balloons', starter: false, unlockType: 'friend', unlockRequirement: 5, unlockLabel: 'Add 5 friends' },
  { id: 'lantern', name: 'Tiny lantern', starter: false, unlockType: 'level', unlockRequirement: 10, unlockLabel: 'Reach Level 10' },
  { id: 'wings', name: 'Paper wings', starter: false, unlockType: 'trophy', unlockRequirement: 'wholeIsland', unlockLabel: '100 Warmth day' },
];

export const PETS_CATALOG: Array<{ id: 'dog' | 'cat' | 'bunny' | 'fox' | 'penguin' | 'none'; name: string; defaultName: string; icon: string }> = [
  { id: 'dog', name: 'Dog', defaultName: 'Sunny', icon: '🐶' },
  { id: 'cat', name: 'Cat', defaultName: 'Miso', icon: '🐱' },
  { id: 'bunny', name: 'Bunny', defaultName: 'Clover', icon: '🐰' },
  { id: 'fox', name: 'Fox', defaultName: 'Maple', icon: '🦊' },
  { id: 'penguin', name: 'Penguin', defaultName: 'Pebble', icon: '🐧' },
  { id: 'none', name: 'Nobody, just me', defaultName: '', icon: '🏝️' },
];

export const BEACH_GIFTS_CATALOG: Array<{ id: BeachGiftId; name: string; description: string; icon: string }> = [
  { id: 'swan', name: 'Flamingo float', description: 'A bright pink floatie drifting in the cove.', icon: '🦩' },
  { id: 'sailboat', name: 'Wooden sailboat', description: 'Anchored gently beside your wooden dock.', icon: '⛵' },
  { id: 'crown', name: 'Gold crown', description: 'A shiny treasure for your avatar closet.', icon: '👑' },
  { id: 'umbrella', name: 'Beach umbrella', description: 'Sunny stripes & towel on the warm sand.', icon: '🏖️' },
  { id: 'balloon', name: 'Hot air balloon', description: 'Floats gently above the hillside.', icon: '🎈' },
  { id: 'party', name: 'Party hat', description: 'Ready for a level-up celebration.', icon: '🥳' },
];

export function isClosetItemUnlocked(item: ClosetItemDef, state: IslandState): boolean {
  if (item.starter) return true;
  if (state.progression.unlockedItems.includes(item.id)) return true;

  switch (item.unlockType) {
    case 'level':
      return state.progression.level >= Number(item.unlockRequirement ?? 99);
    case 'trophy':
      return Boolean(state.progression.trophies[item.unlockRequirement as TrophyId]);
    case 'friend':
      return state.friends.list.length >= Number(item.unlockRequirement ?? 99);
    case 'beach':
      return state.progression.collectedGifts.includes(item.unlockRequirement as BeachGiftId);
    default:
      return false;
  }
}

export function evaluateTrophies(state: IslandState, currentWarmth: number): TrophyId[] {
  const newlyEarned: TrophyId[] = [];
  const check = (id: TrophyId, condition: boolean) => {
    if (condition && !state.progression.trophies[id]) {
      newlyEarned.push(id);
    }
  };

  const brightDays = Object.values(state.progression.log).filter((w) => w >= 50).length;
  const finishedBooks = state.buildingData.books.filter((b) => b.finished).length;
  const allHabitsDone =
    state.habits.length > 0 &&
    state.habits.every((h) => (state.today.habitProgress[h.id] ?? 0) >= h.target);
  const allTop3Done = state.today.top3.every((t) => t.done && t.text.trim().length > 0);
  const anyGoalMilestone = state.goals.some(
    (g) =>
      Boolean(g.completedAt) ||
      g.steps.some((s) => s.done) ||
      (g.measureMode === 'number' && g.numberTarget.have > 0)
  );

  check('firstLight', state.progression.xp >= 150 || state.progression.level >= 2);
  check('wholeIsland', currentWarmth >= 100);
  check('hydrated', state.today.water >= 8);
  check('sevenBright', brightDays >= 7);
  check('bookworm', finishedBooks >= 5);
  check('goodFriend', state.buildingData.peopleCheckedOn.length >= 5);
  check('myCrew', state.friends.list.length >= 3);
  check('cleanSweep', allHabitsDone && allTop3Done);
  check('beachcomber', state.progression.collectedGifts.length >= 6);
  check('wellRested', state.today.sleep >= 8);
  check('milestone', anyGoalMilestone);
  check('lockedIn', state.today.focusTimer.completedCount >= 1);
  check('dearMe', state.yearLetter.sealed);
  check('thirtyDays', brightDays >= 30);
  check('legend', state.progression.xp >= 45000 || state.progression.level >= 12);

  return newlyEarned;
}
