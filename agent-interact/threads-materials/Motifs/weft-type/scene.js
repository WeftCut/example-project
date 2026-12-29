// Weft Type: a starting point that carries the film's fonts and draws nothing.
// Edit it in place (or copy it) to build text and HUD Motifs:
//   Source Serif 4 Regular  the person's words (warm off-white #EDE6DA)
//   IBM Plex Mono 300/400   the agent's callouts and labels (blue #6696E6)
//   Inter Medium            small caps labels
// All three are SIL OFL 1.1; the licence files are in assets/.
'use strict';
const canvas = document.getElementById('c'), g = canvas.getContext('2d');

motif.define({
  async setup(p, ctx) {
    canvas.width = ctx.width; canvas.height = ctx.height;
    await Promise.all(['400 20px "Source Serif 4"', '300 20px "IBM Plex Mono"',
      '400 20px "IBM Plex Mono"', '500 20px Inter'].map((f) => document.fonts.load(f)));
  },
  frame(t, ctx) {
    g.clearRect(0, 0, ctx.width, ctx.height);
  },
});
