import {
  CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, Vector3, WebGLRenderer,
} from '../vendor/three.min.js';
import { City } from './city.js';
import { Names, short, stretch } from './names.js';
import { Batch, setNight as cityNight, view, World } from './world.js';
import { canvas as sheet, rng } from './textures.js';
import { animate, person, randomLook } from './people.js';
import { load, pickLanguage, t } from './i18n.js';
import { cleanLook, showCreator } from './creator.js';
import { GUIDE, WHATSAPP } from './guide.js';
import { apart, locate, setOrigin } from './near.js';
import { DOMAIN } from './config.js';
import { portrait } from './studio.js';
import { dressFor, trainer } from './trainers.js';
import * as audio from './audio.js';
import { $, button, el, icon, store } from './dom.js';
import { discs, far, fill, place, routeLink, showGuide, showGym, showLanguages, showMine, showMore, showWelcome, todayAt } from './windows.js';
import { showPick } from './pick.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;

// --- renderer ---------------------------------------------------------------
const canvas = $('map');
let renderer;
try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch { /* reported in start() */ }
const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 10, 6400);
const sun = new DirectionalLight('#fff0cf', 2.6), sky = new HemisphereLight('#c9dcff', '#a07f78', 1.8);
scene.add(sun, sun.target, sky);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.05;
sun.shadow.bias = -0.0008;
if (renderer) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false; }

const TILTS = [0.72, 1.08], ZOOM = [0, 0.23, 0.95, 7, 16, 32, 56], NEAR = 3, FOOT = 5, CLOSEST = 6; // pixels per unit; from level NEAR on there are houses and people
const names = new Names(); scene.add(names.group);
const DAY = { sun: new Color('#ffeecb'), sunK: 2.7, up: new Color('#cfe0ff'), down: new Color('#a58a7c'), skyK: 1.75, back: ['#3f6aa8', '#6f9cc8', '#a7cbd8', '#dbe3d6', '#f7d9b4'] };
const NIGHT = { sun: new Color('#8ea6ff'), sunK: 0.8, up: new Color('#4c5fb0'), down: new Color('#3a2a52'), skyK: 1.25, back: ['#0b1230', '#151c46', '#28285e', '#46366e', '#7a4c74'] };
const state = { night: store.get('night') === '1', nightK: 0, turn: 0, yaw: Math.PI / 4, tilt: 0, pitch: TILTS[0], level: FOOT, zoom: 30, x: 0, z: 0, goal: { x: 0, z: 0 }, follow: true, w: 0, h: 0, spot: null, busy: false };
state.nightK = state.night ? 1 : 0;

let map, city, streets, world, box, K = 1;
const spots = []; // everything that can have a pin
const kept = (k, or) => { try { return JSON.parse(store.get(k) || 'null') ?? or; } catch { return or; } };
const ids = (k) => new Set([].concat(kept(k, [])).filter((x) => typeof x === 'string'));
export const game = { gyms: [], home: null, sources: {}, liked: ids('liked'), trained: ids('trained'), look: cleanLook(kept('look', {})), filter: { q: '', disc: '', zone: '', sure: false, ...kept('filter', {}) }, me: null, shown: null };

function resize() {
  state.w = innerWidth; state.h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(state.w, state.h, false);
  paintSky();
}
function paintSky() {
  const c = $('sky'), w = (c.width = innerWidth), h = (c.height = innerHeight), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, h);
  (state.night ? NIGHT : DAY).back.forEach((k, i, a) => f.addColorStop(i / (a.length - 1), k));
  g.fillStyle = f; g.fillRect(0, 0, w, h);
}
const facing = () => (state.level ? Math.PI / 4 + (state.turn * Math.PI) / 2 : 0.3); // seen whole, almost with the north up
/** Level 0 shows everything and CLOSEST is closest. */
function zoomFor(l) {
  const small = Math.min(state.w, state.h) < 600 ? 0.8 : 1;
  if (l) return ZOOM[l] * small;
  const w = (box.x1 - box.x0) * 1.12, d = (box.z1 - box.z0) * 1.12;
  return Math.min(state.w / w, (state.h - (state.w < 700 ? 280 : 200)) / (d * Math.sin(TILTS[1])));
}

// --- the walker and the people around -----------------------------------------
const disc = (() => {
  const c = sheet(64, 64), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  f.addColorStop(0, '#fff'); f.addColorStop(0.6, '#ffffffcc'); f.addColorStop(1, '#fff0');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64); return new CanvasTexture(c);
})();
const flat = new PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2), shade = new MeshBasicMaterial({ color: '#1b1030', transparent: true, opacity: 0.32, depthWrite: false, map: disc });
function stand(look, hero = false) {
  const g = new Group(), blob = new Mesh(flat, shade), figure = person({ mala: false, ...look }, { hero });
  figure.traverse((o) => { o.castShadow = false; });
  blob.position.y = 0.05; g.add(figure, blob); g.scale.setScalar(0.82); g.userData.figure = figure;
  return g;
}
const drop = (mesh) => { scene.remove(mesh); mesh.userData.figure.traverse((o) => o.geometry?.dispose()); };
const GROUND = 0.04; // the roadway
const hero = { x: 0, z: 0, facing: 0, path: [], then: null, moving: false, mesh: null, act: null };
const crowd = [], cars = [], class_ = []; let teachers = [], fede = null;
const spin = (m, want, k) => { m.rotation.y += ((((want - m.rotation.y) % TAU) + Math.PI * 3) % TAU - Math.PI) * k; };
// The tatami of La Cueva is open to everyone.
const onMat = (x, z) => { const h = game.home; if (!h) return false; const dx = x - h.x, dz = z - h.z, f = dx * h.out[0] + dz * h.out[1], r = dx * h.out[1] - dz * h.out[0]; return Math.abs(r) < 1.5 && f > -1.9 && f < 2.9; };
const open = (x, z) => streets.open(x, z) || onMat(x, z);
const floor = (x, z) => { const h = game.home, dx = x - h.x, dz = z - h.z, f = dx * h.out[0] + dz * h.out[1]; return onMat(x, z) && f < 1.85 ? 0.2 : GROUND; };

function moveHero(dt, time) {
  const sx = keys.has('arrowright') - keys.has('arrowleft'), sy = keys.has('arrowdown') - keys.has('arrowup');
  let going = false;
  if ((sx || sy) && !$('panel').open) {
    const l = Math.hypot(sx, sy), dx = (Math.cos(state.yaw) * sx + Math.sin(state.yaw) * sy) / l, dz = (-Math.sin(state.yaw) * sx + Math.cos(state.yaw) * sy) / l, s = dt * 5.6;
    hero.facing = Math.atan2(dx, dz); state.follow = true;
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) if ((mx || mz) && open(hero.x + mx * s, hero.z + mz * s)) { hero.x += mx * s; hero.z += mz * s; going = true; break; }
  } else if (hero.path.length) {
    // Long ways go by faster, but always with a gentle start and finish.
    let left = 0, p = [hero.x, hero.z];
    for (const q of hero.path) { left += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; if (left > 260) break; }
    hero.speed = lerp(hero.speed || 4, Math.max(4.4, Math.min(46, left / 2.6)), Math.min(1, dt * 2.5));
    let s = dt * hero.speed;
    while (s > 0 && hero.path.length) {
      const [qx, qz] = hero.path[0], dx = qx - hero.x, dz = qz - hero.z, l = Math.hypot(dx, dz);
      if (l > 0.02) hero.facing = Math.atan2(dx, dz);
      if (l <= s) { hero.x = qx; hero.z = qz; hero.path.shift(); s -= l; } else { hero.x += (dx / l) * s; hero.z += (dz / l) * s; s = 0; }
    }
    going = true;
    if (!hero.path.length) { hero.speed = 4; const go = hero.then; hero.then = null; go?.(); }
  }
  hero.moving = going;
  if (going) hero.act = null;
  hero.mesh.position.set(hero.x, lerp(hero.mesh.position.y, floor(hero.x, hero.z), Math.min(1, dt * 14)), hero.z);
  spin(hero.mesh, hero.facing, Math.min(1, dt * 12));
  hero.mesh.scale.setScalar(state.level === NEAR ? 2.1 : state.level === NEAR + 1 ? 1.3 : 0.86);
  if (hero.act && time > hero.act.until) hero.act = null;
  animate(hero.mesh.userData.figure, going ? 'walk' : hero.act?.pose || (onMat(hero.x, hero.z) ? 'guard' : 'idle'), hero.act ? time - hero.act.from : time * (going ? 1.15 : 1));
  if (state.follow && state.level) Object.assign(state.goal, { x: hero.x, z: hero.z });
  view.uHero.value.set(hero.x, hero.z);
  const lid = world.lid, h = game.home, off = [hero.x - h.x, hero.z - h.z], f = off[0] * h.out[0] + off[1] * h.out[1], hidden = f > 1.8 && f < 9 && Math.abs(off[0] * h.out[1] - off[1] * h.out[0]) < 7 && Math.sin(state.yaw) * h.out[0] + Math.cos(state.yaw) * h.out[1] < 0.25;
  const shut = !hidden && floor(hero.x, hero.z) === GROUND; // the building opens up when one comes in, or when it would hide the walker
  if (lid && lid.visible !== shut) { lid.visible = shut; shadowAt.dirty = true; if (!shut && !hidden) face(h); }
}
let moves = 0;
/** A punch or a kick, one after the other. */
function strike() { if (hero.moving || !hero.mesh) return; const pose = ['punch', 'kick', 'punch', 'bow'][moves++ % 4], now = performance.now() / 1000; hero.act = { pose, from: now, until: now + (pose === 'punch' ? 1.8 : pose === 'bow' ? 2.2 : 0.9) }; audio.hit(pose); }

function put(x, z) { Object.assign(hero, { x, z, path: [], then: null }); state.follow = true; Object.assign(state.goal, { x, z }); }
function walkTo(goal, then) {
  const p = streets.path(hero.x, hero.z, goal);
  if (!p || !p.pts.length || p.long === Infinity) return false;
  hero.path = p.pts; hero.then = then || null; state.follow = true;
  if (state.level < NEAR) state.level = NEAR;
  return true;
}

// Passers-by stay on the pavements near the walker; cars and buses keep to the roadway.
function onEdge(side) {
  const near = [];
  for (let i = 0; i < 14 && !near.length; i++) {
    const a = Math.random() * TAU, r = 5 + Math.random() * 30, q = streets.nearest(state.x + Math.cos(a) * r, state.z + Math.sin(a) * r);
    if (q && q.e.long > 40 && (side || q.e.kind < 6)) near.push(q);
  }
  return near[0];
}
function place_(a, q, back) { Object.assign(a, { e: q.e, back, k: back ? q.k : q.k + 1, x: q.x, z: q.z, alive: true }); }
function advance(a, step, side) {
  const line = a.e.line;
  while (step > 0) {
    const p = line[a.k];
    if (!p) { // take another street at the corner; vehicles prefer to go straight on
      const n = a.back ? a.e.a : a.e.b, out = streets.nodes[n].out.filter(([, e]) => e !== a.e && (a.walk || e.kind < 6));
      if (!out.length) { a.alive = false; return; }
      const turn = ([v]) => { const m = streets.nodes[v], c = streets.nodes[n], d = Math.atan2(m.x - c.x, m.z - c.z) - a.dir; return Math.abs(((d + Math.PI * 3) % TAU) - Math.PI); };
      const [, e] = a.walk ? out[Math.floor(Math.random() * out.length)] : out.sort((x, y) => turn(x) - turn(y))[0];
      a.back = e.b === n && e.a !== n; a.e = e; a.k = a.back ? e.line.length - 2 : 1;
      return;
    }
    const dx = p[0] - a.x, dz = p[1] - a.z, l = Math.hypot(dx, dz);
    if (l > 0.01) a.dir = Math.atan2(dx, dz);
    if (l <= step) { a.x = p[0]; a.z = p[1]; a.k += a.back ? -1 : 1; step -= l; } else { a.x += (dx / l) * step; a.z += (dz / l) * step; step = 0; }
  }
  const s = side(a.e), x = a.x - Math.cos(a.dir) * s, z = a.z + Math.sin(a.dir) * s;
  a.px = a.px === undefined || Math.hypot(x - a.px, z - a.pz) > 6 ? x : lerp(a.px, x, 0.12); a.pz = a.pz === undefined || Math.hypot(z - a.pz) > 6 ? z : lerp(a.pz, z, 0.12);
}
function moveOthers(dt, time) {
  const show = state.level >= NEAR;
  for (const a of [...crowd, ...cars]) {
    a.mesh.visible = show;
    if (!show) continue;
    if (!a.alive || Math.hypot(a.x - state.x, a.z - state.z) > 48) { const q = onEdge(a.walk); if (!q) { a.mesh.visible = false; continue; } place_(a, q, Math.random() < 0.5); a.px = undefined; a.dir = 0; }
    advance(a, dt * a.speed, a.walk ? (e) => Math.max(0.2, e.half - 0.5) * a.side : (e) => (e.half > 3 ? 1.1 : 0.55));
    if (!a.alive || a.px === undefined) { a.mesh.visible = false; continue; }
    a.mesh.position.set(a.px, GROUND, a.pz);
    spin(a.mesh, a.dir, Math.min(1, dt * 7));
    if (a.walk) animate(a.mesh.userData.figure, 'walk', time * 0.62 + a.phase);
  }
  const h = game.home, d = Math.hypot(h.x - state.x, h.z - state.z), there = show && d < 60;
  for (const c of class_) { c.mesh.visible = there; if (there) animate(c.mesh.userData.figure, c.pose(time), time + c.phase); }
  fede.mesh.visible = there;
  if (there) { animate(fede.mesh.userData.figure, state.spot === fede ? 'talk' : 'idle', time); spin(fede.mesh, Math.hypot(hero.x - fede.x, hero.z - fede.z) < 6 && state.spot !== fede ? Math.atan2(hero.x - fede.x, hero.z - fede.z) : state.yaw, 0.08); }
  // Someone waits at the door of every place in sight.
  for (const c of teachers) { const on = show && Math.hypot(c.g.x - state.x, c.g.z - state.z) < 46; c.mesh.visible = on; if (on) animate(c.mesh.userData.figure, state.spot === c.g ? 'talk' : c.g.i % 3 ? 'idle' : 'guard', time + c.g.i); }
  if (show && !(frames % 9)) {
    const near = game.gyms.filter((g) => !g.casa && Math.hypot(g.x - state.x, g.z - state.z) < 26 && !teachers.some((c) => c.g === g))[0];
    if (near) { const mesh = stand(trainer(near)), [ox, oz] = near.out, r = near.r - 0.05; mesh.position.set(near.x + ox * r + oz * 0.72, 0.16, near.z + oz * r - ox * 0.72); mesh.rotation.y = Math.atan2(ox, oz); teachers.push({ g: near, mesh }); scene.add(mesh); }
    if (teachers.length > 26) { teachers.sort((a, b) => Math.hypot(a.g.x - state.x, a.g.z - state.z) - Math.hypot(b.g.x - state.x, b.g.z - state.z)); for (const c of teachers.splice(20)) drop(c.mesh); }
  }
}
function vehicle(i) {
  const b = new Batch(), g = new Group(), c = (h) => new Color(h), box = (x, y, z, w, h, d, col) => b.box('plain', x, y, z, w, h, d, 0, c(col)), bus = i % 3 === 0;
  if (bus) {
    const [a, d] = [['#d4322b', '#f3ead6'], ['#1f5fa8', '#f0c23c'], ['#2f8a4e', '#f3ead6'], ['#e07a24', '#23304f']][(i / 3) % 4];
    box(0, 0.12, 0, 0.56, 0.3, 1.9, a); box(0, 0.42, 0, 0.54, 0.24, 1.86, '#26343f'); box(0, 0.66, 0, 0.56, 0.1, 1.9, d); box(0, 0.36, 0, 0.575, 0.05, 1.91, d); box(0, 0.62, 0.94, 0.4, 0.1, 0.04, '#ffd45a');
    for (const x of [-0.24, 0.24]) for (const z of [-0.6, 0.62]) box(x, 0, z, 0.1, 0.2, 0.26, '#1c1b22');
  } else {
    const taxi = i % 3 === 1, body = taxi ? '#23232a' : ['#c9cdd2', '#8f2b2b', '#3d5d86', '#e9e6de'][i % 4];
    box(0, 0.08, 0, 0.44, 0.17, 0.98, body); box(0, 0.25, -0.05, 0.38, 0.14, 0.52, '#31424e'); box(0, 0.39, -0.05, 0.4, 0.035, 0.54, taxi ? '#f2c12e' : body);
    if (taxi) box(0, 0.42, -0.05, 0.16, 0.06, 0.08, '#d6231f');
    for (const x of [-0.19, 0.19]) { for (const z of [-0.3, 0.32]) box(x, 0, z, 0.08, 0.15, 0.18, '#1c1b22'); box(x * 0.75, 0.15, 0.49, 0.09, 0.05, 0.02, '#fff0b8'); box(x * 0.75, 0.15, -0.49, 0.09, 0.05, 0.02, '#e0392e'); }
  }
  g.scale.setScalar(bus ? 1.55 : 1.3);
  g.add(b.meshes());
  g.traverse((o) => { o.castShadow = false; });
  return g;
}


// --- places -------------------------------------------------------------------------
const doorOf = (g) => ({ x: g.door[0], z: g.door[1] });
/** Whether a place goes with what was chosen in the guide. La Cueva always does. */
game.fits = (g) => {
  const f = game.filter;
  return g.casa || ((!f.disc || (g.d || []).includes(f.disc)) && (!f.zone || g.zone === f.zone || (f.zone[0] === '~' && g.zone === 'CABA' && g.h === f.zone.slice(1))) && (!f.sure || g.v === 2) && game.words.every((w) => g.k.includes(w)));
};
export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
game.setFilter = (change) => {
  Object.assign(game.filter, change); store.set('filter', JSON.stringify(game.filter));
  game.words = norm(game.filter.q).split(/\s+/).filter(Boolean);
  const list = game.gyms.filter((g) => !g.casa && game.fits(g));
  if (game.me) list.sort((a, b) => a.away - b.away);
  game.shown = new Set([game.home, ...list]); game.list = list; marks.dirty = true;
  $('b-guide').classList.toggle('on', list.length < game.gyms.length - 1);
  return list;
};
game.like = (g) => { game.liked[game.liked.has(g.id) ? 'delete' : 'add'](g.id); store.set('liked', JSON.stringify([...game.liked])); if (state.spot === g) showSpot(); };
game.train = (g, on) => { game.trained[on ? 'add' : 'delete'](g.id); store.set('trained', JSON.stringify([...game.trained])); if (state.spot === g) showSpot(); };
game.setKept = (liked, trained) => { game.liked = new Set(liked); game.trained = new Set(trained); store.set('liked', JSON.stringify(liked)); store.set('trained', JSON.stringify(trained)); };
/** The whole map, or as much of it as holds what was chosen. */
game.overview = () => { closeSpot(); setLevel(0); };
game.link = (g) => (self.NATIVE ? `https://${DOMAIN}/#${g.id}` : `${location.origin}${location.pathname}#${g.id}`);
game.write = () => write();
/** Puts new clothes on the walker. */
game.dress = (look) => { game.look = cleanLook(look); store.set('look', JSON.stringify(game.look)); if (!hero.mesh) return; drop(hero.mesh); hero.mesh = stand(game.look, true); scene.add(hero.mesh); };
/** Straight to the door of a place. */
game.jump = (g) => { closeSpot(); curtain(() => { const d = doorOf(g); put(d.x, d.z); hero.facing = Math.atan2(-g.out[0], -g.out[1]); if (state.level < NEAR) state.level = FOOT; openSpot(g); }, doorOf(g)); };
/** Onto the tatami of La Cueva, among the class. */
game.enter = () => { closeSpot(); curtain(() => { const h = game.home; put(h.x + h.out[0] * 0.9, h.z + h.out[1] * 0.9); hero.facing = Math.atan2(-h.out[0], -h.out[1]); state.level = Math.max(FOOT, state.level); face(h); }, game.home); };
/** On foot along the streets. When it is far, the walk starts a few blocks away. */
game.walk = (g) => {
  closeSpot();
  const d = doorOf(g), go = () => { if (walkTo(d, () => openSpot(g)) && state.level > FOOT) state.level = FOOT; };
  if (Math.hypot(d.x - hero.x, d.z - hero.z) < WALK) { go(); return; }
  curtain(() => {
    const from = Math.atan2(hero.x - d.x, hero.z - d.z), near = streets.nodes.filter((n) => { const l = Math.hypot(n.x - d.x, n.z - d.z); return n.out.length > 2 && l > 80 && l < 150; });
    const off = (n) => Math.abs(((Math.atan2(n.x - d.x, n.z - d.z) - from + Math.PI * 3) % TAU) - Math.PI), start = near.sort((a, b) => off(a) - off(b)).slice(0, 12).find((n) => streets.path(n.x, n.z, d)?.long < 900);
    if (!start) { put(d.x, d.z); openSpot(g); return; }
    put(start.x, start.z); if (state.level < NEAR) state.level = FOOT; setTimeout(go, 500);
  }, d);
};
const WALK = 260; // units
function visit(p) {
  closeSpot();
  if (p.kind !== 'gym') return openSpot(p);
  const d = doorOf(p), away = Math.hypot(d.x - hero.x, d.z - hero.z);
  if (away < 0.6) return openSpot(p);
  if (away > WALK || !walkTo(d, () => openSpot(p))) game.jump(p);
}
function openSpot(p) {
  state.spot = p;
  if (p.kind === 'gym') { face(p); hero.facing = Math.atan2(p.x - hero.x, p.z - hero.z); } else if (p.kind !== 'guide') { state.follow = false; Object.assign(state.goal, { x: p.x, z: p.z }); if (state.level < NEAR) state.level = NEAR + 1; }
  showSpot();
}
game.open = openSpot;
/** Turns the view so that the front of a place is in sight. */
function face(p) {
  const now = Math.round(state.turn), front = (d) => Math.sin(Math.PI / 4 + ((now + d) * Math.PI) / 2) * p.out[0] + Math.cos(Math.PI / 4 + ((now + d) * Math.PI) / 2) * p.out[1], ways = [0, 1, -1, 2].map((d) => [front(d), d]);
  const best = ways.find(([k]) => k > 0.72) || ways.sort((a, b) => b[0] - a[0])[0];
  if (best) state.turn = now + best[1];
}
function closeSpot() { if (state.spot) { state.spot = null; showSpot(); } }
/** Android's back button: closes what is open. False when there is nothing left to close. */
self.goBack = () => { if ($('panel').open) { $('panel').close(); return true; } if (state.spot) { closeSpot(); return true; } return false; };
const nameOf = (p) => (p.kind === 'gym' ? p.n : p.kind === 'guide' ? t.guide.title : t.sights[p.id][0]);
function showSpot() {
  const p = state.spot, u = t.ui, foot = $('i-foot'), pic = $('i-face');
  $('info').hidden = !p;
  if (!p) return;
  const gym = p.kind === 'gym', guide = p.kind === 'guide';
  $('i-name').textContent = nameOf(p);
  $('i-where').textContent = gym ? `${p.a}, ${place(p)}` : '';
  $('i-text').textContent = guide ? `${t.guide.why} ${t.guide.how}` : gym ? discs(p) : t.sights[p.id][1];
  $('i-far').textContent = gym ? (p.casa ? todayAt(p) : t[`v${p.v}long`]) : '';
  $('i-far').className = gym && !p.v ? 'weak' : '';
  pic.hidden = !gym && !guide;
  foot.replaceChildren();
  if (gym) {
    portrait(pic, p.casa ? GUIDE : trainer(p));
    const a = el('a', t.go), star = button('', () => game.like(p), 'star'); a.href = routeLink(p); a.target = '_blank'; a.rel = 'noopener';
    star.innerHTML = icon('star'); star.setAttribute('aria-label', u.like); star.title = u.like; star.setAttribute('aria-pressed', String(game.liked.has(p.id)));
    if (p.casa) foot.append(star, button(t.enter, game.enter)); else foot.append(star);
    foot.append(a, button(p.casa ? t.week : u.details, () => showGym(game, p), 'main'));
  } else if (guide) { portrait(pic, GUIDE); foot.append(button(t.guide.make, () => { closeSpot(); showCreator(game); }), button(t.pick.open, () => { closeSpot(); showPick(game); }), button(u.guide, () => { closeSpot(); showGuide(game); }, 'main')); }
  foot.append(button(u.close, () => { closeSpot(); state.follow = true; canvas.focus({ preventScroll: true }); }));
  $('info').scrollTop = 0;
}
game.refresh = showSpot;

// --- pins and marks ------------------------------------------------------------------
const v = new Vector3(), project = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * state.w, ((1 - v.y) / 2) * state.h]; };
const pool = []; // buttons that are given to the places in sight
function pinFor(i) {
  if (!pool[i]) { const b = el('button', '', 'pin'); b.append(el('span'), el('i')); b.onclick = () => { const s = b._s; if (s.kind === 'here') showGuide(game); else if (s) visit(s); }; $('pins').append(b); pool.push(b); }
  return pool[i];
}
const RANK = (s) => (s === state.spot ? -9 : s.kind === 'here' ? -8 : s.casa ? -7 : s.kind === 'guide' ? -6 : game.liked.has(s.id) ? -5 : s.kind === 'zone' ? -4 : s.kind === 'sight' ? -3 : 2 - s.v);
function movePins() {
  const taken = ['banner', 'menu', 'quick', 'camera', 'info', 'strip'].filter((id) => !$(id).hidden).map((id) => { const r = $(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
  const far0 = state.level === 0, sight = [], margin = 60;
  for (const s of spots) {
    if (s.kind === 'gym' ? !game.shown.has(s) : s.kind === 'zone' ? state.level >= NEAR : s.kind === 'guide' && state.level < NEAR) continue;
    const [x, y] = project(s.x, state.level >= NEAR ? s.top : 0.3, s.z);
    if (x < -margin || x > state.w + margin || y < 0 || y > state.h + margin) continue;
    sight.push([RANK(s), Math.hypot(x - state.w / 2, y - state.h / 2), s, x, y]);
  }
  sight.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const used = [], hits = (q, w) => q.some((r) => w[0] < r[2] && w[2] > r[0] && w[1] < r[3] && w[3] > r[1]);
  let n = 0;
  for (const [, , s, x, y] of sight) {
    if (n >= 90) break;
    const on = s === state.spot, big = s.casa || on || s.kind === 'here' || s.kind === 'guide', area = s.kind === 'zone', small = state.level < NEAR, size = area ? 0 : small && !big ? 12 : 24, dot = [x - size / 2 + 2, y - size, x + size / 2 - 2, y - 2];
    if (!big && !area && hits(used, dot)) continue;
    const text = area ? s.name : s.kind === 'here' ? t.near : nameOf(s), px = far0 || area ? 7.4 : 8.2, w = Math.min(230, Math.max(40, text.length * px + 22)), label = area ? [x - w / 2, y - 12, x + w / 2, y + 12] : [x - w / 2 - 2, y - size - 26, x + w / 2 + 2, y - size];
    const hit = label[0] < 0 || label[2] > state.w || label[1] < 0 || hits(taken, label) || hits(used, label), wants = big || area || s.kind === 'sight' || (far0 ? game.liked.has(s.id) || game.shown.size < 40 : true);
    if (area && (hit || (far0 && s.caba) || (!far0 && !s.caba && state.zoom > 0.6))) continue;
    const b = pinFor(n++);
    if (b._s !== s || b._t !== text) { b._s = s; b._t = text; b.firstChild.textContent = text; b.setAttribute('aria-label', text); }
    b.className = `pin ${s.kind}${s.casa ? ' casa' : ''}${s.kind === 'gym' ? ` v${s.v}` : ''}${on ? ' on' : ''}${(s.casa || on ? hits(taken, label) : !wants || hit) ? ' mute' : ''}${small && !big ? ' tiny' : ''}${game.trained.has(s.id) ? ' done' : ''}${game.liked.has(s.id) ? ' liked' : ''}`;
    b.hidden = false; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,${area ? '-50%' : '-100%'})`;
    if (!area) used.push(dot);
    if (area || (wants && !hit) || s.casa) used.push(label);
  }
  for (let i = n; i < pool.length; i++) pool[i].hidden = true;
}
// From afar, every place that fits the guide is a small gem on the map.
const marks = { mesh: null, zoom: 0, dirty: true }, gem = new Matrix4(), TONE = [new Color('#8b8594'), new Color('#3f7ad0'), new Color('#e8b742')];
function moveMarks() {
  const m = marks.mesh; m.visible = state.level < NEAR;
  if (!m.visible || (!marks.dirty && Math.abs(marks.zoom / state.zoom - 1) < 0.03)) return;
  const s = Math.min(150, (state.level === 2 ? 6 : 3.6) / state.zoom); marks.zoom = state.zoom; marks.dirty = false;
  let n = 0;
  for (const g of game.gyms) if (game.shown.has(g)) { const k = g.casa ? s * 1.9 : s * (g.v === 2 ? 1.15 : 0.85); gem.makeScale(k, k * 1.3, k).setPosition(g.x, k * 1.3 + 0.5, g.z); m.setMatrixAt(n, gem); m.setColorAt(n++, g.casa ? new Color('#d3202a') : TONE[g.v]); }
  m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

// --- where the walker is ----------------------------------------------------------------
let heard = '', moved = false, stripAt = 0, zoneHere = null;
function writeStrip(ms) {
  if (hero.moving) moved = true;
  if (ms - stripAt < 160) return;
  stripAt = ms;
  const near = streets.nearest(hero.x, hero.z), h = game.home, m = Math.hypot(hero.x - h.x, hero.z - h.z) * city.unit; zoneHere = world.zoneAt(hero.x, hero.z);
  const nook = near && [near.e.a, near.e.b].map((i) => streets.nodes[i]).find((n) => n.out.length > 2 && Math.hypot(n.x - hero.x, n.z - hero.z) < n.half + 3.5), corner = nook ? [...new Set(nook.out.map(([, e]) => e.name).filter(Boolean))].slice(0, 2).map(short).join(' / ') : '';
  const street = corner || near?.e.name, where = [street, zoneHere && (zoneHere.caba ? `${zoneHere.name}, CABA` : zoneHere.name)].filter(Boolean).join(' · ');
  let best = null, d = 1e9; for (const g of game.shown) { const q = Math.hypot(g.x - hero.x, g.z - hero.z); if (!g.casa && q < d) { d = q; best = g; } }
  const text = [where, moved ? '' : t.ui.hint, m < 150 ? t.ui.atHome : fill(t.ui.fromHome, { d: far(m) }), best ? `${best.n} · ${far(d * city.unit)}` : ''].join('|');
  if (text === heard) return;
  heard = text; strip.best = best;
  const [a, b, c, e] = text.split('|');
  $('s-here').textContent = a; $('s-hint').textContent = b; $('s-hint').hidden = !b; $('s-home').textContent = c; const cut = e.lastIndexOf(' · '); $('s-near').replaceChildren(el('span', e.slice(0, cut)), el('b', e.slice(cut))); $('s-near').hidden = !e;
}
const strip = { best: null };
$('s-home').onclick = () => { if (Math.hypot(hero.x - game.home.x, hero.z - game.home.z) < 5) visit(game.home); else game.jump(game.home); };
$('s-near').onclick = () => { if (strip.best) visit(strip.best); };

/** Finds the person and puts the walker there. */
game.locate = async (fresh) => {
  const at = await locate(fresh);
  game.me = [at.lon, at.lat];
  for (const g of game.gyms) g.away = apart(game.me, g.p);
  let here = spots.find((s) => s.kind === 'here'); if (!here) { here = { id: 'here', kind: 'here', top: 1.2, v: 0 }; spots.push(here); }
  Object.assign(here, { x: at.x, z: at.z });
  at.inside = world.onLand(at.x, at.z);
  game.setFilter({});
  if (at.inside) await new Promise((ok) => { state.busy = false; curtain(() => { const q = streets.nearest(at.x, at.z, true) || at; put(q.x, q.z); if (state.level < NEAR) state.level = FOOT; ok(); }, at); });
  return at;
};
game.forget = () => { game.me = null; const i = spots.findIndex((s) => s.kind === 'here'); if (i >= 0) spots.splice(i, 1); game.setFilter({}); };

// --- light and camera ---------------------------------------------------------------
function light() {
  const k = state.nightK, mix = (a, b) => a.clone().lerp(b, k);
  sun.color.copy(mix(DAY.sun, NIGHT.sun)); sun.intensity = lerp(DAY.sunK, NIGHT.sunK, k);
  sky.color.copy(mix(DAY.up, NIGHT.up)); sky.groundColor.copy(mix(DAY.down, NIGHT.down)); sky.intensity = lerp(DAY.skyK, NIGHT.skyK, k);
  cityNight(k);
}
const dir = new Vector3(), at = new Vector3(), shadowAt = { x: 1e9, z: 0, turn: 0, level: -1 };
let shift = 0;
function placeCamera() {
  const { yaw, pitch, zoom, w, h } = state, info = $('info'), low = $('strip').getBoundingClientRect().top;
  // The middle of the free part of the screen, above the strip and the card.
  const top = w < 700 ? 120 : 60, bottom = info.hidden ? low : info.getBoundingClientRect().top, want = h / 2 - (top + bottom) / 2;
  shift = calm.matches ? want : lerp(shift, want, 0.12);
  dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  at.set(state.x, 0.6, state.z);
  Object.assign(camera, { left: -w / 2 / zoom, right: w / 2 / zoom, top: (h / 2 - shift) / zoom, bottom: (-h / 2 - shift) / zoom });
  const away = state.zoom > 3 ? 420 : 22000; camera.near = 1; camera.far = away * 2;
  camera.position.copy(at).addScaledVector(dir, away);
  camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  view.uCam.value.set(Math.sin(yaw), Math.cos(yaw));
}
function placeSun() {
  const on = state.level >= NEAR;
  if (sun.castShadow !== on) sun.castShadow = on;
  if (!on) return;
  const r = Math.min(150, (Math.hypot(state.w, state.h) / 2 / zoomFor(Math.max(NEAR, state.level))) * 1.25 + 8), turning = Math.abs(state.yaw - shadowAt.turn) > 0.02, moved = Math.hypot(state.x - shadowAt.x, state.z - shadowAt.z);
  if (moved < r * 0.06 && !turning && shadowAt.level === state.level && !shadowAt.dirty) return;
  Object.assign(shadowAt, { x: state.x, z: state.z, turn: state.yaw, level: state.level, dirty: false });
  const step = (r * 2) / 2048 * 8, x = Math.round(state.x / step) * step, z = Math.round(state.z / step) * step;
  sun.position.set(x - 85, 150, z + 65); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}
function setLevel(l) { state.level = Math.max(0, Math.min(CLOSEST, l)); if (!state.level) { state.follow = false; Object.assign(state.goal, { x: (box.x0 + box.x1) / 2, z: (box.z0 + box.z1) / 2 }); } else if (state.level === NEAR || state.follow || state.goal.whole) state.follow = true; }

// --- controls -------------------------------------------------------------------------
const keys = new Set(), touches = new Map();
let drag = null, pinch = 0;
const turnScreen = (dx, dy) => { const s = Math.sin(state.pitch); return [(dx * Math.cos(state.yaw) + (dy / s) * Math.sin(state.yaw)) / state.zoom, (-dx * Math.sin(state.yaw) + (dy / s) * Math.cos(state.yaw)) / state.zoom]; };
/** The point of the ground under a point of the screen. */
function ground(x, y) { const [dx, dz] = turnScreen(x - state.w / 2, y - (state.h / 2 - shift)); return { x: state.x + dx, z: state.z + dz + 0 }; }
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0 }; else if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag) drag.far = 99; } });
canvas.addEventListener('pointermove', (e) => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > pinch * 1.3) { setLevel(state.level + 1); pinch = d; } else if (d < pinch / 1.3) { setLevel(state.level - 1); pinch = d; } return; }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY;
  if (drag.far > 8) { canvas.classList.add('drag'); state.follow = false; const [mx, mz] = turnScreen(dx, dy); state.goal.x = Math.max(box.x0, Math.min(box.x1, state.goal.x - mx)); state.goal.z = Math.max(box.z0, Math.min(box.z1, state.goal.z - mz)); state.x = state.goal.x; state.z = state.goal.z; }
});
function release(e) {
  const had = touches.delete(e.pointerId);
  canvas.classList.remove('drag');
  if (had && e.type === 'pointerup' && drag && drag.far <= 8 && !touches.size) tap(e.clientX, e.clientY);
  if (touches.size === 1) { const [p] = touches.values(); drag = { x: p[0], y: p[1], far: 99 }; }
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
const goal = new Mesh(flat, new MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: 0.8, depthWrite: false, map: disc }));
goal.visible = false; scene.add(goal);
/** Lowers a curtain, changes something and lifts it once the streets around a place have arrived. */
function curtain(change, place) {
  if (state.busy) return;
  state.busy = true; $('loading').textContent = ''; $('fade').classList.remove('off');
  const ready = place ? Promise.race([city.want(place.x, place.z, 200), new Promise((ok) => setTimeout(ok, 12000))]) : null;
  setTimeout(async () => { await ready; change(); Object.assign(state, { x: state.goal.x, z: state.goal.z, zoom: zoomFor(state.level) }); shadowAt.dirty = true; setTimeout(() => { $('fade').classList.add('off'); state.busy = false; }, 120); }, calm.matches ? 0 : 420);
}
function tap(x, y) {
  if (state.busy) return;
  closeSpot();
  if (state.level >= NEAR) { const [hx, hy] = project(hero.x, 0.6, hero.z); if (Math.hypot(hx - x, hy - y) < Math.max(18, state.zoom * 0.7)) { strike(); return; } if (fede) { const [fx, fy] = project(fede.x, 0.7, fede.z); if (Math.hypot(fx - x, fy - y) < Math.max(18, state.zoom * 0.7)) { openSpot(fede); return; } } }
  const g = ground(x, y);
  let best = null, d = 1e9;
  for (const p of game.shown) { const [px, py] = project(p.x, state.level >= NEAR ? 0.8 : 0.5, p.z), q = Math.hypot(px - x, py - y) / (p.casa ? 1.8 : 1); if (q < d) { d = q; best = p; } }
  if (best && !(best.casa && onMat(g.x, g.z)) && d < (state.level >= NEAR ? Math.max(16, state.zoom * 1.1) : 14)) { visit(best); return; }
  if (!world.onLand(g.x, g.z)) return;
  if (state.level < NEAR) { curtain(() => { const q = streets.nearest(g.x, g.z, true) || g; put(q.x, q.z); state.level = NEAR + 1; }, g); return; }
  const q = streets.nearest(g.x, g.z);
  if (!q) return;
  if (onMat(g.x, g.z)) { const h = game.home; if (onMat(hero.x, hero.z)) hero.path = [[g.x, g.z]]; else if (!walkTo(doorOf(h), () => { hero.path = [[g.x, g.z]]; })) return; goal.position.set(g.x, 0.24, g.z); goal.visible = true; return; }
  const to = streets.open(g.x, g.z) ? g : { x: q.x, z: q.z };
  if (walkTo(to)) { goal.position.set(to.x, 0.07, to.z); goal.visible = true; }
}
let wheelAt = 0;
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (e.timeStamp - wheelAt < 180 || Math.abs(e.deltaY) < 4) return; wheelAt = e.timeStamp; setLevel(state.level + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
const night = () => { state.night = !state.night; store.set('night', state.night ? '1' : '0'); paintSky(); write(); };
const home = () => { state.follow = true; if (state.level < NEAR) state.level = FOOT; Object.assign(state.goal, { x: hero.x, z: hero.z }); };
addEventListener('keydown', (e) => {
  if ($('panel').open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k.startsWith('arrow')) { e.preventDefault(); if (!keys.has(k)) { keys.add(k); hero.path = []; hero.then = null; closeSpot(); if (state.level < NEAR) state.level = NEAR; } return; }
  if (k === ' ' && (e.target === canvas || e.target === document.body)) { e.preventDefault(); strike(); return; }
  const go = { q: () => { state.turn--; }, e: () => { state.turn++; }, '+': () => setLevel(state.level + 1), '=': () => setLevel(state.level + 1), '-': () => setLevel(state.level - 1), t: () => { state.tilt = 1 - state.tilt; }, n: night, escape: closeSpot }[k];
  if (go) { e.preventDefault(); go(); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
const on = (id, go) => { $(id).onclick = go; };
on('c-left', () => { state.turn--; }); on('c-right', () => { state.turn++; }); on('c-in', () => setLevel(state.level + 1)); on('c-out', () => setLevel(state.level - 1));
on('c-tilt', () => { state.tilt = 1 - state.tilt; }); on('c-night', night); on('c-sound', () => { audio.mute(!audio.muted()); write(); }); on('c-me', home);
on('b-person', () => { closeSpot(); showCreator(game); }); on('b-lang', () => { closeSpot(); showLanguages(game); }); on('b-guide', () => { closeSpot(); showGuide(game); });
on('b-near', () => { closeSpot(); showGuide(game, true); }); on('b-mine', () => { closeSpot(); showMine(game); }); on('b-more', () => { closeSpot(); showMore(game); });
for (const kind of ['pointerup', 'keydown']) addEventListener(kind, () => audio.wake(), { capture: true }); // browsers allow sound only after a touch
new ResizeObserver(() => document.documentElement.style.setProperty('--strip', `${$('strip').offsetHeight}px`)).observe($('strip'));
addEventListener('resize', () => { resize(); shadowAt.dirty = true; });
const fromHash = () => { if (location.hash === '#elegir') { showPick(game); return true; } const g = game.gyms.find((x) => x.id === decodeURIComponent(location.hash.slice(1))); if (g) { if (!game.fits(g)) game.setFilter({ q: '', disc: '', zone: '', sure: false }); game.jump(g); } return g; };
addEventListener('hashchange', fromHash);

// --- texts ------------------------------------------------------------------------------
function write() {
  const u = t.ui, named = (id, text, pic) => { const b = $(id); b.innerHTML = icon(pic); b.setAttribute('aria-label', text); b.title = text; };
  document.documentElement.lang = t.code; $('subtitle').textContent = u.subtitle; canvas.setAttribute('aria-label', u.mapLabel);
  $('b-guide').textContent = u.guide; $('b-mine').textContent = u.mine; $('b-more').textContent = u.more; $('b-lang').textContent = t.code.toUpperCase(); $('b-lang').setAttribute('aria-label', `${t.language}: ${t.label}`); $('b-lang').title = t.language;
  named('b-near', t.near, 'near'); named('b-person', u.character, 'person'); named('b-whats', u.whatsapp, 'chat'); $('b-whats').href = `${WHATSAPP}?text=${encodeURIComponent(u.whatsHello)}`;
  for (const [id, k, pic] of [['c-left', 'left', 'left'], ['c-right', 'right', 'right'], ['c-in', 'in', 'in'], ['c-out', 'out', 'out'], ['c-tilt', 'tilt', 'tilt'], ['c-me', 'me', 'me']]) named(id, u[k], pic);
  named('c-night', state.night ? u.day : u.night, state.night ? 'day' : 'night'); named('c-sound', audio.muted() ? u.soundOn : u.soundOff, audio.muted() ? 'soundOn' : 'soundOff');
  $('p-close').innerHTML = icon('close'); $('p-close').setAttribute('aria-label', u.close);
  heard = ''; stripAt = 0; if (state.spot) showSpot();
}
game.setLang = async (code) => { await load(code); store.set('lang', code); write(); };

// --- loop -------------------------------------------------------------------------
let last = 0, frames = 0;
function step(ms) {
  const time = ms / 1000, dt = Math.min(0.05, time - last), show = state.level >= NEAR;
  last = time; frames++;
  const k = calm.matches ? 1 : 1 - Math.exp(-dt * 7);
  state.yaw = lerp(state.yaw, facing(), k);
  state.pitch = lerp(state.pitch, TILTS[state.level ? state.tilt : 1], k);
  state.zoom = lerp(state.zoom, zoomFor(state.level), k);
  moveHero(dt, time);
  if (!hero.path.length) goal.visible = false;
  for (const c of ['x', 'z']) state[c] = lerp(state[c], state.goal[c], k);
  if (state.nightK !== +state.night) { state.nightK = Math.abs(state.nightK - state.night) < 0.01 ? +state.night : lerp(state.nightK, +state.night, k); light(); }
  placeCamera();
  const reach = Math.hypot(state.w, state.h) / 2 / Math.max(zoomFor(NEAR) * 0.8, state.zoom) / Math.sin(state.pitch), close = state.zoom > 3;
  world.show(close, !state.level);
  if (show && !(frames % 12)) city.want(state.x, state.z, Math.max(200, reach + 40));
  if (show && world.build(state.x, state.z, reach + 14, 1)) shadowAt.dirty = true;
  writeNames(close);
  view.uCut.value = lerp(view.uCut.value, show ? 1 : 0, k);
  moveOthers(calm.matches ? 0 : dt, time);
  hero.mesh.visible = show && close;
  document.body.classList.toggle('whole', !show);
  placeSun(); moveMarks(); movePins(); writeStrip(ms);
  renderer.render(scene, camera);
}
/** Street names: on every block from close by, and on the avenues from afar. */
let laid = '';
function writeNames(close) {
  const still = Math.abs(state.zoom / zoomFor(state.level) - 1) < 0.25 && state.level > 0;
  names.group.visible = still;
  if (!still) { laid = ''; return; }
  const z = zoomFor(state.level), small = z < ZOOM[state.level], step = (close ? 90 : 160) / z, turn = Math.round(facing() / (Math.PI / 2) - 0.5), k = [state.level, turn, z.toFixed(2), Math.round(state.x / step), Math.round(state.z / step), close ? city.streets.edges.length : 0].join();
  if (k === laid) return;
  laid = k;
  const R = Math.hypot(state.w, state.h) / 2 / z / Math.sin(state.pitch) + step, inside = (l) => Math.hypot(l.x - state.x, l.z - state.z) < R;
  if (!close) { names.lay(world.avenues.filter(inside), (small ? 13 : 15) / z, facing(), 6, 330 / z, 70); return; }
  const list = [];
  for (const e of streets.edges) { if (!e.name) continue; 
    if (!e.words) { const w = stretch(e.line), many = w.long > 24 ? [-0.27, 0, 0.27] : [0]; e.words = many.map((k) => ({ name: e.name, rank: e.kind, ...w, x: w.x + w.dx * w.long * k, z: w.z + w.dz * w.long * k, long: k ? w.long * 0.44 : w.long * 0.86 })); }
    for (const w of e.words) if (inside(w)) list.push(w);
  }
  list.sort((a, b) => Math.hypot(a.x - state.x, a.z - state.z) + a.rank * 4 - Math.hypot(b.x - state.x, b.z - state.z) - b.rank * 4);
  names.lay(list, Math.max(0.78, Math.min(2.3, (small ? 15 : 17) / z)), facing(), 0.06, state.level === NEAR ? 60 : state.level === NEAR + 1 ? 34 : 13);
}
const loop = (ms) => { if (!game.still) step(ms); requestAnimationFrame(loop); };
game.step = step;

async function start() {
  await load(pickLanguage(store.get('lang')));
  $('loading').textContent = t.ui.loading;
  const stop = (text) => { $('fail').textContent = text; $('fail').hidden = false; $('fade').classList.add('off'); };
  if (!renderer) { stop(t.ui.noWebgl); return; }
  const get = async (f) => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw Error(f); return r.json(); };
  let data;
  let about;
  try { [map, data, about] = await Promise.all([get('mundo'), get('gimnasios'), get('ciudad'), document.fonts.load('700 40px Alegreya')]); } catch (e) { console.error(e); stop(t.loadFail); return; }
  setOrigin(map.origin, about.unit); city = new City(about); streets = city.streets; K = map.unit / about.unit / 10; game.sources = data.fuentes; game.map = map; game.city = city;
  const at = (id) => { const [x, z, ox, oz, dx, dz] = about.gyms[id], l = Math.hypot(ox, oz); return { x: x / 10, z: z / 10, out: [ox / l, oz / l], door: [dx / 10, dz / 10] }; };
  game.gyms = data.gimnasios.map((g, i) => ({ ...g, zone: g.z, ...at(g.id), i, kind: 'gym', r: g.casa ? 2.3 : 1.15, top: g.casa ? 4.9 : 2.3, k: norm([g.n, g.a, g.h, g.z].join(' ')) }));
  game.home = game.gyms.find((g) => g.casa);
  const luna = { id: 'luna', sight: true, i: 0, r: 2, ...at('luna'), kind: 'sight', top: 3 };
  spots.push(...game.gyms, luna, { id: 'obelisco', kind: 'sight', top: 23, x: map.obelisco[0] * K, z: map.obelisco[1] * K });
  for (const z of map.zones) spots.push({ id: `z-${z.n}`, kind: 'zone', name: z.n, caba: !!z.caba, x: z.c[0] * K, z: z.c[1] * K, top: 0 });
  const xs = map.region.flatMap((r) => r[0].filter((_, i) => !(i % 2))), zs = map.region.flatMap((r) => r[0].filter((_, i) => i % 2));
  box = { x0: Math.min(...xs) * K, x1: Math.max(...xs) * K, z0: Math.min(...zs) * K, z1: Math.max(...zs) * K };
  marks.mesh = new InstancedMesh(new OctahedronGeometry(1), new MeshBasicMaterial(), game.gyms.length); marks.mesh.frustumCulled = false; scene.add(marks.mesh);
  game.setFilter({});
  resize();
  world = new World(map, city, [...game.gyms, luna]); game.world = world;
  scene.add(world.group);
  hero.mesh = stand(game.look, true); scene.add(hero.mesh);
  const rand = rng(Date.now() & 0xffff);
  for (let i = 0; i < 12; i++) { const mesh = stand(randomLook(rand, { being: i % 4 === 0, fight: 0.45 })); crowd.push({ mesh, walk: true, side: i % 2 ? 1 : -1, speed: 0.9 + rand() * 0.6, phase: rand() * 6 }); scene.add(mesh); }
  for (let i = 0; i < 14; i++) { const mesh = vehicle(i); cars.push({ mesh, speed: i % 3 ? 4.6 + rand() * 1.5 : 3.4 }); scene.add(mesh); }
  // La Cueva: a class on the tatami and Fede at the entrance.
  const h = game.home, turn = Math.atan2(...h.out), spot = (r, f) => [h.x + Math.cos(turn) * r + h.out[0] * f, h.z - Math.sin(turn) * r + h.out[1] * f];
  const pupil = (seed, d, r, f, look, pose, more) => { const q = rng(seed), mesh = stand({ ...randomLook(q, { being: false }), ...dressFor(d, q), face: 'none', neck: 'none', back: 'none', ...more }), [x, z] = spot(r, f); mesh.position.set(x, 0.2, z); mesh.rotation.y = turn + look; mesh.scale.setScalar(0.72); class_.push({ mesh, pose, phase: seed }); scene.add(mesh); };
  const spar = (a) => (time) => ['guard', 'punch', 'guard', 'kick'][Math.floor(time / 1.8 + a) % 4];
  pupil(11, 'mma', -0.42, -0.55, Math.PI / 2, spar(0)); pupil(23, 'mma', 0.42, -0.55, -Math.PI / 2, spar(2)); pupil(37, 'box', -1.22, 0.72, Math.PI * 1.05, () => 'punch'); pupil(41, 'bjj', 1.2, 0.9, Math.PI, () => 'bow', { belt: 5 }); pupil(53, 'muay', 1.2, 0.05, 0.1, spar(1));
  const [fx, fz] = spot(-2.5, 2.4);
  fede = { id: 'fede', kind: 'guide', top: 1.45, x: fx, z: fz, mesh: stand(GUIDE) };
  fede.mesh.position.set(fx, GROUND, fz); fede.mesh.scale.setScalar(0.95); scene.add(fede.mesh); spots.push(fede);
  put(...spot(1.1, 2.75)); hero.facing = turn; face(h);
  light(); state.yaw = facing();
  Object.assign(state, { x: hero.x, z: hero.z, zoom: zoomFor(state.level) });
  write();
  await city.want(hero.x, hero.z, 200);
  world.build(state.x, state.z, 60, 16);
  requestAnimationFrame(loop);
  $('fade').classList.add('off');
  if (!(location.hash.length > 1 && fromHash()) && !store.get('met')) showWelcome(game);
}
Object.assign(game, { state, hero, streets: () => streets, renderer }); // handy from the console and for tests
window.entreno = game;
start();
