// Buenos Aires and its surroundings as a scale model. From afar, the avenues, the rivers and the parks; from
// close by, the real city: its streets, its blocks and its buildings with the height measured from satellite
// photos, and a dojo for every place of the guide. What is close is built in pieces around the walker.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshDepthMaterial, MeshLambertMaterial, RGBADepthPacking, ShapeUtils, Vector2,
} from '../vendor/three.min.js';
import { canvas, rng, texture, toTexture } from './textures.js';
import { CHUNK, floorsAt } from './city.js';
import { stretch } from './names.js';

const TILE = 160, DEEP = 14, SHOP = 0.8, FAR_HALF = [0.62, 0.56, 0.5, 0.38];
export const LOT = 0.1; // height of the plots over the street
const C = (h) => new Color(h), WHITE = C('#ffffff');
const AIRY = ['french', 'french2', 'modern', 'modern2', 'balcony', 'balcony2', 'brick'];
const TINTS = ['#ffffff', '#fff2dc', '#f6e3d0', '#e6ece8', '#f3dcc8', '#e2e4ee', '#fbe9c0', '#efd3c6'].map(C);
const HOUSES = ['#f4d9a8', '#e9b9a0', '#bcd3c6', '#f0e8d8', '#d9c0d0', '#c7d6e4', '#f2c98c', '#e4a58c'].map(C);
const TILES = ['#c8664a', '#b85a40', '#d07c58', '#a95540', '#8d9aa0', '#c98a5e'].map(C), FLATS = ['#fff6e6', '#cf7a5c', '#d8d6d2', '#efe0c8', '#b7bcc0', '#e6dccd'].map(C);
const LANDS = ['#a9c07a', '#c9bf7e', '#93b684', '#d3b27c', '#b5c98c', '#c4a878', '#9cbf9a', '#d9c98f'].map(C);

const pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(new Vector2(a[i] / 10, a[i + 1] / 10)); return o; };
export function inside(ring, x, z) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) hit = !hit; }
  return hit;
}
/** A polygon with holes and its box, to ask quickly whether a point is inside. */
class Area {
  constructor(raw, about) { this.rings = raw.map(pairs); Object.assign(this, about); const p = this.rings[0]; this.x0 = Math.min(...p.map((q) => q.x)); this.x1 = Math.max(...p.map((q) => q.x)); this.z0 = Math.min(...p.map((q) => q.y)); this.z1 = Math.max(...p.map((q) => q.y)); }
  has(x, z) { return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1 && inside(this.rings[0], x, z) && !this.rings.slice(1).some((h) => inside(h, x, z)); }
}

/** Buildings between the viewer and the walker are cut down to their ground floor. */
export const view = { uCam: { value: new Vector2(0, 1) }, uHero: { value: new Vector2() }, uCut: { value: 1 } };
const cutting = (shader) => {
  Object.assign(shader.uniforms, view);
  shader.vertexShader = `attribute vec4 aSelf;\nuniform vec2 uCam, uHero;\nuniform float uCut;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    if (aSelf.x < 9000.0) {
      vec2 away = aSelf.xy - uHero;
      float a = dot(away, uCam), b = abs(away.x * uCam.y - away.y * uCam.x) - aSelf.z;
      float k = smoothstep(-0.4, 0.8, a + aSelf.z * 0.5) * (1.0 - smoothstep(2.5, 5.5, b)) * uCut;
      transformed.y = min(transformed.y, mix(80.0, ${(SHOP + LOT).toFixed(2)} + max(0.0, a - aSelf.z - 1.5) * 0.8, k));
    }`);
};
const mats = {}, signs = new Set();
export function material(name) {
  if (mats[name]) return mats[name];
  const t = texture(name), m = new MeshLambertMaterial({ map: t.map, vertexColors: true, ...(t.cut && { alphaTest: 0.45, side: DoubleSide }) });
  if (t.glow) { m.emissiveMap = t.glow; m.emissive = C('#ffffff'); m.emissiveIntensity = 0; }
  m.onBeforeCompile = cutting;
  return (mats[name] = m);
}
const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
depth.onBeforeCompile = cutting;
let dark = 0;
export function setNight(k) { dark = k; for (const m of Object.values(mats)) if (m.emissiveMap) m.emissiveIntensity = 0.95 * k; for (const m of signs) m.emissiveIntensity = 0.25 + 0.7 * k; }

/** Collects triangles by texture. */
export class Batch {
  constructor() { this.b = new Map(); this.free(); }
  free() { this.self = [9999, 0, 0, 0]; }
  tri(tex, a, b, c, ua, ub, uc, n, col, la = 1, lb = 1, lc = 1) {
    let k = this.b.get(tex);
    if (!k) this.b.set(tex, (k = { p: [], n: [], u: [], c: [], s: [] }));
    k.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    k.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    for (const l of [la, lb, lc]) { k.n.push(n[0], n[1], n[2]); k.c.push(col.r * l, col.g * l, col.b * l); k.s.push(...this.self); }
  }
  quad(tex, a, b, c, d, ua, ub, uc, ud, n, col = WHITE, low = 1, high = 1) { this.tri(tex, a, b, c, ua, ub, uc, n, col, low, low, high); this.tri(tex, a, c, d, ua, uc, ud, n, col, low, high, high); }
  /** Upright wall from p to q. It faces (-dz, dx), with z to the south. */
  wall(tex, p, q, y0, y1, n, col, u0 = 0, low = 0.8, high = 1.04) {
    const t = texture(tex), l = Math.hypot(q[0] - p[0], q[1] - p[1]) / t.u, h = (y1 - y0) / t.v;
    this.quad(tex, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [u0, 0], [u0 + l, 0], [u0 + l, h], [u0, h], n, col, low, high);
  }
  box(tex, x, y, z, w, h, d, turn = 0, col = WHITE, top = col) {
    const P = corners(x, z, w, d, turn);
    P.forEach((p, i) => { const q = P[(i + 1) % 4]; this.wall(tex, p, q, y, y + h, facing(p, q), col); });
    this.quad(tex, ...P.map(([a, b]) => [a, y + h, b]), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], top);
  }
  /** Flat piece on the ground whose texture runs on from its neighbours. */
  pad(tex, P, y, col = WHITE) { const t = texture(tex), u = ([x, z]) => [x / t.u, -z / t.v]; this.quad(tex, ...P.map(([x, z]) => [x, y, z]), ...P.map(u), [0, 1, 0], col); }
  flat(tex, rings, y, col = WHITE) {
    const t = texture(tex), [out, ...holes] = rings.map((r) => [...r]);
    if (ShapeUtils.isClockWise(out)) out.reverse();
    for (const h of holes) if (!ShapeUtils.isClockWise(h)) h.reverse();
    const all = [...out, ...holes.flat()], uv = (p) => [p.x / t.u, -p.y / t.v], at = (p) => [p.x, y, p.y];
    for (const f of ShapeUtils.triangulateShape(out, holes)) { const [a, b, c] = [f[2], f[1], f[0]].map((i) => all[i]); this.tri(tex, at(a), at(b), at(c), uv(a), uv(b), uv(c), [0, 1, 0], col); }
  }
  skirt(tex, ring, y0, y1, col = WHITE, hole = false, low = 0.75) {
    const pts = ShapeUtils.isClockWise(ring) !== hole ? ring : [...ring].reverse();
    let u = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q.x - p.x, q.y - p.y); if (l < 1e-4) return; this.wall(tex, [p.x, p.y], [q.x, q.y], y0, y1, facing([p.x, p.y], [q.x, q.y]), col, u, low, 1); u += l / texture(tex).u; });
  }
  /** A strip along a line, with a mitre at every bend. */
  strip(tex, line, half, y, col = WHITE) {
    const n = line.length, side = line.map((p, i) => {
      const a = line[i - 1] || p, b = line[i + 1] || p, la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const u = i ? [(p[0] - a[0]) / la, (p[1] - a[1]) / la] : null, v = i < n - 1 ? [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb] : null, d = u && v ? [u[0] + v[0], u[1] + v[1]] : u || v, l = Math.hypot(...d) || 1, w = half / Math.max(0.5, u && v ? l / 2 : 1);
      return [(-d[1] / l) * w, (d[0] / l) * w];
    });
    for (let i = 1; i < n; i++) { const p = line[i - 1], q = line[i], s = side[i - 1], e = side[i]; this.pad(tex, [[p[0] + s[0], p[1] + s[1]], [q[0] + e[0], q[1] + e[1]], [q[0] - e[0], q[1] - e[1]], [p[0] - s[0], p[1] - s[1]]], y, col); }
  }
  disc(tex, x, z, r, y, col = WHITE) { const t = texture(tex), at = (i) => { const a = -(i / 8) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }, u = ([a, b]) => [a / t.u, -b / t.v]; for (let i = 0; i < 8; i++) { const p = at(i), q = at(i + 1); this.tri(tex, [x, y, z], [p[0], y, p[1]], [q[0], y, q[1]], u([x, z]), u(p), u(q), [0, 1, 0], col); } }
  meshes(shadows = true) {
    const g = new Group();
    for (const [tex, k] of this.b) {
      const geo = new BufferGeometry();
      for (const [name, a, n] of [['position', k.p, 3], ['normal', k.n, 3], ['uv', k.u, 2], ['color', k.c, 3], ['aSelf', k.s, 4]]) geo.setAttribute(name, new Float32BufferAttribute(a, n));
      const m = new Mesh(geo, material(tex));
      m.receiveShadow = true; m.castShadow = shadows && !texture(tex).cut; m.customDepthMaterial = depth; m.updateMatrix(); m.matrixAutoUpdate = false;
      g.add(m);
    }
    this.b.clear();
    return g;
  }
}
const corners = (x, z, w, d, turn) => { const c = Math.cos(turn), s = Math.sin(turn); return [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); };
const facing = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l]; };

/** A painted sign. The boards of the places that are far away are thrown out with their piece of the city. */
function board(name, back, gold, w = 384, h = 104) {
  const c = canvas(w, h), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, back); f.addColorStop(1, C(back).multiplyScalar(0.55).getStyle()); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.strokeStyle = gold; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 58, text = name; const font = () => { g.font = `700 ${size}px Alegreya, Georgia, serif`; };
  for (font(); g.measureText(text).width > w - 44 && size > 32; font()) size -= 3;
  while (g.measureText(text).width > w - 44) text = `${text.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
  g.fillStyle = '#1b0f12'; g.fillText(text, w / 2 + 2, h / 2 + 4); g.fillStyle = gold; g.fillText(text, w / 2, h / 2 + 2);
  const m = new MeshLambertMaterial({ map: toTexture(c), emissive: C('#ffffff'), emissiveIntensity: 0.25 + 0.7 * dark });
  m.emissiveMap = m.map; signs.add(m);
  return m;
}
/** The real sign of La Cueva, taken from a photo of its door. */
let painted = null;
function caveSign() {
  const c = canvas(768, 256), g = c.getContext('2d'); g.fillStyle = '#2c3130'; g.fillRect(0, 0, 768, 256);
  const map = toTexture(c), m = new MeshLambertMaterial({ map, emissive: C('#ffffff'), emissiveIntensity: 0.25 + 0.7 * dark }), draw = () => { g.drawImage(painted, 0, 0); map.needsUpdate = true; };
  m.emissiveMap = map; signs.add(m);
  painted ??= Object.assign(new Image(), { src: 'img/la-cueva.webp' });
  if (painted.complete && painted.naturalWidth) draw(); else painted.addEventListener('load', draw);
  return m;
}
/** The board as one mesh on the front and one on the back. put(r, f) goes from the place's own measures to the map's. */
function hang(put, out, W, y0, y1, fronts, mat) {
  const s = new BufferGeometry(), pos = [], norm = [], uv = [];
  for (const [side, f] of fronts) { const L = put((-side * W) / 2, f), R = put((side * W) / 2, f); pos.push(L[0], y0, L[1], R[0], y0, R[1], R[0], y1, R[1], L[0], y0, L[1], R[0], y1, R[1], L[0], y1, L[1]); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); for (let k = 0; k < 6; k++) norm.push(out[0] * side, 0, out[1] * side); }
  s.setAttribute('position', new Float32BufferAttribute(pos, 3)); s.setAttribute('normal', new Float32BufferAttribute(norm, 3)); s.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return new Mesh(s, mat);
}

const RING = ['mma', 'box', 'kick', 'muay'];
/** Which kind of building a place has: a ring on the roof, or a curved one of tiles. */
export const kindOf = (g) => (g.d?.some((d) => RING.includes(d)) ? (g.d.includes('mma') ? 'cage' : 'ring') : g.d?.length ? 'dojo' : 'plain');
const ROOFTONES = ['#33508a', '#a8362f', '#2f7a5c', '#4a3f6e', '#8a5a2c', '#2c5f78'].map(C);

/** Twice the area; negative when the corners go as the walls ask (see Batch.wall). */
const size = (P) => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
/** What is left of a ring inside four corners. */
function clip(ring, P) {
  const mx = (P[0][0] + P[2][0]) / 2, mz = (P[0][1] + P[2][1]) / 2; let out = ring;
  for (let i = 0; i < 4 && out.length; i++) {
    const a = P[i], b = P[(i + 1) % 4], side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), in_ = Math.sign(side([mx, mz])), got = [];
    out.forEach((p, k) => { const q = out[(k + 1) % out.length], u = side(p) * in_, v = side(q) * in_; if (u >= 0) got.push(p); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); got.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
    out = got;
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; });
}

export class World {
  /** map is the whole seen from afar, in units of map.unit metres; everything else is in the units of the city. */
  constructor(map, city, gyms) {
    Object.assign(this, { map, city, streets: city.streets, gyms, k: map.unit / city.unit, group: new Group(), far: new Group(), near: new Group(), cells: new Map(), byCell: new Map() });
    this.region = map.region.map((r) => new Area(r));
    this.zones = map.zones.flatMap((z, i) => z.r.map((r) => new Area(r, { name: z.n, caba: !!z.caba, i })));
    this.lakes = map.lakes.map((r) => new Area(r)); this.parks = map.parks.map((r) => new Area(r));
    for (const g of gyms) { const k = `${Math.floor(g.x / CHUNK)},${Math.floor(g.z / CHUNK)}`; if (!this.byCell.has(k)) this.byCell.set(k, []); this.byCell.get(k).push(g); }
    this.obelisk = map.obelisco.map((v) => (v / 10) * this.k);
    this.far.scale.setScalar(this.k);
    this.group.add(this.far, this.near);
    this.base();
  }
  zoneAt(x, z) { return this.zones.find((a) => a.has(x / this.k, z / this.k)) || null; }
  onLand(x, z) { return this.region.some((a) => a.has(x / this.k, z / this.k)); }

  /** What is seen from afar: the land, the water, the parks and the avenues. */
  base() {
    const b = new Batch();
    for (const a of this.region) { b.flat('ground', a.rings, -0.03, LANDS[0]); a.rings.forEach((r, i) => b.skirt('earth', r, -DEEP, -0.03, WHITE, i > 0, 0.45)); }
    for (const r of this.map.river) { const rings = r.map(pairs); b.flat('water', rings, -1.2); rings.forEach((q, i) => b.skirt('deep', q, -DEEP, -1.2, WHITE, i > 0, 0.4)); }
    for (const a of this.zones) b.flat('ground', a.rings, 0, a.caba ? [C('#cbbd98'), C('#c1b796'), C('#d2c4a0'), C('#c8b48e')][a.i % 4] : LANDS[a.i % 8]);
    for (const a of this.parks) b.flat('grass', a.rings, 0.03);
    for (const a of this.lakes) b.flat('water', a.rings, 0.045);
    for (const l of this.map.streams) b.strip('water', pairs(l).map((p) => [p.x, p.y]), 0.7, 0.045);
    this.far.add(b.meshes(false));
    // The avenues go in large tiles, so that only the ones in sight are drawn.
    const tiles = new Map(), tile = (x, z) => { const k = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`; if (!tiles.has(k)) tiles.set(k, new Batch()); return tiles.get(k); }, wide = new Batch(), P = this.map.nodes;
    this.avenues = [];
    for (const [a, c, name, kind, mid] of this.map.edges) {
      const line = [[P[a * 2] / 10, P[a * 2 + 1] / 10]]; for (let k = 0; k < mid.length; k += 2) line.push([mid[k] / 10, mid[k + 1] / 10]); line.push([P[c * 2] / 10, P[c * 2 + 1] / 10]);
      const m = line[line.length >> 1], t = tile(...m), half = FAR_HALF[kind];
      t.strip('plain', line, half + 0.13, 0.06 + (3 - kind) * 0.002, C('#7c6a63')); t.strip('plain', line, half, 0.08 + (3 - kind) * 0.004, C(['#f6c65a', '#f8d684', '#fff1cf', '#fffaf0'][kind]));
      if (kind < 3) wide.strip('plain', line, kind < 2 ? 3.6 : 2.2, 0.3, C(kind < 2 ? '#fff3c4' : '#efe2c4'));
      if (this.map.names[name]) { const w = stretch(line), k = this.k; this.avenues.push({ name: this.map.names[name], x: w.x * k, z: w.z * k, dx: w.dx, dz: w.dz, long: w.long * k * 1.25, rank: kind }); }
    }
    this.avenues.sort((a, c) => a.rank - c.rank || c.long - a.long);
    this.roads = new Group(); for (const t of tiles.values()) this.roads.add(t.meshes(false)); this.far.add(this.roads);
    this.wide = wide.meshes(false); this.wide.traverse((o) => { o.receiveShadow = false; }); this.wide.visible = false; this.far.add(this.wide);
    this.edges = new Batch(); // the borders of the zones
    for (const a of this.zones) if (!a.caba) for (const r of a.rings) this.edges.strip('plain', [...r, r[0]].map((p) => [p.x, p.y]), 0.9, 0.2, C('#8a6a44'));
    this.borders = this.edges.meshes(false); this.far.add(this.borders);
  }
  /** Either the whole from afar or the real streets. Under these, the land and the river stay as a background. */
  show(near, whole) {
    this.near.visible = near; this.roads.visible = !near; this.borders.visible = !near; this.wide.visible = whole;
    this.far.position.y = near ? -0.9 : 0;
  }

  /** Builds the pieces near a point, a few at a time, and forgets the ones left behind. */
  build(x, z, reach, budget) {
    const todo = [], T = this.city.tile / CHUNK;
    for (let i = Math.floor((x - reach) / CHUNK); i <= Math.floor((x + reach) / CHUNK); i++) for (let j = Math.floor((z - reach) / CHUNK); j <= Math.floor((z + reach) / CHUNK); j++) {
      const k = `${i},${j}`; if (this.cells.has(k)) continue;
      const file = `${Math.floor(i / T)}_${Math.floor(j / T)}`; if (this.city.all.has(file) && !this.city.got.get(file)?.done) continue;
      todo.push([Math.hypot((i + 0.5) * CHUNK - x, (j + 0.5) * CHUNK - z), i, j, k]);
    }
    todo.sort((a, b) => a[0] - b[0]);
    const now = todo.slice(0, budget);
    for (const [, i, j, k] of now) { const g = this.piece(i, j, k); this.cells.set(k, { i, j, g }); this.near.add(g); }
    if (this.cells.size > 90) for (const [k, c] of this.cells) if (Math.max(Math.abs((c.i + 0.5) * CHUNK - x), Math.abs((c.j + 0.5) * CHUNK - z)) > reach + CHUNK * 1.5) { this.near.remove(c.g); c.g.traverse((o) => { o.geometry?.dispose(); if (signs.delete(o.material)) { o.material.map.dispose(); o.material.dispose(); } }); this.cells.delete(k); }
    return now.length;
  }
  piece(i, j, key) {
    const b = new Batch(), out = new Group(), here = this.city.chunks.get(key), rand = rng(i * 7919 + j * 104729 + 17);
    if (here) {
      for (const e of here.edges) this.street(b, e);
      for (const k of here.blocks) this.block(b, k);
      for (const r of here.water) b.flat('water', r.map((q) => q.map((p) => new Vector2(...p))), 0.05);
      for (const l of here.rails) { b.strip('plain', l, 0.62, 0.105, C('#8f8074')); for (const s of [-0.24, 0.24]) b.strip('plain', l.map((p, n) => { const q = l[n + 1] || p, o = l[n + 1] ? p : l[n - 1] || p, a = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [p[0] - ((q[1] - o[1]) / a) * s, p[1] + ((q[0] - o[0]) / a) * s]; }), 0.035, 0.12, C('#4a4650')); }
      for (const [x, z, h] of here.trees) this.tree(b, x, z, Math.max(0.9, Math.min(3.4, h / 4.2)), ['leaf', 'leaf', 'leaf', 'tipa', 'jacaranda'][Math.floor(rand() * 5)], rand);
    }
    for (const g of this.byCell.get(key) || []) out.add(g.casa ? this.cave(b, g) : g.sight ? this.luna(b, g) : this.dojo(b, g));
    if (Math.floor(this.obelisk[0] / CHUNK) === i && Math.floor(this.obelisk[1] / CHUNK) === j) this.needle(b);
    out.add(b.meshes());
    return out;
  }

  /** Roadway, pavements, lines and zebra crossings. */
  street(b, e) {
    if (!e.kind) { b.strip('plain', e.line, e.half, 0.12, C('#a7a2a6')); b.strip('asphalt', e.line, e.half - 0.3, 0.13); b.strip('plain', e.line, 0.08, 0.135, C('#f0cf45')); return; }
    const L = e.line, walk = e.kind === 6, road = Math.max(0.9, e.half - (e.half > 3 ? 1.25 : 1.05)), nodes = this.streets.nodes;
    b.strip('tiles', L, e.half, 0.02);
    if (!walk) b.strip('asphalt', L, road, 0.034 + (6 - e.kind) * 0.0012, e.kind < 4 ? WHITE : C('#dcd7de'));
    for (const v of [e.a, e.b]) { const n = nodes[v]; if (n.out[0][1] !== e) continue; b.disc('tiles', n.x, n.z, n.half * 1.45, 0.0185); const big = Math.max(...n.out.map(([, q]) => (q.kind === 6 ? 0 : q.half))); if (big) b.disc('asphalt', n.x, n.z, Math.max(0.9, big - (big > 3 ? 1.25 : 1.05)), 0.0335); }
    if (walk) return;
    let run = 0; const all = e.long / this.city.unit, skip = [e.a, e.b].map((v) => (nodes[v].out.length > 2 ? nodes[v].half + 0.9 : 0)), white = C('#f2ecdf');
    for (let k = 1; k < L.length; k++) { // the middle line, and the crossings where another street meets it
      const p = L[k - 1], q = L[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.01) continue;
      const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], bit = (f, t, s, w, y, col) => { const A = [p[0] + u[0] * f, p[1] + u[1] * f], B = [p[0] + u[0] * t, p[1] + u[1] * t], n = [-u[1], u[0]]; b.pad('plain', [[A[0] + n[0] * (s + w), A[1] + n[1] * (s + w)], [B[0] + n[0] * (s + w), B[1] + n[1] * (s + w)], [B[0] + n[0] * (s - w), B[1] + n[1] * (s - w)], [A[0] + n[0] * (s - w), A[1] + n[1] * (s - w)]], y, col); };
      if (e.kind < 5 && road > 1.3) for (let f = Math.max(0, skip[0] - run + 1.4); f < Math.min(l, all - skip[1] - run - 1.4); f += 2.4) for (const s of road > 2.2 ? [-road / 3, road / 3] : [0]) bit(f, Math.min(l, f + 1.2), s, 0.035, 0.0455, white);
      if (all > 12) for (const at of [skip[0] && skip[0], skip[1] && all - skip[1]]) if (at && at >= run && at < run + l) for (let s = -road + 0.28; s < road - 0.1; s += 0.42) bit(at - run - 0.42, at - run + 0.42, s, 0.11, 0.0465, white);
      run += l;
    }
  }

  /** A block with the floors that its half plots really have. */
  block(b, k) {
    const { ring, n, m, da, db, turn } = k, rand = rng(Math.round(k.cx * 13) * 7919 + Math.round(k.cz * 13) * 104729), R = ring.map((p) => new Vector2(...p)), c = Math.cos(turn), s = Math.sin(turn);
    b.flat(k.kind === 1 ? 'grass' : 'ground', [R], LOT, k.kind === 1 ? WHITE : k.kind === 2 ? LANDS[0] : C(['#cdc3b1', '#c8bda8', '#c5beb0', '#cbc4a6'][Math.floor(rand() * 4)]));
    b.skirt('tiles', R, 0, LOT);
    if (!k.floors) return;
    if (!k.cleared) this.makeRoom(k);
    const at = (i, j) => { const u = i * da, v = j * db; return [k.x + u * c - v * s, k.z + u * s + v * c]; }, done = new Uint8Array(n * m), pick = (a) => a[Math.floor(rand() * a.length)];
    let built = 0; for (const f of k.floors) if (f !== '0') built++;
    const tight = built / (n * m) > 0.5;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const f = floorsAt(k, i, j); if (!f || done[j * n + i]) continue;
      const side = Math.min(i, n - 1 - i) < Math.min(j, m - 1 - j), big = f > 4 ? 6 : 0, W = big || (side ? 4 : 2), D = big || (side ? 2 : 4); // plots are 8.66 m wide towards the street
      const same = (a, o) => a < n && o < m && !done[o * n + a] && floorsAt(k, a, o) === f;
      let w = 1, d = 1; while (w < W && same(i + w, j)) w++;
      grow: while (d < D) { for (let a = 0; a < w; a++) if (!same(i + a, j + d)) break grow; d++; }
      for (let o = 0; o < d; o++) for (let a = 0; a < w; a++) done[(j + o) * n + i + a] = 1;
      let P = [at(i, j), at(i, j + d), at(i + w, j + d), at(i + w, j)]; const whole = i && j && i + w < n && j + d < m ? true : P.every(([x, z]) => inside(R, x, z)); // turns as the walls ask
      if (!whole) { P = clip(ring, P); if (P.length < 3 || Math.abs(size(P)) < 0.35) continue; if (size(P) > 0) P.reverse(); }
      this.home(b, k, P, f, whole, tight, rand, pick, (x, z) => { const u = x - k.x, v = z - k.z, a = Math.floor((u * c + v * s) / da), o = Math.floor((v * c - u * s) / db); return inside(R, x, z) ? floorsAt(k, a, o) : -1; }, turn);
    }
  }
  /** Takes away the half plots that a place of the guide stands on. */
  makeRoom(k) {
    k.cleared = true;
    const c = Math.cos(k.turn), s = Math.sin(k.turn), far = Math.hypot(k.n * k.da, k.m * k.db) / 2 + 4, mx = k.x + ((k.n * k.da) / 2) * c - ((k.m * k.db) / 2) * s, mz = k.z + ((k.n * k.da) / 2) * s + ((k.m * k.db) / 2) * c;
    const here = this.gyms.filter((g) => !g.casa && Math.hypot(g.x - mx, g.z - mz) < far);
    if (!here.length) return;
    let out = '';
    for (let j = 0; j < k.m; j++) for (let i = 0; i < k.n; i++) {
      const u = (i + 0.5) * k.da, v = (j + 0.5) * k.db, x = k.x + u * c - v * s, z = k.z + u * s + v * c;
      out += here.some((g) => { const dx = x - g.x, dz = z - g.z, f = dx * g.out[0] + dz * g.out[1], r = dx * g.out[1] - dz * g.out[0], R = g.r + 0.62; return Math.abs(r) < R && f > -R && f < 9; }) ? '0' : k.floors[j * k.n + i];
    }
    k.floors = out;
  }
  /** A building over the corners P. look(x, z) tells the floors next door, 0 in a yard and -1 in the street. */
  home(b, k, P, f, whole, tight, rand, pick, look, turn) {
    let cx = 0, cz = 0; for (const p of P) { cx += p[0] / P.length; cz += p[1] / P.length; }
    const r = Math.min(4, Math.max(...P.map((p) => Math.hypot(p[0] - cx, p[1] - cz)))), y = LOT, h = SHOP + (f - 1) + rand() * 0.16, top = y + h, tower = f > 3;
    b.self = [cx, cz, r * 0.7, 0];
    const tint = pick(tower ? TINTS : HOUSES), body = f > 7 && rand() < 0.22 ? 'glass' : pick(AIRY), start = Math.floor(rand() * 2) / 2, open = f > 4 && rand() < 0.75; // some towers keep blind walls over their neighbours
    let front = null;
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.05) return;
      const N = facing(p, q), mx = (p[0] + q[0]) / 2 + N[0] * 0.4, mz = (p[1] + q[1]) / 2 + N[2] * 0.4, by = look(mx, mz);
      if (by > 0) { if (f > 1) { const mid = open && by < f - 1 ? y + SHOP + by - 1 : top; b.wall('party', p, q, y + SHOP - 0.02, mid, N, tint, 0, 0.72, 1); if (mid < top) b.wall(body, p, q, mid, top, N, tint, start, 0.92, 1.05); } return; } // no building is ever cut below its ground floor
      if (by < 0) { const e = this.streets.nearest(mx + N[0], mz + N[2]); front = N; b.wall(e && e.e.kind < 4 ? 'shops' : rand() < 0.16 ? 'shops' : 'doors', p, q, y, y + SHOP, N, WHITE, Math.floor(rand() * 8) / 8, 0.86, 1); } else b.wall('doors', p, q, y, y + SHOP, N, tint, Math.floor(rand() * 4) / 4, 0.8, 0.95);
      if (h > SHOP + 0.2) b.wall(body, p, q, y + SHOP, top, N, tint, start, 0.92, 1.05);
    });
    if (whole && f < 3 && P.length === 4 && rand() < (tight ? 0.16 : 0.75)) this.gable(b, P, cx, cz, top, pick(TILES), tint, rand);
    else {
      const col = pick(FLATS), flat = P.map(([a, c]) => [a, top, c]);
      for (let i = 1; i < P.length - 1; i++) b.tri('roof', flat[0], flat[i], flat[i + 1], [P[0][0] / 2, P[0][1] / 2], [P[i][0] / 2, P[i][1] / 2], [P[i + 1][0] / 2, P[i + 1][1] / 2], [0, 1, 0], col);
      if (P.length === 4 && r > 1.2) { // the stairs and the water tank
        const q = [cx + (P[0][0] - cx) * 0.45, cz + (P[0][1] - cz) * 0.45];
        if (rand() < (tower ? 0.9 : 0.4)) b.box('party', q[0], top, q[1], tower ? 0.95 : 0.6, tower ? 0.6 : 0.4, tower ? 0.8 : 0.5, -turn, tint);
        if (rand() < 0.45) b.box('plain', cx + (P[1][0] - cx) * 0.5, top, cz + (P[1][1] - cz) * 0.5, 0.3, 0.42, 0.3, -turn, pick([TINTS[3], C('#4f7fb5'), C('#d8d6d2')]));
      }
    }
    b.free();
  }
  /** Two slopes of tiles along the longer side. */
  gable(b, P, cx, cz, top, col, tint, rand) {
    const w = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), l = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]), Q = w >= l ? P : [P[1], P[2], P[3], P[0]], short = Math.min(w, l), up = Math.min(1.1, short * 0.24 + rand() * 0.12), mid = (a, c) => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], E = Q.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz); return [cx + (x - cx) * (1 + 0.14 / d), cz + (z - cz) * (1 + 0.14 / d)]; });
    const A = mid(E[0], E[3]), B = mid(E[1], E[2]), G = mid(Q[0], Q[3]), K = mid(Q[1], Q[2]);
    const slope = (p, q, m, k) => { const N = facing(p, q), L = Math.hypot(q[0] - p[0], q[1] - p[1]); b.quad('shingle', [p[0], top - 0.04, p[1]], [q[0], top - 0.04, q[1]], [k[0], top + up, k[1]], [m[0], top + up, m[1]], [0, 0], [L, 0], [L, short * 0.55], [0, short * 0.55], [N[0] * 0.55, 0.84, N[2] * 0.55], col, 0.86, 1.06); };
    slope(E[0], E[1], A, B); slope(E[2], E[3], B, A);
    for (const [p, q, m] of [[Q[1], Q[2], K], [Q[3], Q[0], G]]) b.tri('plain', [p[0], top, p[1]], [q[0], top, q[1]], [m[0], top + up - 0.03, m[1]], [0, 0], [1, 0], [0.5, 1], facing(p, q), tint, 0.9, 0.9, 1);
  }

  tree(b, x, z, s, leaf, rand) {
    const H = 1.25 * s;
    b.box('plain', x, 0, z, 0.08 + s * 0.05, 0.7 * s, 0.08 + s * 0.05, rand() * 3, C('#6b4b38'));
    for (let i = 0; i < 4; i++) {
      const a = i * 0.785 + rand() * 0.4, w = (0.62 + rand() * 0.18) * s, y = 0.5 * s + rand() * 0.1, dx = Math.cos(a) * w, dz = Math.sin(a) * w, lean = (rand() - 0.5) * 0.3;
      b.quad(leaf, [x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx + dz * lean, y + H, z + dz - dx * lean], [x - dx + dz * lean, y + H, z - dz - dx * lean], [0, 0], [1, 0], [1, 1], [0, 1], [0.2, 0.96, 0.2], WHITE, 0.72, 1.1);
    }
    const w = 0.6 * s, y = 1.2 * s;
    b.quad(leaf, [x - w, y, z + w], [x + w, y, z + w], [x + w, y, z - w], [x - w, y, z - w], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], WHITE, 1.05, 1.05);
  }

  /** Measures of a place: r to its right, f towards the street. */
  frame(g) { const [ox, oz] = g.out, turn = Math.atan2(ox, oz), put = (r, f) => [g.x + Math.cos(turn) * r + ox * f, g.z - Math.sin(turn) * r + oz * f]; return { turn, put }; }

  dojo(b, g) {
    const { turn, put } = this.frame(g), kind = kindOf(g), seed = rng(g.i * 31 + 7), tone = ROOFTONES[Math.floor(seed() * 6)], y = 0.16, red = C('#c2352c'), white = C('#f6efdf'), wood = C('#5a3524'), out = g.out;
    const box = (r, h, f, w, t, d, col, tex = 'plain') => { const q = put(r, f); b.box(tex, q[0], h, q[1], w, t, d, turn, col); };
    const ring4 = (w, d, h, f = 0) => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([r, k]) => { const q = put(r, k + f); return [q[0], h, q[1]]; });
    const slope = (A, B, tex, col) => A.forEach((p, i) => { const q = A[(i + 1) % 4], v = B[(i + 1) % 4], w = B[i], n = facing([p[0], p[2]], [q[0], q[2]]), L = Math.hypot(q[0] - p[0], q[2] - p[2]); if (Math.hypot(v[0] - w[0], v[2] - w[2]) < 0.01) b.tri(tex, p, q, v, [0, 0], [L, 0], [L / 2, 0.8], [n[0] * 0.5, 0.86, n[2] * 0.5], col, 0.85, 0.85, 1.08); else b.quad(tex, p, q, v, w, [0, 0], [L, 0], [L, 0.8], [0, 0.8], [n[0] * 0.5, 0.86, n[2] * 0.5], col, 0.85, 1.08); });
    box(0, 0, 0, 2.26, y, 2.26, C('#cfc4b0'), 'tiles');
    const wall = kind === 'dojo' ? C('#f7ecd4') : kind === 'plain' ? C('#e4dccb') : C(['#e9d3b0', '#d8dde4', '#e8c39a'][g.i % 3]), H = kind === 'dojo' ? 0.98 : 1.22, D = 1.8, W = 2;
    box(0, y, -0.12, W, H, D, wall);
    // door with light behind it, and windows
    box(0, y, D / 2 - 0.12, 0.74, 0.78, 0.05, wood); for (const r of [-0.16, 0.16]) box(r, y + 0.05, D / 2 - 0.09, 0.27, 0.68, 0.05, C('#ffe8b0'), 'lamp');
    for (const r of [-0.7, 0.7]) box(r, y + 0.26, D / 2 - 0.12, 0.42, 0.42, 0.05, C('#ffd98a'), 'lamp');
    if (kind === 'dojo') {
      for (const r of [-0.98, -0.46, 0.46, 0.98]) box(r, y, D / 2 - 0.1, 0.09, H, 0.09, wood);
      const h = y + H; slope(ring4(2.75, 2.6, h - 0.1, -0.1), ring4(1.9, 1.7, h + 0.2, -0.1), 'shingle', tone); slope(ring4(1.9, 1.7, h + 0.2, -0.1), ring4(1.35, 0.02, h + 0.86, -0.1), 'shingle', tone);
      box(0, h + 0.82, -0.1, 1.5, 0.1, 0.12, tone); for (const r of [-0.74, 0.74]) box(r, h + 0.86, -0.1, 0.1, 0.2, 0.16, C('#e8b742'));
      for (const r of [-0.62, 0.62]) box(r, y + 0.52, D / 2 + 0.12, 0.16, 0.24, 0.16, C('#ff8a5a'), 'lamp');
    } else {
      const h = y + H; box(0, h, -0.12, W + 0.14, 0.1, D + 0.14, kind === 'plain' ? C('#8a7a6a') : red);
      if (kind === 'plain') { box(0.4, h + 0.1, -0.5, 0.5, 0.3, 0.4, wall); } else if (kind === 'ring') {
        box(0, h + 0.1, -0.12, 1.66, 0.14, 1.5, C('#27508f')); box(0, h + 0.24, -0.12, 1.56, 0.03, 1.4, white);
        const posts = [[-0.76, 0.56], [0.76, 0.56], [0.76, -0.8], [-0.76, -0.8]]; posts.forEach(([r, f], i) => box(r, h + 0.24, f, 0.09, 0.56, 0.09, [red, white, C('#27508f'), white][i]));
        [red, white, C('#27508f')].forEach((col, i) => { const t = h + 0.38 + i * 0.15; box(0, t, 0.56, 1.5, 0.03, 0.03, col); box(0, t, -0.8, 1.5, 0.03, 0.03, col); box(-0.76, t, -0.12, 0.03, 0.03, 1.36, col); box(0.76, t, -0.12, 0.03, 0.03, 1.36, col); });
      } else { // eight sides and a fence
        const R = 0.84, at = (i, k = 1) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return put(Math.sin(a) * R * k, Math.cos(a) * R * k - 0.12); };
        for (let i = 0; i < 8; i++) {
          const p = at(i), q = at(i + 1), n = facing(p, q), m = put(0, -0.12), F = (a, yy) => [a[0], yy, a[1]];
          b.wall('plain', p, q, h + 0.1, h + 0.28, n, C('#22202a')); b.tri('plain', F(m, h + 0.28), F(p, h + 0.28), F(q, h + 0.28), [0, 0], [1, 0], [1, 1], [0, 1, 0], i % 2 ? white : C('#e9dfca'));
          b.wall('fence', p, q, h + 0.28, h + 0.78, n, WHITE, 0, 1, 1); b.box('plain', p[0], h + 0.26, p[1], 0.07, 0.58, 0.07, turn, red);
        }
      }
    }
    // the colour of the board says how sure the entry is
    const [back, gold] = g.v === 2 ? ['#7d1f26', '#f7d775'] : g.v === 1 ? ['#1f3b73', '#ffe9b0'] : ['#4a464e', '#e8e0d2'], out3 = new Group();
    out3.add(hang(put, out, 1.9, y + 0.8, y + 1.2, [[1, D / 2 - 0.05], [-1, -D / 2 - 0.15]], board(g.n, back, gold)));
    return out3;
  }

  /**
   * La Cueva as it is: the ground floor of a pale building on the corner of Gaona and Bolivia, with a kiosk next door.
   * r = 1.9 is the corner and f = 1.9 the line of Gaona. Everything over the low walls is the lid, which goes away
   * when the walker comes in, so that the class can be seen.
   */
  cave(b, g) {
    const { turn, put } = this.frame(g), out = new Group(), lid = new Batch(), SKEW = 0.24, F = 1.9, B = -3.7, L = -3.55, y = 0.12, H = 2.6, TOP = 9.9;
    const box = (x, h, f, w, t, d, col, tex = 'plain', to = lid) => { const q = put(x, f); to.box(tex, q[0], h, q[1], w, t, d, turn, C(col)); }, low = (...a) => box(...a.slice(0, 7), a[7] || 'plain', b);
    const side = (f) => 1.9 + (F - f) * SKEW, shape = (k) => [put(L - k, F + k), put(1.62 + k, F + k), put(1.9 + k, F - 0.28 + k), put(side(B) + k, B - k), put(L - k, B - k)];
    const walls = (to, P, tex, h0, h1, col, u = 0) => P.forEach((p, i) => { const q = P[(i + 1) % P.length], w = Array.isArray(tex) ? tex[i] : tex; if (w) to.wall(w, p, q, h0, h1, facing(p, q), C(col), u, 0.88, 1.03); });
    const cap = (to, P, tex, h, col) => to.flat(tex, [P.map((p) => new Vector2(...p))], h, C(col));
    // inside: the tatami, the bags and the sign at the back
    const P = shape(0); cap(b, P, 'tiles', 0.12, '#cfc4b0'); walls(b, P, 'pebbles', 0, 0.5, '#ffffff');
    for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) low(-1.375 + i * 0.55, 0.12, -1.85 + j * 0.55, 0.54, 0.07, 0.54, i > 0 && i < 5 && j > 0 && j < 6 ? '#c2352c' : '#27508f');
    low(-1.78, 0.12, -0.9, 0.08, 0.9, 5.4, '#8a857d'); low(0.1, 0.12, -2.35, 3.7, 2.3, 0.1, '#3a3b40');
    for (const x of [-1.2, 1.4]) { low(x, 0.12, -1.7, 0.1, 1.3, 0.1, '#3a2a26'); low(x, 0.55, -1.7, 0.3, 0.78, 0.3, '#22202a'); low(x, 0.8, -1.7, 0.31, 0.1, 0.31, '#b8302c'); }
    out.add(hang(put, g.out, 3.06, 1.2, 2.22, [[1, -2.28]], caveSign()));
    // the ground floor: the kiosk, a dark door, small stones and the front of the dojo
    walls(lid, P, [null, 'pebbles', 'pebbles', 'party', 'party'], 0.5, H, '#ffffff'); { const p = put(L, F), q = put(1.62, F); lid.wall('pebbles', p, q, 0.12, H, [g.out[0], 0, g.out[1]], WHITE, 0, 0.9, 1); }
    box(-2.75, y, F, 1.35, 1.5, 0.05, '#ffffff', 'shops'); box(-2.75, y + 1.45, F + 0.12, 1.5, 0.12, 0.3, '#2f7a4a'); box(-1.62, y, F, 0.44, 1.6, 0.05, '#26262b');
    box(0.2, y + 1.6, F + 0.02, 3.4, 0.9, 0.1, '#7b756e');
    box(-0.67, y, F + 0.02, 0.14, 1.42, 0.08, '#d9763a'); // the orange post
    box(0.04, y, F, 1.36, 1.6, 0.08, '#17181b'); box(0.04, y + 0.06, F + 0.02, 1.16, 1.04, 0.07, '#7d97a6', 'lamp'); box(0.04, y + 1.14, F + 0.02, 1.16, 0.2, 0.07, '#52616c');
    for (const x of [-0.56, 0.04, 0.64]) box(x, y, F + 0.05, 0.05, 1.36, 0.06, '#17181b');
    for (let i = 0; i < 8; i++) box(-0.5 + i * 0.155, y + 1.42 + (i % 2) * 0.06, F + 0.06, 0.13, 0.035, 0.03, '#b9b3aa'); // the grille, rolled up
    box(0.04, y + 1.36, F + 0.06, 1.3, 0.06, 0.05, '#3c3a3a');
    for (const x of [-0.26, 0.34]) { box(x, y + 0.24, F + 0.08, 0.36, 0.5, 0.02, '#1d1e22'); box(x, y + 0.62, F + 0.09, 0.28, 0.07, 0.02, '#f6f3ea'); for (let i = 0; i < 4; i++) box(x, y + 0.31 + i * 0.07, F + 0.09, 0.24 - (i % 2) * 0.06, 0.025, 0.02, '#c9c5bc'); }
    // along Bolivia, dark shutters between the stones
    for (let i = 0; i < 4; i++) { const f0 = 1.2 - i * 1.25, p = put(side(f0) + 0.02, f0), q = put(side(f0 - 0.8) + 0.02, f0 - 0.8); lid.wall('plain', p, q, 0.12, 1.75, facing(p, q), C('#3b3836'), 0, 0.85, 1); }
    // the flats: windows with shutters over Gaona, balconies with green cloth over Bolivia
    const Q = shape(0.14);
    walls(lid, Q, ['modern', 'plain', 'modern', 'party', 'party'], H, TOP, '#fbf7ec'); cap(lid, Q, 'roof', TOP, '#d8d6d2'); cap(lid, Q.slice().reverse(), 'plain', H, '#b9b2a4');
    for (let h = H; h < TOP - 0.5; h++) for (const f of [0.75, -2.3]) {
      const x = side(f) + 0.36, green = Math.round(h) % 2 || f < 0;
      box(x, h, f, 0.44, 0.07, 1.25, '#efeadd'); box(x + 0.2, h + 0.07, f, 0.03, 0.36, 1.2, green ? '#1f7f5c' : '#3a3d40'); for (const k of [-0.6, 0.6]) box(x, h + 0.07, f + k, 0.42, 0.36, 0.03, green ? '#1f7f5c' : '#3a3d40');
      box(side(f) + 0.13, h + 0.07, f, 0.04, 0.72, 0.8, '#40505a');
    }
    for (let h = H + 0.5; h < TOP; h += 2) box(-1.05, h, F + 0.2, 0.26, 0.2, 0.14, '#e9ecec'); // air conditioners
    box(-0.6, TOP, -1.4, 1.5, 0.75, 1.3, '#e6dfd0', 'party');
    this.lid = new Group(); this.lid.add(lid.meshes(), hang(put, g.out, 2.86, y + 1.58, y + 2.5, [[1, F + 0.13]], caveSign())); out.add(this.lid);
    // on the pavement: the tree and the traffic lights
    const t = put(-4.3, 2.75); this.tree(b, t[0], t[1], 1.35, 'leaf', rng(9));
    low(1.75, 0, 2.85, 0.07, 2.5, 0.07, '#23354a'); low(1.75, 2.1, 2.92, 0.17, 0.44, 0.12, '#17181b'); [['#e5392f', 2.4], ['#5a4a1c', 2.27], ['#1f4a30', 2.14]].forEach(([c, h]) => low(1.75, h, 2.99, 0.1, 0.1, 0.02, c));
    return out;
  }

  luna(b, g) { // the hall where Argentine boxing grew up
    const { turn, put } = this.frame(g), out = new Group(), box = (x, h, f, w, t, d, col, tex = 'plain') => { const q = put(x, f); b.box(tex, q[0], h, q[1], w, t, d, turn, C(col)); };
    box(0, 0, 0, 3.9, 0.12, 3.7, '#cfc4b0', 'tiles'); box(0, 0.12, 0, 3.6, 1.75, 3.4, '#efe6d2'); for (let i = 0; i < 7; i++) box(-1.5 + i * 0.5, 0.3, 1.71, 0.26, 1.2, 0.04, '#ffd98a', 'lamp');
    for (let i = 0; i < 6; i++) box(0, 1.87 + i * 0.14, 0, 3.5 - i * i * 0.075, 0.14, 3.3 - i * 0.1, i % 2 ? '#b9c0c6' : '#a9b1b8');
    out.add(hang(put, g.out, 2.6, 1.55, 2.1, [[1, 1.76], [-1, -1.74]], board('LUNA PARK', '#27508f', '#ffe9b0'))); return out;
  }
  needle(b) { // 67.5 metres, as the real one
    const [x, z] = this.obelisk, c = C('#f6f1e6'), step = (w0, w1, y0, y1) => { const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; P.forEach((p, i) => { const q = P[(i + 1) % 4], n = [-(q[1] - p[1]) / 2, 0.05, (q[0] - p[0]) / 2]; b.quad('plain', [x + p[0] * w0, y0, z + p[1] * w0], [x + q[0] * w0, y0, z + q[1] * w0], [x + q[0] * w1, y1, z + q[1] * w1], [x + p[0] * w1, y1, z + p[1] * w1], [0, 0], [1, 0], [1, 4], [0, 4], n, c, 0.86, 1.04); }); };
    b.box('grass', x, 0.05, z, 9, 0.12, 9); b.box('plain', x, 0.17, z, 4.4, 0.3, 4.4, 0, c); step(1.15, 0.62, 0.47, 21); step(0.62, 0.05, 21, 22.5);
  }
}
