const COLORS = ['#a3122a', '#dcb65f', '#fff8ec', '#c9a24b', '#e05a6d', '#ffffff'];

export function fireConfetti(canvas: HTMLCanvasElement, ms = 3500) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = (canvas.width = window.innerWidth * dpr);
  const h = (canvas.height = window.innerHeight * dpr);
  const parts = Array.from({ length: 140 }, () => {
    const a = (-Math.PI / 2) + (Math.random() - 0.5) * 1.6;
    const v = (8 + Math.random() * 10) * dpr;
    return {
      x: w / 2, y: h * 0.55, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      s: (5 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: COLORS[Math.floor(Math.random() * COLORS.length)]
    };
  });
  const start = performance.now();
  const tick = (t: number) => {
    const el = t - start;
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.vy += 0.28 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - el / ms);
      ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6);
      ctx.restore();
    }
    if (el < ms) requestAnimationFrame(tick); else ctx.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(tick);
}
