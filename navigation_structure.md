# Navigation Structure & Screen-by-Screen Specification — My Tiny Island Planner

## Complete Navigation Hierarchy

```text
Landing Preview (body.land — #stage + #hook + #pull)
  ├── [Audio Chip] Sound on / Pause music
  ├── [Slider] Drag through 2027 (Day 1 → Day 365 live preview)
  ├── [Button] I have a code ──▶ Code Unlock Modal (#dlg)
  └── [CTA] Start my island ──▶ 8-Step Onboarding Modal (#dlg)
                                  ├── Step 1: Name
                                  ├── Step 2: 2027 Identity
                                  ├── Step 3: Quitting Obstacles
                                  ├── Step 4: Main Goal (Lighthouse)
                                  ├── Step 5: Daily Habits
                                  ├── Step 6: Companion Pet
                                  ├── Step 7: Avatar Customization
                                  └── Step 8: Ready Screen ──▶ Main App
                                                                 ├── Auto-Modal 1: How your island works
                                                                 └── Auto-Modal 2: Paywall / 24h Trial (#pay)

Main Application Shell (Persistent 3D Island #stage + Navigation Shell)
  ├── Persistent Island HUD (#stage overlays)
  │    ├── Date/Time Chip (#gd) + Dynamic Greeting (#hi)
  │    ├── Top-Right Chips (#chips):
  │    │    ├── Level Chip ──▶ My island tab
  │    │    ├── XP Chip (desktop only)
  │    │    ├── Day / Night Toggle
  │    │    ├── Music Toggle
  │    │    ├── Hidden Chip (when privacy = Just me) ──▶ Friends tab
  │    │    └── Mobile-Only Chips (.ph <= 860px): My 2027, Share my day, Settings
  │    ├── Bottom-Left Warmth Gauge (#meter)
  │    ├── Bottom-Right Zoom Controls (#zm: +, −)
  │    └── 3D Interactive Hitboxes (tap on island):
  │         ├── Your home (unlocked >= 150 XP) ──▶ Slide-Over Drawer (aside#draw: Sleep chart + Home habits)
  │         ├── The library (unlocked >= 2,500 XP) ──▶ Slide-Over Drawer (aside#draw: Bookshelf + Library habits)
  │         ├── The gym (unlocked >= 2,500 XP) ──▶ Slide-Over Drawer (aside#draw: Weekly workouts + Gym habits)
  │         ├── The café (unlocked >= 7,500 XP) ──▶ Slide-Over Drawer (aside#draw: People checked on + Café habits)
  │         ├── The observatory (unlocked >= 12,000 XP) ──▶ Slide-Over Drawer (aside#draw: 28-night star chart + Sky habits)
  │         ├── The greenhouse (unlocked >= 18,000 XP) ──▶ Slide-Over Drawer (aside#draw: Savings jar + Money habits)
  │         ├── The lighthouse (unlocked >= 26,000 XP) ──▶ Slide-Over Drawer (aside#draw: Primary 2027 goal + milestones)
  │         ├── Friend's Island ──▶ Slide-Over Drawer (aside#draw: Friend warmth + Wave / Send warmth)
  │         ├── Beach Gift Chest ──▶ Gift Celebration Modal (dialog#lvl)
  │         ├── Player Avatar ──▶ My island tab (#you scrolled into view)
  │         └── Companion Pet ──▶ Hop animation + Toast notification
  │
  ├── Primary Navigation (Desktop: Left Sidebar nav.side | Mobile <= 860px: Bottom Bar nav.tabs)
  │    ├── [+ Quick add] (Sidebar CTA) ──▶ Natural-Language Event Modal (#dlg)
  │    ├── Today (default active tab)
  │    │    ├── Daily habits card ──▶ [Edit habits] ──▶ Edit Habit / Add Habit Modals (#dlg)
  │    │    ├── Water card
  │    │    ├── Today's top 3 card
  │    │    ├── Coming up card ──▶ [+ Add] ──▶ Natural-Language Event Modal (#dlg)
  │    │    ├── How do you feel? card
  │    │    ├── Sleep last night card
  │    │    └── Lock in / Breathe timer card
  │    ├── Calendar
  │    │    ├── Natural-Language Bar + Suggestion Chips
  │    │    ├── Month View / Week View toggle + Date Navigation (<, Today, >)
  │    │    ├── Draggable Preset Chips (10 categories)
  │    │    └── Selected Day Panel ──▶ [+ Add] ──▶ Event Modal (#dlg)
  │    ├── Goals
  │    │    ├── [My goals] / [2027 board] view toggle
  │    │    ├── Interactive 8-Slice Life Wheel
  │    │    ├── Active Goal Cards (progress controls + edit pencil)
  │    │    └── Need a goal? Presets + [+ New goal] ──▶ New/Edit Goal Modal (#dlg)
  │    ├── My island
  │    │    ├── 12-Level Progression Strip
  │    │    ├── How your town gets built (6 building cards → Drawer if unlocked / Toast if locked)
  │    │    ├── This is you (3D Avatar Preview + Guy/Girl + 7 customization tabs)
  │    │    ├── Companion Pet Selector (6 options)
  │    │    └── Trophy Shelf (15 achievements)
  │    ├── Friends
  │    │    ├── Code Swap (Get my code / Paste a code)
  │    │    ├── Friend Rewards (1 / 3 / 5 friends)
  │    │    ├── This week's race (leaderboard)
  │    │    └── Privacy Controls (Visibility radios + 2 toggles)
  │    └── My 2027
  │         ├── Every day of 2027 (12-row Jan–Dec Warmth Heatmap)
  │         └── A letter to December you (Textarea + Seal it)
  │
  └── Secondary Sidebar Footer Links (Desktop nav.side; Mobile .ph chips)
       ├── Share my day ──▶ Day Card Share Modal / Snapshot
       ├── Settings ──▶ Settings Modal (#dlg)
       │    ├── How does this work? ──▶ Intro Modal
       │    ├── Keep it for $4.99 / I have a code ──▶ Paywall / Code Modal
       │    ├── Put it on my home screen ──▶ PWA Install Guide Modal
       │    ├── Use it on another phone or computer ──▶ Personal Sync Link Modal (?i=<token>)
       │    ├── Start over / Delete my online copy ──▶ Confirmation Flow
       │    └── Refunds / Privacy ──▶ Legal Info Modal (legal.js)
       └── See the whole year ──▶ Exits back to Landing Preview (body.land)
```

---

## Screen-by-Screen Specification

### 1. Landing Preview (`body.land`)
- **Purpose:** Hook visitors with an interactive visual transformation of Day 1 → Day 365 and convert them into onboarding or code unlock.
- **Entry / Exit:** Root URL `/` on first visit, or clicking `See the whole year` from sidebar. Exits via `Start my island` (to onboarding) or `Back to my island` (for returning users).
- **Layout & Hierarchy:** Full-viewport 3D canvas (`#stage`), centered top hero headline/subheadline (`#hook`), top-right audio chip, bottom-centered scrubber + CTA container (`#pull`).
- **Controls:** `#yr` range slider (`0–1000`), `Sound on` chip, `Start my island` button, `I have a code` link.
- **Animations:** Smooth 3D island growth and lighting interpolation tied to slider value; gradient rail fill and glowing golden knob ring.

### 2. 8-Step Onboarding Wizard (`dialog#dlg`)
- **Purpose:** Personalize the user's name, 2027 identity, obstacles, lighthouse goal, starter habits, pet, and avatar before entering the island.
- **Entry / Exit:** Triggered by `Start my island`. Exits via `Close` (Step 1) or `Step onto the island` (Step 8).
- **Layout:** Centered dark rounded modal with top 8-segment gold progress bar, bold serif prompt, interactive selection grid/inputs, and bottom navigation row (`Back` / `Next` / `Come back to this later`).
- **Empty / Error States:** Step 3 and Step 4 are skippable via `Come back to this later`; Step 5 pre-selects 4 default habits so the user never enters with an empty habit list.

### 3. Today Dashboard (`page = 'today'`)
- **Purpose:** Primary daily execution screen driving daily Warmth (`0–100`) and XP.
- **Entry / Exit:** Default tab after onboarding or returning via sidebar/bottom bar `Today`.
- **Layout:** Persistent 3D `#stage` header (with HUD chips, greeting, warmth ring, zoom buttons), optional 24-hour trial banner (`#pbar`), followed by a 12-column CSS Grid of rounded cards:
  1. **Daily habits** (`0 of N done`, `Edit habits` button, habit cards with check state & streak flame)
  2. **Water** (`0 of 8`, clickable jug/glass SVG, `Pour a glass`, `−`)
  3. **Today's top 3** (3 inline text inputs `#tp0`–`#tp2` with completion checkboxes)
  4. **Coming up** (upcoming calendar events list + `+ Add`)
  5. **How do you feel?** (5 smiley mood buttons: `Rough`, `Low`, `Okay`, `Good`, `Great`)
  6. **Sleep last night** (hour slider + moon graphic)
  7. **Lock in / Breathe** (tabbed 25:00 focus timer with `Start`/`Pause` and 1-min guided breathing circle)
- **Empty / Error States:** `Coming up` shows empty state until an event is added; `Top 3` shows placeholder lines.
- **Animations:** Confetti bursts, floating `+XP` labels, jug pouring animation, moon fill, smooth warmth arc transition (`0.8s`).

### 4. Calendar (`page = 'cal'`)
- **Purpose:** Schedule one-off and recurring 2027 events with natural-language input and drag-and-drop rescheduling.
- **Entry / Exit:** Sidebar / bottom tab `Calendar`, or auto-navigated after adding an event via Quick Add.
- **Layout:** Date status banner (`Your calendar opens January 1, 2027`), natural-language input bar + 3 example suggestion chips, Month/Week grid with `<` / `Today` / `>` controls, 10 draggable preset chips, and Selected Day side panel with reminder bell icons.
- **Empty / Error States:** Submitting empty text in the natural-language bar silently does nothing.

### 5. Goals (`page = 'goals'`)
- **Purpose:** Define, visualize, and track 2027 goals alongside an 8-category Life Wheel.
- **Entry / Exit:** Sidebar / bottom tab `Goals`, or from The Lighthouse drawer (`Open all goals`).
- **Layout:** Header with `My goals` / `2027 board` toggle and `+ New goal` button. `My goals` shows the 8-slice **Life wheel**, active goal cards (with Flower/Mountain/Rocket growth illustration, `%`, progress bar, `-1`/`+1`/`+5` or milestone checkboxes, edit pencil), and `Need a goal?` 9-preset grid. `2027 board` shows a gradient `2027` banner, overall `%` ring, and 4×2 category grid.
- **Empty / Error States:** Empty Life wheel displays `?` at center; empty categories on `2027 board` display `"Nothing here yet"`. Submitting `+ New goal` with an empty title scrolls to top and focuses the title input.

### 6. My Island (`page = 'isle'`)
- **Purpose:** Track long-term XP progression, inspect town buildings, customize avatar & pet, and view trophies.
- **Entry / Exit:** Sidebar / bottom tab `My island`, HUD Level chip, or tapping your 3D avatar.
- **Layout:** 12-level horizontal progression strip, `How your town gets built` 6-building grid (showing remaining XP, linked habits, and interior preview), `This is you` 3D avatar customizer (`Guy`/`Girl`, `Wave`, `Show everything`, 7 tabs: `Outfit`, `Hair`, `Face`, `Beard`, `Hats`, `Extras`, `Skin`), `Who is waiting for you?` 6-pet selector, and 15-item `Trophy shelf`.
- **Empty / Error States:** Locked buildings show XP remaining and trigger a toast when tapped; locked closet items display unlock conditions (`Reach level N`, `Add N friends`, `Washes up on the beach`, or trophy requirement).

### 7. Friends (`page = 'pals'`)
- **Purpose:** Connect with friends via code-swapping, compare weekly warmth, unlock social cosmetics, and manage island privacy.
- **Entry / Exit:** Sidebar / bottom tab `Friends`, or HUD `Hidden` chip.
- **Layout:** Header (`Across the water`), two-step code swap cards (`1. Send your code` → `Get my code`; `2. Paste theirs` → input + `Add`), `Friend rewards` (`0 of 5`: *Best friends tee*, *Heart headband*, *Balloons*), `This week's race` leaderboard, and `Who can see your island?` privacy controls (`Only my friends` / `Just me, nobody else`, `Hide my cold days`, `Show friends' islands`).

### 8. My 2027 (`page = 'year'`)
- **Purpose:** Long-term annual reflection via a 365-day warmth heatmap and a time-locked letter to future self.
- **Entry / Exit:** Sidebar `My 2027` or mobile top-right `.ph` chip.
- **Layout:** Hero island banner, `Every day of 2027` 12-row Jan–Dec contribution heatmap with 4-level legend (`Cold`, `Warming up`, `Bright`, `Golden`), and `A letter to December you` textarea (`Dear me,`) + `Seal it` padlock button.

### 9. Building Interior Drawers (`aside#draw`)
- **Purpose:** Reward XP progression with dedicated micro-trackers linked to each building's theme.
- **Entry / Exit:** Tapping an unlocked 3D building on `#stage` or its card on `My island`. Exits via close button or `Escape`.
- **Screens:** `Your home` (7-day sleep chart), `The library` (interactive bookshelf + add book), `The gym` (7-day workout toggles), `The café` (people checked on pills + add person), `The observatory` (28-night starry warmth chart), `The greenhouse` (savings jar + `+$5`/`+$20`/`+$50`), `The lighthouse` (primary 2027 goal + milestones), and `Friend's island` (friend's today warmth + `Wave`/`Send some warmth`).

### 10. Settings & System Modals (`dialog#dlg`, `#pay`, `dialog#lvl`)
- **Settings:** Name input, `How does this work?`, `Day or night` (`Auto`/`Day`/`Night`), toggles (`Lo-fi music`, `Tap sounds`, `Hide my island`), `Start over`, `Keep it for $4.99`, `I have a code`, `Put it on my home screen` (3-step PWA guide), `Use it on another phone or computer` (`?i=<token>` copyable sync link), `Delete my online copy`, `Refunds`, `Privacy`, `Done`.
- **Celebration Modal (`dialog#lvl`):** Used for Level-up celebrations and Beach Gift Chest openings (`openBox()`), featuring radial golden spotlight, icon, title, message, fireworks, and single CTA.
