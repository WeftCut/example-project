# Weft Credits

Film-style end credits on an opaque background, 1920×1080: the last minute
of a cinema film, typographic and calm, with generous black space. Everything
on screen comes from string props, so the Motif can be reused with any
film's credits. Canvas 2D, no WebGL.

In the Threads film it sits after the logo, past a short pause of black,
under a quiet closing piano chord.

## Markup (`text` prop)

One line per entry. Lines split on a newline, a literal `\n`, or `|` (for
hosts that cannot type newlines). Leading and trailing blank lines are
ignored.

| You write | You get |
| --- | --- |
| `# Music` | a section heading: small mono caps, letter-spaced, in `heading_color`, with air above it |
| `Directed by = A human` | a credit row: the role right-aligned to a centre gutter (mono caps, `role_color`), the name left-aligned (serif, `color`) |
| `= Landsat USGS/NASA` | another name under the role above (empty role column) |
| `= ~ Wikimedia Commons · CC BY 4.0` | a small note under the name above, in the name column (licences, sources) |
| `Made with WeftCut — weftcut.com` | a centred serif line |
| `~ No endorsement is implied.` | fine print: a smaller centred line in `role_color` |
| *(blank line)* | space (about 0.7 of a credit row; several blank lines add up) |
| `---` | a page break in `pages`; half a screen of space in `scroll` |

A row needs a space before its `=`; so `a=b` stays a centred line. To print a
literal `=` with spaces around it, or a `|`, write `\=` or `\|`.

**Lead credits.** Rows above the first heading are set the way films open
their end credits: each as a centred pair, the role in small caps above a
larger name. With no heading at all, a short list (four rows or fewer) is set
this way; a longer one stays two-column.

Long roles and names wrap inside their column; long centred lines wrap at
about 1500 px. A new credit after a multi-line one (a name plus a `=` line or
a note) gets a little extra space, and so does a change between rows and
centred lines, so entries read as groups.

The optional **`title`** prop is a centred first card in large letter-spaced
serif (for example `THREADS`). Empty hides it.

## Props

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `mode` | enum | `auto` | `auto`, `scroll` or `pages` (below) |
| `title` | string | `THREADS` | first card; empty = none |
| `text` | string | the Threads credits | the markup above (multiline, up to 12,000 characters) |
| `duration_s` | number | 12 | layer length, 2–600 s |
| `scroll_px_s` | number | 0 | roll speed in px per second at 1080p; 0 = fit the roll to `duration_s` |
| `fade_s` | number | 0.8 | fade in and out: of the whole roll (scroll) or of each card (pages; capped at 30 % of the card) |
| `scale` | number | 1 | type size multiplier, 0.5–2 |
| `color` | color | `#E6E9EF` | names, centred lines, title |
| `role_color` | color | `#8A93A6` | roles, notes, fine print |
| `heading_color` | color | `#6696E6` | section headings |
| `background` | color | `#000000` | the opaque ground |
| `seed` | number | 1 | accepted for the shared Motif prop set; the layout has no randomness, so it changes nothing |

## Modes

### `scroll`: a classic roll, bottom to top

1. The first block (the title, or the first group of lines when there is no
   title) fades in at the centre of the screen and holds.
2. The roll eases in over 0.6 s, runs at a constant speed, and eases out (0.6 s) as
   the last block (the lines after the last blank line or `---`) reaches the
   centre. A block taller than the screen starts with its top 12 % from the
   top edge and ends with its bottom 12 % from the bottom edge.
3. The last block holds until the end and fades out over `fade_s`.

Timing: the first hold is `max(fade + 0.6, min(0.17·D, 2.6))` s and the end
hold at least `max(fade + 0.8, min(0.17·D, 2.6))` s (D = `duration_s`); the
roll gets the rest. With `scroll_px_s` set, that speed is used instead and the
end hold takes what is left (a speed too slow to finish is cut by the fade-out
at the end).

The roll always moves a **whole number of pixels per frame** (at the capture
frame rate): a fractional step alternates between two sizes and fine type
judders. The fitted speed is rounded to the nearest whole step, or up when
rounding down would not finish in time; the leftover time goes to the end
hold. At 30 fps that means speeds in steps of 30 px/s at 1080p.

### `pages`: cards

The body splits into cards at `---`, then automatically by height (78 % of
the screen): a section (a heading and everything up to the next heading)
moves to a new card whole when it does not fit, lead credits get a card of
their own, and a section taller than a card breaks between credits (never
between a heading and its first row, or a name and its `=` lines and notes).
The title is a card of its own.

Each card gets a reading time of 2.5 s plus 0.25 s per line of text; the
cards are then scaled together to fill `duration_s`. A card fades in over
`fade_s`, holds and fades out, so cards meet in a brief dip to black. Cards
are vertically centred, a touch above the middle.

### `auto`

Takes `pages` when the body fits on **one or two cards** and the reading
time of all cards (title included) fits in `duration_s`; otherwise `scroll`.
A short sign-off becomes calm cards, and a long list rolls.

## Typography

| Element | Face | Size at 1080p, scale 1 |
| --- | --- | --- |
| Title | Source Serif 4 Regular, tracking 0.42 em | 76 px |
| Lead name | Source Serif 4 Regular | 46 px |
| Name, centred line | Source Serif 4 Regular | 38 px (0.035 H), row pitch 57 px |
| Role | IBM Plex Mono Regular, caps, tracking 0.12 em | 20 px (0.0185 H) |
| Heading | IBM Plex Mono Regular, caps, tracking 0.34 em | 20 px |
| Fine print, notes | Source Serif 4 Regular | 24 px |

Names stay above 0.030 H and roles above 0.018 H, the floor for reading the
credits in a 720p web player. The centre gutter is 26 px either side of the
middle; columns keep 150 px from the frame edge.

Fonts are bundled in `assets/` (latin and latin-ext subsets each, joined by
`unicode-range` in `index.html`) under the SIL Open Font License:
`OFL-SourceSerif4.txt` (Source Serif 4, npm `@fontsource/source-serif-4`
5.3.2) and `OFL-IBMPlexMono.txt` (IBM Plex Mono, npm
`@fontsource/ibm-plex-mono` 5.3.2). Characters outside those subsets (Greek,
Cyrillic, CJK) fall back to the machine's fonts.

## How it renders

`setup` parses the markup, lays out every line and pre-renders the text once:
scroll mode into 1024-px tiles of the whole roll, pages mode into one canvas
per card. `frame(t)` fills the background, works out the roll offset or the
current card and its fade from `t` alone, and blits. Each frame is a pure
function of `t`. Measured on a Windows desktop (Chromium, d3d11): setup about
110 ms, a frame 1–3 ms (max 8 ms) before capture.

## Previews

Rendered with the lab harness (`node render.mjs ..\weft-credits --props '<json>' --mp4 <file> --scale 1280x720`)
at 30 fps; 720p copies and contact sheets in the review folder
`review/credits/`.

| File | Props | What it does |
| --- | --- | --- |
| `a-auto-720p.mp4`, `a-auto.sheet.jpg` | `{"mode":"auto","duration_s":12}`, default `title` and `text` | auto chooses **scroll** (the body needs four cards and about 22 s of reading). Title holds 2.0 s, the roll runs 7.5 s at 12 px/frame (360 px/s at 1080p) over 2,479 px, the last block holds 2.5 s and fades out. |
| `b-pages-short-720p.mp4`, `b-pages-short.sheet.jpg` | `{"mode":"pages","duration_s":8,"text":"Directed by = A human\|Cut by = Claude Opus 5.5, in WeftCut\|\|Made with WeftCut — weftcut.com"}` | two cards: `THREADS` 0–3.4 s, then the two lead credits and the sign-off line 3.4–8 s. With `"mode":"auto"` the same props also give pages. |
| `c-scroll-long-720p.mp4`, `c-scroll-long.sheet.jpg` | `{"mode":"scroll","duration_s":12,"text":<default text>+"\n\n\n"+<default text>}` | the same credits twice (long content): the roll runs 7.6 s at 21 px/frame (630 px/s) over 4,418 px. Deliberately too much for 12 s; it shows the fit, not a pace to use. |

(In the props column `\|` is the table's escape for `|`.)

## Using it

- Give it the time the content needs. For the default credits a roll at
  about 180 px/s, closer to a cinema pace, needs `duration_s` ≈ 20 (or set
  `scroll_px_s` to 180 and size the layer to match).
- For a short sign-off, `---` gives exact control over the cards.
- Put it on its own track: it is opaque and covers what is below.
