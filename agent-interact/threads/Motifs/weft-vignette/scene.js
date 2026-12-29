// A natural (cos⁴) vignette as black over the picture: at a distance r from the centre, as a
// fraction of the half diagonal, the picture keeps cos(angle·r)⁴ of its light. Static, so one
// capture holds. Drawn on a small canvas and scaled up smoothly: the falloff has no detail.
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const small = document.createElement('canvas'), sg = small.getContext('2d');
motif.define({
  setup(p, ctx) {
    canvas.width = ctx.width; canvas.height = ctx.height;
    small.width = 240; small.height = Math.round(240 * ctx.height / ctx.width);
    const img = sg.createImageData(small.width, small.height), d = img.data;
    const cx = small.width / 2, cy = small.height / 2, rmax = Math.hypot(cx, cy);
    const a = p.angle_deg * Math.PI / 180;
    for (let y = 0; y < small.height; y++) {
      for (let x = 0; x < small.width; x++) {
        const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rmax;
        const keep = Math.cos(a * r) ** 4;
        d[(y * small.width + x) * 4 + 3] = Math.round(255 * (1 - keep));
      }
    }
    sg.putImageData(img, 0, 0);
  },
  frame(t, ctx) {
    g.clearRect(0, 0, ctx.width, ctx.height);
    g.imageSmoothingEnabled = true;
    g.drawImage(small, 0, 0, ctx.width, ctx.height);
  },
});
