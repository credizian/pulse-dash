# Pulse Dash

An open-source, zero-dependency **rhythm-action platformer** built with HTML5 Canvas2D, 240Hz fixed-timestep physics, and procedural WebAudio — **22 full-length levels**, **8 game modes**, and offline PWA support in a single self-contained `index.html`.

**[▶ Play Live on GitHub Pages](https://credizian.github.io/pulse-dash/)**

> *Inspired by Geometry Dash.* Pulse Dash contains **100% original code, procedural vector graphics, synthesized sound effects, and original level layouts** — zero copyrighted assets, zero ads, and zero trackers. Not affiliated with or endorsed by RobTop Games AB.

---

## Features

- **22 Full-Length Levels** (`82s–99s` each, 3 Secret Coins per level, all verified solvable end-to-end at 240Hz)
- **8 Game Modes:** Cube, Ship, Ball, UFO, Wave, Robot, Spider, and Swingcopter — plus Mini, Dual, Mirror, Gravity flips, Breakable blocks, Slopes, Teleports, and `0.5×`–`4×` speed portals
- **Training & Accessibility Assists:**
  - **Jump Training Guide** (`Off` / `Hard` / `All`) — visual jump rings, hold bars, and flight guides (`2,087` cues across all 22 levels)
  - **Steady Camera** — locks vertical jump bob and disables crash shake
  - **3-Life Mode** — continue close to where you crashed up to 3 times (repeat-danger rewind)
  - **Noclip Practice (No-Fail)** — pass through hazards while tracking hit count & 240Hz accuracy `%` (prevents cheesing Normal stars/coins)
  - **Practice Mode** — checkpoints (`Z`/`X`), slow-motion (`100%` / `85%` / `70%`), auto-checkpoints, and jump-to-`%` warp slider
  - **Decimal Progress (`%`)** — optional `0.1%` precision display (e.g. `42.7%`)
  - **Hitbox Viewer** — visualize exact player core and spike/saw hitboxes
- **Level Editor + Shareable URLs:** Build levels on desktop or mobile (`◀`/`▶` pan buttons), export/import JSON, and click **SHARE** to generate a zero-backend `?level=<encoded>` link
- **Icon Kit & Customization:** Icons for all 8 modes, 20 colors, glow toggle, and 5 trail styles (all unlocked by default or earnable via progression)
- **Mobile & PWA Ready:** Portrait/landscape responsive layouts, safe-area inset handling, swipe level carousel, multi-touch hardened controls, iOS Safari `pagehide` save-flush & pinch-zoom lock, and installable offline Service Worker (`manifest.json` + `sw.js`)
- **Performance Friendly:** Low-Detail Mode & URL flags (`?perf`, `?res=low`, `?ldm=1`) for older laptops and phones
- **Local Saves + Backup:** Auto-saves in `localStorage` (`pulse_dash_save_v1`) with JSON copy/paste backup and `.json` file download — zero servers required

---

## Controls

| Key / Action | Effect |
| --- | --- |
| `Space` / `↑` / `W` / Tap | Jump, Fly, Flip, Wave, Dash |
| `←` / `→` | Browse 22 Levels / Pan Editor |
| `1`–`4` | Pick Play Mode on Level Select |
| `Enter` | Start Selected Level |
| `P` / `Esc` | Pause / Resume / Close Modal |
| `T` | Cycle Jump Guide (`Off` / `Hard` / `All`) |
| `C` | Toggle Steady Camera |
| `R` | Instant Restart |
| `Z` / `↓` | Set Practice Checkpoint |
| `X` / `Backspace` | Remove Last Checkpoint |
| `M` | Mute / Unmute SFX |

---

## URL Parameters

| Parameter | Description |
| --- | --- |
| `?perf` | Show live FPS, frame time (`ms`), and render DPR scale |
| `?res=low` / `med` / `high` / `0.25..1` | Scale canvas resolution (great for older devices) |
| `?ldm=1` | Start with Low-Detail Mode enabled (no glow, reduced particles, 1× DPR) |
| `?level=<encoded>` | Auto-load and launch a shared custom level from the Editor |
| `?sw=0` | Disable and unregister the offline Service Worker |

---

## Fork & Publish Your Own Copy (30 Seconds)

1. **Fork** this repository on GitHub.
2. Open **Settings → Pages** in your fork.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Your copy goes live at `https://<your-username>.github.io/<repo-name>/` — no bundler or build step required on GitHub Pages.

---

## Local Development & Verification

Requires **Node.js 18+** (zero `npm install` dependencies).

```bash
# Edit source modules in src/, then rebuild the self-contained index.html
npm run build

# Verify index.html matches src/, check syntax/URLs/IDs, and sweep all 22 levels at 240Hz
npm run verify
```

### Project Structure

```text
├── index.html          # Built self-contained single-file game (committed for Pages & offline use)
├── manifest.json       # Web App Manifest for installable PWA
├── sw.js               # Offline-first Service Worker
├── icons/              # SVG & PNG app icons (192x192, 512x512)
├── src/
│   ├── template.html   # HTML shell & UI modals
│   ├── styles.css      # Responsive desktop & mobile styling
│   ├── core.js         # Physics constants, 22-level metadata, save store, WebAudio, share codec
│   ├── physics.js      # 240Hz fixed-timestep engine, 8 modes, 3-life & Noclip mechanics
│   ├── levels.js       # Procedural 22-level generator, guide cues & demo controller
│   ├── renderer.js     # Canvas2D renderer, icons, particles, mobile framing & LDM
│   └── app.js          # UI wiring, input hardening, URL params, editor, PWA registration
├── scripts/build.mjs   # Zero-dependency single-file bundler (+ --check)
├── verify.mjs          # Headless syntax, branding, mechanics, codec & 22-level 240Hz CI suite
└── .github/            # Issue templates & GitHub Actions CI workflow
```

---

## Contributing & Roadmap

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for how to submit pull requests and [ROADMAP.md](./ROADMAP.md) for ideas like 240Hz ghost replays, Gamepad API support, custom audio synthesis, and more editor triggers.

## License

[MIT License](./LICENSE) — Copyright © 2026 credizian.
