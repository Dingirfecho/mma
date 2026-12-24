// The real city, in files of 1200 metres that are fetched as the walker gets near: streets with their names,
// blocks with the floors of every half plot, trees and water. See scripts/build_city.py.
import { Streets } from './graph.js';

export const CHUNK = 50; // units: what the world builds at a time
const FLOORS = (c) => (c < 92 ? c - 48 : c - 49);

export class City {
  constructor(about) {
    Object.assign(this, { unit: about.unit, tile: about.tile, all: new Set(about.tiles), got: new Map(), chunks: new Map(), streets: new Streets(about.unit) });
  }
  around(x, z, r) {
    const T = this.tile, out = [];
    for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((z - r) / T); j <= Math.floor((z + r) / T); j++) if (this.all.has(`${i}_${j}`)) out.push(`${i}_${j}`);
    return out;
  }
  /** Asks for the files around a point. The promise is kept once they are all in. */
  want(x, z, r) { return Promise.all(this.around(x, z, r).map((k) => this.fetch(k))); }
  has(x, z, r) { return this.around(x, z, r).every((k) => this.got.get(k)?.done); }
  fetch(k) {
    const old = this.got.get(k);
    if (old) return old.wait;
    const it = { done: false, wait: null };
    it.wait = (async () => {
      try {
        const r = await fetch(`data/ciudad/${k}.bin`);
        if (!r.ok) throw Error(k);
        const raw = new Uint8Array(await r.arrayBuffer());
        const text = raw[0] === 0x1f && raw[1] === 0x8b ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(raw);
        this.add(k, await text.json()); it.done = true; this.fresh = true;
      } catch (e) { console.warn('city', k, e); setTimeout(() => this.got.delete(k), 4000); }
    })();
    this.got.set(k, it);
    return it.wait;
  }
  chunk(x, z) { const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`; if (!this.chunks.has(k)) this.chunks.set(k, { blocks: [], edges: [], trees: [], water: [], rails: [] }); return this.chunks.get(k); }
  add(k, d) {
    const [i, j] = k.split('_').map(Number), ox = i * this.tile * 10, oz = j * this.tile * 10, move = (a) => a.map((v, n) => v + (n % 2 ? oz : ox));
    for (const [kind, name, half, ...line] of d.e) {
      const l = move(line), m = l.length >> 2 << 1;
      const e = kind ? this.streets.add(d.n[name], kind, half / 10, l) : { kind, name: d.n[name], half: half / 10, line: pairs(l) };
      this.chunk(l[m] / 10, l[m + 1] / 10).edges.push(e);
    }
    for (const [kind, turn, x, z, n, m, da, db, floors, ring] of d.b) {
      const r = pairs(move(ring)); let cx = 0, cz = 0; for (const p of r) { cx += p[0] / r.length; cz += p[1] / r.length; }
      this.chunk(cx, cz).blocks.push({ kind, turn: turn / 1000, x: (x + ox) / 10, z: (z + oz) / 10, n, m, da: da / 1000, db: db / 1000, floors, ring: r, cx, cz });
    }
    for (let q = 0; q < d.t.length; q += 3) { const x = (d.t[q] + ox) / 10, z = (d.t[q + 1] + oz) / 10; this.chunk(x, z).trees.push([x, z, d.t[q + 2]]); }
    for (const rings of d.w) { const r = rings.map((a) => pairs(move(a))); this.chunk(r[0][0][0], r[0][0][1]).water.push(r); }
    for (const l of d.r) { const r = pairs(move(l)); this.chunk(r[0][0], r[0][1]).rails.push(r); }
  }
}
const pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
export const floorsAt = (b, i, j) => (i < 0 || j < 0 || i >= b.n || j >= b.m || !b.floors ? 0 : FLOORS(b.floors.charCodeAt(j * b.n + i)));
