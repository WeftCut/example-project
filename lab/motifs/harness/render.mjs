// Renders a WeftCut Motif folder headless, the way the app's capture host
// drives it: the app's own Motif runtime (motif-runtime.js) is injected before
// any Motif code, the page is exactly the manifest size, and each frame is
// `__motifSetup(props, meta)` then `__motifRender(t, props, meta)` with t in
// seconds (apps/desktop/src/main/motif/captureHost.ts, RenderStep).
//
//   node render.mjs <motif-dir> [options]
//     --out <dir>            output folder (default out/<motif name>)
//     --fps <n>              frame rate (default 30)
//     --seconds <s>          length to render (default: the Motif's content duration)
//     --props '<json>'       prop overrides
//     --stills 1.5,4,8       write only PNG stills at these times
//     --step <n>             render every n-th frame (quick drafts)
//     --mp4 <file>           encode the frames to H.264
//     --size WxH            capture size (default: the manifest size)
//     --scale WxH            also encode a scaled copy, e.g. 1280x720 (needs --mp4)
//     --backdrop cut:A:B     composite over a cut from A to B at mid-length (transparent Motifs);
//                            A and B are colours (#rrggbb) or video files
//     --pad <s>              with --backdrop, show s seconds of A before and of B after the Motif
//     --frames a:b           render only frames a..b into the existing frames folder (patching a render)
//     --keep                 keep the PNG frames after encoding
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// The CSP the app serves with every Motif render document (main/motif/protocol.ts, MOTIF_CSP).
const MOTIF_CSP = "default-src 'none'; script-src 'unsafe-inline' 'self' 'wasm-unsafe-eval'; style-src 'unsafe-inline' 'self'; connect-src 'self' data: blob:; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:";
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.wasm': 'application/wasm', '.txt': 'text/plain' };

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      if (key === 'keep') args.keep = true; else args[key] = argv[++i];
    } else args._.push(a);
  }
  return args;
}

/** Defaults from props_schema in its authored key order, then overrides (unknown keys reject, as the app does). */
function canonicalProps(schema, overrides) {
  for (const k of Object.keys(overrides)) if (!(k in schema)) throw new Error('unknown prop: ' + k);
  const props = {};
  for (const [k, spec] of Object.entries(schema)) props[k] = k in overrides ? overrides[k] : spec.default;
  return props;
}

/** ctx.duration as the app gives it: the prop named by max_duration_prop, else max_duration_s, else content_duration_s, else the layer (default_duration_s). */
function contentDuration(m, props) {
  if (m.max_duration_prop) return props[m.max_duration_prop];
  return m.max_duration_s ?? m.content_duration_s ?? m.default_duration_s;
}

function serve(root) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    const file = path.resolve(root, rel);
    if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': MOTIF_CSP, 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function ffmpeg(args) {
  if (process.env.HARNESS_TIMING) console.log('ffmpeg', args.join(' '));
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed');
}

const args = parseArgs(process.argv.slice(2));
const dir = path.resolve(args._[0] ?? '');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const props = canonicalProps(manifest.props_schema ?? {}, JSON.parse(args.props ?? '{}'));
// --size renders at another capture size (drafts); the app captures at the manifest size.
const [width, height] = args.size ? args.size.split('x').map(Number) : manifest.size;
const fps = Number(args.fps ?? 30);
const duration = contentDuration(manifest, props);
const seconds = Number(args.seconds ?? duration);
const out = path.resolve(args.out ?? path.join(here, 'out', path.basename(dir)));
fs.mkdirSync(out, { recursive: true });

const server = await serve(dir);
const browser = await chromium.launch({
  // WebGL through SwiftShader when there is no GPU, as on a CI box.
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars'],
});
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[page error]', e.message));
  await page.addInitScript({ content: fs.readFileSync(path.join(here, 'motif-runtime.js'), 'utf8') });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load' });
  const meta = { duration, width, height, fps };
  const t0 = Date.now();
  await page.evaluate(([p, m]) => window.__motifSetup(p, m), [props, meta]);
  console.log(`setup ${Date.now() - t0} ms`);

  const shoot = async (t, file) => {
    const r0 = Date.now();
    await page.evaluate(([tt, p, m]) => window.__motifRender(tt, p, m), [t, props, meta]);
    const r1 = Date.now();
    await page.screenshot({ path: file, omitBackground: true, type: 'png', timeout: 120000 });
    if (process.env.HARNESS_TIMING) console.log(`render ${r1 - r0} ms, capture ${Date.now() - r1} ms`);
  };

  if (args.stills) {
    for (const s of args.stills.split(',').map(Number)) {
      const file = path.join(out, `still-${s.toFixed(2)}s.png`);
      const t1 = Date.now();
      await shoot(s, file);
      console.log(`${file} (${Date.now() - t1} ms)`);
    }
  } else {
    const step = Number(args.step ?? 1);
    const frames = Math.round(seconds * fps);
    const framesDir = path.join(out, 'frames');
    if (!args.frames) fs.rmSync(framesDir, { recursive: true, force: true });
    fs.mkdirSync(framesDir, { recursive: true });
    const t1 = Date.now();
    const rate = String(fps / step);
    // --pad: transparent frames before and after the Motif, so a backdrop shows on its own first.
    const pad = args.backdrop ? Math.round(Number(args.pad ?? 0) * Number(rate)) : 0;
    const name = (i) => path.join(framesDir, `${String(i).padStart(5, '0')}.png`);
    let n = 0;
    // --frames a:b re-renders only those frame indices into an existing frames folder (with --keep).
    const [first, last] = args.frames ? args.frames.split(':').map(Number) : [0, frames - 1];
    if (args.frames) n = first / step;
    for (let f = first; f <= last && f < frames; f += step) {
      await shoot(f / fps, name(pad + n++));
      if (n % 30 === 0) console.log(`frame ${f}/${frames} (${((Date.now() - t1) / n).toFixed(0)} ms/frame)`);
    }
    if (pad) {
      ffmpeg(['-f', 'lavfi', '-i', `color=c=black@0:s=${width}x${height},format=rgba`, '-frames:v', '1', name(0)]);
      for (let i = 1; i < pad; i++) fs.copyFileSync(name(0), name(i));
      for (let i = 0; i < pad; i++) fs.copyFileSync(name(0), name(pad + n + i));
    }
    if (args.mp4) {
      const mp4 = path.resolve(args.mp4);
      // LANDMINE: Chromium writes a fully opaque screenshot as RGB and others as
      // RGBA; without -reinit_filter 0 ffmpeg rebuilds the filter graph at each
      // switch and drops frames from the overlay.
      const input = ['-reinit_filter', '0', '-framerate', rate, '-i', path.join(framesDir, '%05d.png')];
      const enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
      if (args.backdrop) {
        // Each side of the cut is a colour (#rrggbb) or a video file (its first seconds).
        const sides = args.backdrop.slice(args.backdrop.indexOf(':') + 1).split(/:(?=#|[^:]*\.\w+$)/);
        const total = n + 2 * pad;
        const len = (total / Number(rate)).toFixed(3), half = (total / Number(rate) / 2).toFixed(3);
        const side = (v) => v.startsWith('#')
          ? ['-f', 'lavfi', '-i', `color=c=0x${v.slice(1)}:s=${width}x${height}:r=${rate}:d=${len}`]
          : ['-t', len, '-i', path.resolve(v)];
        ffmpeg([...input, ...side(sides[0]), ...side(sides[1]),
          '-filter_complex', `[1:v]scale=${width}:${height},fps=${rate},setpts=PTS-STARTPTS[a];[2:v]scale=${width}:${height},fps=${rate},setpts=PTS-STARTPTS[b];` +
            `[a][b]overlay=enable='gte(t,${half})'[cut];[cut][0]overlay=format=auto,format=yuv420p[v]`,
          '-map', '[v]', '-frames:v', String(total), '-an', ...enc, mp4]);
      } else ffmpeg([...input, ...enc, mp4]);
      console.log('wrote', mp4);
      if (args.scale) {
        const scaled = mp4.replace(/\.mp4$/, `-${args.scale.split('x')[1]}p.mp4`);
        ffmpeg(['-i', mp4, '-vf', `scale=${args.scale.replace('x', ':')}:flags=lanczos`, ...enc, scaled]);
        console.log('wrote', scaled);
      }
      if (!args.keep) fs.rmSync(framesDir, { recursive: true, force: true });
    }
  }
} finally {
  await browser.close();
  server.close();
}
