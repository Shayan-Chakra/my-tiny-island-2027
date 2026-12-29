# Technical Findings & Architecture Audit — My Tiny Island Planner

*All findings below distinguish strictly between **Confirmed Observations** (directly verified via live browser inspection and publicly served static files) and **Technical Inferences**.*

---

## 1. Hosting, Routing & Asset Inventory (Confirmed)

- **Hosting Platform:** Cloudflare Workers (`*.workers.dev`, `HTTP/2 200`, `cf-cache-status: HIT`, `cache-control: public, max-age=0, must-revalidate`, `x-frame-options: DENY`, `x-content-type-options: nosniff`).
- **Application Routing:** Single-Page Application (SPA) served from `/`. Tab navigation (`today`, `cal`, `goals`, `isle`, `pals`, `year`) is handled purely in client-side JS state without URL path changes. Two URL query parameters are handled:
  - `?new` — Inline boot script in `index.html` immediately clears all 4 `localStorage` keys (`tiny-island-answers`, `locked-in-island-v2`, `locked-in-island-v2-before`, `tiny-island-pass`), sets `window.TINY_NEW = 1`, and strips the query via `history.replaceState`.
  - `?i=<token>` — Personal cross-device cloud sync link generated in Settings (`Use it on another phone or computer`).
- **PWA Support (`app.webmanifest`):** Installable standalone web app (`display: "standalone"`, `start_url: "/"`, `theme_color: "#0b1220"`, `background_color: "#0b1220"`, icons `icon-192.png`, `icon-512.png`, plus Apple touch icon `icon-180.png`).

### Publicly Served Static Assets

| File | Size | Role |
|---|---|---|
| `index.html` | ~3.9 KB | App shell (`nav.side`, `#stage`, `#page`, `nav.tabs`, `aside#draw`, `dialog#dlg`, `dialog#lvl`, `#toast`) + `window.TINY` config |
| `style.css` | ~51 KB | Complete design system, 4 theme states, 16 `@keyframes`, responsive breakpoints |
| `three.min.js` | Minified | **Three.js** (MIT 2010–2021 build) — the sole third-party runtime library |
| `digits.js` | ~1.1 KB | Procedural 3D block geometry definitions for the island's `2027` landmark digits |
| `world.js` | ~117 KB | Complete procedural 3D world engine, GLSL water/snow shaders, buildings, avatar, pets, camera, raycasting, and off-screen thumbnail renderer |
| `app.js` | ~184 KB | Complete planner SPA logic, UI renderers, onboarding, natural-language date parser, XP/warmth engine, building interiors, WebAudio lo-fi synthesizer, and `dayCard()` snapshot builder |
| `pay.js` | ~25 KB | 24-hour free trial timer, Gumroad checkout integration, unlock/coupon code verification, and `/api/*` online sync |
| `legal.js` | ~2.4 KB | Refunds and Privacy policy modal copy |
| `ys.woff2` / `fig.woff2` | WOFF2 | Self-hosted display serif (`YS`) and variable geometric sans-serif (`Fig`, 300–900) |
| `share.jpg`, `icon-180/192/512.png` | Raster | Open Graph preview image (`1200×630`) and PWA app icons |

---

## 2. Frontend Stack & Rendering Architecture (Confirmed)

- **Frontend Framework:** **None** (100% Vanilla ES6+ JavaScript using direct DOM manipulation, template-literal HTML rendering, and native `<dialog>` elements). No React, Vue, Angular, Svelte, or bundler artifacts.
- **Styling System:** Hand-written vanilla CSS (`style.css`) with CSS Custom Properties (`--bg`, `--card`, `--in`, `--ink`, `--mut`, `--acc`, `--on`, `--line`, `--sh`, `--gold`, `--hot`), CSS Grid, Flexbox, and `color-mix()`.
- **3D Rendering Library:** **Three.js** with **zero external `.glb`/`.gltf`/`.obj` 3D models**.
  - **Main Viewport (`#gl`):** `THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })` + `THREE.PerspectiveCamera(30, aspect, 0.5, 400)` + `THREE.Fog('#223', 60, 190)` + directional sun shadow map (`1024×1024` or `2048×2048`).
  - **Avatar / Pet / Thumbnail Renderer:** Second `THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })` + `THREE.PerspectiveCamera(24, 1, 0.1, 40)`. *(Note: Because pet, outfit, hat, extra, and friend reward thumbnails are rendered dynamically via this WebGL context, all of those thumbnails appear as broken images in browsers where WebGL is disabled.)*
  - **Custom GLSL Shaders:**
    1. Shared vertex-colored building/terrain material patched via `onBeforeCompile` using uniforms `uSnow`, `uCold`, and `uTime` to blend snow (`vec3(0.72, 0.80, 0.92)`) onto upward-facing normals (`smoothstep(0.3, 0.72, vWN.y) * uSnow`) and warm/cool surface tones dynamically.
    2. Procedural animated ocean water shader using `uTime` and camera view vector.
- **Audio Engine:** Pure **WebAudio API** procedural synthesis inside `app.js` (`music(on)`, `ambience(on)`, `note(freq, delay, dur)`, `ding()`, `undo()`, `fan()`). Zero external MP3/OGG/WAV audio files.
- **State Management:** Single global mutable JavaScript state object `S` persisted via JSON serialization to `localStorage`, synced across browser tabs via the `window` `storage` event listener, and optionally synced to Cloudflare Workers via `POST /api/save`.

---

## 3. Data Storage, Sync & Persistence (Confirmed)

### Browser Storage (`localStorage`)
No `IndexedDB` or `sessionStorage` usage was observed. All local state lives in **4 `localStorage` keys**:
1. `locked-in-island-v2` — Primary serialized planner state (`S`: user profile, XP, daily habits, water, Top 3, mood, sleep, calendar events, goals, life wheel, books, workouts, people checked on, savings, 365-day warmth log, avatar/pet config, trophies, collectibles, friends, letter, settings).
2. `locked-in-island-v2-before` — Backup/previous snapshot of state before major overwrites/sync merges.
3. `tiny-island-answers` — In-progress onboarding wizard answers (`q`, `A`, `at` timestamp).
4. `tiny-island-pass` — Trial start timestamp (`t0`), monotonic clock guard (`last`), license/unlock code (`code`), coupon deal (`deal`), and one-time event telemetry flags (`c`).

### Server API Endpoints (`pay.js` — Confirmed Client Calls)
All network calls use `POST /api/<path>` with `Content-Type: application/json` (and `keepalive: true` for payloads `< 60 KB`):
- `/api/save` — Persists serialized island state online and returns monotonic revision number `rev`.
- `/api/draft` — Saves pre-unlock draft state.
- `/api/unlock` — Validates a Gumroad/purchase code and restores any existing online save (`data`, `rev`).
- `/api/claim` — Polls for completed checkout claim.
- `/api/deal` — Validates promotional discount codes.
- `/api/me` / `/api/bye` — Cross-device sync check and online copy deletion (`Delete my online copy`).
- `/api/count` — Lightweight one-time funnel/usage event counter.

### Persistence Verification Matrix (Live Browser Verified)

| Action / Data | Persists on Tab Switch? | Persists on Page Reload? | Notes |
|---|---|---|---|
| Daily habits & streaks | Yes | Yes | Stored in `locked-in-island-v2` |
| XP & Daily Warmth (`score()`) | Yes | Yes | Recalculated & logged to `S.log[S.n]` |
| Water count (`0–8`) | Yes | Yes | Stored in `S.day.water` |
| Today's Top 3 tasks | Yes | Yes | Stored in `S.day.top` |
| Calendar events | Yes | Yes | Persisted across reload |
| Mood & Sleep hours | Yes | Yes | Stored in `S.day.mood` / `S.day.sleep` |
| Goals & Life Wheel scores | Yes | Yes | Stored in `S.goals` / life wheel object |
| Day/Night theme preference | Yes | Yes | Persisted |
| `Lock in` 25:00 countdown timer | No (if leaving card) | **No** | Ephemeral JS interval; resets to `25:00` on reload |

---

## 4. Core Mathematical Formulas (Confirmed from `app.js`)

- **Daily Warmth Score (`0–100`):**
  $$\text{Warmth} = \min\left(100,\;\text{round}\left(56 \cdot \frac{1}{|H|}\sum_{h \in H}\min\!\left(1, \frac{\text{val}(h)}{\text{target}(h)}\right) + 14 \cdot \frac{\text{water}}{8} + 6 \cdot (\text{top3Done}) + 8 \cdot \mathbb{I}[\text{sleep} > 0] + 4 \cdot \mathbb{I}[\text{mood} \ge 0]\right)\right)$$
- **Island Visual Growth Curve (`0.0–1.0`):**
  $$\text{grow}(\text{xp}) = \min\!\left(1,\; \left(\frac{\text{xp}}{45000}\right)^{0.55}\right)$$
- **XP Awards Observed/Verified:**
  - Complete daily habit: `+20 XP` (`+5 XP` per partial numeric increment)
  - Pour a glass of water: `+5 XP`
  - Complete a Top 3 task: `+15 XP`
  - Log mood: `+5 XP`
  - Log sleep: `+10 XP`
  - Finish a book in Library: `+60 XP`
  - Complete a goal milestone: `+100 XP`
  - Beach chest (after all 6 gifts collected): `+200 XP`
