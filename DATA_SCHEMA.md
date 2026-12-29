# Data Schema & Domain Rules (`SCHEMA_VERSION = 2`)

This document specifies the exact persisted data model, formulas, progression thresholds, rollover logic, XP ledger, browser storage keys, and export schemas verified in `src/types/island.ts`, `src/utils/*`, and `src/storage/*`.

---

## 1. Root `IslandState` (`src/types/island.ts`)

`SCHEMA_VERSION = 2`

| Top-Level Key | Type | Purpose |
|---|---|---|
| `schemaVersion` | `2` | Constant schema version enforced by `migrateIslandState` |
| `profile` | `ProfileState` | `name` (`'Shayan'`), `year` (`2027`), `timezone` (`'Asia/Kolkata'`), `currency` (`'INR'`), `identities[]`, `obstacles[]`, `createdAt` |
| `onboarding` | `OnboardingState` | `completed`, `step` (`1..8`), `introSeen`, `completedAt?` |
| `progression` | `ProgressionState` | `xp`, `level` (`1..12`), `dayIndex` (`0` pre-2027, `1..365` in 2027), `log` (`Record<number, number>` dayIndex → warmth), `trophies` (`Record<TrophyId, boolean>`), `unlockedItems[]`, `collectedGifts` (`BeachGiftId[]`), `hasBeachChest` |
| `today` | `TodayState` | `dateKey` (`YYYY-MM-DD` in IST), `habitProgress` (`Record<string, number>`), `water` (`0..8`), `top3` (tuple of 3 `Top3Task`), `mood` (`MoodLevel \| null`), `sleep` (`0..14`), `focusTimer` (`FocusTimerState`) |
| `dailyLogs` | `Record<string, DailyLogSnapshot>` | Archived daily snapshots keyed by `YYYY-MM-DD` (`dateKey`, `dayIndex`, `warmth`, `habitsDone`, `habitsTotal`, `water`, `top3Done`, `mood`, `sleep`, `xpEarned`) |
| `habits` | `Habit[]` | Daily habits (`id`, `name`, `icon`, `customImage?`, `color`, `rewardIcon`, `buildingId`, `mode: 'check' \| 'count'`, `target`, `unit`, `step`, `streak`, `lastCompletedDate?`) |
| `calendar` | `CalendarEvent[]` | Scheduled events (`id`, `title`, `date`, `time?`, `endTime?`, `durationMinutes?`, `category?`, `source`, `rrule?`, `reminder`, `notes?`, `completed?`) |
| `goals` | `Goal[]` | 2027 goals (`id`, `title`, `category`, `icon`, `customImage?`, `deadline`, `measureMode: 'steps' \| 'number'`, `steps`, `numberTarget`, `visual: 'flower' \| 'mountain' \| 'rocket'`, `why`, `createdAt`, `completedAt?`). `goals[0]` is the Lighthouse goal. |
| `lifeWheel` | `LifeWheelScores` | `Record<LifeCategory, number>` across `Home`, `Body`, `Mind`, `Money`, `School`, `People`, `Work`, `Fun` (`0–10`) |
| `buildingData` | `BuildingDataState` | `books` (`BookItem[]`), `weeklyWorkouts` (7 booleans), `peopleCheckedOn` (`PersonCheckIn[]`), `savedAmount` (INR), `saveGoal` (default `50000`), `quickAddAmounts` (default `[100, 500, 1000]`), `savingsHistory` (`SavingsEntry[]`) |
| `avatarAndPet` | `AvatarAndPetState` | `gender` (`'guy' \| 'girl'`), `skin`, `hair`, `hairColor`, `face`, `beard`, `outfit`, `outfitColor`, `hat`, `extra`, `petType` (`PetType`), `petName` |
| `friends` | `FriendsState` | `mode: 'local'`, `myCode`, `list` (`FriendIsland[]`), `visibility: 'friends' \| 'me'`, `hideColdDays`, `showFriendIslands`, `weeklyRaceOptIn`, `rewardsClaimed` |
| `academic` | `AcademicState` | MSc Forensic Science state: `program`, `semesterLabel`, `startDate` (`'2027-01-19'`), `attendanceThresholdPercent` (`75`), `subjects`, `timetable`, `attendanceRecords` (with `auditTrail: AuditEntry[]`), `assignments`, `exams` |
| `banking` | `BankingState` | `subjects` (5 `BankingSubject` entries), `dailyTargetMinutes` (`60`), `sessions` (`BankingSession[]`) |
| `research` | `ResearchState` | `projects` (`ResearchProject[]`, starting with `SQLiteVerify`), `attendanceLedger` (`ResearchAttendanceEntry[]`), `activeSession` (`ResearchStopwatchSession \| null`), `manualEditHistory` (`AuditEntry[]`) |
| `career` | `CareerState` | `targetRoles`, `preferredLocations`, `pipeline` (`JobApplication[]` across 9 `JOB_PIPELINE_STAGES`), `skills` (`CareerSkill[]`) |
| `routine` | `RoutineState` | `stageAEndDate` (`'2027-01-18'`), `stageABlocks`, `stageBBlocks`, `overridesByDate` (`Record<string, RoutineBlock[]>`) |
| `journal` | `JournalEntry[]` | Date-keyed reflections (`id`, `dateKey`, `title`, `body`, `mood`, `tags`, `linkedTrack?`, `createdAt`, `updatedAt`) |
| `notes` | `PlannerNote[]` | Searchable notes (`id`, `title`, `content`, `linkedTo`, `pinned`, `tags`, `createdAt`, `updatedAt`) |
| `xpLedger` | `XpLedgerEntry[]` | Deduplicated, reversible XP transaction log |
| `yearLetter` | `YearLetterState` | `body`, `sealed`, `sealedAt?`, `unlockDate` (`'2027-12-31'`) |
| `settings` | `SettingsState` | `themeMode` (`'auto' \| 'day' \| 'night'`), `musicOn`, `tapSoundsOn`, `hideIsland`, `activeTab`, `showAllCloset` |

### Enumerated Union Types
- `BuildingId`: `'home' | 'library' | 'gym' | 'cafe' | 'sky' | 'money' | 'goal'`
- `AppTab`: `'today' | 'cal' | 'goals' | 'isle' | 'pals' | 'year' | 'academic' | 'banking' | 'research' | 'career' | 'routine' | 'notes'`
- `MoodLevel`: `0 | 1 | 2 | 3 | 4`
- `PetType`: `'dog' | 'cat' | 'bunny' | 'fox' | 'penguin' | 'none'`
- `BeachGiftId`: `'swan' | 'sailboat' | 'crown' | 'umbrella' | 'balloon' | 'party'`
- `TrophyId` (15): `'firstLight' | 'wholeIsland' | 'hydrated' | 'sevenBright' | 'bookworm' | 'goodFriend' | 'myCrew' | 'cleanSweep' | 'beachcomber' | 'wellRested' | 'milestone' | 'lockedIn' | 'dearMe' | 'thirtyDays' | 'legend'`
- `CalendarEventSource`: `'manual' | 'nlp' | 'preset' | 'routine' | 'academic' | 'banking' | 'research' | 'career'`
- `AttendanceStatus`: `'present' | 'absent' | 'late' | 'excused' | 'cancelled'`
- `JobPipelineStage` (9): `'Saved' | 'Preparing' | 'Applied' | 'Assessment' | 'Interview 1' | 'Interview 2+' | 'Offer' | 'Rejected' | 'Withdrawn'`
- `NoteLinkTarget`: `'SQLiteVerify' | 'Banking' | 'College' | 'Career' | 'General'`

---

## 2. Warmth & XP Formulas (`src/utils/warmth.ts`, `src/utils/xp.ts`)

### Daily Warmth Formula (`computeWarmth`)

```text
habitAverage = (1 / habits.length) * sum(min(1, max(0, progress[h.id] ?? 0) / max(1, h.target)))
waterRatio   = clamp(today.water, 0, 8) / 8
top3Completed = min(3, count(t in today.top3 where t.done))
sleepLogged  = today.sleep > 0 ? 1 : 0
moodLogged   = (today.mood !== null && today.mood >= 0) ? 1 : 0

Warmth = clamp(
  round(56 * habitAverage + 14 * waterRatio + 6 * top3Completed + 8 * sleepLogged + 4 * moodLogged),
  0,
  100
)
```

- Maximum raw sum: `56 + 14 + 18 + 8 + 4 = 100`.
- Labels (`getWarmthStatusLabel`): `0` (*Freezing out here*), `< 25` (*A tiny spark*), `< 50` (*The snow is melting*), `< 75` (*Warming up nicely*), `< 95` (*Bright & golden*), `>= 95` (*Radiant island*).

### Island Growth Curve (`grow`)

```text
grow(xp) = min(1, (max(0, xp) / 45000) ^ 0.55)
```

Used by `IslandScene` and `StaticIslandFallback` (`growFromXp`) to smoothly interpolate raised hill tiers, trees, wildflowers, and progressive island density.

### XP Awards (`XP_AWARDS`)

| Action | Constant | XP |
|---|---|---:|
| Binary habit completed (`mode: 'check'`) | `XP_AWARDS.HABIT_BINARY` | `+20` |
| Numeric habit increment (`mode: 'count'`) | `XP_AWARDS.HABIT_INCREMENT` | `+5` |
| Water glass poured (`1..8`) | `XP_AWARDS.WATER_GLASS` | `+5` |
| Top 3 priority completed (`0..2`) | `XP_AWARDS.TOP3_TASK` | `+15` |
| Daily mood logged | `XP_AWARDS.MOOD_LOG` | `+5` |
| Daily sleep logged (`> 0h`) | `XP_AWARDS.SLEEP_LOG` | `+10` |
| Library book finished | `XP_AWARDS.BOOK_FINISHED` | `+60` |
| Goal step / numeric target completed | `XP_AWARDS.GOAL_MILESTONE` | `+100` |
| Beach chest bonus (after all 6 gifts) | `XP_AWARDS.BEACH_CHEST` | `+200` |
| Academic class marked `present` / `late` | `XP_AWARDS.ACADEMIC_ATTENDANCE` | `+10` |
| Banking study session logged | `XP_AWARDS.BANKING_SESSION` | `+20` |
| Research checklist item completed | `XP_AWARDS.RESEARCH_CHECKLIST` | `+30` |
| Research session saved (stopwatch or manual) | `XP_AWARDS.RESEARCH_SESSION` | `+25` |
| Job application added (`!== 'Saved'`) or moved to `'Applied'` | `XP_AWARDS.CAREER_APPLICATION` | `+20` |
| Daily journal entry created | `XP_AWARDS.JOURNAL_ENTRY` | `+15` |

---

## 3. 12 Levels & 7 Building Thresholds (`src/utils/xp.ts`)

### 12 Island Levels (`LEVELS`)

| Level | Name | Min XP | Unlocks |
|---:|---|---:|---|
| 1 | Frozen | `0` | Campfire & tent |
| 2 | First Light | `150` | Your home |
| 3 | Campfire | `450` | Pine grove & warm paths |
| 4 | Early Dawn | `1,000` | Upper hill tier & steps |
| 5 | Harbor | `2,500` | The library & The gym |
| 6 | Boardwalk | `4,500` | Wooden dock & neighbor cottages |
| 7 | Garden Town | `7,500` | The café & cherry blossoms |
| 8 | Golden Hour | `12,000` | The observatory |
| 9 | Hillside | `18,000` | The greenhouse & Windmill |
| 10 | Skyline | `26,000` | The lighthouse |
| 11 | Festival | `35,000` | Glowing Ferris Wheel |
| 12 | Legend | `45,000` | Full 2027 Island Town |

### 7 Building & Landmark Thresholds (`BUILDING_THRESHOLDS`, `LANDMARK_THRESHOLDS`)

| ID | Display Name | Unlock XP | Unlock Level |
|---|---|---:|---:|
| `home` | Your home | `150` | Level 2 |
| `library` | The library | `2,500` | Level 5 |
| `gym` | The gym | `2,500` | Level 5 |
| `cafe` | The café | `7,500` | Level 7 |
| `sky` | The observatory | `12,000` | Level 8 |
| `money` | The greenhouse | `18,000` | Level 9 |
| `goal` | The lighthouse | `26,000` | Level 10 |
| *Landmark* | Windmill | `18,000` | Level 9 |
| *Landmark* | Glowing Ferris Wheel | `35,000` | Level 11 |
| *Landmark* | Legend Town | `45,000` | Level 12 |

---

## 4. `Asia/Kolkata` Daily Rollover Rules (`src/storage/rollover.ts`, `src/utils/date.ts`)

`checkAndRollover(state, now)` runs on store hydration, on explicit check, and on the 60-second interval in `App.tsx`:

1. **Idempotency & Clock-Drift Guard:** Computes `currentKolkataDateKey = getKolkataDateKey(now)` using `Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hourCycle: 'h23', ... })`. If `previousDateKey === currentKolkataDateKey` or `previousDateKey > currentKolkataDateKey`, rollover returns `{ state, rolledOver: false }` with zero side effects.
2. **Archive Yesterday's Metrics:**
   - Computes `prevWarmth = computeWarmth(state.today, state.habits)`.
   - Sums non-reversed `xpLedger` entries matching `previousDateKey` for `xpEarned`.
   - Saves a `DailyLogSnapshot` into `dailyLogs[previousDateKey]`.
   - If `prevDayIndex` is in `1..365` (`2027-01-01` = `1`, `2027-12-31` = `365`; pre-2027 = `0`), writes `progression.log[prevDayIndex] = prevWarmth`.
3. **Habit Streaks:** Preserves `habit.streak` only if `habit.lastCompletedDate` equals `yesterdayFromCurrent` (`addDaysToDateKey(currentKolkataDateKey, -1)`) or `currentKolkataDateKey`; otherwise resets `streak: 0`.
4. **Reset `today` & Spawn Chest:**
   - Resets `habitProgress: {}`, `water: 0`, `top3` (3 blank undone tasks), `mood: null`, `sleep: 0`, and pauses/resets `focusTimer` (`remainingSeconds = durationSeconds`, `running: false`, `endTimestamp: null`).
   - Sets `hasBeachChest: true` if `collectedGifts.length < 6 && nextDayIndex > 0`.
5. **Preserve Long-Term State:** Cumulative `progression.xp`, `progression.level`, `trophies`, `unlockedItems`, `goals`, `calendar`, `buildingData`, `avatarAndPet`, `friends`, `yearLetter`, and all Workbench records (`academic`, `banking`, `research`, `career`, `routine`, `journal`, `notes`) are never reset.

---

## 5. XP Ledger Anti-Duplicate & Undo Model (`src/state/useIslandStore.ts`)

Every XP-bearing action uses deterministic `dedupeKey` values inside `xpLedger: XpLedgerEntry[]`:

```ts
interface XpLedgerEntry {
  id: string;
  dedupeKey: string;
  source: string;
  amount: number;
  dateKey: string;
  timestamp: number;
  reversed?: boolean;
  reversedAt?: number;
}
```

- **Anti-Duplicate (`applyXpGain`):** Before awarding XP, checks `state.xpLedger.some((e) => e.dedupeKey === dedupeKey && !e.reversed)`. Repeated clicks or duplicate state calls for the same key cannot double-award XP.
- **Clean Undo Reversal (`applyXpReversal`):** Searches backwards for the most recent active entry with `dedupeKey && !reversed`, marks it `reversed: true` with `reversedAt: Date.now()`, subtracts `target.amount` (clamped at `>= 0`), and recalculates `progression.level`. Because entries are marked `reversed` rather than deleted, re-completing the same item later creates a fresh active ledger entry cleanly.
- **Key Patterns Used:**
  - `habit:<dateKey>:<habitId>` (binary) and `habit:<dateKey>:<habitId>:step:<value>` (count)
  - `water:<dateKey>:<1..8>`
  - `top3:<dateKey>:<0..2>`
  - `mood:<dateKey>`, `sleep:<dateKey>`
  - `book:<bookId>`, `goal-step:<goalId>:<stepId>`, `goal-done:<goalId>`
  - `beach-chest:<dateKey>:<ledgerLength>`
  - `acad-att:<dateKey>:<subjectId>:<slotId|day>`
  - `banking:<sessionId>`, `research-chk:<projectId>:<itemId>`, `research-ses:<entryId>`
  - `career-app:<jobId>`, `journal:<dateKey>`

---

## 6. Browser Storage Keys & Migration

### `localStorage` Keys
| Key | Source File | Purpose |
|---|---|---|
| `locked-in-island-v2` | `src/storage/localStorage.ts` (`STORAGE_KEYS.PRIMARY`) | Primary serialized `IslandState` JSON |
| `locked-in-island-v2-before` | `src/storage/localStorage.ts` (`STORAGE_KEYS.BACKUP_BEFORE`) | Automatic pre-import snapshot saved by `importBackupJson` |
| `tiny-island-answers` | `src/storage/localStorage.ts` (`STORAGE_KEYS.ONBOARDING_DRAFT`) | Auto-saved 8-step onboarding wizard draft (`OnboardingDraft`) |
| `tiny-island-pass` | `src/storage/localStorage.ts` (`STORAGE_KEYS.PASS`) | Legacy key cleared on `clearAllPlannerStorage()` |
| `tiny-island-notifications-enabled` | `src/features/settings/SettingsModal.tsx` | User preference for calendar reminder notifications |
| `island-banking-quick-timer-v1` | `src/features/banking/BankingCentre.tsx` | Persisted quick study stopwatch state (`subjectId`, `running`, `accumulatedSeconds`, `lastResumedAt`) |
| `island-research-prelaunch-override-v1` | `src/features/research/ResearchLab.tsx` | Explicit manual toggle allowing pre-`2027-01-19` `SQLiteVerify` sessions |

### `IndexedDB` Store (`src/storage/indexedDb.ts`)
- **Database:** `tiny-island-2027-db` (version `1`)
- **Object Store:** `snapshots` (`keyPath: 'key'`)
- **Record Shape:** `{ key: string, updatedAt: number, state: IslandState }`
- **Keys:** `'primary'` (auto-mirrored on every Zustand `commit()`) and `'manual-backup'` (triggered from Settings).

### Schema Migration (`src/storage/migrations.ts`)
`migrateIslandState(raw, now)` merges any v1/partial payload onto `createInitialIslandState(now)`:
- Normalizes `today.top3` from legacy `[string, boolean]` tuples or partial objects into 3 `Top3Task` objects.
- Clamps `xp >= 0`, recomputes `level` via `getLevelForXp(xp)`, clamps `water` (`0..8`) and `sleep` (`0..14`).
- Enforces `timezone: 'Asia/Kolkata'`, `currency: 'INR'`, `friends.mode: 'local'`, and `schemaVersion: 2`.
- Hydrates missing Workbench slices (`academic`, `banking`, `research`, `career`, `routine`, `journal`, `notes`, `xpLedger`) with defaults without erasing existing user arrays.

---

## 7. JSON & CSV Backup Formats (`src/storage/backup.ts`)

### JSON `BackupEnvelope` (`exportStateToJson`)
```json
{
  "app": "My Tiny Island — Shayan's 2027 Planner",
  "schemaVersion": 2,
  "exportedAt": "2027-01-01T00:00:00.000Z",
  "state": { "...": "Full IslandState" }
}
```
`previewBackupJson` accepts either a `BackupEnvelope` (`obj.state`) or a bare `IslandState` object, migrates older schemas automatically, runs `checkAndRollover`, and returns `ImportPreviewSummary` + `migratedState`.

### RFC-4180 CSV Exports (`toCsv`, CRLF `\r\n` line endings)
- **Calendar (`exportCalendarCsv`):** `ID, Title, Date, Time, Duration (min), Category, Source, Recurrence (RRule), Reminder, Completed, Notes`
- **Banking (`exportBankingCsv`):** `ID, Date, Subject, Duration (min), Topics, Chapters, Questions Attempted, Questions Correct, PYQs Solved, Mocks Completed, Accuracy (%), Mistakes Count, Revisions Count, Mistake Notes, Notes`
- **Research (`exportResearchCsv`):** `Entry ID, Project, Date, Start Time, End Time, Duration (min), Mode, Work Done, Notes`
- **Career (`exportCareerCsv`):** `ID, Company, Role, Domain, Location, Work Mode, Stage, Applied Date, Next Follow-Up, Salary (INR), URL, Notes`
- **Academic (`exportAcademicCsv`):** `Record ID, Date, Subject, Status, Notes, Audit Edits`
