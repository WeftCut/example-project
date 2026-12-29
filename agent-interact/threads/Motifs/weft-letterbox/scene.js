// Two black bars that leave a picture of `aspect` between them; static, so one capture holds.
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
let bar = 0;
motif.define({
  setup(p, ctx) {
    canvas.width = ctx.width; canvas.height = ctx.height;
    bar = Math.max(0, Math.round((ctx.height - ctx.width / p.aspect) / 2));
  },
  frame(t, ctx) {
    g.clearRect(0, 0, ctx.width, ctx.height);
    g.fillStyle = '#000';
    g.fillRect(0, 0, ctx.width, bar);
    g.fillRect(0, ctx.height - bar, ctx.width, bar);
  },
});
