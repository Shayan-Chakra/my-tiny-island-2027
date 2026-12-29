# My Tiny Island — Shayan's 2027 Personal Life Planner

A local-first, offline-capable **3D Gamified Annual Life Planner & Personal Workbench** built with React, TypeScript, Vite, Zustand, and Three.js. Completing daily habits, priorities, hydration, sleep, mood, and real-world study/research/career milestones warms a snow-covered 3D island (`0–100` daily Warmth) and grows it across 12 permanent levels (`0–45,000 XP`) from a frozen camp into a sunlit 2027 town.

> **100% Private & Local-First:** All data is stored locally in your browser (`localStorage` + `IndexedDB`). There are no user accounts, no cloud tracking, no auto-submission bots, and no paywalls or trial limits.

---

## Core Features

### 1. 3D Procedural Island & Daily Warmth Loop
- **Interactive Year Preview (`/` Landing):** Full-bleed 3D `IslandCanvas` with a Day 1 → Day 365 scrubber (`#yr`) that interpolates snow melt, hill tiers, trees, buildings, landmarks, sky, and headline copy in real time.
- **8-Step Onboarding Wizard:** Captures name (default `Shayan`), 2027 identities, obstacles, primary lighthouse goal, daily habits, companion pet, and 3D/SVG avatar customization with automatic draft persistence (`tiny-island-answers`), followed by the **How Your Island Works** modal.
- **Daily Warmth (`0–100`) vs. Cumulative XP (`0–45,000`):**
  - Warmth resets each midnight in **`Asia/Kolkata` (IST)**, turning snow into green hills, lighting building windows, waking the companion pet at `Warmth >= 50`, and shifting the reactive 4-theme atmosphere (`cold`, `dawn`, `warm`, `glow`).
  - Cumulative XP never resets at midnight and unlocks **12 Island Levels**, **7 Enterable Buildings**, a **Windmill** (18,000 XP), a **Ferris Wheel** (35,000 XP), **15 Trophies**, **6 Beach Collectibles**, and **Avatar Closet** items.
- **Graceful WebGL Fallback:** Automatically falls back to interactive 2D SVG components (`StaticIslandFallback`, `AvatarSvg`, `PetSvg`, `RewardSvg`) when WebGL is unavailable or context is lost, with no overlapping banners.

### 2. Core Planner Views
- **Today (`TodayDashboard`):** 8 interactive cards — Daily Habits (binary or numeric count with streaks, 32 icons + custom image upload, 9 colors, 11 reward icons, building links), Water Tracker (`0–8` glasses with animated SVG jug), Today's Top 3 priorities, Coming Up (`Asia/Kolkata` events), Mood Tracker (`0–4`), Sleep Tracker (`0–14h` with animated moon fill), **Lock In** 25:00 Pomodoro focus timer (persisted via `endTimestamp` across reloads + Reset + session history), and 1-minute **Breathe** circle.
- **7 Building Interior Drawers (`aside#draw`):**
  - **Your home (150 XP):** Home-linked habits & 7-day sleep bar chart.
  - **The library (2,500 XP):** Interactive bookshelf; finishing a book awards `+60 XP` and counts toward the *Bookworm* trophy.
  - **The gym (2,500 XP):** Gym-linked habits & 7-day Mon–Sun workout grid.
  - **The café (7,500 XP):** Café-linked habits & people check-in pills/history.
  - **The observatory (12,000 XP):** 28-night starry SVG warmth constellation & reflection shortcuts.
  - **The greenhouse (18,000 XP):** Animated SVG savings jar in **Indian Rupees (`₹` / INR)** with editable goal and `+₹100`, `+₹500`, `+₹1,000` quick-add buttons.
  - **The lighthouse (26,000 XP):** Primary 2027 goal (`goals[0]`) progress ring & milestone checkboxes (`+100 XP`).
- **Calendar (`CalendarView` & `QuickAddModal`):** Month grid, 7-day hourly Week grid with live IST time indicator, drag-and-drop event rescheduling, 10 draggable presets, `rrule` recurrence, browser/toast reminder polling, and `chrono-node` natural-language quick add anchored to the **real current `Asia/Kolkata` date**.
- **Goals & Life Wheel (`GoalsView`):** Interactive 8-slice radial SVG `LifeWheelSvg` (`Home`, `Body`, `Mind`, `Money`, `School`, `People`, `Work`, `Fun`), `My goals` vs. `2027 board` views, Steps or Number targets, and `Flower` / `Mountain` / `Rocket` growth visuals.
- **My Island (`MyIslandView`):** 12-level strip, 7 building status cards, live 3D/SVG `AvatarPreview` studio (`21` outfits, `17` hats, `12` extras), `6` companion pet options, and `15`-trophy shelf.
- **Friends (`FriendsView`):** Honest **local/private mode** with shareable friend code (`SHY-XXXXXX`), local horizon pairing, wave/warmth actions, weekly warmth leaderboard, 1/3/5 crew rewards, and privacy controls.
- **My 2027 (`MyYearView`):** Interactive 365-day Jan–Dec Warmth Heatmap with clickable day inspection, plus the **Letter to December You** that seals until `2027-12-31` and awards the *Dear me* trophy.

### 3. Personal Workbench (`WorkbenchView`)
Accessible via **My Workbench** in the navigation (`academic` | `banking` | `research` | `career` | `routine` | `notes`), featuring a live 6-module overview bar:
- **Academic Centre (`AcademicCentre`):** *MSc Forensic Science — Digital Forensics* tracker with **`2027-01-19`** college start gate (displays pre-college readiness state before Jan 19 without generating pre-start sessions or overdue alerts), subject CRUD, weekly timetable + Calendar sync (`>= 2027-01-19`), Present/Absent/Late/Excused/Cancelled attendance with mandatory `auditTrail` on edits, configurable attendance threshold (default `75%`), assignments, exams, linked College notes, and CSV export.
- **Banking Preparation Centre (`BankingCentre`):** 5 renameable subjects (initially `Banking Subject 1`..`5`), configurable daily target per subject (default `60` minutes each), persisted quick study timer (`island-banking-quick-timer-v1`), full session logger (topics, chapters, attempted/correct questions, PYQs, mocks, accuracy %, mistakes, revisions), weak/revision-due insights, SVG weekly stacked chart, monthly summary, and CSV export.
- **Research Laboratory (`ResearchLab`):** Pre-populated with **`SQLiteVerify — Android SQLite Forensic Verification`** (`startDate: '2027-01-19'`, with an explicit manual pre-launch override toggle), editable overview dossier & literature references, editable 8-phase experiment checklist (including WAL/SHM/Journal examination, diffing, SHA-256 hash verification, deleted-record recovery), persisted live stopwatch (`activeSession`), historical attendance ledger with manual entry/correction audit trail (`manualEditHistory`), support for additional forensic/infosec projects, SVG timeline chart, and CSV export.
- **Career Centre (`CareerCentre`):** Personal tracker for Cybersecurity, Digital Forensics, AppSec, SOC, and InfoSec roles across Kolkata, Remote, Indian cities, and Relocation (no auto-submission). Includes a 9-stage Kanban & Table pipeline (`Saved` → `Withdrawn`), search/filters, follow-up reminders, CSV export, and a skill tracker prepopulated with `FTK Imager`, `Magnet AXIOM`, `Wireshark`, `Nmap`, `Burp Suite`, `OWASP ZAP`, `Hydra`, `John the Ripper`, `Nessus`, `SQLMap`, `Python`, `SQL` (used) plus `CyberChef` and `Wazuh` (planned).
- **Two-Stage Daily Routine (`RoutinePlanner`):** Automatic Stage A (`<= 2027-01-18` pre-college prep) vs. Stage B (`>= 2027-01-19` college + workbench), editable/disableable blocks (default `15:30–17:00` afternoon rest and `19:30–20:00` dinner), week-by-week preview, and automatic overlap warnings (`detectRoutineConflicts`) with one-click reschedule.
- **Journal & Notes (`JournalAndNotes`):** Date-based mood-tagged journal entries (`+15 XP` daily) and searchable, pinnable notes linked to `SQLiteVerify`, `Banking`, `College`, `Career`, or `General`.

---

## Verified Feature Completion Checklist (30 Acceptance Criteria)

| # | Acceptance Criterion | Implemented Verification Target | Status |
|---|---|---|---|
| AC-01 | Interactive Day 1 → Day 365 3D landing scrubber (`#yr`) with dynamic headline copy | `src/features/landing/LandingPage.tsx`, `IslandCanvas` (`dayProgress`) | Verified |
| AC-02 | Zero commercial paywall, $4.99 gate, 24h trial, or Gumroad prompts | `LandingPage.tsx`, `SettingsModal.tsx` (removed; 100% free local-first) | Verified |
| AC-03 | 8-step Onboarding Wizard with draft persistence (`tiny-island-answers`) & `HowItWorksModal` | `src/features/onboarding/OnboardingWizard.tsx`, `HowItWorksModal.tsx` | Verified |
| AC-04 | Procedural 3D Three.js island with GLSL ocean, snow-melt shader, 2 hill tiers, `2027` digits, 7 buildings, landmarks | `src/island/IslandScene.ts`, `shaders/*`, `terrain/*`, `buildings/*` | Verified |
| AC-05 | Automatic WebGL-unavailable / context-lost 2D SVG fallback without overlapping banners | `src/island/IslandCanvas.tsx`, `StaticIslandFallback.tsx`, `AvatarSvg.tsx`, `PetSvg.tsx`, `RewardSvg.tsx` | Verified |
| AC-06 | Exact Warmth formula (`0–100`) & 4-theme reactive CSS system (`cold`, `dawn`, `warm`, `glow`) | `src/utils/warmth.ts` (`computeWarmth`, `resolveVisualTheme`), `src/styles/tokens.css` | Verified |
| AC-07 | Exact `grow(xp)` curve, 12 Island Levels (`0–45,000 XP`), & 7 building thresholds (`150`–`26,000 XP`) | `src/utils/xp.ts` (`LEVELS`, `BUILDING_THRESHOLDS`, `grow`) | Verified |
| AC-08 | Anti-duplicate XP ledger & clean XP reversal on undo | `src/state/useIslandStore.ts` (`applyXpGain`, `applyXpReversal`, `xpLedger`) | Verified |
| AC-09 | Today Dashboard: Habits (binary/count + editor), Water (`0–8`), Top 3, Coming Up, Mood, Sleep | `src/features/today/TodayDashboard.tsx`, `TodaySubcards.tsx`, `HabitModal.tsx` | Verified |
| AC-10 | Focus Timer (`Lock in`) with Start/Pause/Reset & `endTimestamp` persistence + Breathing circle | `src/features/today/TodaySubcards.tsx`, `useIslandStore.ts` (`tickFocusTimer`) | Verified |
| AC-11 | All 7 Building Interior Drawers + Friend Drawer (`home`, `library`, `gym`, `cafe`, `sky`, `money` in `₹` INR, `goal`) | `src/features/buildings/BuildingDrawerContent.tsx`, `BuildingInteriorsPart1.tsx`, `BuildingInteriorsPart2.tsx` | Verified |
| AC-12 | Calendar Month & Week views, drag-and-drop, 10 presets, `rrule` recurrence, & reminder polling | `src/features/calendar/CalendarView.tsx`, `src/app/App.tsx` | Verified |
| AC-13 | NLP Quick Add anchored to real `Asia/Kolkata` date (no hardcoded Jan 1 offset) + inline validation | `src/utils/nlp.ts` (`parseNaturalEvent`), `src/app/QuickAddModal.tsx` | Verified |
| AC-14 | Interactive 8-slice radial Life Wheel (`1–10`) & Goals Manager (`Steps`/`Number`, `2027 board`) | `src/features/goals/GoalsView.tsx`, `LifeWheelSvg.tsx` | Verified |
| AC-15 | Avatar Studio (`21` outfits, `17` hats, `12` extras), `6` Pets, `15` Trophies, & `6` Beach Gifts | `src/features/my-island/MyIslandView.tsx`, `src/utils/xp.ts`, `src/island/AvatarPreview.tsx` | Verified |
| AC-16 | Local/Private Friends mode with code pairing, leaderboard, privacy toggles, & honest notice banner | `src/features/friends/FriendsView.tsx`, `useIslandStore.ts` | Verified |
| AC-17 | 365-day Warmth Heatmap with clickable day inspector & Sealed Letter (`unlockDate: '2027-12-31'`) | `src/features/year/MyYearView.tsx` | Verified |
| AC-18 | Procedural WebAudio lo-fi synth, ambient ocean waves, & SFX with separate toggles | `src/services/audio.ts` (`audioEngine`) | Verified |
| AC-19 | Idempotent `Asia/Kolkata` midnight rollover preserving cumulative XP & archiving `dailyLogs` | `src/storage/rollover.ts` (`checkAndRollover`), `src/utils/date.ts` | Verified |
| AC-20 | Schema v2 types & safe v1 → v2 migration preserving user data | `src/types/island.ts` (`SCHEMA_VERSION = 2`), `src/storage/migrations.ts` | Verified |
| AC-21 | Academic Centre: MSc Forensic Science (`2027-01-19` gate), timetable, attendance `auditTrail`, configurable threshold | `src/features/academic/AcademicCentre.tsx` | Verified |
| AC-22 | Banking Centre: 5 renameable subjects (`Banking Subject 1`..`5`), `60m` default target, timer, accuracy & charts | `src/features/banking/BankingCentre.tsx` | Verified |
| AC-23 | Research Lab: `SQLiteVerify` (`2027-01-19` gate + manual override), checklist, persisted stopwatch, `manualEditHistory` | `src/features/research/ResearchLab.tsx` | Verified |
| AC-24 | Career Centre: 9-stage Kanban/Table pipeline (no auto-apply) & skill defaults (no Volatility/EnCase) | `src/features/career/CareerCentre.tsx`, `src/storage/defaults.ts` | Verified |
| AC-25 | Two-Stage Routine (Stage A `<= Jan 18` vs Stage B `>= Jan 19`) + automatic overlap conflict detection | `src/features/journal/RoutinePlanner.tsx`, `src/utils/date.ts` (`detectRoutineConflicts`) | Verified |
| AC-26 | Daily Journal (mood-tagged) & searchable/pinned Notes linked to Workbench tracks | `src/features/journal/JournalAndNotes.tsx` | Verified |
| AC-27 | Full JSON backup export/import (preview, schema check, pre-overwrite backup) + 5 CSV exports + IndexedDB mirror | `src/storage/backup.ts`, `src/storage/indexedDb.ts`, `SettingsModal.tsx` | Verified |
| AC-28 | Double-confirmed typed `RESET` & `?new` URL reset clearing all storage keys cleanly | `SettingsModal.tsx`, `src/storage/localStorage.ts` (`consumeResetQueryParam`) | Verified |
| AC-29 | PWA installability (`manifest.webmanifest`, offline-first `sw.js`, icons, install prompt support) | `public/manifest.webmanifest`, `public/sw.js`, `index.html`, `src/main.tsx` | Verified |
| AC-30 | Responsive desktop/tablet/mobile shell (`16px` mobile inputs, high-opacity modal backdrops, `prefers-reduced-motion`) | `src/styles/global.css`, `tokens.css`, `animations.css`, `MobileBottomNav.tsx` | Verified |

---

## Local Development, Build & Test Instructions

### Prerequisites
- **Node.js** (v18+ or v20+ LTS recommended) and **npm**

### Commands (from `package.json`)

```bash
# 1. Install dependencies
npm install

# 2. Start local Vite development server
npm run dev

# 3. Type-check with TypeScript (no emit)
npm run typecheck

# 4. Run Vitest unit & integration suite
npm test

# 5. Run Vitest in watch mode during development
npm run test:watch

# 6. Type-check and build production bundle into dist/
npm run build

# 7. Preview production build locally
npm run preview
```

> **Note on Service Worker in Dev vs. Prod:** In `src/main.tsx`, `/sw.js` is registered only when `import.meta.env.PROD` is `true`, so `npm run dev` stays free of stale service-worker caches. To test PWA caching and offline navigation, run `npm run build` followed by `npm run preview`.

---

## PWA Install Guide

`My Tiny Island` ships with [public/manifest.webmanifest](file:///d:/Digital_planner/public/manifest.webmanifest), [public/sw.js](file:///d:/Digital_planner/public/sw.js), and app icons in `public/icons/` (`icon-192.png`, `icon-512.png`, `share.jpg`).

- **Desktop (Chrome / Edge):** Open the app (served over HTTPS or `localhost` via `npm run preview`), then click the **Install** icon in the browser address bar—or open **Settings → Preferences & PWA** and click **Install App** when the `beforeinstallprompt` button appears.
- **Android (Chrome):** Tap the browser menu (`⋮`) → **Add to Home screen** / **Install app**.
- **iOS (Safari):** Tap **Share** → **Add to Home Screen**. The `apple-mobile-web-app-capable` meta tag in `index.html` launches it in standalone mode.

---

## Backup & Restore Guide

Open **Settings → Backup & Exports** (`src/features/settings/SettingsModal.tsx`):

1. **Full JSON Export:** Click **Export JSON backup** to download `tiny-island-backup-<YYYY-MM-DD>.json` containing the `BackupEnvelope` (`app`, `schemaVersion: 2`, `exportedAt`, and full `state`).
2. **Safe JSON Import & Rollback:**
   - Select a `.json` backup file (`previewBackupJson` validates JSON syntax and payload structure without overwriting active state).
   - Review the **Import Preview** (profile name, schema version, XP/level, item counts, schema migration warnings if `v1`, and duplicate/overlap counts against current data).
   - Click **Confirm & Restore Backup**. Before overwriting, `importBackupJson` saves your current state to `localStorage` under `locked-in-island-v2-before`.
   - If you change your mind immediately after importing, click **Undo last import** to revert to `locked-in-island-v2-before`.
3. **CSV Exports by Module:** Export individual `.csv` spreadsheets for **Calendar**, **Banking**, **Research (`SQLiteVerify`)**, **Career Pipeline**, and **Academic Attendance**.
4. **IndexedDB Snapshot Mirror:** Every state commit mirrors asynchronously to IndexedDB (`tiny-island-2027-db`, key `'primary'`). You can also save/restore a `'manual-backup'` snapshot inside **Settings → Backup & Exports**.
5. **Clean Reset:** In **Settings → Reset & Privacy**, check the acknowledgment box and type `RESET`, or append `?new` to the URL on load to wipe `localStorage` and `IndexedDB` cleanly.

---

## Assumptions & Verified vs. Configurable Details

| Setting / Domain | Default / Verified Behavior | Configurable by User? |
|---|---|---|
| **Profile & Locale** | Name `Shayan`, Year `2027`, Timezone `Asia/Kolkata` (IST), Currency `INR` (`₹`) | Name, identities, & lighthouse goal editable in Onboarding & Settings (`timezone` & `currency` fixed to `Asia/Kolkata` / `INR`). |
| **College & SQLiteVerify Start Date** | `2027-01-19` (`ACADEMIC_START_DATE`). Academic Center suppresses pre-Jan-19 sessions/overdue alerts; Research Lab gates `SQLiteVerify` until `2027-01-19`. | Research Lab provides an explicit manual pre-launch override toggle (`island-research-prelaunch-override-v1`). |
| **Routine Stages** | Stage A (`<= 2027-01-18`) vs. Stage B (`>= 2027-01-19`), including `15:30–17:00` rest and `19:30–20:00` dinner blocks | Every block can be edited, added, or deleted in **Routine**; overlap conflicts trigger automatic warnings (`detectRoutineConflicts`). |
| **Attendance Threshold** | `75%` (`academic.attendanceThresholdPercent`) | Adjustable (`50%–100%`) in Academic Centre. |
| **Banking Preparation** | 5 subjects (`Banking Subject 1`..`5`), `60` min default daily target per subject | All 5 subject names, daily target (`15–600` min), and logged sessions are fully configurable. |
| **Cybersecurity Skills** | Used: `FTK Imager`, `Magnet AXIOM`, `Wireshark`, `Nmap`, `Burp Suite`, `OWASP ZAP`, `Hydra`, `John the Ripper`, `Nessus`, `SQLMap`, `Python`, `SQL`. Planned: `CyberChef`, `Wazuh`. (`Volatility` and `EnCase` excluded.) | Fully editable (add, edit proficiency/status, delete) in Career Centre. |
| **Greenhouse Savings** | Default goal `₹50,000`, quick-add buttons `[100, 500, 1000]` INR | Goal (`>= ₹100`) and quick-add amounts configurable in Greenhouse / store. |
| **Friends / Social Sync** | Local/private mode (`mode: 'local'`, code prefix `SHY-`) with explicit UI notice | Add/remove local friend codes, toggle visibility, `hideColdDays`, and `showFriendIslands`. |
