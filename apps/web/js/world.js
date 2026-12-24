// Buenos Aires and its surroundings as a scale model: real avenues, rivers and parks, a dojo for every
// place of the guide, and houses that fill the blocks. It is built in pieces around the walker.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, OctahedronGeometry, Mesh, MeshDepthMaterial, MeshLambertMaterial, RGBADepthPacking, ShapeUtils, Vector2,
} from '../vendor/three.min.js';
import { canvas, rng, texture, toTexture } from './textures.js';
import { Clay } from './clay.js';

const CELL = 40, TILE = 160, DEEP = 14, SHOP = 0.8;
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
      float ahead = dot(aSelf.zw, uCam);
      float k = smoothstep(0.7, 1.9, ahead) * (1.0 - smoothstep(3.5, 5.0, ahead));
      vec2 away = aSelf.xy - uHero;
      float a = dot(away, uCam), b = abs(away.x * uCam.y - away.y * uCam.x);
      k = max(k, smoothstep(0.2, 1.4, a) * (1.0 - smoothstep(8.0, 11.0, a)) * (1.0 - smoothstep(3.0, 6.0, b)));
      transformed.y = min(transformed.y, mix(30.0, ${(SHOP + LOT).toFixed(2)}, pow(k * uCut, 0.35)));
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
const clayMat = new MeshLambertMaterial({ vertexColors: true });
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

export class World {
  constructor(map, streets, gyms) {
    Object.assign(this, { map, streets, gyms, group: new Group(), near: new Group(), cells: new Map(), taken: new Map(), byCell: new Map() });
    this.region = map.region.map((r) => new Area(r));
    this.zones = map.zones.flatMap((z, i) => z.r.map((r) => new Area(r, { name: z.n, caba: !!z.caba, i })));
    this.lakes = map.lakes.map((r) => new Area(r)); this.parks = map.parks.map((r) => new Area(r));
    for (const [list, what] of [[this.lakes, 'lakes'], [this.parks, 'parks']]) for (const a of list) for (let x = Math.floor(a.x0 / CELL); x <= Math.floor(a.x1 / CELL); x++) for (let z = Math.floor(a.z0 / CELL); z <= Math.floor(a.z1 / CELL); z++) this.at(x, z)[what].push(a);
    for (const g of gyms) this.at(Math.floor(g.x / CELL), Math.floor(g.z / CELL)).gyms.push(g);
    this.obelisk = map.obelisco.map((v) => v / 10);
    this.group.add(this.near);
    this.base();
  }
  at(i, j) { const k = `${i},${j}`; if (!this.byCell.has(k)) this.byCell.set(k, { lakes: [], parks: [], gyms: [] }); return this.byCell.get(k); }
  zoneAt(x, z) { return this.zones.find((a) => a.has(x, z)) || null; }
  onLand(x, z) { return this.region.some((a) => a.has(x, z)); }
  /** 0 is open country and 40 the centre of the city, from how many shops and places there are. */
  dense(x, z) {
    const d = this.map.dens, u = (x - d.x / 10) / d.c - 0.5, v = (z - d.z / 10) / d.c - 0.5, i = Math.floor(u), j = Math.floor(v), at = (a, b) => (a < 0 || b < 0 || a >= d.w || b >= d.h ? 0 : d.d.charCodeAt(b * d.w + a) - 48);
    return (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
  }

  /** What is always there: the land, the water, the parks and the avenues. */
  base() {
    const b = new Batch();
    for (const a of this.region) { b.flat('ground', a.rings, -0.03, LANDS[0]); a.rings.forEach((r, i) => b.skirt('earth', r, -DEEP, -0.03, WHITE, i > 0, 0.45)); }
    for (const r of this.map.river) { const rings = r.map(pairs); b.flat('water', rings, -1.2); rings.forEach((q, i) => b.skirt('deep', q, -DEEP, -1.2, WHITE, i > 0, 0.4)); }
    for (const a of this.zones) b.flat('ground', a.rings, 0, a.caba ? [C('#cbbd98'), C('#c1b796'), C('#d2c4a0'), C('#c8b48e')][a.i % 4] : LANDS[a.i % 8]);
    for (const a of this.parks) b.flat('grass', a.rings, 0.012);
    for (const a of this.lakes) b.flat('water', a.rings, 0.018);
    for (const l of this.map.streams) b.strip('water', pairs(l).map((p) => [p.x, p.y]), 0.7, 0.018);
    this.group.add(b.meshes(false));
    // The avenues go in large tiles, so that only the ones in sight are drawn.
    const tiles = new Map(), tile = (x, z) => { const k = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`; if (!tiles.has(k)) tiles.set(k, new Batch()); return tiles.get(k); }, wide = new Batch();
    for (const e of this.streets.edges) {
      const m = e.line[e.line.length >> 1], t = tile(...m), spur = e.kind === 4, bright = e.kind < 2 ? C('#ffffff') : C('#d9d4dc');
      t.strip('tiles', e.line, e.half, 0.02 + e.kind * 0.0005); t.strip('asphalt', e.line, e.half - (spur ? 0.16 : 0.3), 0.034 + (4 - e.kind) * 0.001, bright);
      if (e.kind < 2) t.strip('plain', e.line, 0.03, 0.045, C('#f0cf45')); else if (e.kind === 2) t.strip('plain', e.line, 0.022, 0.045, C('#f4ead0'));
      if (e.kind < 3) wide.strip('plain', e.line, e.kind < 2 ? 3.6 : 2.2, 0.3, C(e.kind < 2 ? '#fff3c4' : '#efe2c4'));
    }
    for (const n of this.streets.nodes) { const big = n.out.reduce((a, [, e]) => (e.half > a.half ? e : a), { half: 0 }); if (!big.half || big.kind === 4) continue; const t = tile(n.x, n.z); t.disc('tiles', n.x, n.z, big.half, 0.0215); t.disc('asphalt', n.x, n.z, big.half - 0.3, 0.0375, C('#d9d4dc')); }
    this.roads = new Group(); for (const t of tiles.values()) this.roads.add(t.meshes(false)); this.group.add(this.roads);
    this.wide = wide.meshes(false); this.wide.traverse((o) => { o.receiveShadow = false; }); this.wide.visible = false; this.group.add(this.wide);
    this.edges = new Batch(); // the borders of the zones, only for the far view
    for (const a of this.zones) if (!a.caba) for (const r of a.rings) this.edges.strip('plain', [...r, r[0]].map((p) => [p.x, p.y]), 0.9, 0.2, C('#8a6a44'));
    this.borders = this.edges.meshes(false); this.borders.visible = false; this.group.add(this.borders);
  }

  /** Builds the pieces near a point, a few at a time, and forgets the ones left behind. */
  build(x, z, reach, budget) {
    const todo = [];
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) { const k = `${i},${j}`; if (!this.cells.has(k)) todo.push([Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z), i, j, k]); }
    todo.sort((a, b) => a[0] - b[0]);
    const now = todo.slice(0, budget);
    for (const [, i, j, k] of now) { const g = this.piece(i, j); this.cells.set(k, { i, j, g }); this.near.add(g); }
    if (this.cells.size > 70) for (const [k, c] of this.cells) if (Math.max(Math.abs((c.i + 0.5) * CELL - x), Math.abs((c.j + 0.5) * CELL - z)) > reach + CELL * 2.5) { this.near.remove(c.g); c.g.traverse((o) => { o.geometry?.dispose(); if (signs.delete(o.material)) { o.material.map.dispose(); o.material.dispose(); } }); this.cells.delete(k); this.taken.delete(k); }
    return now.length;
  }
  clear(x, z, r) {
    for (const s of this.streets.cells.get(`${Math.floor(x / 10)},${Math.floor(z / 10)}`) || []) { const dx = s.q[0] - s.p[0], dz = s.q[1] - s.p[1], t = Math.max(0, Math.min(1, ((x - s.p[0]) * dx + (z - s.p[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(s.p[0] + dx * t - x, s.p[1] + dz * t - z) < s.e.half + r) return false; }
    if (Math.hypot(x - this.obelisk[0], z - this.obelisk[1]) < 1.7 + r) return false;
    return true;
  }
  piece(i, j) {
    const b = new Batch(), rand = rng(i * 7919 + j * 104729 + 17), x0 = i * CELL, z0 = j * CELL, cx = x0 + CELL / 2, cz = z0 + CELL / 2, here = this.at(i, j), out = new Group(), mine = [];
    this.taken.set(`${i},${j}`, mine);
    const about = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) about.push([this.byCell.get(`${i + a},${j + c}`)?.gyms || [], this.taken.get(`${i + a},${j + c}`) || []]);
    const gyms = about.flatMap((q) => q[0]), others = about.flatMap((q) => (q[1] === mine ? [] : q[1]));
    // The blocks follow the avenues around them.
    let sx = 0, sz = 0;
    for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) for (const s of this.streets.cells.get(`${Math.floor((x0 + a * 10) / 10)},${Math.floor((z0 + c * 10) / 10)}`) || []) if (s.e.kind < 4) { const q = Math.atan2(s.q[0] - s.p[0], s.q[1] - s.p[1]) * 4, l = Math.hypot(s.q[0] - s.p[0], s.q[1] - s.p[1]); sx += Math.cos(q) * l; sz += Math.sin(q) * l; }
    const turn = sx || sz ? Math.atan2(sz, sx) / 4 : 0.6, c = Math.cos(turn), s = Math.sin(turn), LOTW = 1.72, PITCH = LOTW * 2 + 0.95, n = Math.ceil((CELL * 0.71) / PITCH) + 1;
    const lots = [];
    for (let u = -n; u <= n; u++) for (let v = -n; v <= n; v++) for (const du of [0, 1]) for (const dv of [0, 1]) {
      const p = u * PITCH + (du - 0.5) * LOTW, q = v * PITCH + (dv - 0.5) * LOTW, x = cx + p * c + q * s, z = cz - p * s + q * c;
      if (x < x0 || x >= x0 + CELL || z < z0 || z >= z0 + CELL || !this.onLand(x, z)) continue;
      lots.push([x, z, du, dv]);
    }
    for (const [x, z, du, dv] of lots) {
      const d = this.dense(x, z), park = here.parks.some((a) => a.has(x, z)), wet = here.lakes.some((a) => a.has(x, z)), r = rand();
      if (wet || !this.clear(x, z, park || d < 9 ? 0.6 : 0.88) || gyms.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + (park ? 0.7 : 0.95)) || others.some((o) => Math.hypot(o[0] - x, o[1] - z) < 1.6)) continue;
      if (park) { if (r < 0.34) this.tree(b, x + (rand() - 0.5), z + (rand() - 0.5), 0.9 + rand() * 0.7, ['leaf', 'leaf', 'tipa', 'jacaranda'][Math.floor(rand() * 4)], rand); continue; }
      const built = Math.max(0, Math.min(0.97, (d - 5) / 17));
      if (r > built) { if (rand() < 0.12 + d * 0.012) this.tree(b, x, z, 0.8 + rand() * 0.6, ['leaf', 'leaf', 'leaf', 'tipa'][Math.floor(rand() * 4)], rand); continue; }
      mine.push([x, z]);
      const P = corners(x, z, LOTW + 0.02, LOTW + 0.02, turn), pave = d > 20;
      b.pad('asphalt', corners(x, z, LOTW + 0.96, LOTW + 0.96, turn), 0.008, C('#cfc9cf'));
      P.forEach((p, k) => { const q = P[(k + 1) % 4]; b.wall('tiles', p, q, 0, LOT, facing(p, q), WHITE); }); b.pad(pave ? 'tiles' : 'grass', P, LOT);
      this.home(b, x, z, turn, d, rand, du, dv);
    }
    for (const g of here.gyms) out.add(g.casa ? this.cave(b, g) : g.sight ? this.luna(b, g) : this.dojo(b, g));
    if (Math.floor(this.obelisk[0] / CELL) === i && Math.floor(this.obelisk[1] / CELL) === j) this.needle(b);
    out.add(b.meshes());
    return out;
  }

  home(b, x, z, turn, d, rand, du, dv) {
    const near = this.streets.nearest(x, z);
    b.self = [x, z, near && near.e.kind < 4 ? x - near.x : -9, near && near.e.kind < 4 ? z - near.z : -9];
    const tall = Math.max(0, d - 22) / 18, tower = rand() < tall * 0.8, h = tower ? 1.5 + rand() ** 1.6 * (1.2 + tall * 4.2) : 0.72 + (rand() < 0.35 ? 0.55 : 0) + rand() * 0.15, y = LOT, w = d > 24 ? 1.6 : 1.12 + rand() * 0.4, l = d > 24 ? 1.6 : 1.12 + rand() * 0.4;
    const P = corners(x, z, w, l, turn), pick = (a) => a[Math.floor(rand() * a.length)], tint = pick(tower ? TINTS : HOUSES), ground = near && near.d < 3.4 && d > 18 ? 'shops' : 'doors', body = tower && h > 3.4 && rand() < 0.35 ? 'glass' : pick(AIRY), low = Math.min(SHOP, h);
    P.forEach((p, k) => {
      const q = P[(k + 1) % 4], N = facing(p, q), inner = d > 24 && ((k === 0 && !dv) || (k === 2 && dv) || (k === 1 && !du) || (k === 3 && du));
      if (inner) { const shut = h < 1.7 || rand() < 0.25 ? h : 1.3; b.wall('party', p, q, y, y + shut, N, tint, 0, 0.7, 1); if (shut < h) b.wall(body, p, q, y + shut, y + h, N, tint, 0, 0.92, 1.05); return; }
      b.wall(ground, p, q, y, y + low, N, ground === 'doors' ? tint : WHITE, Math.floor(rand() * 4) / 4, 0.86, 1);
      if (h > low + 0.05) b.wall(body, p, q, y + low, y + h, N, tint, Math.floor(rand() * 2) / 2, 0.92, 1.05);
    });
    const top = y + h;
    if (!tower && (d < 27 || rand() < 0.5)) { // two slopes of tiles, along the longer side
      const along = w >= l, E = corners(x, z, w + 0.2, l + 0.2, turn), col = pick(TILES), up = 0.42 + rand() * 0.16, mid = (a, c) => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], [A, B] = along ? [mid(E[0], E[3]), mid(E[1], E[2])] : [mid(E[0], E[1]), mid(E[3], E[2])];
      const [G, H] = along ? [mid(P[0], P[3]), mid(P[1], P[2])] : [mid(P[0], P[1]), mid(P[3], P[2])];
      const slope = (p, q, m, k) => { const N = facing(p, q), L = Math.hypot(q[0] - p[0], q[1] - p[1]); b.quad('shingle', [p[0], top - 0.04, p[1]], [q[0], top - 0.04, q[1]], [k[0], top + up, k[1]], [m[0], top + up, m[1]], [0, 0], [L, 0], [L, 0.9], [0, 0.9], [N[0] * 0.55, 0.84, N[2] * 0.55], col, 0.86, 1.06); };
      const gable = (p, q, m) => { b.tri('plain', [p[0], top, p[1]], [q[0], top, q[1]], [m[0], top + up - 0.03, m[1]], [0, 0], [1, 0], [0.5, 1], facing(p, q), tint, 0.9, 0.9, 1); };
      if (along) { slope(E[0], E[1], A, B); slope(E[2], E[3], B, A); gable(P[1], P[2], H); gable(P[3], P[0], G); } else { slope(E[1], E[2], A, B); slope(E[3], E[0], B, A); gable(P[0], P[1], G); gable(P[2], P[3], H); }
      if (rand() < 0.3) { const q = corners(x, z, w * 0.5, l * 0.5, turn)[2]; b.box('plain', q[0], top + 0.1, q[1], 0.16, 0.5, 0.16, turn, C('#a86a50')); }
    } else {
      b.quad('roof', ...P.map(([a, c]) => [a, top, c]), [0, 0], [w / 2, 0], [w / 2, l / 2], [0, l / 2], [0, 1, 0], pick(FLATS));
      if (rand() < 0.65) { b.box('party', x + (rand() - 0.5) * 0.5, top, z + (rand() - 0.5) * 0.5, 0.44, 0.28, 0.38, turn, tint); b.box('plain', x + (rand() - 0.5) * 0.4, top, z + (rand() - 0.5) * 0.4, 0.22, 0.36, 0.22, turn, TINTS[3]); }
    }
    b.free();
  }

  tree(b, x, z, s, leaf, rand) {
    b.box('plain', x, 0, z, 0.09, 0.8 * s, 0.09, rand() * 3, C('#6b4b38'));
    for (let i = 0; i < 4; i++) {
      const a = i * 0.785 + rand() * 0.4, w = (0.62 + rand() * 0.18) * s, y = 0.6 * s + rand() * 0.12, dx = Math.cos(a) * w, dz = Math.sin(a) * w, lean = (rand() - 0.5) * 0.3;
      b.quad(leaf, [x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx + dz * lean, y + 1.25 * s, z + dz - dx * lean], [x - dx + dz * lean, y + 1.25 * s, z - dz - dx * lean], [0, 0], [1, 0], [1, 1], [0, 1], [0.2, 0.96, 0.2], WHITE, 0.72, 1.1);
    }
    const w = 0.6 * s, y = 1.3 * s;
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

  /** La Cueva: a mountain with a lit cave, tatami in front and red flags. */
  cave(b, g) {
    const { turn, put } = this.frame(g), k = new Clay(), r = rng(5), out = new Group(), rock = ['#7d7480', '#8d8390', '#6d6572', '#9a8f98'];
    const ball = (x, y, f, s, col, more) => { const q = put(x, f); k.add(new OctahedronGeometry(1, 1), { at: [q[0], y, q[1]], size: s, turn: [r() * 3, r() * 3, r() * 3], color: col, shade: (v) => 0.78 + v * 0.3, ...more }); };
    for (let i = 0; i < 46; i++) { const a = (i / 45) * Math.PI, R = 1.62 + r() * 0.5, f = -0.55 - r() * 1.5; ball(Math.cos(a) * R, Math.max(0.15, Math.sin(a) * (R + 0.15)), f, 0.46 + r() * 0.26, rock[i % 4]); }
    for (let i = 0; i < 26; i++) ball((r() - 0.5) * 3.2, 1.2 + r() * 1.1, -0.9 - r() * 1.2, 0.5 + r() * 0.3, rock[i % 4]);
    for (let i = 0; i < 9; i++) ball((r() - 0.5) * 1.5, 2.45 + r() * 0.75, -1.3 - r() * 0.5, 0.42 + r() * 0.2, i % 3 ? '#a79ca6' : '#f3f1f6'); // the peak
    for (let i = 0; i < 12; i++) ball((r() < 0.5 ? -1 : 1) * (1.2 + r() * 0.9), 0.3 + r() * 1.7, -0.3 - r() * 0.6, [0.2, 0.12, 0.2], '#6f9a4a');
    const box = (x, h, f, w, t, d, col, tex = 'plain') => { const q = put(x, f); b.box(tex, q[0], h, q[1], w, t, d, turn, C(col)); };
    box(0, 0, 0, 4.5, 0.12, 4.5, '#cfc4b0', 'tiles'); box(0, 0.12, -1.45, 2.7, 1.9, 0.1, '#ffb257', 'lamp');
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) box(-1.375 + i * 0.55, 0.12, -1.1 + j * 0.55, 0.54, 0.07, 0.54, i > 0 && i < 5 && j > 0 && j < 4 ? '#c2352c' : '#27508f');
    for (const x of [-1.95, 1.95]) { box(x, 0.12, 1.75, 0.1, 2.5, 0.1, '#5a3524'); box(x + (x > 0 ? -0.28 : 0.28), 1.35, 1.75, 0.5, 1.15, 0.03, '#b8302c'); box(x + (x > 0 ? -0.28 : 0.28), 1.75, 1.77, 0.3, 0.3, 0.03, '#f7d775'); }
    for (const x of [-1.55, 1.55]) { box(x, 0.12, 0.35, 0.1, 1.3, 0.1, '#3a2a26'); box(x, 0.55, 0.35, 0.3, 0.78, 0.3, '#22202a'); box(x, 0.8, 0.35, 0.31, 0.1, 0.31, '#b8302c'); } // bags to hit
    const m = new Mesh(k.geometry(), clayMat); m.castShadow = m.receiveShadow = true; out.add(m);
    out.add(hang(put, g.out, 2.9, 1.95, 2.72, [[1, 0.12], [-1, -2.35]], board('La Cueva Dojo', '#1b1420', '#ffcf5a', 512, 136)));
    return out;
  }

  luna(b, g) { // the hall where Argentine boxing grew up
    const { turn, put } = this.frame(g), out = new Group(), box = (x, h, f, w, t, d, col, tex = 'plain') => { const q = put(x, f); b.box(tex, q[0], h, q[1], w, t, d, turn, C(col)); };
    box(0, 0, 0, 3.9, 0.12, 3.7, '#cfc4b0', 'tiles'); box(0, 0.12, 0, 3.6, 1.75, 3.4, '#efe6d2'); for (let i = 0; i < 7; i++) box(-1.5 + i * 0.5, 0.3, 1.71, 0.26, 1.2, 0.04, '#ffd98a', 'lamp');
    for (let i = 0; i < 6; i++) box(0, 1.87 + i * 0.14, 0, 3.5 - i * i * 0.075, 0.14, 3.3 - i * 0.1, i % 2 ? '#b9c0c6' : '#a9b1b8');
    out.add(hang(put, g.out, 2.6, 1.55, 2.1, [[1, 1.76], [-1, -1.74]], board('LUNA PARK', '#27508f', '#ffe9b0'))); return out;
  }
  needle(b) {
    const [x, z] = this.obelisk, c = C('#f6f1e6'), step = (w0, w1, y0, y1) => { const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; P.forEach((p, i) => { const q = P[(i + 1) % 4], n = [-(q[1] - p[1]) / 2, 0.05, (q[0] - p[0]) / 2]; b.quad('plain', [x + p[0] * w0, y0, z + p[1] * w0], [x + q[0] * w0, y0, z + q[1] * w0], [x + q[0] * w1, y1, z + q[1] * w1], [x + p[0] * w1, y1, z + p[1] * w1], [0, 0], [1, 0], [1, 4], [0, 4], n, c, 0.86, 1.04); }); };
    b.box('grass', x, 0.05, z, 2.6, 0.08, 2.6); b.box('plain', x, 0.13, z, 1.3, 0.16, 1.3, 0, c); step(0.42, 0.3, 0.28, 6.4); step(0.3, 0.03, 6.4, 7);
  }
}
