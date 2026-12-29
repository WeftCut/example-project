// Weft Credits: film-style end credits on an opaque background, set from a
// small plain-text markup in the `text` prop (see CREDITS.md):
//
//   # Heading          small mono caps in `heading_color`, centred
//   Role = Name        two columns: role right-aligned to a centre gutter
//                      (mono caps, `role_color`), name left-aligned (serif)
//   = Name             another name under the same role
//   = ~ note           a small note in the name column (licence, source)
//   plain line         centred serif line
//   ~ fine print       smaller centred line in `role_color`
//   (blank line)       space
//   ---                page break (pages); half a screen of space (scroll)
//
// Lines split on newlines, a literal "\n", or "|". "\=" and "\|" print the
// character. Rows above the first heading are lead credits, set as centred
// pairs (role above a larger name).
//
// Modes: `scroll` rolls bottom to top at a whole number of pixels per frame
// (no shimmer), holding on the title and on the last block; `pages` fades
// cards in and out; `auto` takes pages when the body fits on one or two cards
// at a comfortable reading time and scroll otherwise.
//
// setup() lays out every line and pre-renders the text once (scroll: tiles of
// the whole roll; pages: one canvas per card). frame(t) only picks a position
// or a card and blits, so every frame is a pure function of t.
'use strict';
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const SERIF = '"Source Serif 4", serif', MONO = '"IBM Plex Mono", monospace';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { if (b <= a) return x >= b ? 1 : 0; const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };

// Type sizes in px at 1080p and scale 1. Names 38 px = 0.035 H, roles 20 px =
// 0.0185 H: the smallest that stays legible in a 720p web player.
const SIZE = { name: 38, lead: 46, role: 20, heading: 20, fine: 24, title: 76 };
const TRACK = { role: 0.12, heading: 0.34, title: 0.42 }; // letter-spacing, em
const PITCH = 1.5; // row pitch, × name size
// auto: a card needs READ_BASE s plus READ_PER_LINE s per text line.
const READ_BASE = 2.5, READ_PER_LINE = 0.25;
const TILE = 1024; // scroll tile height, device px

let S = null;

// --- markup -------------------------------------------------------------------

function parse(text) {
  const src = String(text ?? '').replace(/\r\n?/g, '\n').replace(/\\n/g, '\n')
    .replace(/\\=/g, '\u0001').replace(/\\\|/g, '\u0002');
  const back = (s) => s.replace(/\u0001/g, '=').replace(/\u0002/g, '|');
  const items = [];
  for (const raw of src.split(/\n|\|/)) {
    const s = raw.trim();
    if (!s) items.push({ k: 'space' });
    else if (/^-{3,}$/.test(s)) items.push({ k: 'break' });
    else if (/^#{1,3}\s+/.test(s)) items.push({ k: 'heading', text: back(s.replace(/^#{1,3}\s+/, '')) });
    else if (/^~/.test(s)) items.push({ k: 'fine', text: back(s.replace(/^~\s*/, '')) });
    else {
      const m = s.startsWith('=') ? ['', '', s.slice(1)] : s.match(/^(.+?)\s+=\s*(.*)$/);
      if (!m) { items.push({ k: 'line', text: back(s) }); continue; }
      let name = m[2].trim();
      const note = /^~/.test(name);
      if (note) name = name.replace(/^~\s*/, '');
      items.push({ k: 'row', role: back(m[1].trim()), name: back(name), note });
    }
  }
  while (items.length && items[0].k === 'space') items.shift();
  while (items.length && items[items.length - 1].k === 'space') items.pop();
  // Lead credits: rows above the first heading; with no heading at all, only a
  // short list (≤ 4 rows) is set that way, a long one stays two-column.
  const firstHeading = items.findIndex((it) => it.k === 'heading');
  const rows = items.filter((it) => it.k === 'row').length;
  if (firstHeading >= 0 || rows <= 4) {
    for (let i = 0; i < (firstHeading >= 0 ? firstHeading : items.length); i++) if (items[i].k === 'row') items[i].lead = true;
  }
  return items;
}

// --- layout -------------------------------------------------------------------

function setFont(c, font, track) { c.font = font; c.letterSpacing = track + 'px'; }
/** Ink width: measureText counts the letter-spacing after the last glyph too. */
function measure(text, font, track) { setFont(g, font, track); return text ? g.measureText(text).width - track : 0; }

function wrap(text, font, track, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean), out = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (line && measure(next, font, track) > maxW) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** A text op: `x` is the left, centre or right edge per `align`, `base` the baseline. */
function op(text, font, track, color, x, base, align, size) {
  const w = measure(text, font, track);
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  return { text, font, track, color, x: Math.round(left), base, size };
}

/**
 * Lays each item out as an entry: its height, the gap above it (dropped at the
 * top of a card) and its text ops relative to its top. `chunk: false` keeps an
 * entry on the same card as the one before it; headings keep with the next.
 */
function layout(items, P, W) {
  const s = (W / 1920) * P.scale, margin = 150 * (W / 1920);
  const sz = (k) => SIZE[k] * s;
  const F = {
    name: `400 ${sz('name')}px ${SERIF}`, lead: `400 ${sz('lead')}px ${SERIF}`, fine: `400 ${sz('fine')}px ${SERIF}`,
    role: `400 ${sz('role')}px ${MONO}`, heading: `400 ${sz('heading')}px ${MONO}`,
  };
  const trRole = TRACK.role * sz('role'), trHead = TRACK.heading * sz('heading');
  const rowH = sz('name') * PITCH, fineH = sz('fine') * 1.55;
  const cx = W / 2, gut = 26 * s, colW = W / 2 - gut - margin, fullW = W - 2 * margin;
  const baseIn = (h, size) => h / 2 + size * 0.34; // optical middle of a line box
  const out = [];
  let prev = null;
  for (const it of items) {
    const e = { kind: it.k, h: 0, gap: 0, ops: [], chunk: true, keepNext: false, lead: !!it.lead };
    if (it.k === 'space') e.h = 0.7 * rowH;
    else if (it.k === 'break') e.h = 0;
    else if (it.k === 'heading') {
      e.keepNext = true; e.gap = 0.8 * rowH;
      const lines = wrap(it.text.toUpperCase(), F.heading, trHead, fullW), lh = sz('heading') * 2.4;
      lines.forEach((l, i) => e.ops.push(op(l, F.heading, trHead, P.heading_color, cx, i * lh + baseIn(lh, sz('heading')), 'center', sz('heading'))));
      e.h = lines.length * lh;
    } else if (it.k === 'line') {
      const lines = wrap(it.text, F.name, 0, Math.min(fullW, 1500 * s));
      lines.forEach((l, i) => e.ops.push(op(l, F.name, 0, P.color, cx, i * rowH + baseIn(rowH, sz('name')), 'center', sz('name'))));
      e.h = lines.length * rowH;
    } else if (it.k === 'fine') {
      const lines = wrap(it.text, F.fine, 0, Math.min(fullW, 1250 * s));
      lines.forEach((l, i) => e.ops.push(op(l, F.fine, 0, P.role_color, cx, i * fineH + baseIn(fineH, sz('fine')), 'center', sz('fine'))));
      e.h = lines.length * fineH;
    } else if (it.lead) {
      if (it.note) {
        e.chunk = false;
        const lines = wrap(it.name, F.fine, 0, fullW);
        lines.forEach((l, i) => e.ops.push(op(l, F.fine, 0, P.role_color, cx, i * fineH + baseIn(fineH, sz('fine')), 'center', sz('fine'))));
        e.h = lines.length * fineH;
      } else {
        let y = 0;
        if (it.role) {
          if (prev && prev.lead) e.gap = 0.55 * rowH;
          for (const l of wrap(it.role.toUpperCase(), F.role, trRole, fullW)) { e.ops.push(op(l, F.role, trRole, P.role_color, cx, y + sz('role') * 1.15, 'center', sz('role'))); y += sz('role') * 1.7; }
          y += sz('lead') * 0.12;
        } else e.chunk = false;
        const lh = sz('lead') * 1.3;
        for (const l of wrap(it.name, F.lead, 0, fullW)) { e.ops.push(op(l, F.lead, 0, P.color, cx, y + baseIn(lh, sz('lead')), 'center', sz('lead'))); y += lh; }
        e.h = y;
      }
    } else if (it.note) { // a small note in the name column
      e.chunk = false;
      const lines = wrap(it.name, F.fine, 0, colW), lh = sz('fine') * 1.5;
      lines.forEach((l, i) => e.ops.push(op(l, F.fine, 0, P.role_color, cx + gut, sz('fine') * 1.05 + i * lh, 'left', sz('fine'))));
      e.h = lines.length * lh + sz('fine') * 0.3;
      e.cont = true;
    } else { // two-column row
      const roles = it.role ? wrap(it.role.toUpperCase(), F.role, trRole, colW) : [];
      const names = it.name ? wrap(it.name, F.name, 0, colW) : [];
      const roleLH = 0.62 * rowH, b0 = baseIn(rowH, sz('name'));
      roles.forEach((l, i) => e.ops.push(op(l, F.role, trRole, P.role_color, cx - gut, b0 + i * roleLH, 'right', sz('role'))));
      names.forEach((l, i) => e.ops.push(op(l, F.name, 0, P.color, cx + gut, b0 + i * rowH, 'left', sz('name'))));
      e.h = Math.max(rowH, names.length * rowH, roles.length ? rowH + (roles.length - 1) * roleLH : 0);
      if (!it.role) { e.chunk = false; e.cont = true; }
      // A new entry after a multi-line one (name + continuation/note) gets air.
      else if (prev && prev.kind === 'row' && prev.cont) e.gap = 0.3 * rowH;
    }
    // A change of voice (centred lines vs credit rows) gets air too.
    if (prev && !e.gap && e.chunk && prev.kind !== 'space' && e.kind !== 'space' && e.kind !== 'break' && e.kind !== 'heading' &&
        voice(prev) !== voice(e)) e.gap = 0.5 * rowH;
    out.push(e);
    prev = e;
  }
  return { entries: out, rowH, s };
}

/** Which kind of block an entry belongs to, for spacing between kinds. */
function voice(e) { return e.lead ? 'lead' : e.kind === 'row' ? 'row' : e.kind === 'fine' ? 'fine' : e.kind === 'line' ? 'line' : e.kind; }

function titleOps(P, W, s) {
  const title = String(P.title || '').trim();
  if (!title) return null;
  const size = SIZE.title * s, font = `400 ${size}px ${SERIF}`, tr = TRACK.title * size, lh = size * 1.35;
  const lines = wrap(title, font, tr, W - 300 * (W / 1920));
  return { h: lines.length * lh, ops: lines.map((l, i) => op(l, font, tr, P.color, W / 2, i * lh + lh / 2 + size * 0.34, 'center', size)) };
}

/** Stacks entries from y; the first entry's gap is dropped. Returns placed copies and the end y. */
function stack(entries, y) {
  const placed = [];
  entries.forEach((e, i) => { if (i > 0) y += e.gap; placed.push({ e, top: y }); y += e.h; });
  return { placed, end: y };
}
const trimSpaces = (list) => { let a = 0, b = list.length; while (a < b && list[a].kind === 'space') a++; while (b > a && list[b - 1].kind === 'space') b--; return list.slice(a, b); };
const heightOf = (list) => { const l = trimSpaces(list); return l.length ? stack(l, 0).end : 0; };
const linesOf = (list) => list.reduce((n, e) => n + e.ops.length, 0);

/**
 * Cards for `pages`: split at `---`, then greedily by height. A section (a
 * heading and what follows it, up to the next heading) moves to a new card
 * whole when it does not fit; lead credits get a card of their own.
 */
function paginate(entries, usable) {
  const segments = [[]];
  for (const e of entries) { if (e.kind === 'break') segments.push([]); else segments[segments.length - 1].push(e); }
  const cards = [];
  for (const seg of segments) {
    // chunks: entries that must stay on one card together
    const chunks = [];
    for (const e of seg) {
      const last = chunks[chunks.length - 1];
      if (last && (!e.chunk || last.keepNext) && e.kind !== 'space') { last.list.push(e); last.keepNext = e.keepNext; }
      else chunks.push({ list: [e], keepNext: e.keepNext, section: e.kind === 'heading', lead: e.lead });
    }
    let cur = [];
    const flush = () => { const l = trimSpaces(cur); if (l.length) cards.push(l); cur = []; };
    chunks.forEach((c, ci) => {
      if (c.section && trimSpaces(cur).length) {
        let end = ci + 1;
        while (end < chunks.length && !chunks[end].section) end++;
        const section = chunks.slice(ci, end).flatMap((x) => x.list);
        const afterLead = cur.some((e) => e.lead);
        if (afterLead || heightOf(cur.concat(section)) > usable) flush();
      }
      if (trimSpaces(cur).length && heightOf(cur.concat(c.list)) > usable) flush();
      cur.push(...c.list);
    });
    flush();
  }
  return cards;
}

// --- pre-rendering ------------------------------------------------------------

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); }
function drawOp(c, o, dy) {
  setFont(c, o.font, o.track);
  c.fillStyle = o.color; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillText(o.text, o.x, Math.round(o.base + dy));
}

function buildPages(L, title, P, W, H) {
  const usable = H * 0.78;
  const body = paginate(L.entries, usable);
  const cards = [];
  if (title) cards.push({ lines: title.ops.length, h: title.h, draw: (c, top) => title.ops.forEach((o) => drawOp(c, o, top)) });
  for (const list of body) {
    const { placed, end } = stack(list, 0);
    cards.push({ lines: linesOf(list), h: end, draw: (c, top) => placed.forEach(({ e, top: y }) => e.ops.forEach((o) => drawOp(c, o, top + y))) });
  }
  return { cards, bodyCount: body.length };
}

function renderCards(cards, W, H) {
  for (const card of cards) {
    const c = newCanvas(W, H);
    card.draw(c, Math.round((H - card.h) / 2 - 0.015 * H));
    card.canvas = c.canvas;
    card.draw = null;
  }
}

/** Times each card: its reading need, scaled so the cards fill the layer. */
function timeCards(cards, D, fade) {
  const need = cards.map((c) => READ_BASE + READ_PER_LINE * c.lines);
  const k = D / need.reduce((a, b) => a + b, 0);
  let t = 0;
  cards.forEach((c, i) => { c.t0 = t; t += need[i] * k; c.t1 = t; c.fade = Math.min(fade, 0.3 * (c.t1 - c.t0)); });
}

/** The roll: entries stacked below the title, cut into tiles, plus the start and end offsets. */
function buildRoll(L, title, P, W, H, fps, D) {
  let y = 0;
  let first = null;
  if (title) { first = { top: H / 2 - title.h / 2, bottom: H / 2 + title.h / 2 }; y = H - 8 * L.s; }
  const placed = [], blocks = [];
  let block = null, started = false;
  for (const e of L.entries) {
    if (e.kind === 'break') { y += 0.5 * H; block = null; continue; }
    if (e.kind === 'space') { y += e.h; block = null; continue; }
    if (started) y += e.gap;
    started = true;
    placed.push({ e, top: y });
    if (!block) { block = { top: y, bottom: y + e.h }; blocks.push(block); } else block.bottom = y + e.h;
    y += e.h;
  }
  if (!first) first = blocks[0] || { top: 0, bottom: 0 };
  const last = blocks.length ? blocks[blocks.length - 1] : first;
  // A block taller than the screen: show its top first and its bottom last.
  const oStart = Math.round(Math.min((first.top + first.bottom) / 2 - H / 2, first.top - 0.12 * H));
  const oEnd = Math.max(oStart, Math.round(Math.max((last.top + last.bottom) / 2 - H / 2, last.bottom - 0.88 * H)));
  const total = Math.max(oEnd + H, y) + 2;
  const tiles = [];
  for (let top = 0; top < total; top += TILE) tiles.push({ top, c: null });
  const paint = (o, dy) => {
    const y0 = o.base + dy - o.size * 1.2, y1 = o.base + dy + o.size * 0.5;
    for (const t of tiles) {
      if (y1 < t.top || y0 > t.top + TILE) continue;
      if (!t.c) t.c = newCanvas(W, TILE);
      drawOp(t.c, o, dy - t.top);
    }
  };
  if (title) title.ops.forEach((o) => paint(o, Math.round(H / 2 - title.h / 2)));
  for (const { e, top } of placed) e.ops.forEach((o) => paint(o, top));

  // Timing: hold on the first block, roll at a whole number of px per frame
  // (a fractional step alternates between two sizes and the text judders),
  // ease in and out over `ramp`, hold on the last block until the end.
  const q = (x) => Math.round(x * fps) / fps;
  const fadeIn = Math.min(P.fade_s, 0.2 * D);
  const holdIn = q(Math.max(fadeIn + 0.6, Math.min(0.17 * D, 2.6)));
  const holdOutMin = Math.max(Math.min(P.fade_s, 0.2 * D) + 0.8, Math.min(0.17 * D, 2.6));
  const dist = oEnd - oStart;
  let ramp = 2 * Math.round(0.3 * fps) / fps;
  const avail = Math.max(0.1, D - holdIn - holdOutMin);
  let ppf = 0;
  if (dist > 0) {
    const want = P.scroll_px_s > 0 ? P.scroll_px_s * (H / 1080) : dist / Math.max(0.1, avail - ramp);
    ppf = Math.max(1, Math.round(want / fps));
    if (!(P.scroll_px_s > 0) && dist / (ppf * fps) + ramp > avail) ppf = Math.ceil(want / fps);
    const v = ppf * fps;
    if (v * ramp > dist) ramp = 2 * Math.floor((dist / v) * fps / 2) / fps;
  }
  const v = ppf * fps, lin = dist > 0 ? dist / v - ramp : 0, rollT = dist > 0 ? lin + 2 * ramp : 0;
  return { tiles, oStart, dist, v, ppf, ramp, lin, rollT, holdIn, holdOut: D - holdIn - rollT, fadeIn };
}

/** Roll position at time t, px from the start offset. */
function rollPos(R, t) {
  const tau = t - R.holdIn, { v, ramp, lin, rollT, dist } = R;
  if (dist <= 0 || tau <= 0) return 0;
  if (tau >= rollT) return dist;
  if (tau < ramp) return (v * tau * tau) / (2 * ramp);
  if (tau < ramp + lin) return v * (tau - ramp / 2);
  const r = rollT - tau;
  return dist - (v * r * r) / (2 * ramp);
}

// --- Motif ----------------------------------------------------------------------

motif.define({
  async setup(p, ctx) {
    const W = ctx.width, H = ctx.height, D = ctx.duration, fps = ctx.fps || 30;
    canvas.width = W; canvas.height = H;
    const sample = String(p.title || '') + String(p.text || '');
    const upper = sample.toUpperCase();
    await Promise.all([
      document.fonts.load(`400 ${SIZE.name}px "Source Serif 4"`, sample || 'A'),
      document.fonts.load(`400 ${SIZE.role}px "IBM Plex Mono"`, upper || 'A'),
    ]);
    const L = layout(parse(p.text), p, W);
    const title = titleOps(p, W, L.s);
    const P = buildPages(L, title, p, W, H);
    const need = P.cards.reduce((a, c) => a + READ_BASE + READ_PER_LINE * c.lines, 0);
    let mode = p.mode;
    if (mode !== 'scroll' && mode !== 'pages') mode = P.bodyCount <= 2 && need <= D ? 'pages' : 'scroll';
    S = { p, W, H, D, mode, need };
    if (mode === 'pages') {
      renderCards(P.cards, W, H);
      timeCards(P.cards, D, p.fade_s);
      S.cards = P.cards;
    } else S.roll = buildRoll(L, title, p, W, H, fps, D);
  },
  frame(t) {
    const { W, H, D, p } = S;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = p.background;
    g.fillRect(0, 0, W, H);
    if (S.mode === 'pages') {
      const card = S.cards.find((c) => t >= c.t0 && t < c.t1) || (t >= D ? null : S.cards[0]);
      if (!card) return;
      const a = smooth(card.t0, card.t0 + card.fade, t) * (1 - smooth(card.t1 - card.fade, card.t1, t));
      if (a <= 0.001) return;
      g.globalAlpha = a;
      g.drawImage(card.canvas, 0, 0);
    } else {
      const R = S.roll;
      const fadeOut = Math.min(p.fade_s, 0.2 * D);
      const a = smooth(0, R.fadeIn, t) * (1 - smooth(D - fadeOut, D, t));
      if (a <= 0.001) return;
      const y = Math.round(R.oStart + rollPos(R, t));
      g.globalAlpha = a;
      for (const tile of R.tiles) {
        if (!tile.c || tile.top + TILE <= y || tile.top >= y + H) continue;
        g.drawImage(tile.c.canvas, 0, tile.top - y);
      }
    }
    g.globalAlpha = 1;
  },
});
