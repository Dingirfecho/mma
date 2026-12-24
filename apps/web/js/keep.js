// Taking things away: a picture of my places to share, and a copy of everything.
import { t } from './i18n.js';
import { store } from './dom.js';
import { portrait } from './studio.js';
import { cleanLook } from './creator.js';
import { discs, place } from './windows.js';
import { DOMAIN, NAME } from './config.js';

// A preview on claude.ai saves files through its own bridge; anywhere else the browser does it.
export const hosted = !!self.claude?.use;
const bridge = hosted ? Promise.resolve(self.claude.use('downloads')).catch(() => null) : null;
export async function saveFile(filename, data) {
  if (self.NATIVE) { await self.NATIVE.save(filename, data); return; }
  const downloads = await bridge;
  if (downloads) { await downloads.save({ filename, data }); return; }
  if (hosted) throw new Error('no downloads here');
  const a = document.createElement('a'), url = URL.createObjectURL(data);
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const backup = (game) => new Blob([JSON.stringify({ app: 'donde-entreno', version: 1, liked: [...game.liked], trained: [...game.trained], look: game.look }, null, 1)], { type: 'application/json' });
/** Brings a copy back. Returns false if the file is not one of ours. */
export function restore(game, d) {
  if (d?.app !== 'donde-entreno') return false;
  const known = (ids) => [...new Set(Array.isArray(ids) ? ids.filter((id) => game.gyms.some((g) => g.id === id)) : [])];
  game.setKept(known(d.liked), known(d.trained));
  game.dress(cleanLook(d.look));
  store.set('met', '1');
  return true;
}

const MOST = 12;
/** A picture with the character, the map and my places. La Cueva goes first. */
export async function poster(game) {
  const mine = [game.home, ...game.gyms.filter((g) => !g.casa && (game.liked.has(g.id) || game.trained.has(g.id)))], rows = mine.slice(0, MOST), u = t.ui;
  const W = 1080, H = 850 + rows.length * 78 + 100, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = W; c.height = H;
  const font = (px, bold) => `${bold ? 700 : 400} ${px}px Alegreya, "Tiro Devanagari Hindi", Georgia, serif`;
  const text = (s, x, y, px, color, { bold = false, align = 'left', room = 0 } = {}) => { g.textAlign = align; g.fillStyle = color; g.font = font(px, bold); while (room && g.measureText(s).width > room && px > 16) g.font = font(--px, bold); g.fillText(s, x, y); return g.measureText(s).width; };
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 40px Alegreya`, u.mine + u.subtitle + NAME))); await document.fonts.load('40px "Tiro Devanagari Hindi"', u.mine);
  g.fillStyle = '#e6d6b3'; g.fillRect(0, 0, W, H); g.fillStyle = '#7d1424'; g.fillRect(0, 0, W, 250);
  text(NAME, 56, 118, 84, '#fff3d6', { bold: true, room: 720 });
  text([game.look.name, u.mine].filter(Boolean).join(' · '), 56, 184, 38, '#f0d9ae', { room: 720 });
  const me = document.createElement('canvas'); me.width = 460; me.height = 600; portrait(me, game.look, true); g.drawImage(me, W - 262, 12, 230, 300);
  // the map: the land, the river and the main avenues around the places
  const map = game.map, xs = rows.map((p) => p.x), zs = rows.map((p) => p.z), span = Math.max(110, (Math.max(...xs) - Math.min(...xs)) * 1.25, (Math.max(...zs) - Math.min(...zs)) * 1.25 * 2.1), mx = (Math.max(...xs) + Math.min(...xs)) / 2, mz = (Math.max(...zs) + Math.min(...zs)) / 2;
  const box = { x: 56, y: 320, w: W - 112, h: 460 }, k = box.w / span, at = (x, z) => [box.x + box.w / 2 + (x - mx) * k, box.y + box.h / 2 + (z - mz) * k];
  g.save(); g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip(); g.fillStyle = '#86aebb'; g.fillRect(box.x, box.y, box.w, box.h);
  const shape = (polys, color) => { g.fillStyle = color; for (const rings of polys) { g.beginPath(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](...at(r[i] / 10, r[i + 1] / 10)); g.closePath(); } g.fill('evenodd'); } };
  shape(map.region, '#f3e8cb'); shape(map.river, '#86aebb'); shape(map.parks, '#b5c78e'); shape(map.lakes, '#86aebb');
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#cdb98e';
  for (const e of game.streets().edges) { g.beginPath(); e.line.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...at(x, z))); g.lineWidth = Math.max(0.8, Math.min(12, e.half * 2 * k)); g.stroke(); }
  [...rows].reverse().forEach((p) => { const i = rows.indexOf(p), [x, y] = at(p.x, p.z), r = i ? 17 : 25; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = i ? '#e9b73f' : '#c21f2c'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#2a1c26'; g.stroke(); text(String(i + 1), x, y + r * 0.42, r * 1.25, i ? '#2a1c26' : '#fff3d6', { bold: true, align: 'center' }); });
  g.restore(); g.lineWidth = 3; g.strokeStyle = '#2a1c26'; g.strokeRect(box.x, box.y, box.w, box.h);
  rows.forEach((p, i) => {
    const y = 846 + i * 78;
    g.beginPath(); g.arc(78, y - 2, 22, 0, 7); g.fillStyle = i ? '#7d1424' : '#c21f2c'; g.fill(); text(String(i + 1), 78, y + 7, 25, '#fff3d6', { bold: true, align: 'center' });
    text(`${p.n}${game.trained.has(p.id) ? ' ✓' : ''}`, 116, y, 35, '#33241f', { bold: true, room: 900 }); text(`${p.a}, ${place(p)} · ${discs(p)}`, 116, y + 31, 25, '#6a5343', { room: 908 });
  });
  g.fillStyle = '#7d1424'; g.fillRect(0, H - 74, W, 74); text(DOMAIN, W / 2, H - 26, 32, '#fff3d6', { align: 'center', room: W - 100 });
  return new Promise((ok, no) => { c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'); });
}
