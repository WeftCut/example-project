# "Threads" animatic — music

Both cuts use Kimiko Ishizaka's *Open Well-Tempered Clavier* (2015), released CC0.

| Recording | File page (licence proof) | Licence | Length |
|---|---|---|---|
| Prelude No. 1 in C major, BWV 846 — **main cut** | [Commons file page](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_01_Prelude_No._1_in_C_major,_BWV_846.ogg) | CC0 1.0 (the page's licence template; source credited to welltemperedclavier.org) | 162.9 s, Vorbis 96 kHz |
| Prelude No. 2 in C minor, BWV 847 — **alternative** | [Commons file page](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_03_Prelude_No._2_in_C_minor,_BWV_847.ogg) | CC0 1.0 | 107.3 s |
| Prelude No. 8 in E-flat minor, BWV 853 (downloaded, not cut) | [Commons file page](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_15_Prelude_No._8_in_E-flat_minor,_BWV_853.ogg) | CC0 1.0 | 238.1 s |
| Goldberg Variations, Aria, BWV 988 (downloaded, not cut) | [Commons file page](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_J.S._Bach-_-Open-_Goldberg_Variations,_BWV_988_(Piano)_-_01_Aria.mp3) | CC0 1.0 | 299.5 s |

Attribution (not required by CC0, but due): *J. S. Bach, performed by Kimiko Ishizaka,
Open Well-Tempered Clavier / Open Goldberg Variations.*

## How the bar lines were found

No librosa/numpy on the build box, so the analysis is stdlib Python over ffmpeg-decoded
PCM (`build/`):

1. `beats.py` — onset envelope (log-energy rise of the 120 Hz–6 kHz band, 5 ms hops) and
   a dynamic-programming beat tracker (Ellis 2007) at the sixteenth-note level
   (BWV 846: 0.267 s, BWV 847: 0.15 s). Every 16th beat is a bar line.
2. `downbeat_check.py` — which of the 16 phases is the downbeat: the pitch-class profile
   (Goertzel filters, C2–B3 for the bass entry) changes most across the true bar line.
   In both recordings the tracker's first beat was a pre-attack artefact; the downbeat is
   phase 1 (BWV 846 bar 1 = 1.442 s, BWV 847 bar 1 = 0.38 s). Checked by eye on a
   marked spectrogram (`specmark.py`): the 8-note figure repeats exactly between the bar
   and half-bar markers.
3. `joins.py` — ranks joins: cutting from the end of bar X into bar Y sounds continuous
   when bar X sounds like bar Y−1 (the bar that normally precedes Y). The per-bar
   pitch-class sets also confirm the grid against the score (bar 19 = C E G B = Cmaj7,
   bar 24 = G B D F = G7, bar 32 = C E G B♭ = C7, bar 33 = F/C).

The analysis is a substitute for ears: nobody has listened to these edits yet. Listen to
both joins before anything ships.

Bar lines, BWV 846 (s): bar 1 1.442 · 2 5.732 · 3 9.972 · 4 14.293 · … · 20 83.740 ·
21 88.095 · 22 92.520 · 23 96.750 · 24 101.005 · 25 105.191 · … · final chord (bar 35)
150.009. Full list in `music/bars-bwv846.json`; BWV 847 bars 1–26 in
`music/bars-bwv847.json`.

## Main cut — BWV 846, 44.5 s of music

Plan: open on the prelude's first statement, skip to the chromatic build of bars 20–24
(the most tense harmonies in the piece: C7 → Fmaj7 → F♯°7 → A♭°7 → G7), and resolve
straight into the final C major chord, letting it decay naturally.

| Segment | Bars (harmony) | Source (s) | Output (s) |
|---|---|---|---|
| A — statement | 1–3 (C · Dm7/C · G7/B) | 1.442 → 14.293 | 0.40 → 13.25 |
| B — build + climax | 20–24 (C7 · Fmaj7 · F♯°7 · A♭°7 · G7) | 83.740 → 105.191 | 13.25 → 34.70 |
| C — resolution | 35 (C, final chord) | 150.009 → 159.8 | 34.70 → 44.49 |

- Join A→B, bar 3 → bar 20: G7/B → C7, a dominant resolving to the tonic (the original
  bar 3 → bar 4 is the same motion; bar 20 adds the B♭ that pulls on towards F).
- Join B→C, bar 24 → bar 35: G7 → C, a perfect cadence. Similarity of bar 24 to bar 34
  (the bar that normally precedes the final chord): 0.83.
- Both joins: 30 ms triangular crossfade, cut 30 ms before the detected downbeat so the
  attack is not clipped. No time-stretching.
- Climax (bars 22–24, A♭°7 → G7) falls at 22–34.7 s; the final chord lands at 34.70 s,
  where the picture settles on the loom.
- The only fade is the tail: 41.5 → 44.4 s, over the last of the chord's decay.
- Level: the recording sits at −30.7 LUFS (peak −15.9 dBFS); a fixed +14 dB brings the
  edit to about −16.7 LUFS with peaks near −2 dBFS. No compression or limiting. (BWV 847
  edit: +3.5 dB from −19.8 LUFS.)
- Lost by the edit: Ishizaka's ritardando into the final bar (bar 24 is in tempo). If the
  jump into the final chord sounds abrupt, the alternative is 24 → 32 (similarity 0.955,
  G7 → C7 pedal) → 33 → 34 → 35, which adds 17 s.

Picture follows the bars: bars 1–2 one shot, bar 3 one shot, bars 20/21 one shot each,
bar 22 in halves, bar 23 in a half + two quarters, bar 24 in halves; the final chord
holds the last shot, then the end card.

## Alternative — BWV 847, 45.9 s of music (film 50.1 s)

| Segment | Section | Source (s) | Output (s) |
|---|---|---|---|
| A | bars 1–4 | 0.38 → 10.02 | 0.40 → 10.04 |
| B | bar 24 → Presto (bar 25) → its closing fermata | 55.49 → 76.40 | 10.04 → 30.95 |
| C | Allegro → final C major chord | 86.74 → 101.70 | 30.95 → 45.91 |

- A→B: bar 4 → bar 24; bar 4 resembles bar 23 (similarity 0.81), so bar 24 follows naturally.
- B→C: the Presto ends on a fermata and the Allegro starts after a silence, so the cut
  drops the Adagio in a gap the music already has.
- Presto and Allegro have no stable grid (tempo changes); picture cuts sit on the
  strongest detected onsets (57.89, 60.78, 62.49, 64.07, 66.43, 68.94, 72.79 / 86.74,
  93.59, 97.73 s source).
- The final chord (100.10 s source → 44.31 s output) is released quickly (−44 dB within
  1 s), so the end card lines start over the last shot and *WeftCut* plays over silence.
  Film length 50.1 s — over the 40–45 s target; this prelude has too few clean join points
  to get shorter without cutting inside the Presto.
- Effect: more urgent and dramatic, less "awe"; the C major cut suits the descent better.

## Not used

- BWV 853 (E-flat minor): the most solemn and "epic" of the four, but slow 3/2 with heavy
  rubato; the beat tracker cannot hold it. Worth a hand-marked cut.
- Goldberg Aria: beautiful, but a quiet sarabande; reads as tender rather than epic.
