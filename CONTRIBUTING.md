# Contributing to Pulse Dash

Thanks for helping improve **Pulse Dash**! This repository has **zero runtime or build dependencies** — you only need Node.js 18+ and a modern browser.

## Getting Started

1. Fork and clone the repository.
2. Make your edits inside `src/` (do **not** edit `index.html` directly — it is generated).
3. Rebuild the single-file bundle:
   ```bash
   npm run build
   ```
4. Run the full verification suite (build freshness, inline script syntax, dead DOM ID check, branding/external URL audit, mechanics/3-life/Noclip/codec unit tests, and 22/22 full-length 240Hz playthroughs):
   ```bash
   npm run verify
   ```
5. Test interactively in a browser by serving the repo root (needed for Service Worker & clipboard testing):
   ```bash
   python3 -m http.server 8000
   ```
   Open `http://localhost:8000/` and check desktop (`1280×720`) and mobile (`390×844`) layouts.

## Pull Request Checklist

- [ ] Changes live in `src/` and `index.html` has been rebuilt (`npm run build`).
- [ ] `npm run verify` passes with exit code `0` (`22/22` levels passing).
- [ ] Zero external CDNs, trackers, or copyrighted third-party assets added.
- [ ] Zero console/page errors in the browser.
- [ ] Briefly describe what changed and how you tested it.
