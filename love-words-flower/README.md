# The language of love: a cinematic 3D typographic aconite

An aconite (monkshood, *Aconitum napellus*) drawn entirely with sentences that mean "I love you" in 117 languages, each in its native script.
About 7,000 sentences gather out of the dark. They form a tiny spike of closed buds on a short stem. The stem grows tall and puts out deeply cut, hand-shaped leaves. Then the hooded blue-violet flowers open one after another from the bottom of the spike to the top, above a glossy black mirror. The whole sequence takes about 30 seconds.

There is no flower mesh anywhere. Every hood, sepal, stamen, leaf, the stem and the flower stalks are sentence quads. The parametric surfaces in `src/utils/petalCoordinates.js` only tell sentences where to stand and are never rendered. Remove the text and nothing remains.

## Run

```bash
npm start              # installs, then starts Vite and opens the browser
npm run dev            # dev server only
npm run build:single   # one self-contained HTML file in dist-single/
```

There's no on-screen UI. Touch or click at any time to take over the camera (the plant keeps growing); after the 30-second sequence a slow auto-orbit starts and pauses whenever you move.

| | PC | Phone |
|---|---|---|
| Rotate | drag | one finger |
| Zoom | mouse wheel (zooms toward the cursor) | pinch |
| Move up / down the plant | right-drag or arrow keys | two fingers |
| Replay | **R** | reload the page |

Dev-only URL helpers: `?seek=18&pause` freezes a moment, and `&view=radius,azimuth,elevation,targetY` sets the camera.

### Deploy on Netlify
`netlify.toml` at the repo root already sets everything (base `love-words-flower`, `npm run build`, publish `dist`, Node 20).
In Netlify: **Add new site → Import an existing project → GitHub**, pick this repo and press **Deploy**. Every push to `main` redeploys.

### Phone and PC performance
`src/utils/quality.js` picks a profile automatically (touch screen or small screen → phone):

| | PC | Phone |
|---|---|---|
| Resolution (DPR) | up to 2 | up to 1.75 |
| Sentence density | 1 | 0.8 |
| Text atlas | full size | 0.625 × (less GPU memory) |
| MSAA / mirror | 4× / 1024 px | 2× / 512 px |
| Light motes | 700 | 350 |

On both, the resolution steps down automatically when the frame rate drops and recovers when it improves, and the glow pass switches off once every sentence has landed.
Add `?quality=high` (or `?quality=low`) to force a profile and lock the resolution, for example when screen-recording.

## Structure

```
src/
  App.jsx                         fonts -> atlas -> plant guides -> <Experience>, adaptive resolution
  components/
    Experience.jsx                scene, lights, fog, post-processing, master timeline
    TypographyFlower.jsx          all sentences: one instanced geometry, 2 draw calls
    ReflectiveFloor.jsx           real planar reflection (drei MeshReflectorMaterial) + contact shadows
    ParticleSystem.jsx            fine floating light motes
    CameraController.jsx          scripted cinematography, then orbit / zoom / pan (touch and mouse)
  animations/growthTimeline.js    the 30 s GSAP timeline (plant + camera in one)
  shaders/wordShaders.js          flight, assembly, unfolding, bending, growth, sway, lighting
  utils/
    languageData.json             117 verified translations
    petalCoordinates.js           invisible guides: stem, palmate leaves, flower spike, 28 hooded flowers
    quality.js                    phone / PC profiles
    typographyPlacement.js        lays sentences end-to-end along guide lines, packs GPU attributes
    textAtlas.js / fonts.js       shaped multilingual glyph atlas from subsetted Noto fonts
tools/build_fonts.py              re-subsets fonts after editing languageData.json
```

### Timeline
| s | What happens |
|---|---|
| 0–5 | A tiny spike of closed buds appears on a short stem |
| 5–10 | The stem rises and the spike lengthens; each leaf gathers as the growing tip passes it |
| 10–16 | The lowest flowers lift their hoods and spread their side sepals |
| 16–23 | The bloom climbs the spike; the topmost buds stay closed |
| 23–27 | The plant settles into a gentle sway |
| 27–30 | The camera pulls back to reveal the whole plant and its reflection, then hands over to free orbit |

### Why not troika-three-text for the sentences
troika doesn't apply full OpenType shaping to Indic and Southeast Asian scripts, so Hindi, Bengali, Tamil, Telugu, Khmer, Burmese and others would render incorrectly. Each sentence is shaped once by the browser into a texture atlas. It is then drawn as a real 3D quad, bent onto its guide surface, which keeps every script correct and the whole plant to two draw calls.

## Tuning
- Flowers: the `NF` loop in `petalCoordinates.js` (count, size up the spike, `open` = when each one opens; ≥ 1 stays a bud). The hood's profile is `HELMET`, the side sepals are `lat`, the lower ones `low`
- Leaves: the `NLEAF` loop (size, height on the stem) and `lobe()` (segments, notches, teeth)
- Spike height: `RACEME_H`; stem shape: `STEM`
- Colours: `PAL` in `petalCoordinates.js`
- Timing and camera: `growthTimeline.js`
- Phone / PC trade-offs: `quality.js`
- Mirror: `ReflectiveFloor.jsx` (`mixStrength`, `blur`, `mixBlur`)
