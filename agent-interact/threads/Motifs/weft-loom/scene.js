// Weft Loom: the closing shot of "Threads", drawn in lines. Fine warm warp
// threads (the person) hang in a near-black void; crisp blue weft lines (the
// agent) shoot across them on the music's beats, over and under in plain weave.
// Each beat weaves one lane of rows, several lines at once (the agent working
// in parallel). Once the last lane is in, the lanes part,
// a ruler and track labels fade in, and a playhead sweeps across: behind it the
// woven band reads as clips on timeline tracks.
//
//   0 → b0     optional: the line from the previous shot enters from
//              `arrive_from`, routed like a circuit trace, and becomes row 1
//   beats      each beat launches a lane: waves of `concurrency` lines,
//              `pick_s` apart, in alternating directions, spread over the
//              lane's rows; weaving ends by about 45 % of the shot
//   done →     lanes part (0.5 s), playhead sweeps, clips resolve behind it;
//              the sweep ends about 1 s before the end
//   dur − 2 s  optional title and tagline
//
// Canvas 2D: every thread is one antialiased stroke and the over/under is cut
// into the strokes (a gap in the weft where it passes under a warp, a gap in
// the warp where the weft passes over), so the cloth stays clean at every zoom
// with no textured surface to alias. The only camera move is a slow 2D
// pull-back. Every visible state is a closed-form function of t; randomness
// comes only from ctx.random.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;
const rgb = (hex) => { const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lerp3 = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
const css = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.round(clamp01(a) * 100) / 100})`;
const WHITE = [255, 255, 255], HOT = [226, 236, 255], VIOLET = [155, 143, 232], UI = [140, 151, 170], PLAY = [230, 233, 239];

// Layout in design units: 1080p pixels at camera scale 1. Warp threads run
// vertically between the selvedges; rows stack upwards from the bottom of the
// band, like video tracks above V1.
const DX = 16, NW = 83, XL = 960 - (NW - 1) * DX / 2, XR = XL + (NW - 1) * DX;
const ROW = 12, LANE_GAP = 24, BAND_CY = 490, GW = 3.2, WARP_EXT = 320, WARP_FADE = 230;
const S0 = 1.35, OVER = 4, INSET = 6, TRAIL = 260, SWEEP_TC = 42;

let S = null;

function parseBeats(v, dur) {
  const bs = [...new Set(String(v ?? '').split(/[\s,;]+/).filter(Boolean).map(Number)
    .filter((b) => Number.isFinite(b) && b >= 0.3 && b <= dur - 0.8))].sort((a, b) => a - b).slice(0, 5);
  return bs.length ? bs : [Math.min(0.6, dur / 4)];
}

// Where the previous shot's line enters, as a frame point (0..1, y down), or null.
function arrivalPoint(v) {
  // left and right enter level with row 1 (fy null: placed in buildRoute).
  const EDGES = { left: [0, null], right: [1, null], top: [0.56, 0], bottom: [0.56, 1], top_left: [0, 0.1], top_right: [1, 0.1], bottom_left: [0, 0.9], bottom_right: [1, 0.9] };
  const s = String(v ?? '').trim().toLowerCase();
  if (s === '' || s === 'none') return null;
  if (EDGES[s]) return { fx: EDGES[s][0], fy: EDGES[s][1] };
  const m = s.split(/[\s,]+/).map(Number);
  return m.length === 2 && m.every(Number.isFinite) ? { fx: clamp01(m[0]), fy: clamp01(m[1]) } : { fx: 0, fy: 0.1 };
}

// --- camera: a slow pull-back, focus drifting from the first lane to the band's centre
function camera(t) {
  const L = S.lanes, a = S.beats.slice(1).reduce((acc, b) => acc + smooth(b - 0.4, b + 0.6, t), 0);
  const i = Math.min(L - 1, Math.floor(a)), track = mix(S.laneC0[i], S.laneC0[Math.min(L - 1, i + 1)], a - i);
  const cy = mix(BAND_CY + 0.6 * (track - BAND_CY), BAND_CY, smooth(S.tDone - 0.6, S.tDone + 0.9, t));
  const u = clamp01(t / Math.max(0.5, S.dur - 0.8));
  return { s: mix(S0, 1, 0.35 * u + 0.65 * (1 - (1 - u) * (1 - u))), cx: 960, cy };
}

const laneOf = (r) => Math.floor(r / S.R);
const rowY = (r, sep) => S.bottom0 - r * ROW - laneOf(r) * LANE_GAP * sep;
const wx = (i, y, t) => S.wX[i] + S.wA[i] * Math.sin(y * S.wK[i] + S.wP[i] + 0.5 * t);

// Laid extent of row r at t: [a, b] in x, its heads, and how hot it still is.
function rowState(row, t, sep) {
  if (t < row.launch) return null;
  const y = rowY(row.r, sep);
  const boost = Math.min(1.25, (t < row.land ? 1 : Math.exp(-(t - row.land) / 0.4)) * (row.lead ? 1.25 : 1)) + S.kick;
  if (row.arrive) {
    // The arriving line keeps its own pace: d is how far its head has run past the route.
    const d = arrivalHead(t) - S.route.len, u = clamp01(d / row.span);
    if (row.split !== undefined) {
      const a = Math.max(XL - OVER, row.split - d), b = Math.min(XR + OVER, row.split + d);
      return { a, b, y, u, boost, heads: [a > XL - OVER && { x: a, dir: -1 }, b < XR + OVER && { x: b, dir: 1 }].filter(Boolean), ends: [XL - OVER, XR + OVER] };
    }
    const s0 = row.dir > 0 ? XL - OVER : XR + OVER, s1 = row.dir > 0 ? XR + OVER : XL - OVER, h = mix(s0, s1, u);
    return { a: Math.min(s0, h), b: Math.max(s0, h), y, u, boost, heads: u < 1 ? [{ x: h, dir: row.dir }] : [], ends: [s0, s1], start: s0, end: s1 };
  }
  const u = clamp01((t - row.launch) / row.cross), f = 1 - (1 - u) ** 3;
  const s0 = row.dir > 0 ? XL - OVER : XR + OVER, s1 = row.dir > 0 ? XR + OVER : XL - OVER, h = mix(s0, s1, f);
  return { a: Math.min(s0, h), b: Math.max(s0, h), y, u, boost, heads: u < 1 ? [{ x: h, dir: row.dir }] : [], ends: [s0, s1], start: s0, end: s1 };
}

// The arriving line's octilinear route (a circuit trace) into row 0, in world units.
function buildRoute(p) {
  const ap = arrivalPoint(p.arrive_from); if (!ap) return null;
  const c = camera(0), y0 = rowY(0, 0);
  const P0 = [(ap.fx * 1920 - 960) / c.s + c.cx, ap.fy === null ? y0 : (ap.fy * 1080 - 540) / c.s + c.cy];
  const onEdge = ap.fx <= 0.005 || ap.fx >= 0.995 || ap.fy === null || ap.fy <= 0.005 || ap.fy >= 0.995;
  const dy = y0 - P0[1], sy = Math.sign(dy) || 1, pts = [P0];
  let split, dir = 1;
  if (P0[0] < XL + 20 || P0[0] > XR - 20) {
    // From a side: a 45° leg towards the row, then along it into the cloth.
    const sx = P0[0] < 960 ? 1 : -1, J = [P0[0] + sx * Math.abs(dy), y0];
    if (Math.abs(dy) > 0.5) pts.push(J);
    if (sx > 0 ? J[0] < XL + 20 : J[0] > XR - 20) { dir = sx; pts.push([sx > 0 ? XL - OVER : XR + OVER, y0]); } else split = J[0];
  } else {
    // From above or below: straight down (or up) onto the row, which splits both ways.
    split = Math.min(XR - 60, Math.max(XL + 60, P0[0]));
    if (Math.abs(split - P0[0]) > 0.5) pts.push([split, P0[1]]);
    pts.push([split, y0]);
  }
  // An edge arrival is already in motion at t = 0: extend the first leg off-frame.
  let ext = 0;
  if (onEdge && pts.length > 1) {
    const d = [pts[1][0] - P0[0], pts[1][1] - P0[1]], l = Math.hypot(d[0], d[1]);
    if (l > 1e-6) { ext = 600; pts.unshift([P0[0] - d[0] / l * ext, P0[1] - d[1] / l * ext]); }
  }
  const arc = [0];
  for (let k = 1; k < pts.length; k++) arc.push(arc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const len = arc.at(-1), span = split === undefined ? XR - XL + 2 * OVER : Math.max(split - XL, XR - split) + OVER;
  return { pts, arc, len, total: len + span, h0: ext ? ext + 20 : 0, split, dir, corners: pts.slice(ext ? 2 : 1, split === undefined ? -1 : pts.length) };
}

// Arc length of the arriving line's head: it is in motion at t = 0 and runs the
// route and then row 0 at a nearly even pace, landing on the far selvedge on the
// first beat.
function arrivalHead(t) {
  const R = S.route, u = clamp01(t / S.beats[0]);
  return mix(R.h0, R.total, u * (1.25 - 0.25 * u));
}

// Each beat weaves its lane in waves of `concurrency` lines launched `pick_s`
// apart, alternating directions. A wave's lines land on rows spread across the
// lane (rows 0, 2, 4, then 1, 3, 5 for six rows in two waves), so parallel
// lines are visible at once and the next wave fills between them. If the beats
// allow, the weaving is squeezed (down to 60 % speed-up) to end by 45 % of the shot.
function buildRows(p) {
  const rows = [], R = S.R, route = S.route, d0 = route ? route.dir : 1;
  const C = Math.max(1, Math.min(6, Math.round(Number(p.concurrency) || 3))), waves = Math.ceil(R / C);
  let stagger = Math.max(0.02, Number(p.pick_s) || 0.08), cross = 0.28, gap = 0.6 * cross;
  const need = (waves - 1) * gap + (Math.min(C, R) - 1) * stagger + cross;
  const f = Math.max(0.6, Math.min(1, (0.45 * S.dur - S.beats.at(-1)) / need));
  stagger *= f; cross *= f; gap *= f;
  S.beats.forEach((b, n) => {
    for (let w = 0; w < waves; w++) for (let j = 0; j < C; j++) {
      const k = j * waves + w; if (k >= R) continue;
      const r = n * R + k, launch = b + w * gap + j * stagger;
      const row = { r, k, lane: n, lead: w === 0 && j === 0, launch, land: launch + cross, cross, dir: (j + w) % 2 ? -d0 : d0 };
      if (r === 0 && route) {
        // The arriving line is row 0 and lands on the first beat.
        const c = clamp01((route.len - route.h0) / (route.total - route.h0));
        Object.assign(row, { arrive: true, split: route.split, span: route.total - route.len, land: b,
          launch: b * (1.25 - Math.sqrt(Math.max(0, 1.5625 - c))) / 0.5 }); // inverse of arrivalHead
      }
      rows.push(row);
    }
  });
  return rows.sort((a, b) => a.r - b.r);
}

// Clips on each lane: seeded lengths and tints, with short cuts and the odd gap.
function buildClips(p) {
  const weft = rgb(p.weft), slate = rgb(p.slate);
  const video = [weft, lerp3(weft, WHITE, 0.14), lerp3(weft, VIOLET, 0.35), lerp3(weft, slate, 0.35)];
  const audio = [slate, lerp3(slate, WHITE, 0.12), lerp3(slate, weft, 0.3)];
  return Array.from({ length: S.lanes }, (_, n) => {
    const rc = S.rnd(`clips:${n}`), tints = n === 0 && S.lanes > 1 ? audio : video, clips = [];
    let x = XL + rc() * 24, last = -1;
    while (x < XR - 60) {
      const len = n === 0 ? 260 + rc() * 380 : 120 + rc() * 380, b = Math.min(x + len, XR + OVER);
      let ti = Math.floor(rc() * tints.length); if (ti === last) ti = (ti + 1) % tints.length; last = ti;
      if (b - x > 60) clips.push({ a: x, b, tint: tints[ti] });
      x = b + (rc() < 0.14 ? 60 + rc() * 120 : 12 + rc() * 14);
    }
    return clips;
  });
}

motif.define({
  async setup(p, ctx) {
    S?.canvas.remove();
    const canvas = document.createElement('canvas');
    canvas.width = ctx.width; canvas.height = ctx.height;
    document.body.prepend(canvas);
    const dur = ctx.duration, beats = parseBeats(p.beats, dur), R = Math.max(2, Math.min(10, Math.round(Number(p.rows) || 6)));
    S = { p, canvas, g: canvas.getContext('2d', { alpha: false }), dur, beats, lanes: beats.length, R,
      rnd: (k) => ctx.random(`weft-loom:${p.seed}:${k}`) };
    const NT = S.lanes * R, Hf = (NT - 1) * ROW + (S.lanes - 1) * LANE_GAP;
    S.NT = NT; S.bottom0 = BAND_CY + Hf / 2;
    S.laneC0 = beats.map((_, n) => S.bottom0 - (n * R + (R - 1) / 2) * ROW);
    S.yTop = S.bottom0 - Hf - WARP_EXT; S.yBot = S.bottom0 + WARP_EXT;
    // Warp: evenly spaced, each thread a touch off its slot, gently wavy, its own brightness.
    const wr = S.rnd('warp');
    S.wX = []; S.wA = []; S.wK = []; S.wP = []; S.wB = []; S.wT = [];
    for (let i = 0; i < NW; i++) {
      S.wX.push(XL + i * DX + (wr() - 0.5) * 1.6); S.wA.push(0.35 + 0.8 * wr()); S.wK.push(0.005 + 0.006 * wr());
      S.wP.push(wr() * 6.283); S.wB.push(0.62 + 0.24 * wr()); S.wT.push(wr() * 6.283);
    }
    S.tDone = 1e9; S.kick = 0; // camera(0), which places the route, does not depend on tDone yet
    S.route = buildRoute(p);
    S.rows = buildRows(p);
    S.tDone = Math.max(...S.rows.map((r) => r.land));
    S.clips = buildClips(p);
    S.sweepAt = S.tDone + 0.6; S.sweepDur = Math.max(0.8, Math.min(3.5, dur - 1 - S.sweepAt));
    S.u = ctx.height / 1080;
    document.documentElement.style.setProperty('--u', String(ctx.width / 1920));
    document.getElementById('title').textContent = p.title;
    document.getElementById('tagline').textContent = p.tagline;
    await Promise.all([
      document.fonts.load(`300 ${74 * S.u}px "Cormorant Garamond"`), document.fonts.load(`italic 300 ${30 * S.u}px "Cormorant Garamond"`),
      document.fonts.load(`400 ${14 * S.u}px "JetBrains Mono"`),
    ]);
  },

  frame(t, ctx) {
    const { p, g, rows } = S, W = ctx.width, H = ctx.height, u = S.u, dur = S.dur;
    const cam = camera(t), X = (x) => (x - cam.cx) * cam.s * u + W / 2, Y = (y) => (y - cam.cy) * cam.s * u + H / 2, sc = u * (0.6 + 0.4 * cam.s);
    const nod = p.timeline_nod !== 'off', sep = nod ? smooth(S.tDone, S.tDone + 0.5, t) : 0;
    const su = (t - S.sweepAt) / S.sweepDur, playX = !nod || su < 0 ? XL - 400 : mix(XL - 30, XR + 30, 0.7 * su + 0.3 * smooth(0, 1, su));
    const resolved = (x) => (nod ? smooth(playX, playX - 70, x) : 0);
    const weft = rgb(p.weft), warpC = rgb(p.warp), woven = lerp3(weft, WHITE, 0.2);
    // A brightness kick across the band on every beat.
    S.kick = 0.5 * S.beats.reduce((acc, b) => acc + (t >= b ? Math.exp(-(t - b) / 0.3) : 0), 0);
    const states = rows.map((row) => rowState(row, t, sep));

    // Ground: near-black with a faint cool lift behind the band.
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#030407'; g.fillRect(0, 0, W, H);
    const lift = g.createRadialGradient(W / 2, Y(BAND_CY), 0, W / 2, Y(BAND_CY), 1.1 * W);
    lift.addColorStop(0, 'rgba(22,30,48,0.3)'); lift.addColorStop(0.5, 'rgba(22,30,48,0.1)'); lift.addColorStop(1, 'rgba(22,30,48,0)');
    g.fillStyle = lift; g.fillRect(0, 0, W, H);
    g.lineCap = 'butt'; g.lineJoin = 'round';

    // Glow under the weft (light, so it spills under the warp too).
    g.globalCompositeOperation = 'lighter';
    const rv = nod ? clamp01((playX - XL) / (XR - XL)) : 0;
    states.forEach((st) => {
      if (!st) return;
      const k = (0.1 + 0.26 * st.boost) * (1 - 0.4 * rv);
      for (const [w, a] of [[10, 0.35], [3.8, 0.75]]) {
        g.strokeStyle = css(weft, k * a); g.lineWidth = w * sc;
        g.beginPath(); g.moveTo(X(st.a), Y(st.y)); g.lineTo(X(st.b), Y(st.y)); g.stroke();
      }
    });
    const route = S.route, head = route ? Math.min(route.len, arrivalHead(t)) : 0;
    const tail = route ? route.len * smooth(0.3 * rows[0].launch, rows[0].launch + 0.3, t) : 0;
    if (route && head - tail > 1) drawRoute(g, route, tail, head, X, Y, sc, weft);

    const boxes = nod && rv > 0 ? S.clips.map((clips, n) => ({ clips, top: rowY(n * S.R + S.R - 1, sep) - 6, bot: rowY(n * S.R, sep) + 6 })) : [];

    // Warp: one stroke per thread, cut where a weft row passes over it.
    const pulse = S.beats.reduce((acc, b) => acc + (t >= b ? 0.3 * Math.exp(-(t - b) / 0.25) : 0), 0);
    const bandTop = rowY(S.NT - 1, sep) - 30, bandBot = S.bottom0 + 30, dim = nod ? mix(1, 0.18, smooth(S.tDone, S.tDone + 1.2, t)) : 1, core = mix(1, 0.7, rv);
    const yT = Y(S.yTop), yB = Y(S.yBot), span = Math.max(1, yB - yT);
    const grad = g.createLinearGradient(0, yT, 0, yB), stop = (y, a) => grad.addColorStop(clamp01((Y(y) - yT) / span), css(warpC, a));
    // Below the band the warp almost fades out at the end: an end title sits in the lower third.
    const low = dim * (1 - 0.8 * smooth(S.tDone, S.tDone + 1.2, t));
    stop(S.yTop, 0); stop(S.yTop + WARP_FADE, dim); stop(bandTop - 40, mix(dim, core, 0.4)); stop(bandTop, core); stop(bandBot, core); stop(bandBot + 40, mix(low, core, 0.4)); stop(S.yBot - WARP_FADE, low); stop(S.yBot, 0);
    g.strokeStyle = grad; g.lineWidth = 1.2 * sc;
    for (let i = 0; i < NW; i++) {
      const gaps = [];
      for (let r = S.NT - 1; r >= 0; r--) {
        const st = states[r]; if (!st || (i + r) % 2) continue;
        const x = wx(i, st.y, t); if (x >= st.a && x <= st.b) gaps.push(st.y);
      }
      g.globalAlpha = Math.min(1, S.wB[i] * (1 + 0.08 * Math.sin(0.9 * t + S.wT[i]) + pulse));
      g.beginPath();
      let y0 = S.yTop;
      const run = (a, b) => {
        if (b - a < 0.3) return;
        const n = Math.max(1, Math.ceil((b - a) / 24));
        g.moveTo(X(wx(i, a, t)), Y(a));
        for (let k = 1; k <= n; k++) { const y = mix(a, b, k / n); g.lineTo(X(wx(i, y, t)), Y(y)); }
      };
      for (const y of gaps) { run(y0, y - GW); y0 = y + GW; }
      run(y0, S.yBot);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Clip bodies over the warp, so a resolved clip quiets the warp inside it.
    g.globalCompositeOperation = 'source-over';
    if (boxes.length) {
      g.save(); g.beginPath(); g.rect(0, 0, X(playX), H); g.clip();
      for (const bx of boxes) for (const c of bx.clips) {
        g.beginPath(); g.roundRect(X(c.a), Y(bx.top), X(c.b) - X(c.a), Y(bx.bot) - Y(bx.top), 5 * sc);
        g.fillStyle = 'rgba(5,7,12,0.72)'; g.fill(); g.fillStyle = css(c.tint, 0.2); g.fill();
      }
      g.restore();
    }

    // Weft cores: cut where they pass under a warp, coloured per segment. Inside a
    // resolved clip the cuts close up: the row becomes a plain track line.
    g.lineWidth = 2 * sc; g.globalCompositeOperation = 'lighter';
    states.forEach((st, r) => {
      if (!st) return;
      const lane = laneOf(r), clips = S.clips[lane], segs = [];
      let cur = st.a;
      for (let i = 0; i < NW; i++) {
        if (!((i + r) % 2)) continue;
        const gx = wx(i, st.y, t), q = rv > 0 && clips.some((cl) => gx > cl.a + INSET && gx < cl.b - INSET) ? resolved(gx) : 0, gw = GW * (1 - q);
        if (gw < 0.2 || gx + gw < st.a || gx - gw > st.b) continue;
        if (gx - gw > cur) segs.push([cur, gx - gw]);
        cur = Math.max(cur, gx + gw);
      }
      if (st.b > cur) segs.push([cur, st.b]);
      const hot = lerp3(woven, HOT, 0.55 * Math.min(1, st.boost)), split = rv > 0;
      let style = null;
      g.beginPath();
      for (const [a0, b0] of segs) {
        // After the sweep each segment takes its clip's tint; cuts between clips go dark.
        const pieces = split ? cutAt(a0, b0, clips) : [[a0, b0]];
        for (const [a, b] of pieces) {
          const m = (a + b) / 2, q = resolved(m), c = clips.find((cl) => m > cl.a + INSET && m < cl.b - INSET);
          const s = q <= 0 ? css(hot, 0.85 + 0.15 * st.boost)
            : css(lerp3(hot, c ? lerp3(c.tint, WHITE, 0.12) : woven, q), mix(0.85 + 0.15 * st.boost, c ? 1 : 0.12, q));
          if (s !== style) { if (style) g.stroke(); g.strokeStyle = style = s; g.beginPath(); }
          g.moveTo(X(a), Y(st.y)); g.lineTo(X(b), Y(st.y));
        }
      }
      if (style) g.stroke();
      // A bright trail behind each flying head.
      if (st.heads.length) {
        for (const h of st.heads) {
          const tg = g.createLinearGradient(X(h.x), 0, X(h.x - h.dir * TRAIL), 0);
          tg.addColorStop(0, css(HOT, 0.9)); tg.addColorStop(0.25, css(HOT, 0.35)); tg.addColorStop(1, css(HOT, 0));
          g.strokeStyle = tg; g.lineWidth = 2.1 * sc; g.beginPath();
          for (const [a, b] of segs) { g.moveTo(X(a), Y(st.y)); g.lineTo(X(b), Y(st.y)); }
          g.stroke();
        }
        g.lineWidth = 2 * sc;
      }
    });
    g.globalCompositeOperation = 'source-over';

    // Clip outlines, then the timeline furniture: ruler, track labels, playhead.
    if (boxes.length) {
      g.save(); g.beginPath(); g.rect(0, 0, X(playX), H); g.clip();
      g.lineWidth = Math.max(1, 1.1 * sc);
      for (const bx of boxes) for (const c of bx.clips) {
        g.strokeStyle = css(lerp3(c.tint, WHITE, 0.1), 0.8); g.beginPath();
        g.roundRect(X(c.a), Y(bx.top), X(c.b) - X(c.a), Y(bx.bot) - Y(bx.top), 5 * sc); g.stroke();
      }
      g.restore();
    }
    if (nod && sep > 0) drawTimeline(g, t, sep, playX, X, Y, sc, u);

    // Heads, launch and landing sparks, the route's nodes: light over everything.
    g.globalCompositeOperation = 'lighter';
    states.forEach((st, r) => {
      if (!st) return;
      const row = rows[r];
      for (const h of st.heads) drawHead(g, X(h.x), Y(st.y), 1, 0, sc, 1 - smooth(0.88, 1, st.u));
      if (st.start !== undefined) diamond(g, X(st.start), Y(st.y), 3.6 * sc, css(HOT, 0.9 * Math.exp(-(t - row.launch) / 0.3)));
      if (t >= row.land) for (const e of row.split !== undefined ? st.ends : [st.end]) diamond(g, X(e), Y(st.y), 3.2 * sc, css(HOT, 0.8 * Math.exp(-(t - row.land) / 0.25)));
    });
    if (route && head - tail > 1) {
      for (let k = 0; k < route.corners.length; k++) {
        const c = route.corners[k], s = route.arc[route.pts.indexOf(c)];
        if (s <= head && s >= tail - 1) diamond(g, X(c[0]), Y(c[1]), 4 * sc, css(HOT, 0.9));
      }
      if (head < route.len) { const [hx, hy, dx, dy] = along(route, head); drawHead(g, X(hx), Y(hy), dx, dy, sc, 1); }
    }
    if (route?.split !== undefined && t >= rows[0].launch) diamond(g, X(route.split), Y(rowY(0, sep)), 4.5 * sc, css(HOT, 0.9 * Math.exp(-(t - rows[0].launch) / 0.5)));
    g.globalCompositeOperation = 'source-over';

    // Optional end text.
    const cue = dur - 2.0, title = smooth(cue, cue + 1.4, t), tag = smooth(cue + 0.5, cue + 1.9, t);
    const tt = document.getElementById('title').style, ts = document.getElementById('tagline').style;
    tt.opacity = title; tt.filter = `blur(${(1 - title) * 8}px)`; tt.letterSpacing = `${0.5 + 0.25 * (1 - title)}em`;
    ts.opacity = 0.8 * tag; ts.filter = `blur(${(1 - tag) * 6}px)`;
    document.body.style.opacity = p.exit === 'fade' ? String(1 - smooth(dur - 0.8, dur, t)) : '1';
  },
});

// Split [a, b] at the clips' inset edges, so tint changes land exactly on clip ends.
function cutAt(a, b, clips) {
  const out = [];
  let cur = a;
  for (const c of clips) for (const e of [c.a + INSET, c.b - INSET]) if (e > cur && e < b) { out.push([cur, e]); cur = e; }
  out.push([cur, b]);
  return out;
}

// Point and unit direction at arc length s along the route.
function along(route, s) {
  const { pts, arc } = route;
  let k = 1; while (k < pts.length - 1 && arc[k] < s) k++;
  const a = pts[k - 1], b = pts[k], l = Math.max(1e-6, arc[k] - arc[k - 1]), v = clamp01((s - arc[k - 1]) / l);
  return [mix(a[0], b[0], v), mix(a[1], b[1], v), (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

// The route from arc `tail` to `head`: glow, then a core that brightens towards the head.
function drawRoute(g, route, tail, head, X, Y, sc, weft) {
  const { pts, arc } = route;
  const pieces = [];
  for (let k = 1; k < pts.length; k++) {
    const s0 = Math.max(tail, arc[k - 1]), s1 = Math.min(head, arc[k]); if (s1 - s0 < 0.01) continue;
    const [x0, y0] = along(route, s0), [x1, y1] = along(route, s1);
    pieces.push([X(x0), Y(y0), X(x1), Y(y1), s0, s1]);
  }
  const bright = (s) => 0.4 + 0.6 * Math.exp(-(head - s) / 220);
  for (const [w, a] of [[8, 0.07], [3.4, 0.16]]) {
    g.strokeStyle = css(weft, a); g.lineWidth = w * sc; g.beginPath();
    for (const [x0, y0, x1, y1] of pieces) { g.moveTo(x0, y0); g.lineTo(x1, y1); }
    g.stroke();
  }
  g.lineWidth = 1.8 * sc;
  for (const [x0, y0, x1, y1, s0, s1] of pieces) {
    const gr = g.createLinearGradient(x0, y0, x1 + 1e-3, y1 + 1e-3);
    gr.addColorStop(0, css(lerp3(weft, HOT, 0.3), bright(s0))); gr.addColorStop(1, css(lerp3(weft, HOT, 0.3 + 0.5 * bright(s1)), bright(s1)));
    g.strokeStyle = gr; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
}

// A scanning head: soft glow, a tick across the line, a white core.
function drawHead(g, x, y, dx, dy, sc, a) {
  if (a <= 0.01) return;
  const r = 18 * sc, gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, css([235, 242, 255], 0.9 * a)); gr.addColorStop(0.15, css([150, 185, 245], 0.5 * a));
  gr.addColorStop(0.45, css([102, 150, 230], 0.14 * a)); gr.addColorStop(1, css([102, 150, 230], 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
  const nx = -dy, ny = dx, l = 9 * sc; // across the direction of travel (dx, dy)
  g.strokeStyle = css([220, 232, 255], 0.85 * a); g.lineWidth = Math.max(1, sc);
  g.beginPath(); g.moveTo(x - nx * l, y - ny * l); g.lineTo(x + nx * l, y + ny * l); g.stroke();
  g.fillStyle = css(WHITE, a); g.beginPath(); g.arc(x, y, 2 * sc, 0, 6.2832); g.fill();
}

function diamond(g, x, y, r, style) {
  g.fillStyle = style; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill();
}

// Ruler with measured ticks, track labels (V…, A1) and the playhead with its timecode.
function drawTimeline(g, t, sep, playX, X, Y, sc, u) {
  const top = rowY(S.NT - 1, sep) - 6, rulerY = top - 20, bot = S.bottom0 + 6;
  g.strokeStyle = css(UI, 0.6 * sep); g.lineWidth = Math.max(1, sc);
  g.beginPath(); g.moveTo(X(XL - OVER), Y(rulerY)); g.lineTo(X(XR + OVER), Y(rulerY));
  for (let i = 0; i < NW; i += 2) { const h = i % 8 ? 4 : 9; g.moveTo(X(XL + i * DX), Y(rulerY)); g.lineTo(X(XL + i * DX), Y(rulerY) - h * sc); }
  g.stroke();
  g.font = `${13 * sc}px "JetBrains Mono"`; g.textBaseline = 'middle'; g.textAlign = 'right';
  g.fillStyle = css(UI, sep);
  for (let n = 0; n < S.lanes; n++) {
    const yc = (rowY(n * S.R, sep) + rowY(n * S.R + S.R - 1, sep)) / 2;
    g.fillText(n === 0 && S.lanes > 1 ? 'A1' : `V${S.lanes > 1 ? n : 1}`, X(XL - 22), Y(yc));
  }
  const ph = smooth(S.sweepAt, S.sweepAt + 0.12, t) * (1 - smooth(S.sweepAt + S.sweepDur, S.sweepAt + S.sweepDur + 0.3, t));
  if (ph <= 0.01) return;
  const x = X(playX);
  g.strokeStyle = css(PLAY, 0.9 * ph); g.lineWidth = Math.max(1, 1.4 * sc);
  g.beginPath(); g.moveTo(x, Y(rulerY)); g.lineTo(x, Y(bot + 10)); g.stroke();
  g.fillStyle = css(PLAY, ph); g.beginPath();
  const hy = Y(rulerY), w = 5 * sc;
  g.moveTo(x - w, hy - 9 * sc); g.lineTo(x + w, hy - 9 * sc); g.lineTo(x + w, hy - 3 * sc); g.lineTo(x, hy + 2 * sc); g.lineTo(x - w, hy - 3 * sc); g.closePath(); g.fill();
  const secs = Math.max(0, (playX - XL) / (XR - XL)) * SWEEP_TC, fr = Math.floor(secs * 30);
  const tc = `00:00:${String(Math.floor(fr / 30)).padStart(2, '0')}:${String(fr % 30).padStart(2, '0')}`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = css(PLAY, 0.85 * ph);
  g.fillText(tc, x, hy - 15 * sc);
}
