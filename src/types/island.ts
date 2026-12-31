export const SCHEMA_VERSION = 2 as const;

export type BuildingId =
  | 'home'
  | 'library'
  | 'gym'
  | 'cafe'
  | 'sky'
  | 'money'
  | 'goal';

export type LifeCategory =
  | 'Home'
  | 'Body'
  | 'Mind'
  | 'Money'
  | 'School'
  | 'People'
  | 'Work'
  | 'Fun';

export const LIFE_CATEGORIES: LifeCategory[] = [
  'Home',
  'Body',
  'Mind',
  'Money',
  'School',
  'People',
  'Work',
  'Fun',
];

export type AppTab =
  | 'today'
  | 'cal'
  | 'goals'
  | 'isle'
  | 'pals'
  | 'year'
  | 'academic'
  | 'banking'
  | 'research'
  | 'career'
  | 'routine'
  | 'notes';

export type MoodLevel = 0 | 1 | 2 | 3 | 4;

export type PetType = 'dog' | 'cat' | 'bunny' | 'fox' | 'penguin' | 'none';

export type BeachGiftId =
  | 'swan'
  | 'sailboat'
  | 'crown'
  | 'umbrella'
  | 'balloon'
  | 'party';

export type TrophyId =
  | 'firstLight'
  | 'wholeIsland'
  | 'hydrated'
  | 'sevenBright'
  | 'bookworm'
  | 'goodFriend'
  | 'myCrew'
  | 'cleanSweep'
  | 'beachcomber'
  | 'wellRested'
  | 'milestone'
  | 'lockedIn'
  | 'dearMe'
  | 'thirtyDays'
  | 'legend';

export type ThemeMode = 'auto' | 'day' | 'night';
export type VisualTheme = 'cold' | 'warm' | 'dawn' | 'glow';

export interface ProfileState {
  name: string;
  year: number;
  timezone: 'Asia/Kolkata';
  currency: 'INR';
  identities: string[];
  obstacles: string[];
  createdAt: number;
}

export interface OnboardingState {
  completed: boolean;
  step: number;
  introSeen: boolean;
  completedAt?: number;
}

export interface ProgressionState {
  xp: number;
  level: number; // 1..12
  dayIndex: number; // 0 in pre-2027 prep, 1..365 during 2027
  log: Record<number, number>; // dayIndex (1..365) -> warmth (0..100)
  trophies: Record<TrophyId, boolean>;
  unlockedItems: string[];
  collectedGifts: BeachGiftId[];
  hasBeachChest: boolean;
}

export interface Top3Task {
  id: string;
  text: string;
  done: boolean;
}

export interface FocusSession {
  id: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  completed: boolean;
  label?: string;
}

export interface FocusTimerState {
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  endTimestamp: number | null;
  completedCount: number;
  history: FocusSession[];
}

export interface TodayState {
  dateKey: string; // YYYY-MM-DD in Asia/Kolkata
  habitProgress: Record<string, number>;
  water: number; // 0..8
  top3: [Top3Task, Top3Task, Top3Task];
  mood: MoodLevel | null;
  sleep: number; // hours 0..14
  focusTimer: FocusTimerState;
}

export interface DailyLogSnapshot {
  dateKey: string;
  dayIndex: number;
  warmth: number;
  habitsDone: number;
  habitsTotal: number;
  water: number;
  top3Done: number;
  mood: MoodLevel | null;
  sleep: number;
  xpEarned: number;
}

export interface Habit {
  id: string;
  name: string;
  icon: string;
  customImage?: string;
  color: string;
  rewardIcon: string;
  buildingId: BuildingId;
  mode: 'check' | 'count';
  target: number;
  unit: string;
  step: number;
  streak: number;
  lastCompletedDate?: string;
}

export type CalendarEventSource =
  | 'manual'
  | 'nlp'
  | 'preset'
  | 'routine'
  | 'academic'
  | 'banking'
  | 'research'
  | 'career';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  endTime?: string; // HH:mm
  durationMinutes?: number;
  category?: LifeCategory | string;
  source: CalendarEventSource;
  rrule?: string;
  reminder: boolean;
  notes?: string;
  completed?: boolean;
}

export interface GoalStep {
  id: string;
  text: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  category: LifeCategory;
  icon: string;
  customImage?: string;
  deadline: string; // YYYY-MM-DD
  measureMode: 'steps' | 'number';
  steps: GoalStep[];
  numberTarget: {
    have: number;
    goal: number;
    unit: string;
  };
  visual: 'flower' | 'mountain' | 'rocket';
  why: string;
  createdAt: number;
  completedAt?: number;
}

export type LifeWheelScores = Record<LifeCategory, number>;

export interface BookItem {
  id: string;
  title: string;
  author?: string;
  finished: boolean;
  color: string;
  addedAt: string;
  finishedAt?: string;
}

export interface PersonCheckIn {
  id: string;
  name: string;
  lastCheckedAt: string; // YYYY-MM-DD
  count: number;
  color: string;
}

export interface SavingsEntry {
  id: string;
  amount: number; // INR
  note?: string;
  timestamp: string;
}

export interface BuildingDataState {
  books: BookItem[];
  weeklyWorkouts: [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
  peopleCheckedOn: PersonCheckIn[];
  savedAmount: number;
  saveGoal: number;
  quickAddAmounts: number[]; // [100, 500, 1000] INR
  savingsHistory: SavingsEntry[];
}

export interface AvatarAndPetState {
  gender: 'guy' | 'girl';
  skin: string;
  hair: string;
  hairColor: string;
  face: string;
  beard: string;
  outfit: string;
  outfitColor: string;
  hat: string;
  extra: string;
  petType: PetType;
  petName: string;
}

export interface FriendIsland {
  id: string;
  code: string;
  name: string;
  xp: number;
  level: number;
  todayWarmth: number;
  weeklyWarmth: number;
  petType: PetType;
  avatarColor: string;
  lastWavedAt?: string;
  warmthSentCount: number;
}

export interface FriendsState {
  mode: 'local';
  myCode: string;
  list: FriendIsland[];
  visibility: 'friends' | 'me';
  hideColdDays: boolean;
  showFriendIslands: boolean;
  weeklyRaceOptIn: boolean;
  rewardsClaimed: number[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
}

export interface AcademicSubject {
  id: string;
  code: string;
  name: string;
  credits: number;
  faculty?: string;
  type: 'theory' | 'practical' | 'seminar';
  color: string;
}

export interface TimetableSlot {
  id: string;
  subjectId: string;
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun .. 6 = Sat
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  room?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused' | 'cancelled';

export interface AttendanceRecord {
  id: string;
  dateKey: string; // YYYY-MM-DD
  subjectId: string;
  slotId?: string;
  status: AttendanceStatus;
  notes?: string;
  auditTrail: AuditEntry[];
}

export interface AcademicAssignment {
  id: string;
  subjectId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  status: 'todo' | 'in_progress' | 'submitted' | 'graded';
  marksObtained?: number;
  maxMarks?: number;
  notes?: string;
}

export interface AcademicExam {
  id: string;
  subjectId: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string;
  syllabus?: string;
  room?: string;
  score?: number;
  maxScore?: number;
}

export interface AcademicState {
  program: string;
  semesterLabel: string;
  startDate: string; // '2027-01-19'
  attendanceThresholdPercent: number;
  subjects: AcademicSubject[];
  timetable: TimetableSlot[];
  attendanceRecords: AttendanceRecord[];
  assignments: AcademicAssignment[];
  exams: AcademicExam[];
}

export interface BankingSubject {
  id: string;
  name: string; // Configurable 'Banking Subject 1'..'Banking Subject 5'
  color: string;
  targetWeightPercent: number;
}

export interface BankingSession {
  id: string;
  dateKey: string; // YYYY-MM-DD
  subjectId: string;
  durationMinutes: number;
  topics: string[];
  chapters: string[];
  questionsAttempted: number;
  questionsCorrect: number;
  pyqsSolved: number;
  mocksCompleted: number;
  accuracyPercent: number;
  mistakesCount: number;
  mistakeNotes?: string;
  revisionsCount: number;
  notes?: string;
  createdAt: number;
}

export interface BankingState {
  subjects: BankingSubject[];
  dailyTargetMinutes: number; // default 60
  sessions: BankingSession[];
}

export interface ResearchChecklistItem {
  id: string;
  title: string;
  phase: string;
  done: boolean;
  notes?: string;
  completedAt?: string;
}

export interface ResearchProject {
  id: string;
  title: string;
  domain: string;
  startDate: string; // '2027-01-19'
  status: 'planned' | 'active' | 'analysis' | 'writing' | 'completed';
  summary: string;
  checklist: ResearchChecklistItem[];
}

export interface ResearchAttendanceEntry {
  id: string;
  projectId: string;
  dateKey: string;
  startTime?: string;
  endTime?: string;
  durationMinutes: number;
  mode: 'stopwatch' | 'manual';
  workDone: string;
  notes?: string;
  createdAt: number;
}

export interface ResearchStopwatchSession {
  id: string;
  projectId: string;
  startedAt: number; // epoch ms
  accumulatedSeconds: number;
  running: boolean;
  lastResumedAt: number | null;
  workLabel: string;
}

export interface ResearchState {
  projects: ResearchProject[];
  attendanceLedger: ResearchAttendanceEntry[];
  activeSession: ResearchStopwatchSession | null;
  manualEditHistory: AuditEntry[];
}

export type JobPipelineStage =
  | 'Saved'
  | 'Preparing'
  | 'Applied'
  | 'Assessment'
  | 'Interview 1'
  | 'Interview 2+'
  | 'Offer'
  | 'Rejected'
  | 'Withdrawn';

export const JOB_PIPELINE_STAGES: JobPipelineStage[] = [
  'Saved',
  'Preparing',
  'Applied',
  'Assessment',
  'Interview 1',
  'Interview 2+',
  'Offer',
  'Rejected',
  'Withdrawn',
];

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  domain: 'Cybersecurity' | 'Digital Forensics' | 'AppSec' | 'SOC' | 'InfoSec' | 'Other';
  location: string;
  remoteType: 'Kolkata' | 'Remote' | 'Relocation' | 'Hybrid';
  stage: JobPipelineStage;
  appliedDate?: string;
  nextFollowUp?: string;
  salaryRangeInr?: string;
  url?: string;
  notes?: string;
  updatedAt: number;
}

export interface CareerSkill {
  id: string;
  name: string;
  category: 'Digital Forensics' | 'Network & Recon' | 'AppSec & Web' | 'Exploitation & Auth' | 'Programming & Data' | 'SIEM & Utility';
  status: 'used' | 'planned';
  proficiency: 1 | 2 | 3 | 4 | 5;
  notes?: string;
}

export interface CareerState {
  targetRoles: string[];
  preferredLocations: string[];
  pipeline: JobApplication[];
  skills: CareerSkill[];
}

export interface RoutineBlock {
  id: string;
  title: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  category: 'college' | 'research' | 'banking' | 'career' | 'rest' | 'dinner' | 'habit' | 'other';
  editable: boolean;
  daysOfWeek?: number[]; // 0..6, omit for all days
  notes?: string;
  collegeType?: 'class' | 'research' | 'seminar';
  attendanceReminder?: string;
  isMilestone?: boolean;
  isOvernight?: boolean;
  fixed?: boolean;
}

export interface RoutineConflict {
  blockAId: string;
  blockBId: string;
  blockATitle: string;
  blockBTitle: string;
  overlapStart: string;
  overlapEnd: string;
}

export interface RoutineState {
  stageAEndDate: string; // '2027-01-18'
  stageABlocks: RoutineBlock[];
  stageBBlocks: RoutineBlock[];
  overridesByDate: Record<string, RoutineBlock[]>;
  stageBTemplateVersion?: number;
  stageBUpdateAvailable?: boolean;
}

export interface JournalEntry {
  id: string;
  dateKey: string;
  title: string;
  body: string;
  mood: MoodLevel | null;
  tags: string[];
  linkedTrack?: 'General' | 'SQLiteVerify' | 'Banking' | 'College' | 'Career';
  createdAt: number;
  updatedAt: number;
}

export type NoteLinkTarget = 'SQLiteVerify' | 'Banking' | 'College' | 'Career' | 'General';

export interface PlannerNote {
  id: string;
  title: string;
  content: string;
  linkedTo: NoteLinkTarget;
  pinned: boolean;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface XpLedgerEntry {
  id: string;
  dedupeKey: string;
  source: string;
  amount: number;
  dateKey: string;
  timestamp: number;
  reversed?: boolean;
  reversedAt?: number;
}

export interface YearLetterState {
  body: string;
  sealed: boolean;
  sealedAt?: number;
  unlockDate: string; // '2027-12-31'
}

export interface SettingsState {
  themeMode: ThemeMode;
  musicOn: boolean;
  tapSoundsOn: boolean;
  hideIsland: boolean;
  activeTab: AppTab;
  showAllCloset: boolean;
}

export interface IslandState {
  schemaVersion: typeof SCHEMA_VERSION;
  profile: ProfileState;
  onboarding: OnboardingState;
  progression: ProgressionState;
  today: TodayState;
  dailyLogs: Record<string, DailyLogSnapshot>;
  habits: Habit[];
  calendar: CalendarEvent[];
  goals: Goal[];
  lifeWheel: LifeWheelScores;
  buildingData: BuildingDataState;
  avatarAndPet: AvatarAndPetState;
  friends: FriendsState;
  academic: AcademicState;
  banking: BankingState;
  research: ResearchState;
  career: CareerState;
  routine: RoutineState;
  journal: JournalEntry[];
  notes: PlannerNote[];
  xpLedger: XpLedgerEntry[];
  yearLetter: YearLetterState;
  settings: SettingsState;
}
