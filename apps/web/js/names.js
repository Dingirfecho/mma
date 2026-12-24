// The names of the streets, painted along them. They are laid out again whenever the view changes.
import { CanvasTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from '../vendor/three.min.js';
import { canvas } from './textures.js';

const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), H = 64, PAD = 14, PEN = `700 44px Alegreya, Georgia, serif`;
const measure = canvas(8, 8).getContext('2d');
const SHORT = [[/^Avenida /, 'Av. '], [/^Autopista /, 'Au. '], [/^Estado Plurinacional de /, ''], [/^(General|Teniente General) /, 'Gral. '], [/^Presidente /, 'Pte. '], [/^Doctor /, 'Dr. '], [/^Coronel /, 'Cnel. '], [/^Teniente /, 'Tte. ']];
const texts = new Map();
export const short = (n) => { let s = texts.get(n); if (s === undefined) { s = SHORT.reduce((a, [r, w]) => a.replace(r, w), n); texts.set(n, s); } return s; };

export class Names {
  constructor() { this.group = new Group(); this.pool = []; this.made = new Map(); this.key = ''; }
  sheet(text) {
    let s = this.made.get(text);
    if (s) { this.made.delete(text); this.made.set(text, s); return s; }
    measure.font = PEN;
    const w = Math.ceil(measure.measureText(text).width) + PAD * 2, c = canvas(w, H), g = c.getContext('2d');
    g.font = PEN; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = '#2a2433'; g.strokeText(text, PAD, H / 2 + 3); g.fillStyle = '#fff8e2'; g.fillText(text, PAD, H / 2 + 3);
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter; map.anisotropy = 8;
    s = { ratio: w / H, map, open: new MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ghost: new MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, opacity: 0.42 }) };
    this.made.set(text, s);
    if (this.made.size > 260) for (const [k, o] of this.made) { if (this.made.size <= 200) break; if (o.on) continue; o.map.dispose(); o.open.dispose(); o.ghost.dispose(); this.made.delete(k); }
    return s;
  }
  /**
   * list: [{ name, x, z, dx, dz, long, rank }], from the most important. size is the height of the letters in units.
   * same is how far from each other two labels of one street must be.
   */
  lay(list, size, yaw, y, same, most = 120) {
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), put = [], h = size * 1.45;
    for (const s of this.made.values()) s.on = false;
    let n = 0;
    for (const l of list) {
      if (n >= most) break;
      const text = short(l.name);
      measure.font = PEN;
      const s = this.made.get(text), w = h * (s ? s.ratio : (measure.measureText(text).width + PAD * 2) / H);
      if (w > l.long * 1.06) continue;
      const flip = l.dx * rx + l.dz * rz < 0 ? -1 : 1, dx = l.dx * flip, dz = l.dz * flip;
      const ends = [-0.4, 0, 0.4].map((k) => [l.x + dx * w * k, l.z + dz * w * k]);
      if (put.some((q) => (q.text === text && Math.hypot(q.x - l.x, q.z - l.z) < same) || q.ends.some((a) => ends.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < h * 1.1)))) continue;
      put.push({ text, x: l.x, z: l.z, ends });
      const sheet = this.sheet(text); sheet.on = true;
      if (!this.pool[n]) { const a = new Mesh(plane), b = new Mesh(plane); a.renderOrder = 2; b.renderOrder = 3; this.pool.push([b, a]); this.group.add(b, a); }
      for (const [i, m] of this.pool[n].entries()) { m.material = i ? sheet.open : sheet.ghost; m.visible = true; m.position.set(l.x, y, l.z); m.rotation.y = Math.atan2(-dz, dx); m.scale.set(w, 1, h); }
      n++;
    }
    for (let i = n; i < this.pool.length; i++) for (const m of this.pool[i]) m.visible = false;
  }
}
/** The longest straight stretch of a street, as a place for its name. */
export function stretch(line) {
  let best = null;
  for (let i = 0; i < line.length - 1; i++) {
    let k = i + 1; // goes on while it hardly bends
    const a = line[i], u = Math.atan2(line[k][1] - a[1], line[k][0] - a[0]);
    while (k + 1 < line.length && Math.abs(((Math.atan2(line[k + 1][1] - line[k][1], line[k + 1][0] - line[k][0]) - u + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.13) k++;
    const b = line[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!best || l > best.long) best = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, dx: (b[0] - a[0]) / (l || 1), dz: (b[1] - a[1]) / (l || 1), long: l };
  }
  return best;
}
