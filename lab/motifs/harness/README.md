# Motif render harness

Renders a WeftCut Motif folder to PNG stills or an H.264 preview without the
desktop app. It drives the page the way the app's capture host does:

- `motif-runtime.js` is the app's own Motif runtime (`MOTIF_RUNTIME_SOURCE` in
  `apps/desktop/src/renderer/render/motifs/runtime.ts`), injected before any
  Motif code, so the clock takeover, `motif.define`, `ctx` and `ctx.random`
  are the real ones.
- The page is served with the app's Motif CSP (no network) at exactly the
  manifest `size`, device scale factor 1.
- Each frame calls `__motifSetup(props, meta)` and then
  `__motifRender(t, props, meta)` with `t` in seconds and
  `meta = { duration, width, height, fps }`, as `captureHost.ts` does.
  Props are the manifest defaults in schema order plus `--props` overrides.
- WebGL runs on SwiftShader when there is no GPU.

It does not reproduce the capture host's marker rows, OSR texture path or
frame cache; captures are plain screenshots with a transparent background.

```sh
npm install
npx playwright install chromium-headless-shell   # once, if no browser is cached
node build-runtime.mjs /path/to/WeftCut           # refresh motif-runtime.js from a checkout

# stills, quick drafts at a smaller capture size
node render.mjs ../weft-cosmos --size 960x540 --stills 2,4,6,8
# full preview, plus a 720p copy
node render.mjs ../weft-cosmos --mp4 ../previews/weft-cosmos-1080p.mp4 --scale 1280x720
# a transparent Motif over a cut, with 0.8 s of each side around it
node render.mjs ../weft-transition --mp4 ../previews/weft-transition-over-cut.mp4 --backdrop 'cut:#2E4A62:#B5654A' --pad 0.8
node render.mjs ../weft-transition --mp4 ../previews/weft-transition-over-footage.mp4 --backdrop 'cut:../../../footage/aurora.mp4:../../../footage/lakeside.mp4' --pad 0.8
```

On a 2-core box without a GPU a 1080p `weft-cosmos` frame takes 10–20 s in
SwiftShader. With a GPU it should stay well inside the app's 5 s frame deadline
(not measured here).

## Not verified

These previews were never captured by the desktop app. Untested there: the
capture host's frame-id paint, Windows OSR textures, GPU rasterization (bloom
and 1 px lines can look slightly different from SwiftShader), the 5 s frame
deadline on a machine without a usable GPU, the props form, and placement on a
timeline. Import both folders and play them in the app before using them in a
published film.
