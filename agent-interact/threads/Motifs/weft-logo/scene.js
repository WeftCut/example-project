// Weft Logo: the film's last shot. The agent's electronic line (weft-trace's
// look, copied so this folder stands alone) runs in from the left as a PCB
// trace, a scanning head draws it along the centre line of the "W" band in
// the WeftCut icon and keyframe diamonds pop on at the W's vertices; then it
// settles: glow and nodes go out, its width eases to the band's 44-unit
// stroke and its colour to the flat logo colour. The slate film frame builds
// in around it, the drawn band hands over to the exact icon artwork, and the
// wordmark fades in below.
//
//   0.0–2.2 s  run-in + draw (tail pulls into the icon by 3.0 s)   2.6–3.6 s  frame builds in
//   2.2–3.2 s  settle to flat band    3.05–3.35 s line → icon band artwork
//   3.4–4.4 s  wordmark               ≥ 3.6 s    the icon exactly as drawn
//
// The icon is drawn from its own SVG geometry (assets/weftcut-icon.svg,
// 440×440), recoloured from the `color` and `frame_color` props, as data:
// SVG images; the band's centre line and width are derived from the same
// path. Every visible state is a closed-form function of t; the run-in's
// tick phase comes from ctx.random seeded by `seed`.
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const ease = (x) => { const u = clamp01(x); return u * u * u * (u * (u * 6 - 15) + 10); };
const backOut = (x) => { const u = clamp01(x), c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const LUT = 4096, SUB = 8, BAND = 44, CORE_PX = 1.8, TICKS = 9;
// Icon placement at 1080p: 360 px tall, centred, a little above the middle.
const LOGO = { x: 780, y: 275, s: 360 / 440 };
// Wordmark cap height as a fraction of the icon height (0.30 read too heavy
// beside the icon; 0.24 keeps the word about 1.3× the icon's width), Inter's
// cap height (em), and the gap from the icon's bottom to the cap top (1080p px).
const WM_CAP = 0.24, INTER_CAP = 0.727, WM_GAP = 58;

let S = null;

// The icon's artwork (assets/weftcut-icon.svg), split so the frame and band can be timed apart.
const FRAME_D = 'M405 0C424.33 0 440 15.67 440 35V405C440 424.33 424.33 440 405 440H35C15.67 440 0 424.33 0 405V35C0 15.67 15.67 0 35 0H405ZM58.001 336C51.3736 336 46.001 341.373 46.001 348V390C46.001 396.627 51.3736 402 58.001 402H100C106.627 402 112.001 396.627 112.001 390V348C112.001 341.373 106.627 336 100 336H58.001ZM199.001 336C192.374 336 187.001 341.373 187.001 348V390C187.001 396.627 192.374 402 199.001 402H241C247.627 402 253.001 396.627 253.001 390V348C253.001 341.373 247.627 336 241 336H199.001ZM340.001 336C333.374 336 328.001 341.373 328.001 348V390C328.001 396.627 333.374 402 340.001 402H382C388.627 402 394.001 396.627 394.001 390V348C394.001 341.373 388.627 336 382 336H340.001ZM58.001 38C51.3736 38 46.001 43.3726 46.001 50V92C46.001 98.6274 51.3736 104 58.001 104H100C106.627 104 112.001 98.6274 112.001 92V50C112.001 43.3726 106.627 38 100 38H58.001ZM199.001 38C192.374 38 187.001 43.3726 187.001 50V92C187.001 98.6274 192.374 104 199.001 104H241C247.627 104 253.001 98.6274 253.001 92V50C253.001 43.3726 247.627 38 241 38H199.001ZM340.001 38C333.374 38 328.001 43.3726 328.001 50V92C328.001 98.6274 333.374 104 340.001 104H382C388.627 104 394.001 98.6274 394.001 92V50C394.001 43.3726 388.627 38 382 38H340.001Z';
const MASK = '<mask id="m" style="mask-type:luminance" maskUnits="userSpaceOnUse" x="-24" y="0" width="489" height="440"><path d="M0.000488281 440H440V289H0.000488281V440Z" fill="white"/><rect width="440" height="147" fill="white"/><path d="M49.0005 125H390L286.652 327H149.353L49.0005 125Z" fill="white"/><path d="M85.2271 137C93.0869 137 100.35 141.193 104.28 148L147.801 223.386L193.489 155.794C206.178 137.021 233.823 137.021 246.512 155.794L292.199 223.386L335.721 148C339.651 141.193 346.914 137 354.774 137H452V205H380.957L324.294 303.934C320.375 310.778 313.091 315 305.204 315H283.318C276.004 315 269.168 311.365 265.079 305.301L220 238.462L174.922 305.301C170.833 311.365 163.997 315 156.683 315H134.797C126.91 315 119.626 310.778 115.707 303.934L59.0444 205H-11.9995V137H85.2271Z" fill="black" stroke="black" stroke-width="24"/></mask>';
const BAND_D = 'M200.117 167.417L151.477 239.378C149.409 242.438 144.851 242.276 143.004 239.078L95.331 156.5C92.6515 151.859 87.6995 149 82.3404 149H10.0005C4.47764 149 0.000488281 153.477 0.000488281 159V183C0.000488281 188.523 4.47764 193 10.0005 193H57.3059C62.6835 193 67.6496 195.879 70.3222 200.545L124.679 295.455C127.352 300.121 132.318 303 137.696 303H154.024C159.011 303 163.672 300.522 166.461 296.387L220.001 217L273.541 296.387C276.329 300.522 280.99 303 285.977 303H302.306C307.683 303 312.649 300.121 315.322 295.455L369.679 200.545C372.352 195.879 377.318 193 382.696 193H430C435.523 193 440 188.523 440 183V159C440 153.477 435.523 149 430 149L357.661 149C352.302 149 347.35 151.859 344.671 156.5L296.997 239.078C295.151 242.276 290.593 242.438 288.525 239.378L239.885 167.417C230.368 153.337 209.634 153.337 200.117 167.417Z';
const svgUrl = (body) => 'data:image/svg+xml,' + encodeURIComponent(`<svg width="440" height="440" viewBox="0 0 440 440" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const frameSvg = (c) => `${MASK}<g mask="url(#m)"><path d="${FRAME_D}" fill="${c}"/></g>`;
const bandSvg = (c) => `<path d="${BAND_D}" fill="${c}"/>`;

// The band's centre line, from the band path above (icon units). Each arm is
// 44 wide between two parallel edges; the centre line runs midway, and its
// vertices are where neighbouring arms' centre lines meet.
function bandCentre() {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const meet = (p, d, q, e) => { const k = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / (d[0] * e[1] - d[1] * e[0]); return [p[0] + d[0] * k, p[1] + d[1] * k]; };
  const yc = (149 + 193) / 2;
  const outer = { p: mid([95.331, 156.5], [70.3222, 200.545]), d: [124.679 - 70.3222, 295.455 - 200.545] };   // left arm, down to the valley
  const inner = { p: mid([200.117, 167.417], [220.001, 217]), d: [151.477 - 200.117, 239.378 - 167.417] };   // inner arm, up to the peak
  const q1 = meet(outer.p, outer.d, [0, yc], [1, 0]), q2 = meet(outer.p, outer.d, inner.p, inner.d), q3 = meet(inner.p, inner.d, [220, 0], [0, 1]);
  return [[0, yc], q1, q2, q3, [440 - q2[0], q2[1]], [440 - q1[0], yc], [440, yc]];
}

// Round each interior corner with a quadratic curve r units from the vertex.
function rounded(pts, r) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const p0 = [b[0] + (a[0] - b[0]) * r / la, b[1] + (a[1] - b[1]) * r / la], p2 = [b[0] + (c[0] - b[0]) * r / lc, b[1] + (c[1] - b[1]) * r / lc];
    for (let k = 0; k <= 12; k++) { const u = k / 12, v = 1 - u; out.push([v * v * p0[0] + 2 * u * v * b[0] + u * u * p2[0], v * v * p0[1] + 2 * u * v * b[1] + u * u * p2[1]]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// The whole path in pixels: a PCB-style run-in from off the left edge
// (level, a 45° rise, level again into the band), then the band's centre
// line. Returns an arc-length table, the arc fraction where the icon starts,
// and the arc fractions of the W's vertices.
function buildPath(W) {
  const u = W / 1920, ic = (p) => [(LOGO.x + p[0] * LOGO.s) * u, (LOGO.y + p[1] * LOGO.s) * u];
  const centre = bandCentre(), band = rounded(centre, 14).map(ic), y0 = band[0][1] / u, rise = 760 - y0;
  const run = rounded([[-60, 760], [300, 760], [300 + rise, y0], [LOGO.x, y0]], 70).map(([x, y]) => [x * u, y * u]);
  const pts = run.slice(0, -1).concat(band), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1], xs = new Float32Array(LUT), ys = new Float32Array(LUT);
  for (let i = 0, j = 0; i < LUT; i++) {
    const d = (i / (LUT - 1)) * len;
    while (j < pts.length - 2 && cum[j + 1] < d) j++;
    const f = (d - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
    xs[i] = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f; ys[i] = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
  }
  // Each rounded corner is 13 samples; its middle (index 6) sits nearest the vertex.
  const b0 = run.length - 1, nodes = [1, 2, 3, 4, 5].map((k) => cum[b0 + (k - 1) * 13 + 6 + 1] / len);
  return { xs, ys, len, start: cum[b0] / len, nodes };
}

function sampleLut(L, s, out) {
  const f = clamp01(s) * (LUT - 1), i = Math.min(LUT - 2, Math.floor(f)), r = f - i;
  out[0] = L.xs[i] + (L.xs[i + 1] - L.xs[i]) * r; out[1] = L.ys[i] + (L.ys[i + 1] - L.ys[i]) * r;
}

const hexRgb = (hex) => { const h = String(hex).replace('#', ''), v = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const rgba = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const mixRgb = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// Radial glows as gradient fills, not blits: a small sprite canvas stays on
// the CPU and drawing it into the GPU canvas costs an upload per blit (it
// was most of a frame). `stops` are [offset, css colour] pairs.
function radial(x, y, R, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, R);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  g.fillStyle = gr; g.fillRect(x - R, y - R, 2 * R, 2 * R);
}
// The head: a white point in a core-coloured spark inside a tight glow.
const sparkStops = (core, col) => [[0, 'rgba(255,255,255,1)'], [0.07, rgba(core, 1)], [0.15, rgba(col, 0.85)], [0.32, rgba(col, 0.3)], [0.6, rgba(col, 0.07)], [1, rgba(col, 0)]];

const loadImg = (el, src) => { el.src = src; return el.decode(); };

motif.define({
  async setup(p, ctx) {
    const W = ctx.width, H = ctx.height, u = W / 1920, rand = ctx.random('weft-logo:' + p.seed);
    canvas.width = W; canvas.height = H;
    // Icon images, placed in CSS pixels at the icon's frame position.
    const box = { left: `${LOGO.x * u}px`, top: `${LOGO.y * u}px`, width: `${440 * LOGO.s * u}px`, height: `${440 * LOGO.s * u}px` };
    const imgs = { frame: document.getElementById('frame'), band: document.getElementById('band'), full: document.getElementById('full') };
    Object.values(imgs).forEach((el) => Object.assign(el.style, box));
    // The site's wordmark: a sans at semibold with tight tracking (Inter 600,
    // 0.015 em). Cap height ≈ WM_CAP × the icon height; with line-height 1,
    // Inter's cap top sits 0.137 em below the line box top.
    const wm = document.getElementById('wordmark'), fs = (WM_CAP * 440 * LOGO.s / INTER_CAP) * u;
    wm.textContent = p.wordmark;
    Object.assign(wm.style, { fontSize: `${fs}px`, paddingTop: `${(LOGO.y + 440 * LOGO.s + WM_GAP) * u - 0.137 * fs}px` });
    await Promise.all([loadImg(imgs.frame, svgUrl(frameSvg(p.frame_color))), loadImg(imgs.band, svgUrl(bandSvg(p.color))),
      loadImg(imgs.full, svgUrl(frameSvg(p.frame_color) + bandSvg(p.color))), document.fonts.load(`600 ${fs}px "Inter"`)]);
    const col = hexRgb(p.color), core = col.map((v) => v + (255 - v) * 0.62);
    S = { p, u, imgs, wm, L: buildPath(W), col, core, spark: sparkStops(core, col), tickPhase: rand() };
  },

  frame(t, ctx) {
    const W = ctx.width, H = ctx.height, done = t >= 3.6;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    if (!done) drawLine(t, ctx);
    // The band artwork fades in under the settled line, then the line fades
    // out above it (no coverage dip). From 3.6 s the one-piece icon replaces
    // both, so the held logo is the artwork itself.
    canvas.style.opacity = String(done ? 0 : 1 - smooth(3.15, 3.35, t));
    const fr = smooth(2.6, 3.6, t);
    Object.assign(S.imgs.frame.style, { opacity: String(done ? 0 : fr), transform: `scale(${1 + 0.035 * (1 - ease(fr))})`, filter: `blur(${(1 - fr) * 6}px)` });
    S.imgs.band.style.opacity = String(done ? 0 : smooth(3.05, 3.25, t));
    S.imgs.full.style.opacity = done ? '1' : '0';
    // Wordmark: a fade with a small rise and un-blur.
    const w = smooth(3.4, 4.4, t), rise = 1 - ease(smooth(3.4, 4.2, t));
    Object.assign(S.wm.style, { opacity: String(w), filter: `blur(${rise * 4 * S.u}px)`, transform: `translateY(${rise * 14 * S.u}px)` });
  },
});

const headAt = (t) => ease(t / 2.2);
const tailAt = (t) => S.L.start * ease((t - 1.8) / 1.2);

// The line at time t: glowing trace while live, a flat band of the logo
// colour once settled (flat = 1).
function drawLine(t, ctx) {
  const { L, u, col, core } = S, head = headAt(t), tail = tailAt(t), flat = ease((t - 2.2) / 1.0), live = 1 - flat;
  if (head - tail < 1e-5) return;
  const len = L.len, xy = [0, 0];
  // Runs (≤ 160 px, brightness change ≤ 0.2 each) stroked with a linear
  // gradient between their end brightnesses: the comet behind the head and
  // the afterglow of the freshly drawn line, on a steady base.
  const runs = [], stride = Math.max(1, Math.round((2.5 * u * (LUT - 1)) / len)), maxLen = 160 * u;
  const i0 = tail * (LUT - 1), i1 = head * (LUT - 1), idx = [i0];
  for (let i = Math.ceil(i0); i <= i1; i += stride) if (i > i0) idx.push(i);
  if (i1 > idx[idx.length - 1]) idx.push(i1);
  let cur = null;
  const start = (x, y, I, s) => { cur = { path: new Path2D(), x0: x, y0: y, I0: I, s0: s, n: 1 }; cur.path.moveTo(x, y); };
  for (const fi of idx) {
    const s = fi / (LUT - 1), behind = (head - s) * len;
    let I = 0.75 + 1.3 * Math.exp(-behind / (90 * u)) + 0.35 * Math.exp(-behind / (420 * u));
    I = Math.min(2.6, I * (smooth(0, 8 * u, (s - tail) * len) * live + flat)); // soft tail end while live
    sampleLut(L, s, xy);
    if (!cur) { start(xy[0], xy[1], I, s); continue; }
    cur.path.lineTo(xy[0], xy[1]); cur.n++; cur.x1 = xy[0]; cur.y1 = xy[1]; cur.I1 = I;
    if (Math.abs(I - cur.I0) > 0.2 || (s - cur.s0) * len > maxLen) { runs.push(cur); start(xy[0], xy[1], I, s); }
  }
  if (cur && cur.n >= 2) runs.push(cur);
  g.lineJoin = 'round'; g.lineCap = 'butt';
  const stroke = (rgb, width, alphaOf) => {
    g.lineWidth = width; g.globalAlpha = 1;
    for (const r of runs) {
      const a0 = Math.min(1, alphaOf(r.I0)), a1 = Math.min(1, alphaOf(r.I1));
      if (a0 <= 0.002 && a1 <= 0.002) continue;
      if (Math.abs(a0 - a1) < 0.004) g.strokeStyle = rgba(rgb, a0);
      else { const gr = g.createLinearGradient(r.x0, r.y0, r.x1, r.y1); gr.addColorStop(0, rgba(rgb, a0)); gr.addColorStop(1, rgba(rgb, a1)); g.strokeStyle = gr; }
      g.stroke(r.path);
    }
  };
  // Glow (fades as the line settles), then the body: a thin core that widens
  // to the band and turns from the light core colour to the flat logo colour.
  const bandW = BAND * LOGO.s * u, bodyW = CORE_PX * u + (bandW - CORE_PX * u) * flat;
  g.globalCompositeOperation = 'lighter';
  stroke(col, bodyW + 32 * u, (I) => 0.05 * I * live);
  stroke(col, bodyW + 10 * u, (I) => 0.18 * I * live);
  stroke(col, bodyW + 3 * u, (I) => 0.65 * I * live);
  g.globalCompositeOperation = 'source-over';
  const k = ease(clamp01(flat * 1.6)), bodyRgb = mixRgb(core, col, k), bodyCol = rgba(bodyRgb, 1);
  stroke(bodyRgb, bodyW, (I) => Math.min(1, 0.95 * I) * live);
  if (flat > 0) {
    // The settled body is one path: run boundaries would show as seams in a wide stroke.
    const whole = new Path2D();
    idx.forEach((fi, n) => { sampleLut(L, fi / (LUT - 1), xy); if (n) whole.lineTo(xy[0], xy[1]); else whole.moveTo(xy[0], xy[1]); });
    g.globalAlpha = flat; g.strokeStyle = bodyCol; g.lineWidth = bodyW; g.stroke(whole);
  }
  if (live > 0) { drawTicks(t, head, tail, live); drawNodes(t, live); drawHead(t, ctx, live); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// Measured ticks under the run-in, shown once the head has passed and eaten
// by the tail as it pulls in.
function drawTicks(t, head, tail, live) {
  const { L, u } = S, xy = [0, 0], a = [0, 0], b = [0, 0], ds = 3 / (LUT - 1);
  for (let k = 0; k < TICKS; k++) {
    const s = L.start * (0.18 + 0.76 * (k + S.tickPhase * 0.5) / TICKS);
    if (s > head || s < tail) continue;
    const al = 0.8 * live * smooth(0, 40 * u, (head - s) * L.len) * smooth(0, 30 * u, (s - tail) * L.len);
    if (al <= 0.01) continue;
    sampleLut(L, s, xy); sampleLut(L, s - ds, a); sampleLut(L, s + ds, b);
    const dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
    const o = 7 * u, l = (k % 4 === 0 ? 14 : 7) * u;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = al; g.strokeStyle = rgba(S.core, 1); g.lineWidth = 1.5 * u;
    g.beginPath(); g.moveTo(xy[0] + nx * o, xy[1] + ny * o); g.lineTo(xy[0] + nx * (o + l), xy[1] + ny * (o + l)); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
}

// Keyframe diamonds at the W's five vertices: pop on as the head passes, ring
// once, go out as the line settles.
function drawNodes(t, live) {
  const { L, u, col, core } = S, xy = [0, 0];
  for (const s of L.nodes) {
    // When the head reached s (ease is monotonic: bisection).
    let lo = 0, hi = 2.2;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (headAt(m) < s) lo = m; else hi = m; }
    const age = t - hi;
    if (age < 0) continue;
    const a = live * (1 - smooth(2.2, 2.6, t));
    if (a <= 0.01) continue;
    sampleLut(L, s, xy);
    const [x, y] = xy, pop = backOut(age / 0.2), r = 8 * u * pop, ru = age / 0.45;
    if (ru < 1) {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8 * (1 - ru) ** 2 * a; g.strokeStyle = rgba(col, 1); g.lineWidth = 1.3 * u;
      g.beginPath(); g.arc(x, y, (6 + 26 * ru) * u, 0, Math.PI * 2); g.stroke();
    }
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath();
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.6 * a; g.fillStyle = rgba(col, 1); g.fill();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.strokeStyle = rgba(core, 1); g.lineWidth = 1.5 * u; g.stroke();
    g.globalAlpha = 0.25 * a; g.fillStyle = rgba(core, 1); g.fill();
    g.globalAlpha = a; g.beginPath(); g.arc(x, y, 1.8 * u * pop, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

// The scanning head, drawn at SUB sub-frame times within ±0.45 frame.
function drawHead(t, ctx, live) {
  const { L, u } = S, R = 44 * u, dt = 1 / (ctx.fps || 30), xy = [0, 0], a0 = [0, 0], b0 = [0, 0], ds = 3 / (LUT - 1);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < SUB; i++) {
    const ts = t + ((i + 0.5) / SUB - 0.5) * 0.9 * dt, s = headAt(ts);
    const vis = live * (1 - smooth(2.0, 2.35, ts));
    if (vis <= 0.002 || s <= 0) continue;
    sampleLut(L, s, xy); sampleLut(L, s - ds, a0); sampleLut(L, s + ds, b0);
    const dx = b0[0] - a0[0], dy = b0[1] - a0[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl, l = 13 * u;
    g.globalAlpha = vis / SUB; radial(xy[0], xy[1], R, S.spark);
    g.globalAlpha = (0.9 * vis) / SUB; g.strokeStyle = rgba(S.core, 1); g.lineWidth = 1.6 * u;
    g.beginPath(); g.moveTo(xy[0] - nx * l, xy[1] - ny * l); g.lineTo(xy[0] + nx * l, xy[1] + ny * l); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
}
