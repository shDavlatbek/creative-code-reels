# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Source for short creative-coding Instagram reels (portrait, ~20–30 s, mostly 1080×1920). Each top-level folder is a fully independent project with its own dependencies; there is no root `package.json`, no shared code, no tests and no linter. The READMEs are written for beginners (followers who download the ZIP), so keep their tone and step-by-step style when editing them.

| Folder | Stack | Run |
|---|---|---|
| `love-words-flower/` | Vite + React Three Fiber + GSAP + GLSL | `npm install && npm run dev` |
| `particle-rose-bouquet/` | Vite + React Three Fiber + GSAP + GLSL | `npm install && npm run dev` |
| `love-heart-td/` | Single `index.html`, three.js from CDN | `npx serve .` (must be served over http) |
| `code-sakura/` | Single HTML files, three.js from CDN | double-click `code-sakura.html`; `reel/` needs `npx serve .` |

## Commands

Vite projects (run inside the project folder):
- `npm run dev`: dev server (http://localhost:5173)
- `npm run build`: normal build to `dist/`
- `npm run build:single`: one self-contained HTML in `dist-single/` (`vite-plugin-singlefile`, all assets inlined)

The committed `love-flower-standalone.html` / `rose-bouquet-standalone.html` are `build:single` output. They do not update automatically: after changing `src/`, rebuild and copy `dist-single/index.html` over the standalone file.

Other:
- `love-heart-td`: `python render.py` (or `--frames 90` for a quick test) renders a frame-exact MP4 via Playwright + ffmpeg. Needs `pip install playwright imageio-ffmpeg` and `python -m playwright install chromium`.
- `love-words-flower`: `npm run fonts -- <fontsource-extract-dir>` re-subsets fonts (needs `fontTools`; the script calls `python3`, which may be `python` on Windows).

## Shared architecture

All four projects follow the same pattern:

- **GPU does the animation.** Particle and word positions are generated once on the CPU into typed-array attributes. Vertex shaders rebuild the shapes every frame from a few uniforms (bloom, grow, wind, time…), so the whole scene is 2–3 draw calls.
- **One deterministic master timeline drives everything.** In the R3F projects a GSAP timeline mutates a shared `uniforms` object and a plain `cam` object. `CameraController.jsx` / `CameraRig.jsx` read `cam` each frame. Flower and camera share one timeline so they stay in sync. Change timing in `growthTimeline.js` (flower) or `timeline.js` (bouquet), not in components.
- **Time is seekable for frame-exact export.** The plain-HTML projects expose `window.setTime(t)` and `window.ready` (a promise). `render.py` drives `setTime` frame by frame. The live rAF loop is skipped when `navigator.webdriver` is set. Keep `setTime(t)` a pure function of `t`: the love-heart bird flock is simulated in fixed sub-steps from 0, so frames must be rendered in order. The rose bouquet does the same in the browser: `exporter.js` seeks the GSAP timeline per frame and encodes with WebCodecs + `mp4-muxer`.
- **No on-screen UI.** Controls are hidden keys (R replay, Space pause; the bouquet adds E export MP4 and F fullscreen) plus URL params (`?seek=18&pause` flower, `?t=21` / `?q=0.5` bouquet, `?t=10` heart). Don't add visible controls or captions unless asked.

### love-words-flower pipeline

`languageData.json` (117 languages) → `fonts.js` loads subsetted woff2 per script (`src/fonts/manifest.json`) → `textAtlas.js` has the browser shape each sentence into a canvas atlas (troika-three-text is avoided on purpose: it can't shape Indic/SE-Asian scripts) → `petalCoordinates.js` builds invisible guide surfaces for an aconite (stem, palmate leaves, flower spike, hooded flowers) → `typographyPlacement.js` lays sentences along the guides and packs attributes → `TypographyFlower.jsx` draws one instanced geometry. If you add or change text in `languageData.json`, the font subsets must be rebuilt or new glyphs will be missing.

Each sentence stores two poses (0 = bud/folded, 1 = open) and the shader interpolates between them about a hinge. The `comp` value picks which uniform drives it: stem → `uGrow`; leaves → `uLeaf`/`uLeafOpen`; everything ≥ 2 rides the stem tip, scaled by `uBudScale`, and unfolds with `uBloom`. `petalCoordinates.js` derives per-sentence delays from the timeline's start times and durations (`growAt`, `bloomStart`, `arriveAt`), so a timing change in `growthTimeline.js` needs the matching change there.

`src/utils/quality.js` holds the phone/PC profile (DPR cap, density, atlas scale, MSAA, mirror resolution). `App.jsx` also lowers DPR adaptively via drei `PerformanceMonitor`; `?quality=high|low` forces a profile and disables that.

`src/phrases.json` and `src/love/Quote.jsx` are not imported anywhere (`Quote.jsx` imports a missing `./fonts`), so they are leftovers.

### Plain-HTML projects

- three.js comes from a jsDelivr import map (`three@0.170.0`). The R3F projects use npm `three ^0.169`, so APIs can differ slightly.
- `love-heart-td/index.html` `fetch`es `phrases.json` (format `[language, text, script]`, one entry per line) and loads Noto fonts from CDN, so it fails on `file://`. Tunables: `NB/NT/NS` counts, `TD0…VAN1` phase times, `KEYS` camera path.
- `code-sakura/code-sakura.html` and `code-sakura/reel/index.html` are separate copies of the tree code (the reel adds the editor/typing overlay), so a change to one does not reach the other.

## Repo notes

- `.gitignore` excludes `node_modules/`, `dist/`, `dist-single/` and `*.mp4`, so rendered videos are never committed.
- Commit messages are prefixed with the project folder, e.g. `love-heart-td: …`.
