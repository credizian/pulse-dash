# Pulse Dash

[![Pulse Dash — 22 Full-Length Rhythm Levels](./assets/preview.png)](https://credizian.github.io/pulse-dash/)

A free, ad-free rhythm-action jumping game you can play right in your browser on desktop, tablet, or phone — no download or account needed.

**[▶ Play Pulse Dash Live](https://credizian.github.io/pulse-dash/)**

> *Inspired by Geometry Dash.* 100% original code, procedural graphics, synthesized sound effects, and original level layouts — zero ads, zero trackers, and not affiliated with RobTop Games AB.

---

## At a Glance

- **22 full-length levels** (`82s–99s` each), from **Easy** to **Demon**, with 3 Secret Coins in every level and all 22 unlocked right away.
- **8 vehicle modes** that switch mid-level: **Cube** (tap to jump), **Ship** (hold to fly), **Ball** (tap to flip gravity), **UFO** (mid-air hops), **Wave** (diagonal zigzag), **Robot** (hold for higher jumps), **Spider** (instant floor/ceiling teleport), and **Swing** (toggle vertical thrust).
- **Built-in learning assists** so beginners and kids can beat tough sections without getting frustrated.
- **Icon Kit & Level Editor** with 8-mode icon customization, 20 colors, glow & trails, and 1-click shareable level links.
- **Works offline & saves automatically** in your browser — on phones you can even add it to your home screen like an app.

---

## 4 Ways to Play Any Level

Pick your mode right on the Level Select card (or switch anytime from Pause):

| Mode | How It Works |
| --- | --- |
| **Normal** | Classic 1-hit run. Earn **Stars**, **Mana Orbs**, and **Secret Coins**. |
| **♥ 3 Lives** | Start with 3 hearts — crash and continue just before the danger spot (still earns Stars & Coins!). |
| **♦ Practice** | Drop checkpoints (`Z` / `X`), slow down speed (`100%` / `85%` / `70%`), and jump to any `%` to master tricky parts. |
| **▶ Demo** | Hands-free auto-play that runs `0% → 100%` so you can watch the path first. |

---

## Helpful Assists (Toggle Anytime in Pause or Settings)

- **Jump Training Guide (`T`)** — Choose `Off`, `Hard`, or `All` to show shrinking jump rings, hold bars, and flight paths on screen (`2,087` cues across the 22 levels).
- **Game Speed / Kid Mode (`S`)** — Play **any** mode (Normal, 3 Lives, Practice, or Demo) at `50%` (Kid Mode — half speed), `65%`, `80%`, or `100%` speed. Change it on Level Select, in Pause, or with `S`.
- **Steady Camera (`C`)** — Locks vertical camera bounce during jumps and turns off crash shake for a calmer screen.
- **Noclip (No-Fail)** — Pass right through spikes and obstacles while tracking your hit count and accuracy `%` (won't award Normal Stars or Coins so legit runs stay fair).
- **Smart Practice Checkpoints** — Auto-checkpoints avoid placing traps right before spikes/walls, and if a manual checkpoint gets trapped (2 rapid crashes), it is automatically removed so you never get stuck in a loop.
- **Decimal `%` & Hitboxes** — Turn on `0.1%` progress precision (e.g., `42.7%`) and outline exact player/spike hitboxes.
- **Low-Detail Mode** — Cuts glow, particles, and pixel density so it runs smoothly on older laptops and phones.

---

## Controls

| Action | Desktop | Phone / Tablet |
| --- | --- | --- |
| Jump / Fly / Flip / Wave / Dash | `Space` / `↑` / `W` / Click | Tap anywhere (or **JUMP** button) |
| Browse levels | `←` / `→` | Swipe card left/right or tap dots |
| Pick Play Mode (Level Select) | `1`–`4`, then `Enter` | Tap mode button, then **PLAY** |
| Pause / Resume / Close | `P` / `Esc` | Tap **⏸** button |
| Cycle Game Speed (`100% / 80% / 65% / 50%`) | `S` | Level Select, Pause, or Settings |
| Cycle Jump Guide (`Off / Hard / All`) | `T` | Pause or Settings |
| Toggle Steady Camera | `C` | Pause or Settings |
| Instant Restart | `R` | Pause menu |
| Place / Remove Practice Checkpoint | `Z` / `X` (or `Backspace`) | **SET** / **DEL** buttons |
| Mute / Unmute Sound Effects | `M` | Pause or Settings |

---

## Create & Share Custom Levels

1. Click **CREATE** on the Main Menu and tap or drag to place blocks, spikes, saws, pads, orbs, portals, and coins (use `◀` / `▶` on phones or `A` / `D` on keyboard to pan).
2. Click **TEST** to play your creation, **SAVE** to keep it locally, or **JSON** to export/import it.
3. Click **SHARE** to copy a `?level=...` link — anyone who opens that link jumps straight into your custom level with no account or server required.

---

## Where Progress Is Saved

All level progress, Secret Coins, Stars, Icon Kit colors, settings, and custom levels save automatically in your browser's **`localStorage`** (`pulse_dash_save_v1`). Nothing is sent to a server.

To back up your progress or move it to another device, open **Settings → Save Data** and click **Backup / Restore JSON** or **Download `.json`** (`pulse-dash-save.json`).

---

## For Developers & Contributors

### URL Parameters

| Parameter | Description |
| --- | --- |
| `?perf` | Show live FPS, frame time (`ms`), and DPR scale during gameplay |
| `?res=low` / `med` / `high` / `0.25..1` | Scale canvas resolution (great for older devices) |
| `?ldm=1` | Start with Low-Detail Mode enabled (no glow, reduced particles, 1× DPR) |
| `?level=<encoded>` | Auto-load and launch a shared custom level from the Editor |
| `?sw=0` | Disable and unregister the offline Service Worker |

### Fork & Publish Your Own Copy (30 Seconds)

1. **Fork** this repository on GitHub.
2. Open **Settings → Pages** in your fork.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Your copy goes live at `https://<your-username>.github.io/<repo-name>/` — no build step required on GitHub Pages.

### Local Development & Verification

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
├── assets/preview.png  # 1200×630 social preview & README hero banner
├── manifest.json       # Web App Manifest for installable PWA
├── sw.js               # Offline-first Service Worker
├── icons/              # SVG & PNG app icons (192x192, 512x512)
├── src/
│   ├── template.html   # HTML shell, Open Graph tags & UI modals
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

### Contributing, Roadmap & License

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for pull request steps and [ROADMAP.md](./ROADMAP.md) for future ideas (240Hz ghost replays, Gamepad API support, custom audio synthesis, and more editor triggers).

Licensed under the [MIT License](./LICENSE) — Copyright © 2026 credizian.
