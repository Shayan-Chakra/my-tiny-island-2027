# UI Design System Specification — My Tiny Island Planner

*All color tokens, font declarations, responsive breakpoints, and animation keyframes below are directly verified from the publicly served `style.css`, `world.js`, and live browser inspection.*

---

## 1. Typography

The application self-hosts two custom WOFF2 font files with no external Google Fonts requests:

| Token / Family | Source File | Weight Range | Role & Hierarchy |
|---|---|---|---|
| **`YS`** | `ys.woff2` | Regular / Display | Warm, rounded display serif used for hero headings (`#hk`, `#gh`), modal titles, section headers, large numeric counters (warmth score `#sc`, `2027` board title, price numerals), and brand wordmark. |
| **`Fig`** | `fig.woff2` | Variable `300–900` | Clean geometric sans-serif used for body copy, card labels, buttons, form fields, chips, calendar grids, and helper captions. |

- **Hierarchy:**
  - Hero Display (`#hk`, `#gh`): Large `YS` serif, white on dark/3D canvas with soft readability contrast.
  - Modal / Section Headings (`h2`, `h3`): `YS` serif (`24px–27px` on standard viewports; scales down to `24px` on compact mobile height `<=720px`).
  - Body / Card Text: `Fig` sans-serif (`15px–17px` standard; `13px–14px` for muted metadata `.mut.sm`).
  - Inputs on Mobile (`<=860px`): Strictly locked to `font-size: 16px !important` across all `input`, `textarea`, and `select` elements to prevent iOS Safari focus zoom.

---

## 2. Color System

### Dynamic UI Themes (4 CSS States on `:root` / `body`)

| CSS Variable | Cold / Night (`:root` Default) | Warm / Day (`body.warm`) | Dawn (`body.dawn`) | Glow (`body.glow`) | Usage |
|---|---|---|---|---|---|
| `color-scheme` | `dark` | `light` | `dark` | `dark` | Native browser controls |
| `--bg` | `#0b1220` | `#fdf1de` | `#1d1838` | `#34226a` | Page canvas background & PWA theme color |
| `--card` | `#141e30` | `#fffdf8` | `#2a2350` | `#453085` | Dashboard cards, sidebar, drawers |
| `--in` | `#1f2c42` | `#fbecd2` | `#393066` | `#5842a0` | Form inputs, inset tiles, secondary wells |
| `--ink` | `#eef3fb` | `#3b2433` | `#f6f1ff` | `#fffaf0` | Primary text & icons |
| `--mut` | `#9fb0c8` | `#8b6c70` | `#b6aadb` | `#cfc0f3` | Muted labels, secondary descriptions |
| `--acc` | `#8ec5ff` | `#ee6a42` | `#b9a2ff` | `#ffd15c` | Primary interactive accent & active states |
| `--on` | `#07121f` | `#ffffff` | `#1d1838` | `#34226a` | Foreground text on accent buttons |
| `--line` | `#ffffff12` | `#3b243310` | `#ffffff14` | `#ffffff1a` | Hairline borders & dividers |
| `--sh` | `0 10px 34px #02060f66` | `0 10px 34px #d08a4a26` | `0 10px 34px #0a061f66` | `0 12px 38px #1a0d4266` | Card elevation shadows |
| `--gold` | `#ffd15c` | `#ffd15c` | `#ffd15c` | `#ffd15c` | Warmth gauge arc, XP highlights, progress bars |
| `--hot` | `#ff8a5c` | `#ff8a5c` | `#ff8a5c` | `#ff8a5c` | Streak flames, completed habit glow |

### 3D Island & Building Palette (`world.js` & `share.jpg` Verified)

| Element | Verified HEX Colors |
|---|---|
| **Your home** | Walls `#fff0da` / `#ffd8c0`, Roof `#e8604c` |
| **The café** | Walls `#ffc9b5` / `#ffe3cf`, Awning `#e8604c` |
| **The gym** | Walls `#bfe3de` / `#e2f3ee`, Roof `#3f9a9a` |
| **The library** | Walls `#fff3e0` / `#ffe7cc`, Roof `#5b83c9` |
| **The observatory** | Walls `#e4e2f8` / `#fff3e0`, Dome blue + gold telescope |
| **The greenhouse** | Walls `#d8f0df`, Translucent glass roof |
| **Library Book Spines** | `#c8554a`, `#3f7fa8`, `#d99a3c`, `#4f8a68`, `#7a5aa8`, `#b8567d`, `#3b5f8a` |
| **Café Social Pills** | `#ffd3b8`, `#ffe2a8`, `#cfe8e4`, `#f8d6e0`, `#d9ddf6` (ink `#33192b`) |
| **Gym Workout Active** | `linear-gradient(140deg, #a9f0e4, #4fc1b2)` |
| **Savings Jar Gold** | Fill `#ffd36b`, Coins `#ffc53d` with `#e39a24` stroke, Lid `#4aa6a6` |
| **Observatory Chart** | Background `linear-gradient(170deg, #1b1a4a, #4a3a86)`, Stars `#fff1b8` |
| **3D Snow / Fog** | Snow shader blend `vec3(0.72, 0.80, 0.92)`, Night fog `#223` |

---

## 3. UI Component Inventory

- **Buttons (`.btn`, `.btn.w`, `.btn.q`):** Generous pill-shaped buttons (`min-height: 44px–52px`), solid white primary on dark landing (`.btn.w`), accent-filled primary in app, soft inset secondary (`.btn.q`).
- **HUD Chips (`.chip`):** Frosted/dark translucent pills floating over the 3D `#stage` for Level, XP, Day/Night, Music, Hidden status, and mobile shortcuts.
- **Dashboard Cards:** Large rounded containers (`--card`, `--sh` shadow, `--line` border) arranged in a 12-column CSS Grid (`.c3`, `.c4`, `.c5`, `.c6`, `.c7`, `.c8`).
- **Slide-Over Drawer (`aside#draw`):** Right-anchored panel for building interiors and friend island details; dims/shifts canvas context (`body.inside`).
- **Native Modals (`dialog#dlg`, `dialog#lvl`, `#pay`):** Centered rounded dialogs for Onboarding, Habit Editor, Quick Add, New Goal, Settings, Legal, Paywall, and Level-Up/Gift celebrations. *(Known defect: `#dlg` backdrop opacity is too translucent, allowing underlying text to bleed through.)*
- **Warmth Ring (`#meter`):** `66×66` SVG circular gauge (`r=28`, `stroke-width: 7`, `stroke-dasharray: 175.9`, `#ffffff26` track, `#ffd15c` fill, `YS` 20px center numeral).
- **Tooltips & Toasts (`#tip`, `#toast`):** Floating 3D hover tooltip (`#tip`) and top-centered status toast (`#toast`, `role="status"`) with icon, bold title, and muted subtitle.
- **Inputs & Sliders:** Rounded `.field` text/date/time/select inputs (`--in` background), custom range rail (`#yr` on landing, sleep slider on Today), radial interactive SVG Life Wheel.
- **Navigation:** Persistent left vertical sidebar (`nav.side`) on desktop; fixed bottom pill tab bar (`nav.tabs`) on mobile/tablet (`<=860px`).

---

## 4. Animations & Micro-Interactions

### CSS `@keyframes` (16 Verified Keyframes in `style.css`)
`bk` (book spine pop-in with staggered `60ms` delay), `br` (breathing circle expansion/contraction), `bu`, `dg` (dialog entrance), `gpf` (greeting subtitle fade-out after 8s on narrow screens `<=700px`), `gxp` (floating `+XP` rise-and-fade), `gz`, `ic`, `ld`, `nod`, `pop` (button/card bounce), `psp`, `st`, `up`, `wg` (wiggle), `wv` (wave).

### Interactive & 3D Motion
- **Completion Feedback:** Instant multi-color confetti burst, floating `+XP` text (`floatXP`), chime SFX (`ding()`/`note()`), and 3D particle burst (`w.burst(building, count)`).
- **Warmth Meter:** `stroke-dashoffset` CSS transition (`0.8s`).
- **3D Scene:** Continuous water wave shader (`uTime`), falling snow particles (when cold), rotating windmill blades, rotating Ferris wheel, sweeping lighthouse beam, flickering campfire, pet idle/curled/running/hop animations, avatar wave/cheer animations, spring-physics building pop-in (`spring(group, need)`), and smooth camera glide (`w.go(b)`) on building tap.
- **Accessibility:** `@media (prefers-reduced-motion: reduce)` globally disables all CSS animations and transitions (`animation: none !important; transition: none !important`).

---

## 5. Responsive Design Behavior (`style.css` Verified)

| Viewport Tier | Breakpoint | Layout & Component Adaptations |
|---|---|---|
| **Desktop** | `> 1180px` | Left sidebar (`nav.side`) visible; 12-column dashboard grid; full `#chips` bar (Level + name, XP, Day/Night + label, Music + label); bottom `#hint` visible. |
| **Laptop** | `<= 1180px` | Grid columns widen: `.c3` → `span 6`, `.c4/.c5/.c7/.c8` → `span 12`, `.g3` → `span 6`. |
| **Tablet / Mobile** | `<= 860px` | `.app` switches to block layout; `nav.side` hidden (`display: none`); bottom `nav.tabs` activates; `main` gets `padding: 10px 12px 110px`. `#stage` becomes `54dvh` (`min-height: 370px`, `border-radius: 26px`). `.xp`, `.ln` (level name), and `#hint` hide. `.ph` mobile icon chips (My 2027, Share, Settings) appear in `#chips`; Day/Night and Music chips collapse to `40–42px` icon circles. Avatar editor `.you` stacks to 1 column. All form inputs locked to `16px`. |
| **Compact Mobile** | `<= 560px` | `.c3` and `.c6` stack to `span 12`; `.closet` becomes 3 columns; `.ics` icon picker becomes 6 columns; calendar month cells hide text labels (`u`, `small`) and show compact `6px` colored bars; goal `.ideas` and calendar `.stks` preset chips become horizontal scrollable rows; `#gd u` (secondary date/time part) hides. |
| **Short Screens** | `<= 900px` height & `<= 720px` height (`<= 560px` width) | Paywall dialog (`#pay`) compresses preview image (`height: 92px`), heading (`24px`), list spacing (`5px`), and price numeral (`36px`) to keep primary CTAs visible without scrolling. |
