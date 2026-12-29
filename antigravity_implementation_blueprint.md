# Google Antigravity Implementation Blueprint — My Tiny Island Planner

*This is a developer-ready functional and architectural specification for rebuilding **My Tiny Island** in Google Antigravity. No implementation code is included.*

---

## 1. Core Product Concept & Architectural Pillars

Build a single-page, offline-first **3D Gamified Annual Life Planner** where daily productivity melts a frozen 3D island into a warm, sunlit town over a year:
1. **Immediate Visual Hook:** Full-bleed 3D island landing page with an interactive Day 1 → Day 365 timeline scrubber that transforms the frozen island into a full town in real time.
2. **Daily Warmth Loop (Resets Daily `0–100`):** Every day starts cold/snowy. Completing habits, water, Top 3 tasks, sleep, and mood raises Warmth (`0–100`), melting snow, lighting windows, waking the companion pet (above `50` warmth), and shifting the 2D/3D theme from cold night to warm golden hour.
3. **Long-Term XP Progression (Never Resets `0–45,000 XP`):** Earns 12 island levels (`Frozen` → `Legend`), automatically constructing 6 enterable town buildings, a summit Lighthouse, a Windmill, a Ferris Wheel, neighbor houses, and unlocking avatar closet items.
4. **Zero-Friction Persistence:** Instant `localStorage` persistence with optional cloud-sync URL token (`?i=<token>`) and PWA home-screen installability.

---

## 2. Recommended Technology Stack & Dependencies

- **Frontend Framework:** React (Vite + TypeScript) or Vanilla TypeScript + modular ES components (the original uses Vanilla JS for minimal bundle size, ~380 KB total).
- **3D Engine:** **Three.js** (or `@react-three/fiber` + `@react-three/drei`) with custom GLSL shaders for snow-melt vertex blending and animated ocean ripples.
- **Audio:** Native **WebAudio API** procedural synthesizer (lo-fi chords + pentatonic tap/celebration chimes) — zero audio file dependencies.
- **Date & NLP Parsing:** Lightweight custom natural-language parser (or `chrono-node`) supporting relative dates (`tomorrow at 6pm`, `next friday`), fixed dates (`3/12`, `january 14`), and recurrence rules (`every monday 5pm`, `every month on the 1st`).
- **Icons & Charts:** Inline crisp SVG icons + lightweight SVG components (Warmth ring, Life Wheel, 28-night constellation chart, Savings Jar, 365-day heatmap).
- **Styling:** CSS Custom Properties supporting 4 reactive themes (`night/cold`, `warm/day`, `dawn`, `glow`) + `@media (prefers-reduced-motion: reduce)`.
- **Fonts:** Warm rounded display serif (e.g., *Yeseva One* / *Fraunces*) paired with variable geometric sans-serif (e.g., *Figtree* / *Plus Jakarta Sans*).

---

## 3. Required 3D Assets & Procedural World Specification

All 3D assets can be built procedurally with low-poly Three.js primitives (matching the original's cohesive toy-diorama style) or exported as lightweight vertex-colored `.glb` meshes:

1. **Terrain & Environment:**
   - Base circular island plateau + 2 concentric raised hill tiers (unlocked progressively via `grow(xp)`) + stone staircase + golden sandy beach rim + turquoise shallow water halo + shoreline rocks + wooden dock.
   - Procedural animated ocean plane + distance fog + dynamic sky gradient + rising moon + clouds + falling snow particle system (active when cold) + sparkle/firefly/confetti particle bursts.
   - 3D block year digits (e.g., `2027`) mounted at the front cliff base.
2. **Starting Camp (Level 1):** White A-frame tent + animated flickering campfire + 4 bare winter trees (replaced by leafy/pine/cherry-blossom trees and wildflowers as warmth/level rises).
3. **7 Enterable Buildings (Each with Raycast Hitbox, Hover Tooltip, Window Glow Mesh, and Spring Pop-In Animation):**
   - `home` (*Your home*, Lv 2 / 150 XP): 2-story gable house (`#fff0da`/`#e8604c`), front-left.
   - `library` (*The library*, Lv 5 / 2,500 XP): 2-story blue-roof gable (`#fff3e0`/`#5b83c9`) with roof book stack, front-center.
   - `gym` (*The gym*, Lv 5 / 2,500 XP): 2-story mint/teal building (`#bfe3de`/`#3f9a9a`) with roof dumbbell, left-middle.
   - `cafe` (*The café*, Lv 7 / 7,500 XP): 2-story coral building (`#ffc9b5`/`#e8604c` striped awning) with rooftop planters, front-right.
   - `sky` (*The observatory*, Lv 8 / 12,000 XP): 2-story lavender tower (`#e4e2f8`) with blue dome and golden telescope, upper-right.
   - `money` (*The greenhouse*, Lv 9 / 18,000 XP): 1-story mint structure (`#d8f0df`) with translucent curved glass vault, right-middle.
   - `goal` (*The lighthouse*, Lv 10 / 26,000 XP): Tall red-and-white striped tower with glowing lantern + rotating beam, island summit.
4. **Landmarks & Decor:** Pastel neighbor houses, rotating Windmill (Lv 9), rotating glowing Ferris Wheel (Lv 11 / 35,000 XP), street lanterns, and 6 beach collectibles (pink flamingo float, sailboat, beach umbrella + towel, hot air balloon, gold crown, party hat) + washed-up gift chest.
5. **Characters:** Customizable 3D avatar (Guy/Girl body, skin tones, hairstyles, facial hair, 21 outfits, 17 hats, 12 extras, wave/cheer animations) + 5 companion pets (Dog, Cat, Bunny, Fox, Penguin) with curled-up (`warmth < 50`), running (`warmth >= 50`), and hop-on-tap states.
6. **Fallback Requirement (Improvement over Original):** Provide static 2D SVG/PNG fallbacks for pet, avatar, and reward thumbnails whenever WebGL is unavailable, and prevent the 3D-disabled banner from overlapping hero headings.

---

## 4. Required Data Models

### Primary Application State (`IslandState`)
- `profile`: `{ name: string, year: number, identities: string[], obstacles: string[], createdAt: number }`
- `progression`: `{ xp: number, level: number, dayIndex: number, log: Record<number, number>, trophies: Record<string, boolean>, items: string[], giftsOpened: number, hasBeachChest: boolean }`
- `today`: `{ dateKey: string, habitProgress: Record<string, number>, water: number, top3: [string, boolean][], mood: number | null, sleep: number }`
- `habits`: `Array<{ id: string, name: string, icon: string, customImage?: string, color: string, rewardIcon: string, buildingId: BuildingId, mode: 'check' | 'count', target: number, unit: string, step: number, streak: number }>`
- `calendar`: `Array<{ id: string, title: string, date: string, time?: string, recurrence?: string, category?: string, reminder: boolean }>`
- `goals`: `Array<{ id: string, title: string, category: LifeCategory, icon: string, deadline: string, measureMode: 'steps' | 'number', steps?: Array<[string, boolean]>, numberTarget?: { have: number, goal: number, unit: string }, visual: 'flower' | 'mountain' | 'rocket', why: string }>`
- `lifeWheel`: `Record<'Home'|'Body'|'Mind'|'Money'|'School'|'People'|'Work'|'Fun', number>` (1–10)
- `buildingData`: `{ books: Array<[string, boolean]>, weeklyWorkouts: boolean[7], peopleCheckedOn: string[], savedAmount: number, saveGoal: number }`
- `avatarAndPet`: `{ gender: 'guy'|'girl', skin: string, hair: string, hairColor: string, face: string, beard: string, outfit: string, outfitColor: string, hat: string, extra: string, petType: 'dog'|'cat'|'bunny'|'fox'|'penguin'|'none', petName: string }`
- `friends`: `{ myCode: string, list: FriendIsland[], visibility: 'friends'|'me', hideColdDays: boolean, showFriendIslands: boolean }`
- `yearLetter`: `{ body: string, sealed: boolean, unlockDate: string }`
- `settings`: `{ themeMode: 'auto'|'day'|'night', musicOn: boolean, tapSoundsOn: boolean, hideIsland: boolean }`

---

## 5. Feature-by-Feature Implementation Requirements

| Module | User Sees | Trigger & Behavior | Data & Persistence |
|---|---|---|---|
| **Landing & Onboarding** | Full 3D island + Day 1–365 slider + 8-step wizard | Drag slider → live 3D interpolation; `Start my island` → 8-step modal → creates `IslandState` | Saves draft in `tiny-island-answers`; commits to main `localStorage` on Step 8 |
| **Today Dashboard** | 7 cards below 3D `#stage` (Habits, Water, Top 3, Coming up, Mood, Sleep, Lock in/Breathe) | Completing items fires confetti, floating `+XP`, audio chime, recalculates Warmth (`0–100`), updates 3D snow/lights/pet | Auto-saves every mutation to `localStorage`; daily rollover resets `today` and logs yesterday to `progression.log` |
| **Building Interiors** | Right-hand slide-over drawer (`aside#draw`) | Tap unlocked 3D building or `My island` card → camera glides to building → opens themed micro-tracker; locked building shows XP toast | Mutates `buildingData` (`books`, `weeklyWorkouts`, `peopleCheckedOn`, `savedAmount`) or `goals[0]` and awards XP |
| **Calendar** | Month grid + hourly Week grid + NLP bar + 10 draggable presets + Day panel | Natural-language input parses date/time/recurrence relative to **actual current date** (fixing original's Jan 1 offset bug); drag events across days | Persists in `calendar` array; active-tab interval checks upcoming reminders |
| **Goals & Life Wheel** | Interactive 8-slice radial SVG + Goal cards + `2027 board` | Click slice radius (1–10) → updates center average; `-1`/`+1`/`+5` or milestone checks update progress bar, visual metaphor, and `+100 XP` | Persists in `goals` and `lifeWheel`; `goals[0]` links directly to The Lighthouse |
| **My Island & Closet** | 12-level strip, 6 building cards, 3D avatar studio, pet picker, 15-trophy shelf | Live 3D avatar rotation + `Wave` button; locked items show unlock condition and auto-unlock when XP/trophy/friend/beach criteria met | Persists in `avatarAndPet` and `progression` |
| **Friends** | Code generator/input, 3 friend rewards, weekly race, privacy toggles | Swap friend codes → renders friend islands in ocean → tap friend island to `Wave` / `Send some warmth` | Local + optional lightweight backend/KV store for code exchange |
| **My 2027** | 12×31 warmth heatmap + Sealed letter card | Heatmap reflects `progression.log`; `Seal it` locks textarea until Dec 31 and awards `Dear me` trophy | Persists in `progression.log` and `yearLetter` |
| **Settings & Sync** | Modal with theme, audio, reset, PWA install guide, sync link | Toggle theme/audio immediately; optional JSON export/import recommended alongside `?i=<token>` cloud sync | Persists in `settings`; `?new` resets local state cleanly |

---

## 6. Recommended Fixes Over the Original Site

1. **Fix WebGL-Disabled Fallback Overlap & Broken Thumbnails:** Position the 3D-disabled banner cleanly above/below headings and fall back to static 2D SVG/PNG thumbnails for pets, outfits, hats, extras, and friend rewards.
2. **Opaque Modal Backdrops:** Increase backdrop dimming/blur behind `New goal` and `Settings` modals so underlying dashboard text never bleeds through.
3. **Inline Validation Messages:** Show explicit inline error hints when submitting an empty Quick Add event or empty Goal title.
4. **Accurate Relative Date Parsing:** Anchor `"tomorrow"` and relative NLP expressions to the user's real local date instead of a hardcoded Jan 1 offset.
5. **Lock In Timer Reset & Persistence:** Add a `Reset` button to the 25:00 focus timer and optionally persist active end-timestamp across reloads.
6. **Local Backup:** Add JSON export/import in Settings alongside cloud sync.
