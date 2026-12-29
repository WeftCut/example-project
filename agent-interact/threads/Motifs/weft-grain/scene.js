// Film grain as alpha-over noise: a fresh pattern `rate` times a second (stepped,
// so neighbouring frames share it), drawn small and scaled up, light and dark
// specks around transparent. Pure in t: the pattern is seeded by its step index.
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const tile = document.createElement('canvas'), tg = tile.getContext('2d');
let P = null, img = null;
motif.define({
  setup(p, ctx) {
    P = p;
    canvas.width = ctx.width; canvas.height = ctx.height;
    const s = ctx.width / 1920 * p.cell_px;
    tile.width = Math.ceil(ctx.width / s); tile.height = Math.ceil(ctx.height / s);
    img = tg.createImageData(tile.width, tile.height);
  },
  frame(t, ctx) {
    const step = Math.floor(t * P.rate);
    const rand = ctx.random('weft-grain:' + P.seed + ':' + step);
    const d = img.data, a = Math.round(255 * P.amount);
    for (let i = 0; i < d.length; i += 4) {
      const v = rand();
      const light = v > 0.5;
      d[i] = d[i + 1] = d[i + 2] = light ? 255 : 0;
      d[i + 3] = Math.round(a * Math.abs(v - 0.5) * 2);
    }
    tg.putImageData(img, 0, 0);
    g.clearRect(0, 0, ctx.width, ctx.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(tile, 0, 0, ctx.width, ctx.height);
  },
});
