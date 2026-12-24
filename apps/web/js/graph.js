// The street network: distances on foot, routes and where one can stand.
// Lengths are in metres; positions are in map units.
export class Streets {
  constructor(map) {
    this.unit = map.unit;
    this.names = map.names;
    this.nodes = [];
    for (let i = 0; i < map.nodes.length; i += 2) this.nodes.push({ x: map.nodes[i] / 10, z: map.nodes[i + 1] / 10, out: [] });
    this.cells = new Map();
    this.edges = map.edges.map(([a, b, street, kind, mid], i) => {
      const A = this.nodes[a], B = this.nodes[b], line = [[A.x, A.z]];
      for (let k = 0; k < mid.length; k += 2) line.push([mid[k] / 10, mid[k + 1] / 10]);
      line.push([B.x, B.z]);
      const e = { i, a, b, street, kind, half: map.half[kind], long: line.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - line[k][0], q[1] - line[k][1]), 0) * map.unit, line };
      A.out.push([b, e]); B.out.push([a, e]);
      line.slice(1).forEach((q, k) => { // noted down in every cell it goes through, with some room around it
        const p = line[k], s = { e, k, p, q }, n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3) || 1, seen = new Set();
        for (let j = 0; j <= n; j++) { const x = p[0] + ((q[0] - p[0]) * j) / n, z = p[1] + ((q[1] - p[1]) * j) / n; for (const dx of [-4, 4]) for (const dz of [-4, 4]) seen.add(`${Math.floor((x + dx) / 10)},${Math.floor((z + dz) / 10)}`); }
        for (const key of seen) { if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(s); }
      });
      return e;
    });
    this.trees = new Map(); // shortest ways already worked out, by starting node
  }

  static closest(x, z, p, q) {
    const dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)));
    return [p[0] + dx * t, p[1] + dz * t, t];
  }

  /** The nearest street: { e, x, z, d (units), along (metres from the start of e) }. */
  nearest(x, z, all = false) {
    let best = null;
    const look = (s) => { const [px, pz, t] = Streets.closest(x, z, s.p, s.q), d = Math.hypot(px - x, pz - z); if (!best || d < best.d) best = { e: s.e, k: s.k, t, x: px, z: pz, d }; };
    (this.cells.get(`${Math.floor(x / 10)},${Math.floor(z / 10)}`) || []).forEach(look);
    if (!best && all) for (const e of this.edges) e.line.slice(1).forEach((q, k) => look({ e, k, p: e.line[k], q }));
    if (!best) return null;
    let run = 0, along = 0;
    best.e.line.slice(1).forEach((q, k) => { const l = Math.hypot(q[0] - best.e.line[k][0], q[1] - best.e.line[k][1]); if (k < best.k) along += l; if (k === best.k) along += l * best.t; run += l; });
    best.along = (along / (run || 1)) * best.e.long;
    return best;
  }

  /** On a street or its pavement, clear of the buildings. */
  open(x, z) {
    for (const s of this.cells.get(`${Math.floor(x / 10)},${Math.floor(z / 10)}`) || []) { const [px, pz] = Streets.closest(x, z, s.p, s.q); if (Math.hypot(px - x, pz - z) < s.e.half - 0.24) return true; }
    return false;
  }

  /** Shortest ways from a node to all the others. */
  tree(start) {
    if (this.trees.has(start)) return this.trees.get(start);
    const dist = new Array(this.nodes.length).fill(Infinity), prev = [], heap = [[0, start]];
    dist[start] = 0;
    while (heap.length) {
      const [d, u] = heap[0], last = heap.pop();
      if (heap.length) { // sift down
        let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; }
        heap[i] = last;
      }
      if (d > dist[u]) continue;
      for (const [v, e] of this.nodes[u].out) {
        const n = d + e.long;
        if (n >= dist[v]) continue;
        dist[v] = n; prev[v] = [u, e];
        let i = heap.push([n, v]) - 1;
        while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
      }
    }
    const t = { dist, prev };
    if (this.trees.size > 40) this.trees.delete(this.trees.keys().next().value);
    this.trees.set(start, t);
    return t;
  }
  between(a, b) { return this.tree(a).dist[b]; }

  /** The streets from one node to another, as [{ e, back }]. */
  way(a, b) {
    const { prev } = this.tree(a), out = [];
    for (let n = b; n !== a;) { if (!prev[n]) return null; const [u, e] = prev[n]; out.push({ e, back: e.b !== n }); n = u; }
    return out.reverse();
  }

  /** A line along a way; side > 0 keeps to the right-hand kerb. */
  trace(way, side = 0) {
    const pts = [];
    for (const { e, back } of way) for (const p of back ? [...e.line].reverse() : e.line) {
      const l = pts.at(-1);
      if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.05) pts.push([p[0], p[1], e.half]); else l[2] = Math.max(l[2], e.half);
    }
    if (!side) return pts;
    return pts.map((p, i) => {
      const a = pts[i - 1] || p, b = pts[i + 1] || p, u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
      let x = -(u[1] / lu + v[1] / lv), z = u[0] / lu + v[0] / lv;
      const l = Math.hypot(x, z) || 1, w = Math.max(0, p[2] - 0.62) * side;
      return [p[0] + (x / l) * w, p[1] + (z / l) * w, p[2]];
    });
  }

  /** From any point to a node, or to another point: { pts, long }. */
  path(x, z, goal) {
    const from = this.nearest(x, z, true), to = goal.node === undefined ? this.nearest(goal.x, goal.z, true) : null;
    if (!from) return null;
    const starts = [[from.e.a, from.along], [from.e.b, from.e.long - from.along]], goals = to ? [[to.e.a, to.along], [to.e.b, to.e.long - to.along]] : [[goal.node, 0]];
    if (to && to.e === from.e) return { pts: [[goal.x, goal.z]], long: Math.abs(to.along - from.along) };
    let best = null;
    for (const [a, da] of starts) for (const [b, db] of goals) { const d = da + db + this.between(a, b); if (!best || d < best.long) best = { a, b, long: d }; }
    const pts = this.trace(this.way(best.a, best.b) || [], 1);
    if (to) pts.push([goal.x, goal.z]);
    return { pts, long: best.long };
  }
}
