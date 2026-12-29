// Weft Trace: the agent's voice as an electronic line on an overlay track. A
// thin bright core with a tight glow and a faint bloom traces a line through
// the shot (`path`, 0..1 frame coordinates, extended past the frame where an
// end point sits on an edge): drawn in, passed through, or held. Optional
// parallel lanes read as timeline tracks; `circuit` routes the line in
// horizontal, vertical and 45° runs with small rounded corners, like a PCB
// trace. Keyframe diamonds pop on at the path's points as the scanning head
// passes them, measured ticks mark the line, and listed beats kick the light.
//
// It must read over bright and dark footage: a faint dark keyline under the
// light separates it from snow, water and sky; over dark footage the keyline
// vanishes and the glow carries it. See TRACE.md for props and tested sets.
//
// Every visible state is a closed-form function of t. The head is motion
// blurred by drawing it at SUB sub-frame times within the frame's shutter;
// randomness (lane timing jitter, scan phase) comes from ctx.random seeded by
// `seed`.
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const sineInOut = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
// pass: mostly sine in-out, with enough linear speed that the line enters and leaves briskly.
const passEase = (x) => 0.4 * clamp01(x) + 0.6 * sineInOut(x);
// draw: fast out of the start, settling onto the end.
const drawEase = (x) => 1 - (1 - clamp01(x)) ** 3;
const backOut = (x) => { const u = clamp01(x), c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const BLACK = [0, 0, 0], LUT = 2048, SUB = 8, STAGGER = 0.07, DEFAULT_PATH = '0,0.70 0.30,0.52 0.62,0.58 1,0.36';

let S = null;

// "x,y x,y ..." (commas, spaces or semicolons) → [{x, y}], 2–8 points.
function parsePath(str) {
  const n = String(str ?? '').split(/[\s,;]+/).filter(Boolean).map(Number);
  if (n.length < 4 || n.length % 2 || n.some((v) => !Number.isFinite(v))) return null;
  const pts = [];
  for (let i = 0; i < n.length && pts.length < 8; i += 2) pts.push({ x: n[i], y: n[i + 1] });
  return pts;
}

// "0.6, 1.8, 3.0" → sorted seconds.
const parseBeats = (str) => String(str ?? '').split(/[\s,;]+/).filter(Boolean).map(Number).filter(Number.isFinite).sort((a, b) => a - b);

const onEdge = (p) => p.x <= 0.02 || p.x >= 0.98 || p.y <= 0.02 || p.y >= 0.98;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = (v) => Math.hypot(v[0], v[1]);
const unit = (v) => { const l = len2(v) || 1; return [v[0] / l, v[1] / l]; };

// Pixel anchors: the user's points plus an off-frame extension at an edge end
// (along the end tangent for `smooth`, straight out of the edge for `circuit`).
// `user[i]` is the anchor index of the user's point i.
function anchors(pts, W, H, style) {
  const reach = 200 * (W / 1920), P = pts.map((p) => [p.x * W, p.y * H]), user = pts.map((_, i) => i);
  const ext = (p, q, pt) => {
    if (style !== 'circuit') { const d = unit(sub(p, q)); return [p[0] + d[0] * reach, p[1] + d[1] * reach]; }
    if (pt.x <= 0.02) return [p[0] - reach, p[1]];
    if (pt.x >= 0.98) return [p[0] + reach, p[1]];
    return [p[0], p[1] + (pt.y <= 0.02 ? -reach : reach)];
  };
  if (onEdge(pts[pts.length - 1])) P.push(ext(P[P.length - 1], P[P.length - 2], pts[pts.length - 1]));
  if (onEdge(pts[0])) { P.unshift(ext(P[0], P[1], pts[0])); for (let i = 0; i < user.length; i++) user[i]++; }
  return { P, user };
}

// Centripetal Catmull-Rom through P, sampled every ~3 px. Returns the samples
// and the sample index of each anchor.
function catmullRom(P) {
  const n = P.length, out = [], at = [];
  const get = (i) => (i < 0 ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]] : i >= n ? [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]] : P[i]);
  const knot = (a, b) => Math.sqrt(len2(sub(b, a))) || 1e-4;
  const lerp = (a, b, ta, tb, t) => { const u = (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  for (let i = 0; i < n - 1; i++) {
    const p0 = get(i - 1), p1 = P[i], p2 = P[i + 1], p3 = get(i + 2);
    const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    at.push(out.length);
    const m = Math.max(2, Math.ceil(len2(sub(p2, p1)) / 3));
    for (let k = 0; k < m; k++) {
      const t = t1 + ((t2 - t1) * k) / m;
      const a1 = lerp(p0, p1, t0, t1, t), a2 = lerp(p1, p2, t1, t2, t), a3 = lerp(p2, p3, t2, t3, t);
      out.push(lerp(lerp(a1, a2, t0, t2, t), lerp(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  at.push(out.length); out.push(P[n - 1]);
  return { pts: out, at };
}

// Octilinear route through P (horizontal or vertical half-runs around one 45°
// run per span), corners rounded with circular arcs of radius r. Returns the
// samples and the sample index of each anchor (the middle of its corner arc).
function circuit(P, r) {
  let V = [{ p: P[0], a: 0 }];
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1], dx = bx - ax, dy = by - ay, sx = Math.sign(dx), sy = Math.sign(dy);
    const mx = Math.abs(dx), my = Math.abs(dy);
    if (mx >= my) { const h = (mx - my) / 2; V.push({ p: [ax + sx * h, ay] }, { p: [ax + sx * (h + my), by] }); }
    else { const h = (my - mx) / 2; V.push({ p: [ax, ay + sy * h] }, { p: [bx, ay + sy * (h + mx)] }); }
    V.push({ p: P[i + 1], a: i + 1 });
  }
  // Merge points closer than 1 px (keeping the anchor mark), drop unmarked straight-through points.
  const M = [];
  for (const v of V) {
    const last = M[M.length - 1];
    if (last && len2(sub(v.p, last.p)) < 1) { if (v.a !== undefined) last.a = v.a; continue; }
    M.push({ ...v });
  }
  V = M.filter((v, j) => {
    if (j === 0 || j === M.length - 1 || v.a !== undefined) return true;
    const u1 = unit(sub(v.p, M[j - 1].p)), u2 = unit(sub(M[j + 1].p, v.p));
    return Math.abs(u1[0] * u2[1] - u1[1] * u2[0]) > 1e-6 || u1[0] * u2[0] + u1[1] * u2[1] < 0;
  });
  const out = [V[0].p], at = [0];
  for (let j = 1; j < V.length - 1; j++) {
    const A = V[j - 1].p, B = V[j].p, C = V[j + 1].p, u1 = unit(sub(B, A)), u2 = unit(sub(C, B));
    const cr = u1[0] * u2[1] - u1[1] * u2[0], th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
    if (th < 1e-4) { if (V[j].a !== undefined) at[V[j].a] = out.length; out.push(B); continue; }
    const half = Math.tan(th / 2), tl = Math.min(r * half, 0.5 * len2(sub(B, A)), 0.5 * len2(sub(C, B))), rr = tl / half;
    const s0 = [B[0] - u1[0] * tl, B[1] - u1[1] * tl], nrm = cr > 0 ? [-u1[1], u1[0]] : [u1[1], -u1[0]];
    const c = [s0[0] + nrm[0] * rr, s0[1] + nrm[1] * rr], a0 = Math.atan2(s0[1] - c[1], s0[0] - c[0]), sw = th * Math.sign(cr);
    const k = Math.max(2, Math.ceil((th * rr) / 2));
    for (let q = 0; q <= k; q++) {
      if (q === k >> 1 && V[j].a !== undefined) at[V[j].a] = out.length;
      const a = a0 + (sw * q) / k; out.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]);
    }
  }
  at[V[V.length - 1].a] = out.length; out.push(V[V.length - 1].p);
  return { pts: out, at };
}

// Offset a sampled line sideways by d px (miter at each sample, so circular
// corner arcs stay concentric), then resample by arc length into a table.
function lane(line, d, user) {
  // Drop repeated samples (a corner arc can start where the last one ended), remapping anchor indices.
  const pts = [], at = [], map = [];
  line.pts.forEach((q, i) => { if (!pts.length || len2(sub(q, pts[pts.length - 1])) > 0.01) pts.push(q); map[i] = pts.length - 1; });
  // A point merged into its neighbour (two equal points) shares the neighbour's sample.
  user.forEach((ui, k) => { at[ui] = map[line.at[ui]] ?? (k > 0 ? at[user[k - 1]] : 0); });
  if (pts.length < 2) pts.push([pts[0][0] + 1, pts[0][1]]); // all points equal: a 1 px stub, not a crash
  const n = pts.length, Q = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(n - 1, i + 1)];
    const t1 = unit(i > 0 ? sub(b, a) : sub(c, b)), t2 = unit(i < n - 1 ? sub(c, b) : sub(b, a));
    const n1 = [-t1[1], t1[0]], n2 = [-t2[1], t2[0]], m = unit([n1[0] + n2[0], n1[1] + n2[1]]);
    const k = d / Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]);
    Q[i] = [b[0] + m[0] * k, b[1] + m[1] * k];
  }
  const cum = new Float64Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + len2(sub(Q[i], Q[i - 1]));
  const L = cum[n - 1] || 1, xs = new Float32Array(LUT), ys = new Float32Array(LUT);
  for (let i = 0, j = 0; i < LUT; i++) {
    const s = (i / (LUT - 1)) * L;
    while (j < n - 2 && cum[j + 1] < s) j++;
    const f = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
    xs[i] = Q[j][0] + (Q[j + 1][0] - Q[j][0]) * f; ys[i] = Q[j][1] + (Q[j + 1][1] - Q[j][1]) * f;
  }
  return { xs, ys, len: L, knots: user.map((ui) => cum[at[ui]] / L) };
}

function buildLanes(str, p, W, H, offsets) {
  const pts = parsePath(str);
  if (!pts) return null;
  const { P, user } = anchors(pts, W, H, p.style);
  const maxOff = Math.max(...offsets.map(Math.abs));
  const line = p.style === 'circuit' ? circuit(P, 12 * (W / 1920) + maxOff) : catmullRom(P);
  return { pts, lanes: offsets.map((d) => lane(line, d, user)) };
}

const hexRgb = (hex) => { const h = String(hex).replace('#', ''), v = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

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
// A soft dark disc under the head, so the spark shows over white water or sky.
const SHADE_STOPS = [[0, 'rgba(0,0,0,0.5)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']];

motif.define({
  async setup(p, ctx) {
    const W = ctx.width, H = ctx.height, sc = W / 1920, rand = ctx.random('weft-trace:' + p.seed);
    canvas.width = W; canvas.height = H;
    const n = Math.max(1, Math.min(3, Math.round(p.lanes))), gap = p.lane_gap_px * sc;
    const offsets = n === 1 ? [0] : n === 2 ? [-gap / 2, gap / 2] : [0, -gap, gap];
    const A = buildLanes(p.path, p, W, H, offsets) ?? buildLanes(DEFAULT_PATH, p, W, H, offsets);
    const B = buildLanes(p.path_end, p, W, H, offsets);
    const col = hexRgb(p.color), core = col.map((v) => v + (255 - v) * 0.62);
    // Lanes lay down one after another (centre first), with a little jitter.
    const delay = offsets.map((_, j) => (j === 0 ? 0 : STAGGER * j + 0.02 * rand()));
    const outer = offsets.reduce((best, d, j) => (Math.abs(d) > Math.abs(offsets[best]) ? j : best), 0);
    S = { p, sc, A, B, offsets, delay, minOff: Math.min(...offsets.map(Math.abs)), maxOff: Math.max(...offsets.map(Math.abs)), dmax: Math.max(...delay), outer, col, core, beats: parseBeats(p.beats),
      phase: rand(), spark: sparkStops(core, col), coreCss: rgba(core, 1) };
    S.pops = offsets.map((_, j) => A.lanes[j].knots.map((s, m) => popTime(j, s, m, ctx.duration)));
  },

  frame(t, ctx) {
    const { p, sc, offsets, col } = S, W = ctx.width, H = ctx.height, dur = ctx.duration;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round'; g.lineCap = 'butt';
    const kick = beatKick(t), mix = S.B ? clamp01(t / dur) : 0, glow = p.glow;
    const order = offsets.map((_, j) => j).sort((a, b) => Math.abs(offsets[b]) - Math.abs(offsets[a])); // outer lanes first, centre on top
    // Three passes over the lanes: every dark keyline first (so none dims
    // another lane's light), then the light, then nodes, ticks and heads.
    const live = [];
    for (const j of order) {
      const w = windowAt(j, t, dur);
      if (w.fade <= 0) continue;
      const a = Math.max(0, w.tail), b = Math.min(1, w.head);
      if (b - a < 1e-5) continue;
      const La = S.A.lanes[j], Lb = S.B?.lanes[j], len = La.len + ((Lb ? Lb.len : La.len) - La.len) * mix;
      live.push({ j, w, len, runs: buildRuns(j, w, a, b, len, mix), f: w.fade });
    }
    const kb = 1 + 0.7 * kick;
    const stroke = (c, runs, rgb, width, alphaOf) => {
      c.lineWidth = width; c.globalAlpha = 1;
      for (const r of runs) {
        const a0 = Math.min(1, alphaOf(r.I0)), a1 = Math.min(1, alphaOf(r.I1));
        if (a0 <= 0.002 && a1 <= 0.002) continue;
        if (Math.abs(a0 - a1) < 0.004) c.strokeStyle = rgba(rgb, a0);
        else { const gr = c.createLinearGradient(r.x0, r.y0, r.x1, r.y1); gr.addColorStop(0, rgba(rgb, a0)); gr.addColorStop(1, rgba(rgb, a1)); c.strokeStyle = gr; }
        c.stroke(r.path);
      }
    };
    // The wide passes (outer keyline, bloom) are drawn once around a lane
    // bundle, by its innermost lane(s).
    const spread = 2 * (S.maxOff - S.minOff), inner = (j) => Math.abs(offsets[j]) === S.minOff;
    g.globalCompositeOperation = 'source-over';
    for (const { j, runs, f } of live) {
      if (inner(j)) stroke(g, runs, BLACK, (p.core_px + 16) * sc + spread, (I) => 0.08 * Math.min(1, I) * f);
      stroke(g, runs, BLACK, (p.core_px + 7) * sc, (I) => 0.36 * Math.min(1, I) * f);
      drawHead(j, t, dur, ctx, mix, kick, true);
    }
    g.globalCompositeOperation = 'lighter';
    for (const { j, runs, f } of live) {
      if (inner(j)) stroke(g, runs, col, 34 * sc * (1 + 0.5 * kick) + spread, (I) => 0.05 * glow * I * kb * f);
      stroke(g, runs, col, 12 * sc * (1 + 0.4 * kick), (I) => 0.18 * glow * I * kb * f);
      stroke(g, runs, col, (p.core_px + 3) * sc, (I) => 0.65 * glow * I * kb * f);
      stroke(g, runs, S.core, p.core_px * sc, (I) => 0.95 * I * kb * f);
    }
    for (const { j, w, len, f } of live) {
      if (j === S.outer && p.ticks > 0) drawTicks(j, w, len, mix, f, kick);
      drawNodes(j, t, w, mix, f, kick);
      drawHead(j, t, dur, ctx, mix, kick, false);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  },
});

// Where lane j is at time t: tail..head as arc fractions, the layer fade, and
// the scanning head's arc fraction (`scan`).
function windowAt(j, t, dur) {
  const { p, delay, dmax } = S;
  const dj = delay[j];
  if (p.mode === 'draw') {
    const head = drawEase((t - dj) / p.draw_s);
    return { tail: 0, head, scan: head, fade: 1 - smooth(dur - p.fade_s, dur, t), mode: 'draw' };
  }
  if (p.mode === 'pass') {
    const head = passEase((t - dj) / Math.max(0.1, dur - dmax)) * (1 + p.length);
    return { tail: head - p.length, head, scan: head, fade: 1, mode: 'pass' };
  }
  // hold: the whole line, with a head scanning along it at ~1300 px/s.
  const L = S.A.lanes[j].len, speed = 1300 * S.sc / L, scan = (((t - dj) * speed + S.phase) % 1 + 1) % 1;
  return { tail: 0, head: 1, scan, fade: smooth(dj, dj + p.fade_s, t) * (1 - smooth(dur - p.fade_s, dur, t)), mode: 'hold' };
}

// Lane j between arc fractions a..b as runs (≤ 160 px, brightness change
// ≤ 0.2 each), each its own path with its end brightnesses: a run is stroked
// with a linear gradient between them along its chord. Few long runs keep
// the stroke count (the real cost of a frame) low.
function buildRuns(j, w, a, b, len, mix) {
  const sc = S.sc, runs = [], stride = Math.max(1, Math.round((3 * sc * (LUT - 1)) / len)), maxLen = 160 * sc;
  const i0 = Math.ceil(a * (LUT - 1)), i1 = Math.floor(b * (LUT - 1)), idx = [a * (LUT - 1)], xy = [0, 0];
  for (let i = i0; i <= i1; i += stride) if (i > idx[0]) idx.push(i);
  if (b * (LUT - 1) > idx[idx.length - 1]) idx.push(b * (LUT - 1));
  let cur = null;
  const start = (x, y, I, s) => { cur = { path: new Path2D(), x0: x, y0: y, I0: I, s0: s, n: 1 }; cur.path.moveTo(x, y); };
  for (const fi of idx) {
    const s = fi / (LUT - 1), I = intensity(w, s, len, sc);
    samplePos(j, s, mix, xy);
    if (!cur) { start(xy[0], xy[1], I, s); continue; }
    cur.path.lineTo(xy[0], xy[1]); cur.n++; cur.x1 = xy[0]; cur.y1 = xy[1]; cur.I1 = I;
    if (Math.abs(I - cur.I0) > 0.2 || (s - cur.s0) * len > maxLen) { runs.push(cur); start(xy[0], xy[1], I, s); }
  }
  if (cur && cur.n >= 2) runs.push(cur);
  return runs;
}

// Brightness along the line (1 = the line at rest; the comet behind the head goes above 1).
function intensity(w, s, len, sc) {
  const p = S.p;
  let I = w.mode === 'pass' ? 0.1 + 0.9 * Math.pow(smooth(0, 0.75, (s - w.tail) / p.length), 1.4) : w.mode === 'draw' ? 0.72 : 0.62;
  const behind = (w.scan - s) * len;
  if (behind >= 0) {
    I += 1.3 * Math.exp(-behind / (90 * sc));
    if (w.mode === 'draw') I += 0.35 * Math.exp(-behind / (420 * sc));
  }
  if (w.mode === 'pass') I *= smooth(0, 6 * sc, (s - w.tail) * len); // no hard tail end
  return Math.min(2.6, I);
}

function samplePos(j, s, mix, out) {
  const La = S.A.lanes[j], f = clamp01(s) * (LUT - 1), i = Math.min(LUT - 2, Math.floor(f)), r = f - i;
  out[0] = La.xs[i] + (La.xs[i + 1] - La.xs[i]) * r; out[1] = La.ys[i] + (La.ys[i + 1] - La.ys[i]) * r;
  if (S.B && mix > 0) {
    const Lb = S.B.lanes[j], bx = Lb.xs[i] + (Lb.xs[i + 1] - Lb.xs[i]) * r, by = Lb.ys[i] + (Lb.ys[i + 1] - Lb.ys[i]) * r;
    out[0] += (bx - out[0]) * mix; out[1] += (by - out[1]) * mix;
  }
}

// Unit normal (right-hand side of travel) at s.
function normalAt(j, s, mix, out) {
  const a = [0, 0], b = [0, 0], ds = 3 / (LUT - 1);
  samplePos(j, Math.max(0, s - ds), mix, a); samplePos(j, Math.min(1, s + ds), mix, b);
  const d = unit(sub(b, a)); out[0] = -d[1]; out[1] = d[0];
}

// The arc fraction of user point m on lane j at this frame (path_end moves it too).
function knotAt(j, m, mix) {
  const a = S.A.lanes[j].knots[m], Bk = S.B && S.B.pts.length === S.A.pts.length ? S.B.lanes[j].knots[m] : a;
  return a + (Bk - a) * mix;
}

// When the head of lane j reaches arc fraction s (bisection; Infinity if never).
function popTime(j, s, m, dur) {
  const p = S.p;
  if (p.mode === 'hold') return S.delay[j] + 0.5 * p.fade_s + 0.08 * m;
  const head = (t) => windowAt(j, t, dur).head;
  if (head(dur) < s) return Infinity;
  let lo = 0, hi = dur;
  for (let i = 0; i < 32; i++) { const mid = (lo + hi) / 2; if (head(mid) < s) lo = mid; else hi = mid; }
  return hi;
}

// Beat kick: instant attack (one 20 ms ramp), ~0.13 s decay.
function beatKick(t) {
  let k = 0;
  for (const b of S.beats) {
    const x = t - b;
    if (x < -0.02 || x > 0.8) continue;
    k = Math.max(k, x < 0 ? (x + 0.02) / 0.02 : Math.exp(-x / 0.13));
  }
  return k;
}
const lastBeat = (t) => { let lb = -Infinity; for (const b of S.beats) if (b <= t) lb = b; return lb; };

function drawTicks(j, w, len, mix, f, kick) {
  const { p, sc, offsets } = S, N = Math.round(p.ticks), last = S.A.lanes[j].knots.length - 1;
  // Ticks span the user's points (not the off-frame extensions).
  const s0 = knotAt(j, 0, mix), s1 = knotAt(j, last, mix);
  const side = offsets[j] < 0 ? -1 : 1, xy = [0, 0], nm = [0, 0];
  for (let k = 0; k < N; k++) {
    const s = s0 + ((k + 0.5) / N) * (s1 - s0);
    if (s > w.head || s < w.tail) continue;
    const appear = smooth(0, 40 * sc, (w.head - s) * len) * (w.mode === 'pass' ? smooth(0, 0.25, (s - w.tail) / p.length) : 1);
    const a = 0.85 * appear * f * (1 + 0.5 * kick);
    if (a <= 0.01) continue;
    samplePos(j, s, mix, xy); normalAt(j, s, mix, nm);
    const l = (k % 4 === 0 ? 14 : 7) * sc, o = 7 * sc;
    const x0 = xy[0] + nm[0] * side * o, y0 = xy[1] + nm[1] * side * o, x1 = x0 + nm[0] * side * l, y1 = y0 + nm[1] * side * l;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, 0.3 * a); g.strokeStyle = '#000'; g.lineWidth = 4 * sc;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.strokeStyle = S.coreCss; g.lineWidth = 1.5 * sc; g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
}

// Keyframe diamonds (centre lane) and dots (other lanes) at the user's points
// that sit inside the frame: they pop on as the head passes, ring once, and
// flash on beats.
function drawNodes(j, t, w, mix, f, kick) {
  const { p, sc, col } = S, xy = [0, 0], lb = lastBeat(t);
  S.A.pts.forEach((q, m) => {
    if (onEdge(q)) return;
    const tp = S.pops[j][m], age = t - tp;
    if (!(age >= 0)) return;
    const s = knotAt(j, m, mix);
    const a = f * (w.mode === 'pass' ? 1 - smooth(0, 0.2, (w.tail - s) / p.length) : 1);
    if (a <= 0.01) return;
    samplePos(j, s, mix, xy);
    const [x, y] = xy, pop = backOut(age / 0.2), flash = lb >= tp ? kick : 0;
    // Pop ring, then a smaller ring on each beat.
    const ring = (u, r0, r1, al) => { if (u < 0 || u >= 1) return; g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * (1 - u) ** 2 * a; g.strokeStyle = rgba(col, 1); g.lineWidth = 1.3 * sc; g.beginPath(); g.arc(x, y, (r0 + (r1 - r0) * u) * sc, 0, Math.PI * 2); g.stroke(); };
    ring(age / 0.45, 6, 30, 0.8);
    if (lb >= tp) ring((t - lb) / 0.35, 6, 18, 0.55);
    if (j === 0) {
      const r = 7 * sc * pop * (1 + 0.25 * flash);
      const dia = () => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); };
      g.globalCompositeOperation = 'source-over'; dia();
      g.globalAlpha = 0.35 * a; g.strokeStyle = '#000'; g.lineWidth = 4.5 * sc; g.stroke();
      g.globalAlpha = (0.55 + 0.45 * flash) * a; g.fillStyle = rgba(col, 0.6); g.fill();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = a; g.strokeStyle = S.coreCss; g.lineWidth = 1.5 * sc; g.stroke();
      g.globalAlpha = (0.25 + 0.5 * flash) * a; g.fillStyle = S.coreCss; g.fill();
      g.globalAlpha = a; g.beginPath(); g.arc(x, y, 1.7 * sc * pop, 0, Math.PI * 2); g.fill();
    } else {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.35 * a; g.fillStyle = '#000';
      g.beginPath(); g.arc(x, y, 4.5 * sc * pop, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * (0.85 + 0.15 * flash); g.fillStyle = S.coreCss;
      g.beginPath(); g.arc(x, y, 2.6 * sc * pop * (1 + 0.3 * flash), 0, Math.PI * 2); g.fill();
    }
  });
  g.globalCompositeOperation = 'source-over';
}

// The scanning head: the spark and a short playhead bar across the
// line, drawn at SUB sub-frame times within ±0.45 frame (motion blur). With
// `shade`, only the dark disc under it (drawn with the keylines).
function drawHead(j, t, dur, ctx, mix, kick, shade) {
  const { p, sc } = S, dt = 1 / (ctx.fps || 30), R = 44 * sc, xy = [0, 0], nm = [0, 0];
  g.globalCompositeOperation = shade ? 'source-over' : 'lighter';
  for (let i = 0; i < SUB; i++) {
    const ts = t + ((i + 0.5) / SUB - 0.5) * 0.9 * dt, w = windowAt(j, ts, dur), s = w.scan;
    let vis = w.fade;
    if (p.mode === 'draw') vis *= 1 - smooth(p.draw_s, p.draw_s + 0.35, ts - S.delay[j]);
    else if (p.mode === 'pass') vis *= smooth(0, 0.02, s) * (1 - smooth(1, 1.03, s));
    else vis *= smooth(0, 0.03, s) * (1 - smooth(0.97, 1, s));
    if (vis <= 0.002 || s <= 0) continue;
    samplePos(j, Math.min(1, s), mix, xy); normalAt(j, Math.min(1, s), mix, nm);
    const a = (vis * (1 + 0.5 * kick)) / SUB * (j === 0 ? 1 : 0.7);
    g.globalAlpha = Math.min(1, a);
    if (shade) { radial(xy[0], xy[1], R, SHADE_STOPS); continue; }
    radial(xy[0], xy[1], R, S.spark);
    const l = 13 * sc;
    g.globalAlpha = Math.min(1, 0.9 * a); g.strokeStyle = S.coreCss; g.lineWidth = 1.6 * sc;
    g.beginPath(); g.moveTo(xy[0] - nm[0] * l, xy[1] - nm[1] * l); g.lineTo(xy[0] + nm[0] * l, xy[1] + nm[1] * l); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
}
