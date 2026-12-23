// Weft Cosmos: a weave becomes a galaxy.
// Why one Motif: the threads and the galaxy are one interaction. The galaxy's
// particles are the cloth's fibres unravelling, so neither part can be timed
// on its own layer. Cues are props (cue_galaxy_s, cue_title_s).
//
// Act 1  warp: pale vertical threads lowered from the top (the human's intent).
// Act 2  weft: gold threads shuttle across, over and under the warp (the agent).
// Act 3  at cue_galaxy_s the cloth spins, winds into spiral arms by
//        differential rotation and unravels into thousands of trails.
// Act 4  the galaxy turns slowly; the title fades in at cue_title_s.
//
// Every visible state is a closed-form function of t: positions are computed
// on the CPU in frame(t), trails are the same function sampled at earlier
// times, and randomness comes from ctx.random seeded by the `seed` prop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const ease = (x) => { const u = clamp01(x); return u * u * u * (u * (u * 6 - 15) + 10); }; // smootherstep
const outCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3);

// Loom layout in the weave plane (world units, camera looks down -z).
const N_WARP = 7, N_WEFT = 5, DX = 1.35, DY = 1.2, X0 = -(N_WARP - 1) * DX / 2, Y0 = -(N_WEFT - 1) * DY / 2;
const HALF = 6.2, SAMPLES = 320, AMP = 0.16, HALF_W = 0.075;
// Galaxy: two trailing arms, tilted towards the camera and rolled for a diagonal.
const ARMS = 2, WIND = 1.45, TILT = -1.02, ROLL = 0.42, TRAIL_S = 1.0, K = 14;
const DISK = new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, 0, ROLL, 'ZXY'));
// The cloth hangs slightly turned in space, so the push-in reads as depth.
const CLOTH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0.12, -0.05, 'ZXY'));

let S = null; // everything one setup owns

function gaussTexture(size, core, halo) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
    const a = Math.exp(-((r / core) ** 2)) + halo * Math.exp(-((r / 0.6) ** 2));
    img.data.set([255, 255, 255, Math.min(255, a * 255)], (y * size + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; return tex;
}

// A ribbon's cross-section: bright core, soft halo (u runs across the ribbon).
function profileTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 1;
  const g = c.getContext('2d'), img = g.createImageData(64, 1);
  for (let x = 0; x < 64; x++) {
    const d = (x + 0.5) / 64 - 0.5;
    const v = Math.exp(-((d / 0.05) ** 2)) + 0.14 * Math.exp(-((d / 0.2) ** 2));
    img.data.set([255, 255, 255, Math.min(255, v * 255)], x * 4);
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; return tex;
}

function gauss(rand) { return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TAU * rand()); }
const col = (hex) => new THREE.Color(hex); // hex props arrive as sRGB; THREE.Color converts to linear

// Thread centrelines in the weave plane. Weft j sits over warp i where i+j is even.
const warpX = (i, y) => X0 + i * DX + 0.05 * Math.sin(y * 0.8 + i * 1.7);
const weftY = (j, x) => Y0 + j * DY + 0.05 * Math.sin(x * 0.7 + j * 2.3);
const warpZ = (i, y) => -0.5 * AMP * Math.cos(Math.PI * (y - Y0) / DY + Math.PI * i);
const weftZ = (j, x) => AMP * Math.cos(Math.PI * (x - X0) / DX + Math.PI * j);

// Per-time globals: how far the cloth has turned into the galaxy.
function phase(t, p) {
  const g = ease((t - p.cue_galaxy_s) / 2.8);
  const spin = 4.2 * ease((t - p.cue_galaxy_s) / 3.4);
  const q = CLOTH.clone().slerp(DISK, g); // cloth → disk
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
  return { g, spin, m };
}

// The swirl every point of the cloth follows: inner radii turn faster, so the
// straight threads wind into trailing spiral arms as the plane tilts away.
function swirl(x, y, z, ph, out, o) {
  const r0 = Math.hypot(x, y), a = Math.atan2(y, x) + ph.spin / (0.35 + 0.65 * r0);
  const r = r0 * (1 - 0.3 * ph.g), zz = z * (1 - ph.g);
  return place(r * Math.cos(a), r * Math.sin(a), zz, ph.m, out, o);
}
function place(x, y, z, m, out, o) {
  out[o] = m[0] * x + m[4] * y + m[8] * z; out[o + 1] = m[1] * x + m[5] * y + m[9] * z; out[o + 2] = m[2] * x + m[6] * y + m[10] * z;
}

function buildThreads(p) {
  const threads = [];
  for (let i = 0; i < N_WARP; i++) threads.push({ warp: true, i, color: col(p.warp), start: 0.25 + i * 0.12, dur: 1.5 });
  for (let j = 0; j < N_WEFT; j++) threads.push({ warp: false, j, color: col(p.weft), start: 1.25 + j * 0.3, dur: 1.4, ltr: j % 2 === 0 });
  const geo = new THREE.BufferGeometry();
  const n = threads.length * SAMPLES * 2;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const uv = new Float32Array(n * 2), index = [];
  for (let k = 0; k < threads.length; k++) for (let s = 0; s < SAMPLES; s++) {
    const v = (k * SAMPLES + s) * 2;
    uv.set([0, s / (SAMPLES - 1), 1, s / (SAMPLES - 1)], v * 2);
    if (s < SAMPLES - 1) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mat = new THREE.MeshBasicMaterial({ map: profileTexture(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  return { threads, mesh: new THREE.Mesh(geo, mat) };
}

// How much of thread th is drawn at t, as the coordinate its head has reached.
function head(th, t) { return outCubic((t - th.start) / th.dur); }
function drawn(th, t, c) { // c: y for warp (drawn top→bottom), x for weft (shuttle direction alternates)
  const h = head(th, t), u = th.warp ? (HALF - c) / (2 * HALF) : th.ltr ? (c + HALF) / (2 * HALF) : (HALF - c) / (2 * HALF);
  return { u, h, on: u < h }; // strict: an undrawn thread (h = 0) shows nothing, not its first sample
}

function updateThreads(t, p) {
  const { threads, mesh } = S.threads, pos = mesh.geometry.attributes.position.array, colr = mesh.geometry.attributes.color.array;
  const ph = phase(t, p), fade = Math.pow(1 - smooth(0.2, 0.85, ph.g), 1.5);
  for (let k = 0; k < threads.length; k++) {
    const th = threads[k];
    for (let s = 0; s < SAMPLES; s++) {
      const c = -HALF + (2 * HALF * s) / (SAMPLES - 1);
      let x, y, z, nx, ny, gap = 1;
      if (th.warp) {
        y = c; x = warpX(th.i, y); z = warpZ(th.i, y); nx = 1; ny = 0;
        const j = Math.round((y - Y0) / DY);
        if (j >= 0 && j < N_WEFT && (th.i + j) % 2 === 0 && drawn(threads[N_WARP + j], t, x).on) gap = smooth(0.06, 0.24, Math.abs(y - weftY(j, x)));
      } else {
        x = c; y = weftY(th.j, x); z = weftZ(th.j, x); nx = 0; ny = 1;
        const i = Math.round((x - X0) / DX);
        if (i >= 0 && i < N_WARP && (i + th.j) % 2 === 1 && drawn(threads[i], t, y).on) gap = smooth(0.06, 0.24, Math.abs(x - warpX(i, y)));
      }
      const d = drawn(th, t, c);
      const tip = d.h < 1 ? 2.6 * Math.exp(-((((d.h - d.u) * 2 * HALF) / 0.35) ** 2)) : 0; // the shuttle's glowing head
      const b = d.on ? (0.85 + 0.9 * z / AMP * 0.25 + tip) * (0.12 + 0.88 * gap) * fade * (th.warp ? 0.5 : 0.95) : 0;
      const v = (k * SAMPLES + s) * 2;
      swirl(x - nx * HALF_W, y - ny * HALF_W, z, ph, pos, v * 3);
      swirl(x + nx * HALF_W, y + ny * HALF_W, z, ph, pos, v * 3 + 3);
      for (let e = 0; e < 2; e++) colr.set([th.color.r * b, th.color.g * b, th.color.b * b], (v + e) * 3);
    }
  }
  mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.attributes.color.needsUpdate = true;
}

// Fibres: each starts on a thread of the cloth and ends on a galaxy orbit.
function buildFibres(p, rand) {
  const n = Math.round(14000 * p.density), f = [];
  const core = col(p.core), arms = col(p.arms), warp = col(p.warp), weft = col(p.weft);
  for (let i = 0; i < n; i++) {
    const isWarp = rand() < N_WARP / (N_WARP + N_WEFT), c = (rand() * 2 - 1) * 5.2;
    const wx = isWarp ? warpX(Math.floor(rand() * N_WARP), c) : c, wy = isWarp ? c : weftY(Math.floor(rand() * N_WEFT), c);
    const kind = rand(); // 0.22 bulge, 0.63 arms, rest inter-arm field
    let r, th, h;
    if (kind < 0.22) { r = 0.08 + Math.abs(gauss(rand)) * 0.55; th = rand() * TAU; h = gauss(rand) * 0.28 * Math.exp(-r); }
    else {
      r = Math.min(6.4, 0.5 + -Math.log(1 - rand()) * 1.55);
      th = kind < 0.85 ? Math.floor(rand() * ARMS) * TAU / ARMS - WIND * Math.log(r / 0.5) + gauss(rand) * (0.18 + 0.2 / r) : rand() * TAU;
      r *= 1 + gauss(rand) * 0.06; h = gauss(rand) * 0.07;
    }
    const tint = new THREE.Color().lerpColors(core, arms, smooth(0.4, 3.2, r)).lerp(isWarp ? warp : weft, 0.5);
    const bright = (kind < 0.22 ? 0.045 : kind < 0.85 ? 0.2 : 0.08) * (0.5 + rand());
    f.push({ wr: Math.hypot(wx, wy), wa: Math.atan2(wy, wx), wz: 0, r, th, h, w: 0.62 / Math.pow(0.55 + r, 0.85),
      release: p.cue_galaxy_s + 0.1 + rand() * 1.1, span: 1.5 + rand() * 0.8, tint, bright });
    const last = f[f.length - 1];
    last.d = ((th - last.wa) % TAU + TAU) % TAU; // unwrapped angle the fibre travels, fixed so the path is continuous
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * K * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * K * 3), 3));
  const index = new Uint32Array(n * (K - 1) * 2);
  for (let i = 0, o = 0; i < n; i++) for (let k = 0; k < K - 1; k++) { index[o++] = i * K + k; index[o++] = i * K + k + 1; }
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false });
  return { list: f, lines: new THREE.LineSegments(geo, mat) };
}

function updateFibres(t, p, ctx) {
  // 1 px lines cover a larger share of a smaller frame: scale so every capture size has the same exposure.
  const res = ctx.height / 1080;
  const { list, lines } = S.fibres, pos = lines.geometry.attributes.position.array, colr = lines.geometry.attributes.color.array;
  const phs = [], tk = [];
  for (let k = 0; k < K; k++) { tk[k] = t - (k / (K - 1)) * TRAIL_S; phs[k] = phase(tk[k], p); }
  for (let i = 0; i < list.length; i++) {
    const f = list[i], vis = smooth(0, 0.25, (t - f.release) / f.span);
    for (let k = 0; k < K; k++) {
      const o = (i * K + k) * 3, ph = phs[k], s = ease((tk[k] - f.release) / f.span);
      const a = f.wa + (ph.spin / (0.35 + 0.65 * f.wr)) * (1 - s) + s * (f.d + f.w * tk[k]);
      // k * 1e-3: a fibre still resting on its thread keeps a tiny, unlit length.
      const r = f.wr * (1 - 0.3 * ph.g) * (1 - s) + f.r * s, z = f.h * s + k * 1e-3;
      place(r * Math.cos(a), r * Math.sin(a), z, ph.m, pos, o);
      // A fast streak spreads the same light over a longer line: keep each
      // fibre's energy constant, or the swirl burns the frame to white.
      const seg = k ? Math.hypot(pos[o] - pos[o - 3], pos[o + 1] - pos[o - 2], pos[o + 2] - pos[o - 1]) : 0;
      const b = res * vis * f.bright * Math.pow(1 - k / (K - 1), 1.6) * smooth(0, 0.04, s) * Math.min(1, 0.05 / Math.max(seg, 1e-6));
      colr[o] = f.tint.r * b; colr[o + 1] = f.tint.g * b; colr[o + 2] = f.tint.b * b;
    }
    colr.copyWithin(i * K * 3, i * K * 3 + 3, i * K * 3 + 6); // the head takes its first segment's energy
  }
  lines.geometry.attributes.position.needsUpdate = true; lines.geometry.attributes.color.needsUpdate = true;
}

// Soft glow (nebulae, additive) and dark dust lanes trailing the arms (normal blend).
function buildClouds(p, rand, tex) {
  const make = (n, colorOf, inner, blending, size) => {
    const items = [];
    for (let i = 0; i < n; i++) {
      const r = 0.8 + -Math.log(1 - rand()) * 1.7;
      items.push({ r, th: Math.floor(rand() * ARMS) * TAU / ARMS - WIND * Math.log(r / 0.5) + inner + gauss(rand) * 0.12, h: gauss(rand) * 0.05, w: 0.62 / Math.pow(0.55 + r, 0.85), c: colorOf(r) });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(items.flatMap((it) => [it.c.r, it.c.g, it.c.b])), 3));
    const mat = new THREE.PointsMaterial({ map: tex, size, vertexColors: true, transparent: true, blending, depthTest: false, depthWrite: false, opacity: 0 });
    return { items, points: new THREE.Points(geo, mat) };
  };
  const dust = col(p.dust), arms = col(p.arms);
  return {
    glow: make(Math.round(2200 * p.density), (r) => new THREE.Color().lerpColors(dust, arms, rand()).multiplyScalar(0.035 + 0.035 * rand()), 0.05, THREE.AdditiveBlending, 0.5),
    dark: make(Math.round(900 * p.density), () => new THREE.Color(0, 0, 0), -0.22, THREE.NormalBlending, 0.7),
  };
}

function updateClouds(t, p) {
  const ph = phase(t, p);
  for (const [cloud, peak] of [[S.clouds.glow, 1], [S.clouds.dark, 0.4]]) {
    const pos = cloud.points.geometry.attributes.position.array;
    cloud.items.forEach((it, i) => { const a = it.th + it.w * t; place(it.r * Math.cos(a), it.r * Math.sin(a), it.h, ph.m, pos, i * 3); });
    cloud.points.geometry.attributes.position.needsUpdate = true;
    cloud.points.material.opacity = peak * smooth(0.45, 1, ph.g);
  }
}

function buildStars(rand) {
  const n = 1800, pos = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const z = -30 - rand() * 40, x = (rand() * 2 - 1) * 40, y = (rand() * 2 - 1) * 24, b = Math.pow(rand(), 3) * 0.7 + 0.04, warm = rand();
    pos.set([x, y, z], i * 3); c.set([b * (0.8 + 0.2 * warm), b * 0.85, b * (1 - 0.2 * warm)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
}

function grainCanvas(rand) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = rand() * 255; img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0); return c.toDataURL();
}

function dispose() {
  if (!S) return;
  S.scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  S.composer.dispose(); S.renderer.dispose(); S.renderer.domElement.remove(); S = null;
}

motif.define({
  async setup(p, ctx) {
    dispose();
    const rand = ctx.random('weft-cosmos:' + p.seed);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1); renderer.setSize(ctx.width, ctx.height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    document.body.prepend(renderer.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020204);
    const camera = new THREE.PerspectiveCamera(35, ctx.width / ctx.height, 0.1, 200);
    const glowTex = gaussTexture(64, 0.35, 0.15);
    S = { p, renderer, scene, camera, threads: buildThreads(p), fibres: buildFibres(p, rand), clouds: buildClouds(p, rand, glowTex), stars: buildStars(rand) };
    S.core = new THREE.Sprite(new THREE.SpriteMaterial({ map: gaussTexture(128, 0.22, 0.35), color: col(p.core), blending: THREE.AdditiveBlending, depthTest: false, transparent: true, opacity: 0 }));
    scene.add(S.stars, S.clouds.glow.points, S.fibres.lines, S.threads.mesh, S.core, S.clouds.dark.points);
    S.clouds.dark.points.renderOrder = 1; // dust darkens what is behind it, so it draws last
    const target = new THREE.WebGLRenderTarget(ctx.width, ctx.height, { type: THREE.HalfFloatType });
    S.composer = new EffectComposer(renderer, target);
    S.composer.addPass(new RenderPass(scene, camera));
    S.composer.addPass(new UnrealBloomPass(new THREE.Vector2(ctx.width, ctx.height), 0.6, 0.55, 0.12));
    S.composer.addPass(new OutputPass());
    document.documentElement.style.setProperty('--u', String(ctx.width / 1920));
    document.getElementById('grain').style.backgroundImage = `url(${grainCanvas(rand)})`;
    document.getElementById('title').textContent = p.title;
    document.getElementById('tagline').textContent = p.tagline;
    await Promise.all([document.fonts.load(`300 ${74 * ctx.width / 1920}px "Cormorant Garamond"`), document.fonts.load(`italic 300 ${30 * ctx.width / 1920}px "Cormorant Garamond"`)]);
  },
  frame(t, ctx) {
    const props = S.p;
    updateThreads(t, props); updateFibres(t, props, ctx); updateClouds(t, props);
    const ph = phase(t, props), u = t / ctx.duration;
    // Slow push-in with a little drift; the whole shot is one move.
    S.camera.position.set(0.25 - 0.45 * ease(u), -0.25 + 0.55 * ease(u), 17 - 5.2 * ease(u * 0.95));
    S.camera.lookAt(0, -0.45 * ease(u), 0);
    S.stars.material.opacity = 0.05 + 0.5 * smooth(3, 8, t);
    S.core.material.opacity = 0.45 * smooth(0.3, 1, ph.g); S.core.scale.setScalar(0.8 + 1.6 * ph.g);
    S.composer.render();
    const title = smooth(props.cue_title_s, props.cue_title_s + 1.8, t), tag = smooth(props.cue_title_s + 0.6, props.cue_title_s + 2.2, t);
    const tt = document.getElementById('title').style, ts = document.getElementById('tagline').style;
    tt.opacity = title; tt.filter = `blur(${(1 - title) * 8}px)`; tt.letterSpacing = `${0.5 + 0.25 * (1 - outCubic(title))}em`;
    ts.opacity = 0.8 * tag; ts.filter = `blur(${(1 - tag) * 6}px)`;
    document.getElementById('grain').style.backgroundPosition = `${(ctx.frame * 73) % 256}px ${(ctx.frame * 151) % 256}px`;
    document.body.style.opacity = props.exit === 'fade' ? String(1 - smooth(ctx.duration - 0.8, ctx.duration, t)) : '1';
  },
});
