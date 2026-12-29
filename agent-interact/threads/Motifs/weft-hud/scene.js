// Weft HUD: transparent overlays that say who is speaking. The person's
// words are warm serif text with a caret (`warm`); the agent's annotations are
// thin blue lines and mono caps (`color`). One Motif, five kinds:
//
//   prompt   the person types intent (irregular, seeded rhythm), caret blinks after
//   callout  the agent marks a point in the shot: node, hairline leader, typed mono label
//   tack     agent question -> person reply (reply_at) -> agent resolve line (resolve_at)
//   strip    a mini timeline (y 0.78–0.86) filling with clips at `cuts`, playhead, cut ticks
//   title    a statement in Source Serif 4, per-word fade + rise, mono sub line
//
// Canvas 2D. setup() lays out every line and the time each character
// appears (seeded by `seed`); frame(t) only reads that table, so every frame is
// a pure function of t. The last `fade_s` seconds fade the whole layer out.
'use strict';
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const SERIF = '"Source Serif 4", Georgia, serif', MONO = '"IBM Plex Mono", monospace', SANS = 'Inter, sans-serif';
const TEXT = '#E6E9EF', FADE = 0.07; // brand text colour; per-character fade-in (s)
let S = null;

function rgb(hex) {
  const h = String(hex).replace('#', ''), f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
}
const rgba = (hex, a) => { const [r, gg, b] = rgb(hex); return `rgba(${r},${gg},${b},${clamp01(a)})`; };
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join(''); };
const point = (s, fb) => { const m = String(s || '').split(',').map(Number); return m.length === 2 && m.every(Number.isFinite) ? m : fb; };

// --- text layout --------------------------------------------------------------

function setFont(font, spacing) { g.font = font; g.letterSpacing = (spacing || 0) + 'px'; }

/** Explicit breaks (newline, a literal "\n", or "|"), then word wrap at maxW. */
function wrap(text, font, spacing, maxW) {
  setFont(font, spacing);
  const out = [];
  for (const para of String(text || '').replace(/\\n/g, '\n').split(/\n|\|/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const next = line ? line + ' ' + w : w;
      if (line && g.measureText(next).width > maxW) { out.push(line); line = w; } else line = next;
    }
    out.push(line);
  }
  return out;
}

/**
 * A typed block: per line, each character's x offset; per character, the time
 * it appears. `x` is the left, centre or right edge per `align`; `y` the first
 * baseline. `human` typing is irregular (seeded gaps, pauses after punctuation,
 * the odd hesitation); agent typing is fast and even.
 */
function typed({ lines, font, spacing = 0, lineH, align = 'left', x, y, t0, cps, rand, human }) {
  setFont(font, spacing);
  const out = { font, spacing, lines: [], times: [], end: t0 };
  let t = t0;
  lines.forEach((s, li) => {
    const offs = [];
    for (let j = 0; j <= s.length; j++) offs.push(g.measureText(s.slice(0, j)).width);
    const w = Math.max(0, offs[s.length] - spacing);
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    out.lines.push({ s, offs, w, x0, y: y + li * lineH, first: out.times.length });
    for (let j = 0; j < s.length; j++) {
      out.times.push(t);
      const c = s[j];
      let dt = (1 / cps) * (human ? 0.45 + 1.1 * rand() : 0.8 + 0.4 * rand());
      if (human) {
        if ('.!?'.includes(c)) dt += 0.26 + 0.12 * rand();
        else if (',;:\u2014\u2013'.includes(c)) dt += 0.12 + 0.08 * rand();
        else if (c === ' ' && rand() < 0.08) dt += 0.18;
      }
      t += dt;
    }
    t += human ? 0.22 : 0.04;
  });
  out.end = out.times.length ? out.times[out.times.length - 1] : t0;
  out.w = Math.max(0, ...out.lines.map((l) => l.w));
  return out;
}

/** Draws the characters visible at t; returns where a caret would sit. */
function drawTyped(T, t, color, alpha) {
  setFont(T.font, T.spacing);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let caret = T.lines.length ? { x: T.lines[0].x0, y: T.lines[0].y } : null;
  for (const L of T.lines) {
    const n = L.s.length;
    let full = 0;
    while (full < n && T.times[L.first + full] <= t - FADE) full++;
    if (full > 0) { g.fillStyle = rgba(color, alpha); g.fillText(L.s.slice(0, full), L.x0, L.y); }
    let j = full;
    for (; j < n && T.times[L.first + j] <= t; j++) {
      g.fillStyle = rgba(color, alpha * (t - T.times[L.first + j]) / FADE);
      g.fillText(L.s[j], L.x0 + L.offs[j], L.y);
    }
    if (j > 0) caret = { x: L.x0 + (j === n ? L.w + T.spacing * 0.5 : L.offs[j]), y: L.y };
  }
  return caret;
}

/** Typed text with a tight dark edge under a soft shadow: legible on white water. */
function inkTyped(T, t, color, alpha, s, soft = 16) {
  shadow(3 * s, 0.7);
  drawTyped(T, t, color, alpha);
  shadow(soft * s, 0.5, 1 * s);
  return drawTyped(T, t, color, alpha);
}

// --- drawing helpers ----------------------------------------------------------

function shadow(blur, a, oy = 0) { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = blur; g.shadowOffsetX = 0; g.shadowOffsetY = oy; }
function noShadow() { g.shadowColor = 'rgba(0,0,0,0)'; g.shadowBlur = 0; g.shadowOffsetY = 0; }

/** Polyline length table, for lines that draw themselves on. */
function poly(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
/** The first `k` (0..1) of a polyline as a path; returns its head point. */
function partialPath(P, k) {
  const d = P.len * clamp01(k);
  g.beginPath(); g.moveTo(P.pts[0][0], P.pts[0][1]);
  let head = P.pts[0];
  for (let i = 1; i < P.pts.length; i++) {
    if (P.cum[i] <= d) { g.lineTo(P.pts[i][0], P.pts[i][1]); head = P.pts[i]; continue; }
    const f = (d - P.cum[i - 1]) / Math.max(1e-6, P.cum[i] - P.cum[i - 1]);
    head = [lerp(P.pts[i - 1][0], P.pts[i][0], f), lerp(P.pts[i - 1][1], P.pts[i][1], f)];
    g.lineTo(head[0], head[1]);
    break;
  }
  return head;
}
/** The agent's line: a soft glow under a crisp core. Call after building the path. */
function glowStroke(color, alpha, s, core = 1.3) {
  noShadow();
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = `rgba(0,0,0,${0.32 * alpha})`; g.lineWidth = Math.max(2.5, (core + 2.4) * s); g.stroke(); // dark edge: reads on bright footage
  g.strokeStyle = rgba(color, 0.16 * alpha); g.lineWidth = 6 * s; g.stroke();
  g.strokeStyle = rgba(mix(color, '#ffffff', 0.25), 0.95 * alpha); g.lineWidth = Math.max(1, core * s); g.stroke();
}
function roundRectPts(x, y, w, h, r) {
  const pts = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  arc(x + r, y + r, Math.PI); arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2);
  pts.push(pts[0]);
  return poly(pts);
}
function diamond(x, y, r) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); }
/** A soft dark pool behind text, for bright footage. */
function scrim(cx, cy, rx, ry, a) {
  if (a <= 0.001) return;
  noShadow();
  g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-rx, -rx, 2 * rx, 2 * rx);
  g.restore();
}
/** Caret: solid while typing, a soft blink (1.05 s period) once idle. */
function caretAlpha(t, typingEnd) {
  if (t <= typingEnd + 0.15) return 1;
  const ph = ((t - typingEnd - 0.15) % 1.05) / 1.05;
  return 1 - smooth(0.42, 0.5, ph) + smooth(0.92, 1, ph);
}
function drawCaret(c, size, color, a, s) {
  if (!c || a <= 0.001) return;
  noShadow();
  g.fillStyle = rgba(color, a);
  g.fillRect(Math.round(c.x + 2 * s), c.y - size * 0.74, Math.max(1.5, 2 * s), size * 0.92);
}
/** A drawn check mark (the bundled faces have no ✓). */
function check(x, y, size, k, color, alpha, s) {
  const P = poly([[x, y - size * 0.45], [x + size * 0.35, y - size * 0.1], [x + size, y - size * 0.85]]);
  partialPath(P, k); glowStroke(color, alpha, s, 1.6);
}

// --- kinds --------------------------------------------------------------------

const KINDS = {};

KINDS.prompt = {
  setup(p, W, H, s, rand) {
    const size = 52 * s, lineH = size * 1.3, font = `400 ${size}px ${SERIF}`;
    const center = p.anchor === 'center', maxW = (center ? 1400 : 1200) * s;
    const lines = wrap(p.text, font, 0, maxW);
    const bh = lines.length * lineH;
    let x, top;
    if (center) { x = W / 2; top = H * 0.5 - bh / 2; }
    else if (p.anchor === 'top-left') { x = 150 * W / 1920; top = H * 0.2 + 46 * s; }
    else { x = 150 * W / 1920; top = H * 0.775 - bh; }
    const T = typed({ lines, font, lineH, align: center ? 'center' : 'left', x, y: top + size * 0.9, t0: 0.55, cps: p.cps, rand, human: true });
    const labelFont = `500 ${19 * s}px ${SANS}`, labelY = top - 32 * s;
    setFont(labelFont, 5 * s);
    const labelW = g.measureText(String(p.label).toUpperCase()).width;
    return { T, size, lineH, x, top, bh, center, labelFont, labelY, labelW };
  },
  frame(S, t) {
    const { p, s, W } = S, k = S.k, warm = p.warm;
    const a0 = smooth(0.05, 0.45, t);
    const cx = k.center ? k.x : k.x + k.T.w / 2;
    scrim(cx, k.top + k.bh / 2, Math.max(k.T.w * 0.7, 380 * s), Math.max(k.bh * 1.3, 150 * s), 0.55 * p.scrim * a0);
    // Label: a short warm hairline draws, then the label fades in beside it.
    const rule = 44 * s * easeOut((t - 0.05) / 0.4), label = String(p.label).toUpperCase();
    const lx = k.center ? k.x - (44 * s + 16 * s + k.labelW) / 2 : k.x;
    shadow(8 * s, 0.6 * a0);
    g.fillStyle = rgba(warm, 0.8 * a0); g.fillRect(lx, k.labelY - 6 * s, rule, Math.max(1, 1.3 * s));
    if (label) { setFont(k.labelFont, 5 * s); g.textAlign = 'left'; g.fillStyle = rgba(warm, 0.85 * smooth(0.2, 0.55, t)); g.fillText(label, lx + 44 * s + 16 * s, k.labelY); }
    const c = inkTyped(k.T, t, warm, 1, s, 24);
    drawCaret(c, k.size, warm, smooth(0.3, 0.4, t) * caretAlpha(t, k.T.end), s);
  },
};

KINDS.callout = {
  setup(p, W, H, s, rand) {
    const at = point(p.at, [0.6, 0.4]), to = point(p.track_to, at);
    const P0 = [at[0] * W, at[1] * H];
    let side = p.side;
    if (side === 'auto') side = (at[1] > 0.38 ? 'up' : 'down') + '-' + (at[0] < 0.6 ? 'right' : 'left');
    const dx = side.endsWith('right') ? 1 : -1, dy = side.startsWith('up') ? -1 : 1;
    const elbow = [P0[0] + dx * 120 * s, P0[1] + dy * 120 * s];
    const labelFont = `400 ${27 * s}px ${MONO}`, subFont = `400 ${21 * s}px ${MONO}`;
    const label = String(p.text).toUpperCase().replace(/\s*\n\s*/g, ' ');
    setFont(labelFont, 3 * s); const lw = g.measureText(label).width;
    setFont(subFont, 0.8 * s); const sw = p.sub ? g.measureText(p.sub).width : 0;
    const run = Math.max(lw, sw) + 44 * s, pad = 20 * s;
    const end = [elbow[0] + dx * run, elbow[1]];
    const tx = dx > 0 ? elbow[0] + pad : elbow[0] - pad, align = dx > 0 ? 'left' : 'right';
    const L = typed({ lines: [label], font: labelFont, spacing: 3 * s, lineH: 0, align, x: tx, y: elbow[1] - 16 * s, t0: 0.8, cps: 42, rand });
    const Sb = p.sub ? typed({ lines: [p.sub], font: subFont, spacing: 0.8 * s, lineH: 0, align, x: tx, y: elbow[1] + 36 * s, t0: L.end + 0.12, cps: 52, rand }) : null;
    return { at, to, P0, elbow, end, dx, dy, L, Sb, run };
  },
  frame(S, t) {
    const { p, s, W, H, D } = S, k = S.k, col = p.color;
    const f = clamp01(t / D), P = [lerp(k.at[0], k.to[0], f) * W, lerp(k.at[1], k.to[1], f) * H];
    // Scrim behind the label block.
    const bx = k.elbow[0] + k.dx * k.run / 2, by = k.elbow[1] + 6 * s;
    scrim(bx, by, k.run * 0.75, 90 * s, 0.6 * p.scrim * smooth(0.5, 1, t));
    // Node: ring settles in, four ticks reach out, an inner dot; a slow noticing pulse.
    const nIn = easeOut(t / 0.4), r = 12 * s * lerp(1.9, 1, nIn);
    noShadow();
    g.beginPath(); g.arc(P[0], P[1], r, 0, Math.PI * 2); glowStroke(col, nIn, s, 1.6);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, r0 = 19 * s, r1 = lerp(r0, 32 * s, easeOut((t - 0.12) / 0.35));
      g.moveTo(P[0] + Math.cos(a) * r0, P[1] + Math.sin(a) * r0); g.lineTo(P[0] + Math.cos(a) * r1, P[1] + Math.sin(a) * r1);
    }
    glowStroke(col, nIn, s, 1.5);
    g.fillStyle = rgba(mix(col, '#ffffff', 0.4), nIn); g.beginPath(); g.arc(P[0], P[1], 3 * s, 0, Math.PI * 2); g.fill();
    if (t > 0.4) {
      const ph = ((t - 0.4) % 1.8) / 1.8;
      g.beginPath(); g.arc(P[0], P[1], lerp(13, 48, easeOut(ph)) * s, 0, Math.PI * 2);
      g.strokeStyle = rgba(col, 0.45 * (1 - ph)); g.lineWidth = Math.max(1, s); g.stroke();
    }
    // Leader: point -> elbow -> along under the label; a bright head while drawing.
    const start = [P[0] + (k.elbow[0] - P[0]) * (21 * s / Math.hypot(k.elbow[0] - P[0], k.elbow[1] - P[1])), P[1] + (k.elbow[1] - P[1]) * (21 * s / Math.hypot(k.elbow[0] - P[0], k.elbow[1] - P[1]))];
    const leader = poly([start, k.elbow, k.end]), lk = easeOut((t - 0.22) / 0.6);
    if (lk > 0) {
      const head = partialPath(leader, lk); glowStroke(col, 1, s, 1.6);
      if (lk < 1) { g.fillStyle = rgba(mix(col, '#ffffff', 0.6), 0.9); g.beginPath(); g.arc(head[0], head[1], 2.4 * s, 0, Math.PI * 2); g.fill(); }
      const da = smooth(0.35, 0.5, lk);
      diamond(k.elbow[0], k.elbow[1], 5 * s * da); g.fillStyle = rgba(col, da); g.fill();
      // Measured ticks on the run: one every 24 px, the agent's ruler.
      const tk = smooth(0.55, 1, lk);
      g.beginPath();
      for (let x = 30 * s; x < k.run - 10 * s; x += 30 * s) { const xx = k.elbow[0] + k.dx * x; g.moveTo(xx, k.elbow[1]); g.lineTo(xx, k.elbow[1] + 5 * s); }
      g.strokeStyle = rgba(col, 0.45 * tk); g.lineWidth = Math.max(1, s); g.stroke();
    }
    inkTyped(k.L, t, mix(col, TEXT, 0.3), 1, s);
    if (k.Sb) inkTyped(k.Sb, t, mix(col, TEXT, 0.5), 0.85, s);
  },
};

KINDS.tack = {
  setup(p, W, H, s, rand) {
    const at = point(p.at, [0.58, 0.26]), x = at[0] * W, y = at[1] * H;
    const padX = 26 * s, padY = 20 * s, maxW = 720 * s, gap = 22 * s, indent = 64 * s;
    // Agent question: mono label + mono text.
    const aLabelSize = 17 * s, aSize = 28 * s, aLine = aSize * 1.45;
    const aLabelFont = `400 ${aLabelSize}px ${MONO}`, aFont = `400 ${aSize}px ${MONO}`;
    const aLines = wrap(p.text, aFont, 0, maxW);
    const aLabelY = y + padY + aLabelSize * 0.8, aFirst = aLabelY + 14 * s + aSize * 0.85;
    const aT = typed({ lines: aLines, font: aFont, lineH: aLine, x: x + padX, y: aFirst, t0: 0.42, cps: 40, rand });
    setFont(aLabelFont, 3.5 * s); const alw = g.measureText(String(p.agent_label).toUpperCase()).width;
    const aw = Math.max(aT.w, alw) + 2 * padX, ah = aFirst - y + (aLines.length - 1) * aLine + aSize * 0.3 + padY;
    const box1 = { x, y, w: aw, h: ah, P: roundRectPts(x, y, aw, ah, 6 * s), labelFont: aLabelFont, labelY: aLabelY, spacing: 3.5 * s };
    let box2 = null, rT = null, res = null, rSize = 36 * s;
    if (p.reply) {
      // Person reply: Inter label + warm upright serif, typed by hand.
      const rLabelSize = 15 * s, rLine = rSize * 1.25;
      const rFont = `400 ${rSize}px ${SERIF}`, rLabelFont = `500 ${rLabelSize}px ${SANS}`;
      const rLines = wrap(p.reply, rFont, 0, maxW);
      const bx = x + indent, by = y + ah + gap;
      const rLabelY = by + padY + rLabelSize * 0.8, rFirst = rLabelY + 12 * s + rSize * 0.8;
      rT = typed({ lines: rLines, font: rFont, lineH: rLine, x: bx + padX, y: rFirst, t0: p.reply_at + 0.4, cps: p.cps, rand, human: true });
      setFont(rLabelFont, 4 * s); const rlw = g.measureText(String(p.label).toUpperCase()).width;
      const bw = Math.max(rT.w, rlw) + 2 * padX, bh = rFirst - by + (rLines.length - 1) * rLine + rSize * 0.28 + padY;
      box2 = { x: bx, y: by, w: bw, h: bh, P: roundRectPts(bx, by, bw, bh, 6 * s), labelFont: rLabelFont, labelY: rLabelY, spacing: 4 * s };
      if (p.resolve) {
        // Agent resolve line: a drawn check (the faces have no ✓) and mono caps.
        const raw = String(p.resolve).trim(), text = raw.replace(/^[\u2713\u2714]\s*/, '').toUpperCase(), hasCheck = text.length !== raw.length;
        const rx = bx + 4 * s, ry = by + bh + 40 * s, rf = `400 ${19 * s}px ${MONO}`;
        const T = typed({ lines: [text], font: rf, spacing: 3.4 * s, lineH: 0, x: rx + (hasCheck ? 32 * s : 0), y: ry, t0: p.resolve_at + (hasCheck ? 0.28 : 0), cps: 44, rand });
        res = { T, x: rx, y: ry, hasCheck };
      }
    }
    return { box1, box2, aT, rT, res, padX, rSize };
  },
  bubble(S, t, box, t0, color, label, lineAlpha) {
    const { p, s } = S, k = easeOut((t - t0) / 0.45);
    if (k <= 0) return;
    noShadow();
    g.fillStyle = `rgba(6,8,12,${(0.25 + 0.9 * p.scrim) * smooth(t0, t0 + 0.4, t)})`;
    g.beginPath(); g.roundRect(box.x, box.y, box.w, box.h, 6 * s); g.fill();
    partialPath(box.P, k);
    g.strokeStyle = rgba(color, lineAlpha); g.lineWidth = Math.max(1, 1.2 * s); g.lineJoin = 'round'; g.stroke();
    setFont(box.labelFont, box.spacing); g.textAlign = 'left';
    shadow(6 * s, 0.5);
    g.fillStyle = rgba(color, 0.9 * smooth(t0 + 0.2, t0 + 0.45, t));
    g.fillText(label, box.x + S.k.padX, box.labelY);
  },
  frame(S, t) {
    const { p, s } = S, k = S.k, col = p.color, warm = p.warm;
    KINDS.tack.bubble(S, t, k.box1, 0, col, String(p.agent_label).toUpperCase(), 0.7);
    inkTyped(k.aT, t, mix(col, TEXT, 0.45), 1, s, 10);
    if (k.box2) {
      // A hairline thread from the question down into the reply.
      const tr = easeOut((t - p.reply_at) / 0.35);
      if (tr > 0) {
        const x0 = k.box1.x + 32 * s, y0 = k.box1.y + k.box1.h, y1 = k.box2.y + k.box2.h / 2;
        partialPath(poly([[x0, y0], [x0, y1], [k.box2.x, y1]]), tr);
        noShadow(); g.strokeStyle = rgba(mix(col, warm, 0.5), 0.55); g.lineWidth = Math.max(1, 1.1 * s); g.stroke();
      }
      KINDS.tack.bubble(S, t, k.box2, p.reply_at + 0.1, warm, String(p.label).toUpperCase(), 0.55);
      const c = inkTyped(k.rT, t, warm, 1, s, 14);
      if (t >= p.reply_at + 0.3) drawCaret(c, k.rSize, warm, (1 - smooth(k.rT.end + 0.5, k.rT.end + 0.7, t)) * caretAlpha(t, k.rT.end), s);
    }
    if (k.res && t >= p.resolve_at) {
      const R = k.res, x1 = R.T.lines[0].x0 + R.T.w + 14 * s;
      noShadow(); g.fillStyle = `rgba(6,8,12,${(0.25 + 0.9 * p.scrim) * smooth(p.resolve_at, p.resolve_at + 0.3, t)})`;
      g.beginPath(); g.roundRect(R.x - 12 * s, R.y - 28 * s, x1 - R.x + 12 * s, 40 * s, 6 * s); g.fill();
      if (k.res.hasCheck) { shadow(4 * s, 0.6); check(k.res.x, k.res.y, 20 * s, easeOut((t - p.resolve_at) / 0.3), col, 1, s); }
      inkTyped(k.res.T, t, mix(col, TEXT, 0.5), 1, s, 12);
    }
  },
};

KINDS.strip = {
  setup(p, W, H, s, rand, D) {
    const cuts = String(p.cuts).split(/[,;\s]+/).map(Number).filter((v) => Number.isFinite(v) && v >= 0 && v < D).sort((a, b) => a - b);
    const names = String(p.names).split(';').map((n) => n.trim());
    const x0 = 196 * W / 1920, x1 = W - 150 * W / 1920, cy = H * 0.82;
    const X = (tt) => x0 + (x1 - x0) * clamp01(tt / D);
    const pal = ['#6696E6', '#5B7196', '#7FA2DE', '#4E6A9C', '#8FA9D4', '#6A7FA6', '#5583D1', '#7C8FB0'];
    const off = Math.floor(rand() * pal.length);
    const clips = cuts.map((c, i) => ({ t: c, a: X(c), b: X(i + 1 < cuts.length ? cuts[i + 1] : D), name: names[i] || '', tint: pal[(off + i * 3) % pal.length] }));
    // V2: overlays on some clips (the Motifs over the footage), placed partway in.
    const over = [];
    clips.forEach((c, i) => {
      const len = (i + 1 < cuts.length ? cuts[i + 1] : D) - c.t;
      if (rand() < 0.5 && len > 0.4) { const a = c.t + len * (0.15 + 0.2 * rand()), b = c.t + len * (0.7 + 0.25 * rand()); over.push({ t: a, a: X(a), b: X(b) }); }
    });
    // A1: one waveform bar per 3 px; a note attack every sixteenth (0.15 s, BWV 847's pulse).
    const step = 3 * s, n = Math.floor((x1 - x0) / step), wave = [];
    for (let i = 0; i < n; i++) {
      const tt = (i * step / (x1 - x0)) * D, ph = (tt % 0.15) / 0.15, bar = (tt % 2.4) < 0.15 ? 1 : 0;
      wave.push(Math.min(1, 0.16 + (0.45 + 0.25 * bar) * Math.exp(-ph * 3.2) * (0.7 + 0.3 * rand()) + 0.12 * rand()));
    }
    return { cuts, clips, over, x0, x1, cy, X, wave, step };
  },
  frame(S, t) {
    const { p, s, D, ctx, H } = S, k = S.k, col = p.color;
    const lanes = easeOut(t / 0.5);
    // Rows end at y 0.86 and grow upward with scale (y 0.78–0.86 at scale 1).
    const base = H * 0.86 - 86 * s, rY = base + 20 * s, v2 = [base + 24 * s, 12 * s], v1 = [base + 40 * s, 26 * s], a1 = [base + 70 * s, 14 * s];
    const xL = lerp(k.x0, k.x1, lanes);
    scrim((k.x0 + k.x1) / 2, base + 44 * s, (k.x1 - k.x0) * 0.62, 110 * s, 0.7 * p.scrim * lanes);
    noShadow();
    // Header: track names, title + clip count, timecode.
    setFont(`400 ${13 * s}px ${MONO}`, 2 * s); g.textAlign = 'right'; g.fillStyle = rgba(TEXT, 0.55 * lanes);
    g.fillText('V2', k.x0 - 16 * s, v2[0] + v2[1] - 1 * s); g.fillText('V1', k.x0 - 16 * s, v1[0] + v1[1] * 0.68); g.fillText('A1', k.x0 - 16 * s, a1[0] + a1[1] - 2 * s);
    const placed = k.clips.filter((c) => t >= c.t).length;
    shadow(4 * s, 0.6);
    setFont(`400 ${15 * s}px ${MONO}`, 3 * s); g.textAlign = 'left'; g.fillStyle = rgba(mix(col, TEXT, 0.3), 0.95 * lanes);
    const head = (p.sub || String(p.agent_label) + ' \u00b7 assembling').toUpperCase();
    g.fillText(`${head}  \u00b7  ${String(placed).padStart(2, '0')} CLIPS`, k.x0, rY - 9 * s);
    const fps = Math.round(ctx.fps || 30), tf = Math.floor(t * fps + 1e-6);
    const tc = [Math.floor(tf / fps / 60), Math.floor(tf / fps) % 60, tf % fps].map((v) => String(v).padStart(2, '0')).join(':');
    g.textAlign = 'right'; g.fillStyle = rgba(TEXT, 0.85 * lanes); g.fillText(tc, k.x1, rY - 9 * s);
    noShadow();
    // Ruler (a tick every quarter second) and lane baselines draw in from the left.
    g.fillStyle = rgba(TEXT, 0.35); g.fillRect(k.x0, rY, xL - k.x0, Math.max(1, s));
    g.beginPath();
    for (let q = 0; q <= D * 4 + 1e-6; q++) { const x = k.X(q / 4); if (x > xL) break; const h = q % 4 === 0 ? 5 * s : 2.5 * s; g.moveTo(x, rY); g.lineTo(x, rY - h); }
    g.strokeStyle = rgba(TEXT, 0.35); g.lineWidth = Math.max(1, s); g.stroke();
    g.fillStyle = rgba(TEXT, 0.1);
    for (const [y, h] of [v2, v1, a1]) g.fillRect(k.x0, y + h, xL - k.x0, Math.max(1, s));
    // A1: the score is laid first, whole; brighter behind the playhead.
    const ax = lerp(k.x0, k.x1, easeOut((t - 0.15) / 0.55)), px = k.X(t);
    for (let i = 0; i < k.wave.length; i++) {
      const x = k.x0 + i * k.step; if (x > ax) break;
      const h = a1[1] * k.wave[i], played = x <= px;
      g.fillStyle = rgba(played ? mix('#5B7196', TEXT, 0.35) : '#5B7196', played ? 0.85 : 0.5);
      g.fillRect(x, a1[0] + (a1[1] - h) / 2, Math.max(1, 1.5 * s), h);
    }
    // V1 clips land as the playhead reaches each cut; V2 overlays likewise.
    const block = (c, y, h, tint, name) => {
      const kk = easeOut((t - c.t) / 0.22); if (kk <= 0) return;
      const w = Math.max(0, (c.b - c.a - 3 * s) * kk), drop = (1 - kk) * -6 * s;
      g.fillStyle = rgba(tint, 0.42 * kk); g.fillRect(c.a, y + drop, w, h);
      g.fillStyle = rgba(mix(tint, '#ffffff', 0.3), 0.95 * kk); g.fillRect(c.a, y + drop, w, Math.max(1, 1.6 * s));
      g.strokeStyle = rgba(tint, 0.65 * kk); g.lineWidth = Math.max(1, 0.8 * s); g.strokeRect(c.a + 0.5, y + drop + 0.5, w - 1, h - 1);
      if (name && w > 24 * s) {
        g.save(); g.beginPath(); g.rect(c.a, y, w - 4 * s, h); g.clip();
        setFont(`400 ${16 * s}px ${MONO}`, 1 * s); g.textAlign = 'left'; g.fillStyle = rgba(TEXT, 0.95 * smooth(c.t + 0.1, c.t + 0.3, t));
        g.fillText(name, c.a + 8 * s, y + h * 0.5 + 5.5 * s); g.restore();
      }
    };
    for (const o of k.over) block(o, v2[0], v2[1], '#9B8FE8', '');
    for (const c of k.clips) block(c, v1[0], v1[1], c.tint, c.name);
    // Cut ticks: a flash on the cut, then a small diamond stays on the ruler.
    for (const c of k.clips) {
      if (t < c.t) continue;
      const fl = Math.exp(-(t - c.t) / 0.2);
      if (fl > 0.02) {
        g.beginPath(); g.moveTo(c.a, rY - 8 * s); g.lineTo(c.a, v1[0] + v1[1] + 5 * s);
        glowStroke(col, fl, s, 2.2);
      }
      diamond(c.a, rY, 4 * s); g.fillStyle = rgba(mix(col, '#ffffff', 0.5 * fl), 0.65 + 0.35 * fl); g.fill();
    }
    // Playhead.
    if (t > 0.05) {
      const pa = smooth(0.05, 0.3, t);
      g.fillStyle = rgba(TEXT, 0.95 * pa); g.fillRect(px - 0.7 * s, rY - 2 * s, Math.max(1, 1.4 * s), a1[0] + a1[1] - rY + 4 * s);
      g.beginPath(); g.moveTo(px - 5 * s, rY - 6 * s); g.lineTo(px + 5 * s, rY - 6 * s); g.lineTo(px, rY + 1 * s); g.closePath(); g.fill();
    }
  },
};

KINDS.title = {
  setup(p, W, H, s, rand) {
    const lower = p.anchor === 'lower-third' || p.anchor === 'bottom-left';
    const size = (lower ? 76 : 108) * s, lineH = size * 1.16, font = `400 ${size}px ${SERIF}`;
    const lines = wrap(p.text, font, size * 0.005, (lower ? 1300 : 1600) * s);
    setFont(font, size * 0.005);
    const sp = g.measureText(' ').width, bh = lines.length * lineH;
    const top = lower ? H * 0.745 - bh : H * 0.47 - bh / 2 - (p.sub ? 20 * s : 0);
    const left = 150 * W / 1920;
    const words = [];
    lines.forEach((line, li) => {
      const lw = g.measureText(line).width;
      let x = lower ? left : W / 2 - lw / 2;
      for (const w of line.split(' ')) { words.push({ w, x, y: top + size * 0.82 + li * lineH }); x += g.measureText(w).width + sp; }
    });
    words.forEach((w, i) => { w.t = 0.1 + i * 0.12 + 0.03 * rand(); });
    const lastIn = words.length ? words[words.length - 1].t : 0;
    const ruleY = top + bh + 26 * s, subFont = `400 ${24 * s}px ${MONO}`;
    const sub = p.sub ? typed({ lines: [String(p.sub).toUpperCase()], font: subFont, spacing: 4.3 * s, lineH: 0, align: lower ? 'left' : 'center', x: lower ? left : W / 2, y: ruleY + 50 * s, t0: lastIn + 0.55, cps: 46, rand }) : null;
    const bw = Math.max(...lines.map((l) => g.measureText(l).width));
    return { words, size, font, lower, left, top, bh, ruleY, sub, lastIn, bw };
  },
  frame(S, t) {
    const { p, s, W } = S, k = S.k, warm = p.warm, col = p.color;
    const cx = k.lower ? k.left + k.bw / 2 : W / 2;
    scrim(cx, k.top + k.bh / 2 + 20 * s, Math.max(k.bw * 0.7, 300 * s), k.bh * 1.25 + 90 * s, 0.75 * p.scrim * smooth(0, 0.6, t));
    setFont(k.font, k.size * 0.005); g.textAlign = 'left';
    for (const w of k.words) {
      const e = easeOut((t - w.t) / 0.9); if (e <= 0) continue;
      const blur = (1 - e) * 10 * s;
      g.filter = blur > 0.3 ? `blur(${blur.toFixed(2)}px)` : 'none';
      shadow(30 * s, 0.45 * e, 2 * s);
      g.fillStyle = rgba(warm, e); g.fillText(w.w, w.x, w.y + (1 - e) * k.size * 0.26);
    }
    g.filter = 'none';
    // A blue hairline grows under the statement, then the sub line types on it.
    const rk = easeOut((t - k.lastIn - 0.3) / 0.6);
    if (rk > 0) {
      const rw = 88 * s * rk, rx = k.lower ? k.left : W / 2 - rw / 2;
      g.beginPath(); g.moveTo(rx, k.ruleY); g.lineTo(rx + rw, k.ruleY); glowStroke(col, 1, s, 1.2);
    }
    if (k.sub) {
      const L = k.sub.lines[0], sa = smooth(k.sub.times[0] - 0.3, k.sub.times[0] + 0.2, t);
      scrim(L.x0 + L.w / 2, L.y - 7 * s, L.w * 0.62 + 40 * s, 34 * s, 0.9 * p.scrim * sa);
      inkTyped(k.sub, t, mix(col, TEXT, 0.62), 1, s);
    }
  },
};

motif.define({
  async setup(p, ctx) {
    canvas.width = ctx.width; canvas.height = ctx.height;
    await Promise.all(['400 20px "Source Serif 4"',
      '300 20px "IBM Plex Mono"', '400 20px "IBM Plex Mono"', '500 20px Inter'].map((f) => document.fonts.load(f)));
    const W = ctx.width, H = ctx.height, s = (W / 1920) * p.scale, D = ctx.duration;
    const kind = KINDS[p.kind] || KINDS.prompt;
    const rand = ctx.random('weft-hud:' + p.kind + ':' + p.seed);
    S = { p, W, H, s, D, kind, ctx, k: null };
    S.k = kind.setup(p, W, H, s, rand, D);
  },
  frame(t, ctx) {
    const { W, H, D, p } = S;
    S.ctx = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.filter = 'none'; noShadow();
    g.clearRect(0, 0, W, H);
    const out = p.fade_s > 0 ? 1 - smooth(D - p.fade_s, D, t) : 1;
    if (out <= 0) return;
    g.globalAlpha = out;
    S.kind.frame(S, t);
    g.globalAlpha = 1; g.filter = 'none'; noShadow();
  },
});
