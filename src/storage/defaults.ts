import {
  SCHEMA_VERSION,
  type CareerSkill,
  type Habit,
  type IslandState,
  type LifeWheelScores,
  type ResearchProject,
  type RoutineBlock,
  type TrophyId,
} from '../types/island';
import {
  ACADEMIC_START_DATE,
  STAGE_A_END_DATE,
  get2027DayIndex,
  getKolkataDateKey,
} from '../utils/date';

export function createDefaultTrophies(): Record<TrophyId, boolean> {
  return {
    firstLight: false,
    wholeIsland: false,
    hydrated: false,
    sevenBright: false,
    bookworm: false,
    goodFriend: false,
    myCrew: false,
    cleanSweep: false,
    beachcomber: false,
    wellRested: false,
    milestone: false,
    lockedIn: false,
    dearMe: false,
    thirtyDays: false,
    legend: false,
  };
}

export function createDefaultLifeWheel(): LifeWheelScores {
  return {
    Home: 0,
    Body: 0,
    Mind: 0,
    Money: 0,
    School: 0,
    People: 0,
    Work: 0,
    Fun: 0,
  };
}

export function createDefaultHabits(): Habit[] {
  return [
    {
      id: 'hab-bed',
      name: 'Make my bed',
      icon: '🛏️',
      color: '#ff8a5c',
      rewardIcon: '✨',
      buildingId: 'home',
      mode: 'check',
      target: 1,
      unit: 'done',
      step: 1,
      streak: 0,
    },
    {
      id: 'hab-phone',
      name: 'Phone down by 11',
      icon: '🌙',
      color: '#b9a2ff',
      rewardIcon: '⭐',
      buildingId: 'sky',
      mode: 'check',
      target: 1,
      unit: 'done',
      step: 1,
      streak: 0,
    },
    {
      id: 'hab-walk',
      name: 'Go for a walk',
      icon: '🚶',
      color: '#4fc1b2',
      rewardIcon: '🔥',
      buildingId: 'gym',
      mode: 'check',
      target: 1,
      unit: 'done',
      step: 1,
      streak: 0,
    },
    {
      id: 'hab-cook',
      name: 'Cook at home',
      icon: '🍳',
      color: '#ffd15c',
      rewardIcon: '💛',
      buildingId: 'home',
      mode: 'check',
      target: 1,
      unit: 'done',
      step: 1,
      streak: 0,
    },
  ];
}

export function createDefaultSqliteVerifyProject(): ResearchProject {
  return {
    id: 'res-sqliteverify',
    title: 'SQLiteVerify — Android SQLite Forensic Verification',
    domain: 'Android Digital Forensics',
    startDate: ACADEMIC_START_DATE,
    status: 'planned',
    summary:
      'Controlled Android emulator verification of SQLite database artifacts, WAL/SHM/Journal persistence, hash integrity, and deleted-record recovery.',
    checklist: [
      {
        id: 'sq-1',
        phase: '1. Environment',
        title: 'Android emulator preparation & snapshot baseline',
        done: false,
      },
      {
        id: 'sq-2',
        phase: '2. Test Data',
        title: 'Synthetic accounts & controlled app interaction seeding',
        done: false,
      },
      {
        id: 'sq-3',
        phase: '3. Acquisition',
        title: 'SQLite DB acquisition (ADB / logical image extraction)',
        done: false,
      },
      {
        id: 'sq-4',
        phase: '4. Artifacts',
        title: 'WAL / SHM / rollback Journal examination',
        done: false,
      },
      {
        id: 'sq-5',
        phase: '5. Diff Analysis',
        title: 'Before / after state comparison across transactions',
        done: false,
      },
      {
        id: 'sq-6',
        phase: '6. Integrity',
        title: 'Cryptographic hash verification (SHA-256) of acquired files',
        done: false,
      },
      {
        id: 'sq-7',
        phase: '7. Recovery',
        title: 'Deleted-data & freelist / unallocated page recovery',
        done: false,
      },
      {
        id: 'sq-8',
        phase: '8. Reporting',
        title: 'Result documentation, validation tables & dissertation chapter',
        done: false,
      },
    ],
  };
}

export function createDefaultCareerSkills(): CareerSkill[] {
  return [
    { id: 'sk-ftk', name: 'FTK Imager', category: 'Digital Forensics', status: 'used', proficiency: 4 },
    { id: 'sk-axiom', name: 'Magnet AXIOM', category: 'Digital Forensics', status: 'used', proficiency: 4 },
    { id: 'sk-wireshark', name: 'Wireshark', category: 'Network & Recon', status: 'used', proficiency: 4 },
    { id: 'sk-nmap', name: 'Nmap', category: 'Network & Recon', status: 'used', proficiency: 4 },
    { id: 'sk-burp', name: 'Burp Suite', category: 'AppSec & Web', status: 'used', proficiency: 4 },
    { id: 'sk-zap', name: 'OWASP ZAP', category: 'AppSec & Web', status: 'used', proficiency: 3 },
    { id: 'sk-hydra', name: 'Hydra', category: 'Exploitation & Auth', status: 'used', proficiency: 3 },
    { id: 'sk-john', name: 'John the Ripper', category: 'Exploitation & Auth', status: 'used', proficiency: 3 },
    { id: 'sk-nessus', name: 'Nessus', category: 'Network & Recon', status: 'used', proficiency: 3 },
    { id: 'sk-sqlmap', name: 'SQLMap', category: 'AppSec & Web', status: 'used', proficiency: 3 },
    { id: 'sk-python', name: 'Python', category: 'Programming & Data', status: 'used', proficiency: 4 },
    { id: 'sk-sql', name: 'SQL', category: 'Programming & Data', status: 'used', proficiency: 4 },
    { id: 'sk-cyberchef', name: 'CyberChef', category: 'SIEM & Utility', status: 'planned', proficiency: 1 },
    { id: 'sk-wazuh', name: 'Wazuh', category: 'SIEM & Utility', status: 'planned', proficiency: 1 },
  ];
}

export function createDefaultStageABlocks(): RoutineBlock[] {
  return [
    {
      id: 'ra-1',
      title: 'Morning Walk & Daily Habits',
      startTime: '07:30',
      endTime: '08:30',
      category: 'habit',
      editable: true,
    },
    {
      id: 'ra-2',
      title: 'Banking Prep Deep Block (Quant / Reasoning / GA)',
      startTime: '09:30',
      endTime: '11:30',
      category: 'banking',
      editable: true,
    },
    {
      id: 'ra-3',
      title: 'SQLiteVerify Pre-Launch Environment & Reading',
      startTime: '12:00',
      endTime: '13:30',
      category: 'research',
      editable: true,
    },
    {
      id: 'ra-4',
      title: 'Afternoon Rest & Recharge',
      startTime: '15:30',
      endTime: '17:00',
      category: 'rest',
      editable: true,
    },
    {
      id: 'ra-5',
      title: 'Cybersecurity / InfoSec Portfolio & Applications',
      startTime: '17:30',
      endTime: '19:00',
      category: 'career',
      editable: true,
    },
    {
      id: 'ra-6',
      title: 'Dinner Break',
      startTime: '19:30',
      endTime: '20:00',
      category: 'dinner',
      editable: true,
    },
  ];
}

export function createDefaultStageBBlocks(): RoutineBlock[] {
  return [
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
}

export function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SHY-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function createInitialIslandState(now: Date = new Date()): IslandState {
  const dateKey = getKolkataDateKey(now);
  const dayIndex = get2027DayIndex(dateKey);

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      name: 'Shayan',
      year: 2027,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      identities: [],
      obstacles: [],
      createdAt: now.getTime(),
    },
    onboarding: {
      completed: false,
      step: 1,
      introSeen: false,
    },
    progression: {
      xp: 0,
      level: 1,
      dayIndex,
      log: {},
      trophies: createDefaultTrophies(),
      unlockedItems: [],
      collectedGifts: [],
      hasBeachChest: false,
    },
    today: {
      dateKey,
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
        durationSeconds: 1500,
        remainingSeconds: 1500,
        running: false,
        endTimestamp: null,
        completedCount: 0,
        history: [],
      },
    },
    dailyLogs: {},
    habits: createDefaultHabits(),
    calendar: [],
    goals: [],
    lifeWheel: createDefaultLifeWheel(),
    buildingData: {
      books: [],
      weeklyWorkouts: [false, false, false, false, false, false, false],
      peopleCheckedOn: [],
      savedAmount: 0,
      saveGoal: 50000,
      quickAddAmounts: [100, 500, 1000],
      savingsHistory: [],
    },
    avatarAndPet: {
      gender: 'guy',
      skin: '#e8b999',
      hair: 'short',
      hairColor: '#231b18',
      face: 'smile',
      beard: 'none',
      outfit: 'hoodie',
      outfitColor: '#5b83c9',
      hat: 'none',
      extra: 'none',
      petType: 'fox',
      petName: 'Maple',
    },
    friends: {
      mode: 'local',
      myCode: generateFriendCode(),
      list: [],
      visibility: 'friends',
      hideColdDays: false,
      showFriendIslands: true,
      weeklyRaceOptIn: true,
      rewardsClaimed: [],
    },
    academic: {
      program: 'MSc Forensic Science — Digital Forensics',
      semesterLabel: 'Semester IV (2027)',
      startDate: ACADEMIC_START_DATE,
      attendanceThresholdPercent: 75,
      subjects: [
        {
          id: 'sub-df-1',
          code: 'DF-401',
          name: 'Digital Forensics & Incident Response',
          credits: 4,
          type: 'theory',
          color: '#8ec5ff',
        },
        {
          id: 'sub-df-2',
          code: 'DF-402',
          name: 'Mobile & Embedded Database Forensics',
          credits: 4,
          type: 'practical',
          color: '#4fc1b2',
        },
        {
          id: 'sub-df-3',
          code: 'DF-403',
          name: 'Network Traffic & Malware Investigation',
          credits: 4,
          type: 'theory',
          color: '#b9a2ff',
        },
        {
          id: 'sub-df-4',
          code: 'DF-404',
          name: 'Forensic Dissertation (SQLiteVerify)',
          credits: 6,
          type: 'seminar',
          color: '#ffd15c',
        },
      ],
      timetable: [],
      attendanceRecords: [],
      assignments: [],
      exams: [],
    },
    banking: {
      subjects: [
        { id: 'bank-1', name: 'Banking Subject 1', color: '#8ec5ff', targetWeightPercent: 20 },
        { id: 'bank-2', name: 'Banking Subject 2', color: '#4fc1b2', targetWeightPercent: 20 },
        { id: 'bank-3', name: 'Banking Subject 3', color: '#ffd15c', targetWeightPercent: 20 },
        { id: 'bank-4', name: 'Banking Subject 4', color: '#ff8a5c', targetWeightPercent: 20 },
        { id: 'bank-5', name: 'Banking Subject 5', color: '#b9a2ff', targetWeightPercent: 20 },
      ],
      dailyTargetMinutes: 60,
      sessions: [],
    },
    research: {
      projects: [createDefaultSqliteVerifyProject()],
      attendanceLedger: [],
      activeSession: null,
      manualEditHistory: [],
    },
    career: {
      targetRoles: ['Cybersecurity', 'Digital Forensics', 'AppSec', 'SOC', 'InfoSec'],
      preferredLocations: [
        'Kolkata',
        'Remote',
        'Bengaluru',
        'Hyderabad',
        'Pune',
        'Delhi NCR',
        'Relocation (India)',
      ],
      pipeline: [],
      skills: createDefaultCareerSkills(),
    },
    routine: {
      stageAEndDate: STAGE_A_END_DATE,
      stageABlocks: createDefaultStageABlocks(),
      stageBBlocks: createDefaultStageBBlocks(),
      overridesByDate: {},
    },
    journal: [],
    notes: [],
    xpLedger: [],
    yearLetter: {
      body: '',
      sealed: false,
      unlockDate: '2027-12-31',
    },
    settings: {
      themeMode: 'auto',
      musicOn: false,
      tapSoundsOn: true,
      hideIsland: false,
      activeTab: 'today',
      showAllCloset: false,
    },
  };
}
