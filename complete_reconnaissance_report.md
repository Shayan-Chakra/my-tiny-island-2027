# Complete Reconnaissance & Functionality Audit — My Tiny Island Planner

- **Target Website:** `https://my-tiny-island.lockedinforeva289.workers.dev/`
- **Application Name:** My Tiny Island
- **Audit Date:** December 28, 2026
- **Methodology:** Active hands-on browser testing across the landing experience, 8-step onboarding, main dashboard, all 6 primary navigation views, modals, settings, and page-reload persistence, combined with inspection of publicly served static assets (`index.html`, `style.css`, `app.js`, `world.js`, `pay.js`, `legal.js`, `digits.js`, `app.webmanifest`, `share.jpg`, `icon-192.png`, `icon-512.png`).
- **Verification Legend:**
  - **Live Browser Verified:** Directly interacted with and observed in the running browser session.
  - **Public Asset / Code Verified:** Confirmed by inspecting publicly served client-side JavaScript, CSS, or official site imagery (used especially for 3D WebGL geometry/shaders and XP-locked building interiors, since the remote browser environment had WebGL disabled and started at 0 XP).

---

## Phase 1 — Complete Website Exploration

### Initial Landing Experience
Loading the root URL renders a full-viewport dark-mode landing experience (`body.land`) centered on the 3D island canvas (`#stage` / `#gl`):
- **Headline (Day 1 default):** `This is you on Day 1`
- **Subheading (Day 1 default):** `Cold. Dark. Just you and a tent. Now drag it.`
- **Top-right audio chip:** `Sound on` (toggles WebAudio lo-fi background music; displays `Tap for sound` on return preview).
- **Interactive Year Scrubber (`#pull`):**
  - Range slider (`#yr`, `0–1000`) labeled `Day 1` (left) and `January 1` (right), with a white circular knob featuring orange `< >` arrows.
  - Dragging the slider right fills the rail with a blue → purple → coral → gold gradient, adds a golden ring around the knob, advances the 3D island across the full 2027 growth arc, and dynamically updates the copy. At **Day 331 (November 27)**, the headline changes to `You are not the same person` and the subheading to `The lighthouse is on. You finished the big one.`
- **Primary CTA:** `Start my island` (white pill button, dark text).
- **Pricing & Code Footer:** `Free for one day. $4.99 once to keep it.` alongside an underlined `I have a code` button.
- **WebGL-Disabled Fallback (Live Browser Verified):** When WebGL is unavailable, `#gl` displays: `"Your browser has 3D turned off, so the island can't show here. Everything below still works."` (Observed UI bug: this notice overlaps the hero heading on the landing screen, Today tab, and My 2027 tab.)

### 8-Step Onboarding Flow (Live Browser Verified)
Clicking **`Start my island`** launches a dark rounded modal (`dialog#dlg`) with an 8-segment gold progress bar:
1. **Step 1/8 — Name:** `"First, what should we call you?"` | Input placeholder: `"Your first name"` | Buttons: `Close`, `Next`.
2. **Step 2/8 — Identity:** `"Who do you want to be by the end of 2027?"` (`"Pick as many as you want."`) | 2×4 selectable card grid (*Someone who is strong and in shape*, *Someone who is good with money*, *Someone who does great in school*, *Someone who runs their own business*, *Someone who is close to their people*, *Someone who is calm and happy*, *Someone who is closer to God*, *Someone who has more fun and adventures*) + custom input `"Something else: Someone who..."` | Buttons: `Back`, `Next`.
3. **Step 3/8 — Obstacles:** `"What usually makes you quit?"` (`"Pick all that fit."`) | 6 toggle cards (*I get distracted*, *I miss a day and give up*, *I try to do too much*, *I get bored*, *Nobody is watching*, *I forget why I started*) + custom input `"Something else: What gets in your way?"` | Buttons: `Back`, `Next`, `Come back to this later`.
4. **Step 4/8 — Main Goal (Lighthouse):** `"What is the one main thing you want to finish in 2027?"` (`"This becomes your lighthouse. Finish it and it lights up for good."`) | Input placeholder: `"Run a half marathon"` | Buttons: `Back`, `Next`, `Come back to this later`.
5. **Step 5/8 — Daily Habits:** `"What do you want to do every day?"` (`"Pick a few small ones. You can change these any time."`) | Pre-selected defaults: `Make my bed`, `Phone down by 11`, `Go for a walk`, `Cook at home`. Additional presets include *Work out*, *Read (20 pages)*, *Text someone I love*, *Breathe for a minute*, *No-spend day*, *Skincare*, *Study (60 minutes)*, *Clean for 10 minutes*, *Journal*, *Pray*, *Call my family*, *Work on my business*, *Walk 8,000 steps*, *Eat a real breakfast*, plus custom `"Write your own"` + `Add`.
6. **Step 6/8 — Companion Pet:** `"Who is waiting for you on the island?"` | 6 options: `Dog`, `Cat`, `Bunny`, `Fox`, `Penguin`, `Nobody, just me`. (Each pet receives a default name; e.g., Fox → `Maple`.)
7. **Step 7/8 — Avatar Customization:** `"Now make it look like you"` (`"You can change this later, and unlock more clothes."`) | Interactive 3D preview box on left + controls on right: `I'm a` (`Guy`/`Girl`), `Skin` (swatches), `Hair` (color swatches, styles, facial hair), `Outfit` (*Hoodie*, *T-shirt*, *Button shirt*, *Jersey*, *Biker jacket*, *Puffer vest* + color swatches).
8. **Step 8/8 — Ready Screen:** `"Your island is ready, [Name]"` — summarizes that habits and top 3 tasks keep it small and warm, ending with `"It's dark and cold right now. That part is up to you."` | Full-width CTA: `Step onto the island`.

### Post-Onboarding Modals (Live Browser Verified)
1. **`How your island works`** modal: 4 explanatory blocks (*Do something real*, *Your island warms up*, *You earn XP*, *Every day starts cold*) + `Got it` button.
2. **Paywall / Trial Modal (`pay.js`):** `"[Name]'s island is yours to keep"` — `$4.99 one time no subscription` (`Holiday price` badge; `$14 after January 10.`), CTAs: `Keep my island for $4.99`, `I have a code`, `Not yet, keep playing free`, plus `Refunds` and `Privacy` links. Dismissing starts a **24-hour free trial** banner below the island (`"Everything is free until tomorrow at [time]."`).

---

## Phase 2 — The Island Environment

### A. Overall Environment (Public Asset / Code & `share.jpg` Verified)
- **Dimensionality:** Full real-time **3D** rendered via **Three.js** (`WebGLRenderer` with antialiasing and soft shadows).
- **Camera Perspective:** Elevated 3/4 isometric-style perspective (`PerspectiveCamera(30, aspect, 0.5, 400)`).
- **Island Appearance:** Starts on Day 1 (`Level 1, Frozen`) as a flat, snow-covered circular plateau surrounded by dark ocean, with 4 bare winter trees, a white A-frame tent, a flickering campfire, your avatar, your curled-up pet, and 3D `2027` block digits (`digits.js`) on the front edge. As XP grows across 12 levels, concentric grassy hills rise up with stone steps, a golden sandy beach rim, turquoise coastal shallows, a wooden dock, 6 functional town buildings, pastel neighbor houses, a spinning windmill, a glowing Ferris wheel, and a red-and-white striped lighthouse at the summit.
- **Surrounding Environment & Background:** Infinite-feeling procedural GLSL ocean with animated wave ripples, distance fog (`THREE.Fog`), sky gradient shifting between deep starry night, twilight dawn, and warm peach-lavender golden hour sunset, plus a visible moon (`moonrise`) and floating clouds. Friends' islands appear in the surrounding ocean when added.
- **Lighting & Weather:** Directional sun/moon key light with dynamic shadow map (`1024×1024` or `2048×2048`), ambient/hemisphere fill, glowing point lights/sprites on building windows, campfire, street lanterns, Ferris wheel, and rotating lighthouse beam. Custom GLSL vertex-color shader (`uSnow`, `uCold`, `uTime`) smoothly melts snow and warms terrain/foliage colors as daily warmth rises from `0` to `100`. Falling snow particles appear when cold; warm glow/fireflies/sparkles appear when warm.
- **Day/Night & Progression Effects:** Supports `Auto`, `Day`, and `Night` modes (top-right HUD chip + Settings). Day/Night smoothly shifts both the 3D lighting/sky and the entire 2D UI color theme (`:root` dark/cold, `body.warm` light cream, `body.dawn` twilight purple, `body.glow` vibrant violet-gold).
- **Characters, Animals, Plants & Collectibles:** Customizable 3D player avatar (waves when clicked), interactive pet (curls up by fire below 50 warmth; runs around above 50 warmth; hops when clicked), pine trees, round leafy trees, pink cherry blossom trees, wildflowers, pebbles/rocks, and 6 beach wash-up collectibles (`swan` pink flamingo float, `sailboat`, `crown`, `umbrella`, `balloon` hot air balloon, `party` hat).

### B. Island Navigation (Live Browser + Code Verified)
- **Mouse Dragging (`pointerdown`/`pointermove`/`pointerup`):** Orbits the camera horizontally around the island.
- **Scrolling (`wheel`):** Smoothly zooms camera in and out.
- **Zoom Buttons (`#zi` `+`, `#zo` `−`):** Discrete zoom-in (`×0.78`) and zoom-out (`×1.28`) controls at bottom-right of `#stage`.
- **Touch Controls (`touchstart`/`touchmove`/`touchend`):** Single-finger drag to orbit; two-finger pinch to zoom.
- **Hovering (`pointermove` raycast):** Shows floating tooltip (`#tip`) over interactive 3D buildings/objects.
- **Clicking Objects/Buildings (`tap(b)`):**
  - Unlocked building → Camera smoothly focuses on building (`w.go(b)`), emits 14 sparkles, plays chime (`659 Hz`), and slides open the right-hand interior drawer (`aside#draw`, adding `body.inside`).
  - Locked building (tested on `My island` tab) → Shows toast `"Keep doing habits. Each one gives you XP."`
  - Pet → Hops (`w.hop()`), plays two notes, shows toast (`"[Pet] missed you"`).
  - Player Avatar → Navigates to `My island` tab, waves (`w.hi()`), scrolls to `#you` avatar editor.
  - Beach Gift Chest → Opens washed-up gift modal (`openBox()`) with fireworks and fanfare.
  - Friend's Island → Focuses camera and opens friend drawer with today's warmth score and `Wave` / `Send some warmth` button.
- **Keyboard Controls (`keydown`):** Escape closes open drawers/modals; no WASD island camera movement found.
- **Returning from Building Interiors:** Closing the slide-over drawer (`aside#draw` close button or Escape) removes `body.inside` and returns camera to the island overview.

### C. Complete Building & Interactive Location Inventory

| # | Exact Name | Internal ID | Visual Appearance (`share.jpg` & `world.js`) | Position on Island | Unlock Condition | Linked Habit Behavior | Interior Screen (`aside#draw` — Code Verified) |
|---|---|---|---|---|---|---|---|
| 1 | **Your home** | `home` | 2-story cream/peach house (`#fff0da`/`#ffd8c0`) with coral-red gable roof (`#e8604c`) | Front-left lower terrace | Level 2 — First Light (`150 XP`) | Lights up with home-linked habits (default: *Cook at home*, *Make my bed*) | Linked habit quick-check buttons + **Sleep this week** 7-day vertical bar chart (today highlighted in gold) |
| 2 | **The library** | `library` | 2-story warm cream building (`#fff3e0`/`#ffe7cc`) with royal blue gable roof (`#5b83c9`) and stacked books on roof | Front-center mid terrace | Level 5 — Harbor (`2,500 XP`; dynamic `grow(xp)` threshold) | Lights up with library-linked habits | Linked habits + interactive colored **Bookshelf** (tap book to toggle finished for `+60 XP`, 5 finished unlocks *Bookworm* trophy & Graduation cap) + `Add a book` form + "Reading now" list |
| 3 | **The gym** | `gym` | 2-story mint/teal building (`#bfe3de`/`#e2f3ee`) with teal roof (`#3f9a9a`) and giant yellow/coral dumbbell on roof | Left-middle terrace | Level 5 — Harbor (`2,500 XP`; dynamic `grow(xp)` threshold) | Lights up with gym-linked habits (default: *Go for a walk*) | Linked habits + **This week** 7-day interactive workout toggle grid (Mon–Sun teal badges) |
| 4 | **The café** | `cafe` | 2-story coral/cream building (`#ffc9b5`/`#ffe3cf`) with flat roof, planters, and red-and-white striped awning (`#e8604c`) | Front-right lower terrace | Level 7 — Garden Town (`7,500 XP`) | Lights up with café-linked habits | Linked habits + **People you checked on** pastel pill tags + `Who did you talk to?` form (`+24` sparkle burst) |
| 5 | **The observatory** | `sky` | 2-story lavender/cream tower (`#e4e2f8`/`#fff3e0`) with blue dome and golden telescope | Upper-right hillside terrace | Level 8 — Golden Hour (`12,000 XP`) | Lights up with observatory-linked habits (default: *Phone down by 11*) | Linked habits + **Your last 28 nights** dark starry SVG constellation chart plotting daily warmth scores |
| 6 | **The greenhouse** | `money` | 1-story mint structure (`#d8f0df`) with translucent curved glass barrel-vault roof | Right-middle terrace | Level 9 — Hillside (`18,000 XP`) | Lights up with greenhouse-linked habits | Linked habits + animated SVG **Savings jar** (`$saved of $saveGoal`) with coins + quick-add buttons (`+$5`, `+$20`, `+$50`) |
| 7 | **The lighthouse** | `goal` | Tall red-and-white striped cylindrical tower with glowing lantern room and rotating light beam | Island summit (center peak) | Level 10 — Skyline (`26,000 XP`; `need: 0.74`) | Represents primary 2027 goal (`S.goals[0]`); lights up when completed | Displays primary 2027 goal title, circular progress ring, interactive milestone checkboxes (`+100 XP` each), and `Open all goals` / `Pick my one main thing` button |
| 8 | **Tent & Campfire** *(Starting Camp)* | `camp` | White A-frame tent + glowing campfire | Front-center (`-1.9, 0.95, 7.6`) | Level 1 — Frozen (`0 XP`); replaced as town grows (`cur.g < 0.05`) | Visual anchor for Day 1 and cold days | Visual-only (no interior drawer) |
| 9 | **Windmill & Ferris Wheel** | *(landmarks)* | Rotating wooden windmill (upper-left); glowing multicolored Ferris wheel (far-right edge) | Upper-left / Far-right | Level 9 (Windmill) / Level 11 — Festival (`35,000 XP`, `need: 0.82`) | Visual progression landmarks | Visual-only (no interior drawer) |
| 10 | **Beach Gift Chest** | `chest` | Washed-up gift chest on the sandy beach | Beachfront | Appears periodically as a reward (`S.box`) | Unlocks 1 of 6 beach/closet collectibles or `+200 XP` | Opens `#lvl` modal with collectible icon, name, description, fireworks, and `Keep it` button |

---

## Phase 3 — Planner Feature Investigation

| Category | Status | Verified Details |
|---|---|---|
| **Daily planning** | **Fully working** | `Today` dashboard shows live date/time, dynamic greeting, circular **Today's warmth** gauge (`0–100`), **Daily habits** (`0 of N done`), **Water** tracker (`0–8` glasses), **Today's top 3** inline priority tasks, **Coming up** upcoming events list, **How do you feel?** 5-level mood picker (`Rough`, `Low`, `Okay`, `Good`, `Great`), **Sleep last night** hour slider, and **Lock in** (25-min focus timer) / **Breathe** (1-min guided breathing) card. Daily notes and daily freeform reflections: **Not found**. |
| **Calendar and scheduling** | **Fully working** | `Calendar` tab offers **Month** and **Week** (hourly grid with current-time red line) views, `<` / `Today` / `>` navigation, natural-language event input (`"Dinner with Sophia friday at 7"`, recurring rules like `"Gym every monday 5pm"`, `"Rent every month on the 1st"`), drag-and-drop rescheduling between days, 10 draggable preset chips (`Gym`, `Study`, `Dinner`, `Work`, `Appointment`, `Birthday`, `Date night`, `Pay bills`, `Trip`, `Me time`), and in-app pop-up reminders while the tab is open. Dedicated Daily-only calendar view: **Not found** (handled via side Day panel). |
| **Tasks and habits** | **Fully working** | **Top 3 Tasks:** 3 fixed daily slots (`#tp0`–`#tp2`) with inline edit, completion checkbox (`+15 XP`, `+6` warmth), clear-to-delete. No standalone priority tags, categories, or due dates on Top 3 tasks. **Habits:** Full CRUD via `Edit habits` modal (name, 32 icons + custom image upload, 9 colors, 11 completion reward icons, building link, binary check-off OR numeric counter mode `"Count it"` with target & unit), daily streaks, flame indicators, `+20 XP` per completion (`+5 XP` per partial count step). |
| **Goals and progress** | **Fully working** | `Goals` tab features an interactive 8-slice **Life wheel** (`Home`, `Body`, `Mind`, `Money`, `School`, `People`, `Work`, `Fun` rated 1–10), **My goals** list, **2027 board** (overall `%` ring + 8 category cards), 9 goal presets + custom `+ New goal` modal (title, category, 32 icons + upload, deadline shortcuts/date picker, measurement via `Steps to check off` or `A number to hit`, visual growth metaphor: `Flower` / `Mountain` / `Rocket`, motivation `"Why it matters"`). Goal cards support `-1`/`+1`/`+5` or milestone checkboxes (`+100 XP`). **Trophy shelf:** 15 achievements (`First light`, `Whole island`, `Hydrated`, `Seven bright days`, `Bookworm`, `Good friend`, `My crew`, `Clean sweep`, `Beachcomber`, `Well rested`, `Milestone`, `Locked in`, `Dear me`, `Thirty days`, `Legend`). |
| **Personal organisation** | **Partially working** | **To-do lists:** Limited to `Today's top 3`. **Reflections / Journaling:** Only `"A letter to December you"` on `My 2027` (locks until Dec 31); no general daily journal or notebook. **Notes / Subject or project management:** **Not found**. **Productivity statistics:** `My 2027` 12-month Jan–Dec daily warmth heatmap (`Cold`, `Warming up`, `Bright`, `Golden`), `Your home` 7-day sleep bar chart, `The observatory` 28-night star chart, `The gym` weekly workout grid, `The library` book tracker, `The greenhouse` savings jar, `The café` social check-in log. |
| **Island-specific mechanics** | **Fully working** | **Warmth (0–100 daily reset):** Habits (`56`), Water (`14`), Top 3 (`18`), Sleep (`8`), Mood (`4`). **XP & 12 Levels:** `0` to `45,000 XP` (`Frozen` → `Legend`), non-linear visual growth `grow(x) = min(1, (x/45000)^0.55)`. **Automatic town construction:** 6 buildings + lighthouse + windmill + Ferris wheel + neighbor houses unlock automatically by XP. **Avatar closet:** 6 unlocked + 15 locked outfits, 10+ hairstyles, 4 unlocked + 13 locked hats, 3 unlocked + 9 locked extras unlocked via levels, trophies, friends, or beach wash-ups. **Friends across the water:** Code-swap friend system, weekly race leaderboard, friend rewards (`1/3/5` friends), wave/send warmth. **Coins/Currency:** **Not found** (uses XP and Warmth only; Greenhouse tracks real-world personal savings manually). |

---

## Phase 4 — Tested Interactions & State Matrix (Live Browser Verified)

| Action | Initial State | Result | UI Response | Data Change | Persistence (After Reload) | Error Handling |
|---|---|---|---|---|---|---|
| Check daily habit (`Go for a walk`, `Cook at home`) | `0 of 4 done`, `0 XP`, Warmth `0` | `2 of 4 done`, `40 XP`, Warmth `28` | Confetti burst, floating `+20 XP`, flame lit, orange card glow, header updates to *"It's warming up"* | Habit marked done, streak `0→1`, `S.xp += 40`, `S.log[n] = 28` | **Persisted** | Clicking again toggles off and deducts XP |
| Click `Pour a glass` (×2) then `−` | Water `0 of 8` | Water `1 of 8`, `+5 XP` net | Jug pour animation, confetti, floating `+5 XP` | `S.day.water` updated `0→2→1` | **Persisted** | Clamped between `0` and `8` |
| Enter `"Test task one"` in Top 3 `#tp0` & check off | Empty input, `0 of 3` | Task added & completed, `+15 XP` | Confetti, strikethrough, orange highlight | `S.day.top[0] = ["Test task one", 1]` | **Persisted** | Empty slot cannot be meaningfully completed; clear text to remove |
| `+ Add` in Coming up / `+ Quick add` (`"Coffee with Sam tomorrow at 6pm"`) | Empty Coming up | Event added on `Sat, Jan 2, 2027` at `6pm` | Natural-language live preview → switches to Calendar tab | New event object appended to calendar array | **Persisted** | **Bug/Quirk:** Empty submit silently does nothing (no error message). On Dec 28, 2026, `"tomorrow"` resolved to Jan 2, 2027 (relative to Jan 1 calendar start) |
| Select Mood `Good` | No mood selected | `Good` active, `+5 XP`, `+4` warmth | Confetti, smiley icon highlighted | `S.day.mood = 3` | **Persisted** | Single-select toggle |
| Adjust `Sleep last night` slider to `7.5 hours` | `0 hours` | `7.5 hours`, `+10 XP`, `+8` warmth | Confetti, yellow moon fill animation | `S.day.sleep = 7.5` | **Persisted** | Bounded slider input |
| Start & pause `Lock in` timer | `25:00` | Counted down to `24:51`, paused | Button toggles `Start` ↔ `Pause`; no Reset button | Ephemeral in-memory countdown | **Did not persist** (reset to `25:00`) | N/A |
| Toggle `Day` / `Night` HUD chip | `Day` (light/warm) | `Night` (dark) | Icon switches sun ↔ moon; smooth theme transition | Theme preference saved | **Persisted** | N/A |
| Click Life wheel slice (`Body`) | Center `?`, all slices empty | `Body 8`, center `8.0` | Radial fill animation, prompt updates to *"7 left to fill in."* | Life wheel score saved for `Body` | **Persisted** | N/A |
| Add Goal preset (`Read 12 books`) & click `+1` | No goals, `0%` | Goal card created, updated to `8%` (`1 of 12 books`) | Progress bar fills, flag moves up Mountain, appears on `2027 board` | Goal added to `S.goals`, `m.have = 1` | **Persisted** | Empty custom goal title submit scrolls to top and focuses title input (no visible error text) |
| Click locked building (`Your home`) at `0 XP` | `Level 1, Frozen` | Drawer does not open | Top floating toast: `"Keep doing habits. Each one gives you XP."` | None | N/A | Gracefully blocked with toast |

---

## Phase 5 — Visual Design System Summary

*(Full token specification in `UI_DESIGN_SPECIFICATION.md`.)*
- **Typography:** Two self-hosted WOFF2 fonts: **`YS`** (`ys.woff2` — warm rounded display serif used for headings, hero text, and numeric warmth/score displays) and **`Fig`** (`fig.woff2` — variable weight `300–900` geometric sans-serif used for all UI body, buttons, labels, and inputs).
- **Color Themes (4 CSS States):**
  - **Cold / Night (`:root`):** `#0b1220` bg, `#141e30` card, `#1f2c42` input, `#eef3fb` ink, `#9fb0c8` muted, `#8ec5ff` accent, `#ffd15c` gold, `#ff8a5c` hot.
  - **Warm / Day (`body.warm`):** `#fdf1de` cream bg, `#fffdf8` card, `#fbecd2` input, `#3b2433` plum ink, `#8b6c70` muted, `#ee6a42` coral accent.
  - **Dawn (`body.dawn`):** `#1d1838` deep indigo bg, `#2a2350` card, `#b9a2ff` lavender accent.
  - **Glow (`body.glow`):** `#34226a` violet bg, `#453085` card, `#ffd15c` gold accent.
- **Animations:** 16 CSS `@keyframes` (`bk`, `br`, `bu`, `dg`, `gpf`, `gxp`, `gz`, `ic`, `ld`, `nod`, `pop`, `psp`, `st`, `up`, `wg`, `wv`), confetti bursts, floating `+XP` labels, SVG stroke-dashoffset warmth ring (`0.8s`), 3D spring growth animations, and `@media (prefers-reduced-motion: reduce)` support.

---

## Phase 6 — Responsive Design Audit (CSS Breakpoint & Layout Verified)

- **Desktop (`> 1180px`):** Fixed left sidebar (`nav.side`) + full-width `#stage` + 12-column CSS Grid dashboard below.
- **Laptop (`<= 1180px`):** Grid cards reflow (`c3` spans 6 cols; `c4/c5/c7/c8` span 12 cols; `g3` spans 6 cols).
- **Tablet & Mobile (`<= 860px`):** Left sidebar (`nav.side`) hides completely and is replaced by a fixed bottom navigation bar (`nav.tabs`). `#stage` height compacts to `54dvh` (`min-height: 370px`, `border-radius: 26px`). Desktop-only `#hint` and `.xp` chip hide; mobile-specific `.ph` icon chips (My 2027, Share, Settings) appear in the top-right `#chips` bar; Day/Night and Music chips collapse to `40–42px` icon-only circles. All inputs enforce `font-size: 16px !important` to prevent iOS Safari auto-zoom.
- **Small Mobile (`<= 560px`):** All cards collapse to single-column (`span 12`); goal ideas and calendar preset chips convert to horizontal swipeable carousels; avatar closet switches to 3-column grid; calendar month cells hide text labels and render compact 6px colored bars.
- **Short Viewports (`<= 900px` height & `<= 720px` height on `<= 560px` width):** Paywall modal (`#pay`) shrinks hero graphic and font sizes so CTAs remain above the fold without scrolling.
- **Observed Layout Issues:**
  1. WebGL-disabled notice overlaps hero headings on Landing, Today, and My 2027.
  2. `New goal` and `Settings` modal backdrops are overly translucent, causing underlying text to bleed through.
  3. Pet and avatar/friend reward preview thumbnails break when WebGL is disabled (because they are rendered off-screen via WebGL `preserveDrawingBuffer: true`!).
  4. Stray blank purple circle rendered under `Thu` in Calendar Week view.

---

## Phase 7 — Data Storage & Technical Findings Summary

*(Full breakdown in `TECHNICAL_FINDINGS.md`.)*
- **Stack:** Vanilla ES6+ JavaScript (zero React/Vue/Angular/Tailwind), **Three.js** (`three.min.js`, MIT 2010–2021 build) for procedural 3D WebGL, custom **WebAudio API** synthesizer for lo-fi music and tap chimes, native `<dialog>` elements, PWA (`app.webmanifest`), hosted on **Cloudflare Workers**.
- **Storage:** Primary persistence in `localStorage` (`locked-in-island-v2`, `locked-in-island-v2-before`, `tiny-island-answers`, `tiny-island-pass`). Optional cross-device cloud sync and license unlocking via `POST /api/<path>` (`save`, `draft`, `unlock`, `claim`, `deal`, `me`, `bye`, `count`) using a personal URL token (`?i=<token>`). Reset query parameter `?new` clears all 4 localStorage keys.
- **Persistence Verified:** Habits, XP, warmth, water, Top 3 tasks, calendar events, mood, sleep, goals, and life wheel scores all persist across navigation and full page reloads. The `Lock in` countdown timer is in-memory only and resets on reload.

---

## Phases 8–11 — Reference to Companion Specifications

- **Phase 8 (Complete Feature Inventory):** See `FEATURE_INVENTORY.md` and `feature_inventory.json`.
- **Phase 9 (Screen-by-Screen Specification & Navigation Hierarchy):** See `NAVIGATION_STRUCTURE.md`.
- **Phase 10 (Screenshot Documentation):** See `SCREENSHOTS.zip` (contains official live-rendered 3D visual assets `share.jpg`, `icon-192.png`, `icon-512.png` plus `README.md` documenting the sandbox screenshot capture limitation transparently).
- **Phase 11 (Google Antigravity Implementation Blueprint):** See `ANTIGRAVITY_IMPLEMENTATION_BLUEPRINT.md`.
