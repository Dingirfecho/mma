// Plano propio en canvas: partidos, barrios, avenidas y un punto por gimnasio.
const K = Math.cos(-34.6 * Math.PI / 180);
export function createMap(cv, plan, onPick) {
  const [ox, oy] = plan.origen, S = plan.escala;
  const px = (c) => [(c[0] - ox) * S * K, (oy - c[1]) * S];
  const path = (rings, close) => { const p = new Path2D(); for (const r of rings) { r.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x * K, y)); if (close) p.closePath(); } return p; };
  const zones = plan.zonas.map((z) => ({ n: z.n, at: px(z.c), p: path(z.r, true) }));
  const hoods = plan.barrios.map((z) => ({ n: z.n, at: px(z.c), p: path(z.r, true) }));
  const roads = (k) => path(plan.calles.filter((l) => l[0] === k).map((l) => l[2])), small = roads(0), big = roads(1), minor = roads(2);
  // Un cartel por avenida: en el medio de su tramo más largo.
  const best = {};
  const main = new Set(plan.calles.filter((l) => l[0] !== 2).map((l) => l[1]));
  for (const [, n, c] of plan.calles) { if (n && c.length > 1 && (!best[n] || c.length > best[n].length)) best[n] = c; }
  const names = Object.entries(best).map(([n, c]) => { const i = (c.length - 1) >> 1, a = c[i], b = c[i + 1]; let t = Math.atan2(b[1] - a[1], (b[0] - a[0]) * K); if (Math.abs(t) > Math.PI / 2) t += t > 0 ? -Math.PI : Math.PI; return { n, minor: !main.has(n), at: [(a[0] + b[0]) / 2 * K, (a[1] + b[1]) / 2], t }; });
  const g = cv.getContext('2d');
  let W = 0, H = 0, z = .1, cx = 0, cy = 0, dots = [], sel = null, me = null, due = 0, fitted = null;
  const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
  const color = (n) => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
  let C = {};
  const recolor = () => { for (const k of ['sea', 'land', 'street', 'big', 'dim', 'red', 'ink', 'bg', 'soft', 'line', 'link']) C[k] = color('--' + k); draw(); };
  const draw = () => { if (!due) due = requestAnimationFrame(paint); };
  function paint() {
    due = 0; if (!W) return;
    const r = devicePixelRatio || 1, X = (p) => (p[0] - cx) * z + W / 2, Y = (p) => (p[1] - cy) * z + H / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.sea; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(r * z, 0, 0, r * z, r * (W / 2 - cx * z), r * (H / 2 - cy * z));
    g.fillStyle = C.land; for (const a of zones) g.fill(a.p);
    g.lineJoin = 'round'; g.strokeStyle = C.street; if (z > .7) { g.lineWidth = Math.min(3, z * 1.5) / z; g.stroke(minor); } g.lineWidth = Math.max(1, Math.min(5, z * 4)) / z; g.stroke(small);
    g.strokeStyle = C.big; g.lineWidth = Math.max(1.4, Math.min(8, z * 6)) / z; g.stroke(big);
    g.strokeStyle = C.dim; if (z > .5) { g.lineWidth = .7 / z; for (const a of hoods) g.stroke(a.p); }
    g.lineWidth = 1.3 / z; for (const a of zones) g.stroke(a.p);
    g.setTransform(r, 0, 0, r, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = C.land;
    const used = [];
    const text = (n, x, y, font, col, t = 0) => {
      if (x < 0 || y < 0 || x > W || y > H) return;
      g.font = font; const w = g.measureText(n).width / 2 + 4;
      if (used.some((u) => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 17)) return;
      used.push([x, y, w]); g.save(); g.translate(x, y); g.rotate(t); g.strokeText(n, 0, 0); g.fillStyle = col; g.fillText(n, 0, 0); g.restore();
    };
    const lab = () => {
      if (z <= .75) for (const a of zones) text(a.n, X(a.at), Y(a.at), '700 14px Sofia, sans-serif', C.ink);
      else for (const a of hoods) text(a.n, X(a.at), Y(a.at), '700 14px Sofia, sans-serif', C.ink);
      if (z > .75) for (const a of zones) if (a.n !== 'CABA') text(a.n, X(a.at), Y(a.at), '700 15px Sofia, sans-serif', C.ink);
      if (z > 1.4) for (const a of names) if (!a.minor || z > 2.2) text(a.n, X(a.at), Y(a.at), '400 13px Sofia, sans-serif', C.soft, a.t);
    };
    const R = Math.max(2.6, Math.min(8, 2.2 + z * 2.4));
    const dot = (d, rad, fill, ring) => { const x = X(d.xy), y = Y(d.xy); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fillStyle = fill; g.fill(); if (ring) { g.lineWidth = ring; g.strokeStyle = C.bg; g.stroke(); } };
    for (const d of dots) if (!d.v) dot(d, R, C.dim, 1);
    for (const d of dots) if (d.v) dot(d, R + 1.2, C.red, 1.2);
    g.lineWidth = 4; g.strokeStyle = C.land; lab();
    for (const d of dots) if (d.casa) { dot(d, R + 5, C.red, 3); g.lineWidth = 5; g.strokeStyle = C.land; g.font = '800 24px Cond, Sofia, sans-serif'; g.strokeText('La Cueva', X(d.xy), Y(d.xy) - R - 20); g.fillStyle = C.red; g.fillText('La Cueva', X(d.xy), Y(d.xy) - R - 20); }
    if (me) dot({ xy: me }, 8, C.link, 3);
    if (sel) { dot(sel, R + 5, C.red, 3); g.beginPath(); g.arc(X(sel.xy), Y(sel.xy), R + 10, 0, 7); g.lineWidth = 3; g.strokeStyle = C.red; g.stroke(); }
  }
  const clamp = () => { z = Math.max(.06, Math.min(9, z)); cx = Math.max(0, Math.min(12000 * K, cx)); cy = Math.max(0, Math.min(8500, cy)); };
  const zoom = (f, x = W / 2, y = H / 2) => { const wx = (x - W / 2) / z + cx, wy = (y - H / 2) / z + cy; z *= f; clamp(); cx = wx - (x - W / 2) / z; cy = wy - (y - H / 2) / z; clamp(); draw(); };
  function fit(list) {
    fitted = list; if (!W || !list.length) return;
    // Ignora los extremos sueltos para no alejar todo el plano por un punto.
    const xs = list.map((d) => d.xy[0]).sort((a, b) => a - b), ys = list.map((d) => d.xy[1]).sort((a, b) => a - b), q = Math.floor(list.length * .04);
    const x0 = xs[q], x1 = xs[xs.length - 1 - q], y0 = ys[q], y1 = ys[ys.length - 1 - q];
    cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; z = Math.min(W * .84 / Math.max(x1 - x0, 60), H * .84 / Math.max(y1 - y0, 60), 3.5); clamp(); draw();
  }
  const pts = new Map(); let moved = 0, gap = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); if (pts.size === 1) moved = 0; gap = 0; });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy); fitted = null;
    cx -= dx / z / pts.size; cy -= dy / z / pts.size;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; }
    clamp(); draw();
  });
  const up = (e) => {
    if (pts.delete(e.pointerId) && e.type === 'pointerup' && moved < 8 && !pts.size) {
      let m = null, md = 24;
      for (const d of dots) { const k = Math.hypot((d.xy[0] - cx) * z + W / 2 - e.offsetX, (d.xy[1] - cy) * z + H / 2 - e.offsetY) - (d.casa ? 8 : d.v ? 2 : 0); if (k < md) { md = k; m = d; } }
      sel = m; draw(); onPick(m);
    }
    gap = 0;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); fitted = null; zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.offsetX, e.offsetY); }, { passive: false });
  cv.addEventListener('keydown', (e) => {
    const m = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
    if (m) { cx += m[0] / z; cy += m[1] / z; clamp(); draw(); } else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else return;
    fitted = null; e.preventDefault();
  });
  new ResizeObserver(() => { const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; if (fitted) fit(fitted); draw(); }).observe(cv);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  new MutationObserver(recolor).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  document.fonts?.ready.then(draw); recolor();
  return { px, fit, draw, zoom: (f) => { fitted = null; zoom(f); }, set: (d) => { dots = d; if (sel && !d.includes(sel)) sel = null; draw(); }, me: (c) => { me = c && px(c); draw(); },
    focus: (d) => { sel = d; fitted = d && [d]; if (d) { z = Math.max(z, 2.4); cx = d.xy[0]; cy = d.xy[1]; if (!W) fit([d]); fitted = W ? null : [d]; } draw(); } };
}
