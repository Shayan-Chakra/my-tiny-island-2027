# Architecture — My Tiny Island (2027 Planner)

`My Tiny Island` is structured as a modular React + TypeScript application where domain state, persistence, time/math utilities, procedural audio, and the Three.js 3D renderer are cleanly decoupled from UI feature views.

---

## High-Level Directory Map

```text
src/
├── main.tsx                     # Root React mount + production Service Worker registration
├── app/
│   ├── App.tsx                  # Shell router (landing/onboarding/app), 3D #stage, HUD, timers, modals
│   └── QuickAddModal.tsx        # Natural-language event quick-add modal (parseNaturalEvent)
├── components/
│   ├── common/                  # Modal, Drawer, WarmthGauge, FeedbackOverlays, ShareDayModal
│   └── navigation/              # SidebarNav (desktop) & MobileBottomNav (<=860px + More sheet)
├── features/                    # Domain UI modules (16 feature directories)
│   ├── landing/                 # LandingPage (Day 1 -> Day 365 scrubber)
│   ├── onboarding/              # OnboardingWizard (8 steps) & HowItWorksModal
│   ├── today/                   # TodayDashboard, TodaySubcards, HabitModal
│   ├── calendar/                # CalendarView (Month, Week, drag-drop, presets, NLP bar)
│   ├── goals/                   # GoalsView & LifeWheelSvg
│   ├── my-island/               # MyIslandView (12 levels, buildings, Avatar Studio, Pets, Trophies)
│   ├── friends/                 # FriendsView (local private code pairing, leaderboard, privacy)
│   ├── year/                    # MyYearView (365-day Warmth Heatmap & Sealed Letter)
│   ├── buildings/               # BuildingDrawerContent, LinkedHabitsList, BuildingInteriorsPart1/2
│   ├── settings/                # SettingsModal (Profile, Preferences/PWA, Backup/Exports, Reset)
│   ├── workbench/               # WorkbenchView (6-module bar & sub-nav) & workbenchUtils
│   ├── academic/                # AcademicCentre (MSc Digital Forensics)
│   ├── banking/                 # BankingCentre (5-subject prep, timer, charts)
│   ├── research/                # ResearchLab (SQLiteVerify, stopwatch, audit ledger)
│   ├── career/                  # CareerCentre (9-stage Kanban/Table pipeline & skills)
│   └── journal/                 # RoutinePlanner (Stage A/B + conflicts) & JournalAndNotes
├── island/                      # Self-contained Three.js 3D engine & 2D SVG fallbacks
├── state/
│   └── useIslandStore.ts        # Single Zustand store + persistence + XP ledger + trophy sync
├── storage/                     # Defaults, localStorage, IndexedDB, migrations, rollover, backup
├── services/
│   └── audio.ts                 # Procedural WebAudio lo-fi music, waves & SFX synthesizer
├── styles/                      # Bundled fonts, 4-theme CSS variables, animations, responsive layout
├── types/
│   └── island.ts                # Canonical TypeScript schema (SCHEMA_VERSION = 2)
└── utils/                       # Pure functions: date (IST), warmth, xp, nlp
```

---

## Layer Responsibilities

### 1. Application Shell & Event Bus (`src/app/`, `src/components/`)
- **`App.tsx`** manages the top-level shell route (`'landing' | 'onboarding' | 'app'`), mounts the persistent 3D `#stage` header (unless `settings.hideIsland` is enabled), drives the 60-second `Asia/Kolkata` rollover & calendar reminder polling interval, and ticks the active `Lock in` focus timer at 1-second intervals.
- **Cross-Module Feedback Bus (`FeedbackOverlays.tsx`):** Zero-coupling feedback via `window` `CustomEvent` listeners:
  - `island:toast` → renders accessible status toast (`role="status"`).
  - `island:xp` → renders floating `+XP` labels and optional tap chime.
  - `island:confetti` → renders confetti bursts (suppressed when `prefers-reduced-motion: reduce`).
  - Automatically announces newly unlocked trophies (`lastAwardedTrophies`) and triggers confetti on `lastLeveledUpTo` changes.

### 2. State Management (`src/state/useIslandStore.ts`)
- Built with **Zustand** (`useIslandStore`), exposing the entire `IslandState` plus derived getters (`getWarmth`, `getLevelInfo`, `getVisualTheme`, `getTodayRoutineBlocks`, `getTodayRoutineConflicts`) and domain-specific actions.
- Every state mutation flows through the internal `commit()` helper, which:
  1. Applies the state transformation.
  2. Runs `syncTrophiesAndDailyLog()` to recalculate Warmth, auto-award newly satisfied trophies from `evaluateTrophies()`, and update `progression.log[dayIndex]`.
  3. Persists synchronously to `localStorage` (`writePrimaryState`) and mirrors asynchronously to IndexedDB (`saveSnapshotToIndexedDb('primary', nextState)`).
  4. Plays level-up or completion audio via `audioEngine`.
- Subscribes to browser `storage` events (`subscribeCrossTabSync`) so multiple open tabs stay synchronized after running `migrateIslandState` and `checkAndRollover`.

### 3. Storage & Persistence (`src/storage/`)
- **`defaults.ts`**: Generates clean initial `IslandState` (`createInitialIslandState`) with Shayan's 2027 defaults (4 starter habits, MSc Digital Forensics subjects starting `2027-01-19`, 5 Banking subjects at 60m target, `SQLiteVerify` research project, Cybersecurity skill list without Volatility/EnCase, and Stage A/B routine blocks).
- **`localStorage.ts`**: Typed read/write helpers for `STORAGE_KEYS` and `?new` reset parameter handling (`consumeResetQueryParam`).
- **`indexedDb.ts`**: Wrapper around IndexedDB database `tiny-island-2027-db` (object store `snapshots`).
- **`migrations.ts`**: `migrateIslandState(raw, now)` normalizes partial or v1 payloads (including legacy `top3` `[string, boolean]` tuples) into `SCHEMA_VERSION = 2`.
- **`rollover.ts`**: Idempotent `Asia/Kolkata` midnight rollover (`checkAndRollover`).
- **`backup.ts`**: Full JSON `BackupEnvelope` export/preview/import (`exportStateToJson`, `previewBackupJson`, `importBackupJson`), pre-overwrite backup protection, and 5 module CSV exporters (`exportCalendarCsv`, `exportBankingCsv`, `exportResearchCsv`, `exportCareerCsv`, `exportAcademicCsv`).

### 4. Utilities (`src/utils/`)
- **`date.ts`**: Pure `Intl.DateTimeFormat` helpers pinned to `Asia/Kolkata`, `2027` day indexing (`0` pre-2027, `1..365` in 2027), Stage A/B detection, INR formatting (`en-IN`), and `detectRoutineConflicts`.
- **`warmth.ts`**: `computeWarmth`, `computeHabitAverage`, `getWarmthStatusLabel`, `getWarmthTier`, and `resolveVisualTheme`.
- **`xp.ts`**: `LEVELS`, `BUILDING_THRESHOLDS`, `LANDMARK_THRESHOLDS`, `XP_AWARDS`, `TROPHIES_CATALOG`, `OUTFITS_CATALOG`, `HATS_CATALOG`, `EXTRAS_CATALOG`, `PETS_CATALOG`, `BEACH_GIFTS_CATALOG`, `grow`, `getLevelForXp`, `isClosetItemUnlocked`, and `evaluateTrophies`.
- **`nlp.ts`**: `parseNaturalEvent` combining `chrono-node` and `rrule` anchored to `getKolkataWallDate(now)` (supporting `daily`, `weekly`, `every weekday`, `every weekend`, `every <weekday>`, `monthly`).

---

## Three.js Decoupling & WebGL Fallback Design (`src/island/`)

`src/island/` is completely decoupled from `useIslandStore` and `IslandState` so the 3D engine remains self-contained and testable:

- **Decoupled Boundary (`src/island/types.ts`):** `App.tsx` projects store data into a lightweight `IslandStateSnapshot` (`xp`, `warmth`, `dayProgress`, `themeMode`, `year`, `avatar`, `pet`, `goalCompleted`, `hasBeachChest`, `collectibles`, `friends`, `showFriendIslands`, `hideIsland`). Callbacks (`onBuildingClick`, `onAvatarClick`, `onPetClick`, `onChestClick`, `onFriendClick`, `onHoverChange`) bubble user interactions back to React.
- **Modular Scene Composition (`src/island/IslandScene.ts`):**
  - `terrain/` (`terrainBuilder.ts`, `digits2027.ts`, `natureBuilder.ts`): Circular island base, 2 progressive hill tiers revealed by `growFromXp`, stone stairs, beach rim, wooden dock, `2027` 3D digits, campfire/tent, trees, and wildflowers.
  - `shaders/` (`oceanShader.ts`, `snowPatch.ts`): Animated GLSL ocean shader with coastal shallows/foam and an `onBeforeCompile` snow-melt shader driven by `uSnow`, `uCold`, and `uTime`.
  - `buildings/` (`buildingsBuilder.ts`, `landmarksBuilder.ts`): 7 enterable buildings (`home`, `library`, `gym`, `cafe`, `sky`, `money`, `goal`) with raycast hitboxes and spring pop-in, plus Windmill, Ferris Wheel, neighbor cottages, beach chest, 6 collectibles, and ocean friend islands.
  - `characters/` (`avatarBuilder.ts`, `petBuilder.ts`): Procedural Guy/Girl avatar (`21` outfits, `17` hats, `12` extras) and 5 pets (`dog`, `cat`, `bunny`, `fox`, `penguin`) with curled (`warmth < 50`), running (`warmth >= 50`), wave, and hop animations.
  - `effects/` (`skyBuilder.ts`, `particles.ts`): Dynamic sky dome, sun, moon, clouds, fog, falling snow, fireflies, and particle bursts.
  - `controls/` (`cameraController.ts`): Drag orbit, wheel & two-finger pinch zoom, `zoomIn`/`zoomOut`, smooth `focusOn`, and `prefers-reduced-motion` support.
- **Automatic Fallback Pipeline (`IslandCanvas.tsx` & `AvatarPreview.tsx`):**
  1. Checks `isWebGLAvailable()` (or `forceFallback` prop) before mounting `THREE.WebGLRenderer`.
  2. Listens for `webglcontextlost` on the WebGL canvas and transitions cleanly if the GPU context drops.
  3. Renders `StaticIslandFallback` (an interactive SVG diorama with clickable buildings, avatar, pet, chest, and friend islands) and `AvatarSvg` / `PetSvg` / `RewardSvg` so no thumbnails break and no banner overlaps headings.

---

## Procedural WebAudio Synthesis (`src/services/audio.ts`)

`IslandAudioEngine` (`audioEngine`) synthesizes all music and sound effects locally with the browser's `AudioContext` (zero external MP3/WAV assets):
- **Autoplay Compliance:** `ensureContext()` resumes suspended contexts on `unlockFromGesture()` from user pointer/click events.
- **Ambient Lo-Fi Music (`musicOn`):** Plays a 4-chord progression (`Cmaj7` → `Am7` → `Fmaj7` → `G6`) every `3600ms` using detuned sine/triangle oscillators routed through a `720 Hz` low-pass `BiquadFilterNode`, paired with filtered brown-noise ambient ocean waves (`340 Hz` low-pass at low gain).
- **UI & Celebration SFX (`tapSoundsOn`):** Independent toggle for triangle-wave envelopes:
  - `playTap()` (`523.25 Hz`)
  - `playComplete()` (`C5–E5–G5` arpeggio)
  - `playUndo()` (`G4–E4` descending)
  - `playLevelUp()` (`C5–E5–G5–C6` fanfare)

---

## 4-Theme CSS System (`src/styles/`)

- **Local Typography (`global.css`):** Imports `@fontsource-variable/fraunces` (`--font-display`) and `@fontsource-variable/figtree` (`--font-sans`) directly in the bundle (no Google Fonts network dependency).
- **Theme Tokens (`tokens.css`):** `App.tsx` applies `visualTheme` (`'cold' | 'warm' | 'dawn' | 'glow'`) as a class on `document.body`:
  - **Cold / Night (`:root` default):** `--bg: #0b1220`, `--card: #141e30`, `--in: #1f2c42`, `--ink: #eef3fb`, `--acc: #8ec5ff`
  - **Warm / Day (`body.warm`):** `--bg: #fdf1de`, `--card: #fffdf8`, `--in: #fbecd2`, `--ink: #3b2433`, `--acc: #ee6a42`
  - **Dawn (`body.dawn`):** `--bg: #1d1838`, `--card: #2a2350`, `--in: #393066`, `--ink: #f6f1ff`, `--acc: #b9a2ff`
  - **Glow (`body.glow`):** `--bg: #34226a`, `--card: #453085`, `--in: #5842a0`, `--ink: #fffaf0`, `--acc: #ffd15c`
- **Resolution Rules (`resolveVisualTheme` in `src/utils/warmth.ts`):**
  - `themeMode === 'night'` → `'cold'`
  - `themeMode === 'day'` → `'glow'` if `warmth >= 75`, else `'warm'`
  - `themeMode === 'auto'` → `'glow'` (`warmth >= 80`), `'warm'` (`warmth >= 50`), `'dawn'` (`warmth >= 25` or `kolkataHour` in `6..17`), else `'cold'`.
- **Responsive & Accessibility Rules (`global.css` & `animations.css`):**
  - Breakpoints at `<= 1180px` (grid collapse), `<= 860px` (hides `nav.side`, enables fixed `nav.tabs` bottom bar, enforces `16px` font size on `input, textarea, select` to prevent iOS zoom), and `<= 560px` (single-column cards).
  - High-opacity `--backdrop` (`rgba(4, 8, 18, 0.86)` / `0.74` in warm mode) with `backdrop-filter: blur(10px)` prevents underlying dashboard bleed-through behind modals and drawers.
  - `@media (prefers-reduced-motion: reduce)` disables CSS animations/transitions and suppresses confetti.
