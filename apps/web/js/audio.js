// Music for training. The five tunes are original, in the manner of the places the arts come
// from, and every instrument is synthesized here (see instruments.js).
import { store } from './dom.js';
import { make, noise, RATE } from './instruments.js';

const LEVEL = { shaku: 0.3, koto: 0.26, taiko: 0.6, shime: 0.2, kane: 0.1, kick: 0.6, snare: 0.3, hat: 0.09, ebass: 0.42, brass: 0.15, keys: 0.15, berimbau: 0.3, buzz: 0.13, atabaque: 0.4, slap: 0.2, pandeiro: 0.12, coro: 0.15, flute: 0.2, pi: 0.12, khlong: 0.4, khlongHigh: 0.3, ching: 0.1, chap: 0.09, erhu: 0.18, pipa: 0.2, gong: 0.3, block: 0.14, bell: 0.3, swish: 0.16, thud: 0.5 };
const PAN = { shaku: 0.15, koto: -0.3, shime: 0.35, kane: 0.5, hat: 0.3, snare: 0.08, brass: 0.22, keys: -0.35, berimbau: -0.15, buzz: -0.15, atabaque: 0.25, slap: 0.3, pandeiro: -0.4, flute: 0.2, pi: 0.1, khlong: -0.25, khlongHigh: 0.3, ching: 0.45, chap: -0.45, erhu: 0.15, pipa: -0.3, block: 0.4 };
const HELD = ['shaku', 'brass', 'coro', 'flute', 'pi', 'erhu', 'keys', 'ebass'];

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "F#4" as a key number, 69 being A4 */
const key = (n) => NOTE[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + (Number(n.at(-1)) + 1) * 12;
const words = (text) => text.replaceAll('|', ' ').trim().split(/\s+/);
/** "G4:1.5 A4:.5 -:1" becomes [beat, instrument, key, loudness, length] */
function line(inst, text, start = 0, loud = 1, shift = 0) {
  const out = [];
  let b = start;
  for (const w of words(text)) { const [n, d] = w.split(':'); if (n !== '-') out.push([b, inst, key(n) + shift, loud * (b % 1 ? 0.88 : 1), +d]); b += +d; }
  return out;
}
const beats = (text) => words(text).reduce((s, w) => s + +w.split(':')[1], 0);
/** Drums: "X..x" has one letter for each step; X is loud, x medium and o soft. */
const HARD = { X: 1, x: 0.65, o: 0.35 };
const beat = (inst, text, step, start, times = 1) => { const p = text.replaceAll(' ', ''); return Array.from({ length: times }, (_, r) => [...p].flatMap((c, i) => (HARD[c] ? [[start + (r * p.length + i) * step, inst, null, HARD[c], step]] : []))).flat(); };
const repeat = (text, times) => Array(times).fill(text).join(' | ');
const chords = (inst, text, long, start, loud, at = [0]) => words(text).flatMap((c, i) => at.flatMap(([b, d] = [0, long]) => c.split(',').map((n) => [start + i * long + b, inst, key(n), loud, d])));

// The dojo: a bamboo flute over a koto and big drums.
const K = { a: 'A3:.5 E4:.5 A4:.5 B4:.5 C5:.5 B4:.5 A4:.5 E4:.5', f: 'F3:.5 C4:.5 F4:.5 A4:.5 B4:.5 A4:.5 F4:.5 C4:.5', e: 'E3:.5 B3:.5 E4:.5 F4:.5 B4:.5 F4:.5 E4:.5 B3:.5' };
const DOJO_A = `E5:3 F5:.5 E5:.5 | C5:2 B4:2 | A4:3 B4:1 | C5:1 B4:.5 A4:.5 F4:2 | E4:3 F4:1 | A4:1.5 B4:.5 C5:1 E5:1 | F5:1 E5:1 C5:1 B4:1 | A4:3 -:1`;
const DOJO_B = `A5:2 F5:1 E5:1 | E5:3 C5:1 | B4:1 C5:1 E5:1 F5:1 | E5:3 -:1 | A5:1.5 B5:.5 C6:2 | B5:1 A5:1 F5:1 E5:1 | C5:1 B4:.5 C5:.5 B4:1 F4:1 | A4:3 -:1`;
const KOTO_A = [K.a, K.a, K.f, K.f, K.e, K.a, K.f, K.a].join(' | '), KOTO_B = [K.f, K.a, K.e, K.a, K.a, K.f, K.e, K.a].join(' | ');
const taiko = (s, bars) => [...beat('taiko', 'X...x.x.X..xX.x. X...x.x.X.xxX.X.', 0.25, s, bars / 2), ...beat('shime', 'o.ooo.ooo.ooo.oo', 0.25, s, bars), ...beat('kane', '....x.......x...', 0.25, s, bars)];

// The bag: a training groove with bass, drums and brass.
const RIFF = 'E2:.75 E2:.25 G2:.5 A2:.5 -:.5 E2:.5 D2:.5 E2:.5', RIFF_C = 'C2:.75 C2:.25 E2:.5 G2:.5 -:.5 C2:.5 B1:.5 C2:.5', RIFF_D = 'D2:.75 D2:.25 F#2:.5 A2:.5 -:.5 D2:.5 D#2:.5 D2:.5';
const BAG_LOW = [RIFF, RIFF, RIFF_C, RIFF_D].join(' | ');
const BAG_A = `E4:.5 G4:.5 B4:1.5 A4:.5 G4:.5 A4:.5 | B4:2 -:1 B4:.5 D5:.5 | E5:1.5 D5:.5 B4:1 G4:1 | A4:2.5 F#4:.5 D4:1 | E4:.5 G4:.5 B4:1.5 D5:.5 E5:.5 D5:.5 | G5:1.5 F#5:.5 E5:1 B4:1 | C5:1 E5:1 G5:1.5 E5:.5 | F#5:2 D5:1 -:1`;
const BAG_B = `G4:2 B4:1 D5:1 | E5:3 -:1 | C5:1 D5:.5 E5:.5 G4:2 | A4:1.5 B4:.5 A4:1 F#4:1 | G4:1 B4:1 E5:1 G5:1 | B5:2 A5:1 G5:1 | E5:1 C5:1 G4:1 C5:1 | D5:1.5 F#5:.5 A5:1 -:1`;
const kit = (s, bars) => [...beat('kick', 'X.....x.x..x.... X.....x.x.x...x.', 0.25, s, bars / 2), ...beat('snare', '....X.......X..o', 0.25, s, bars), ...beat('hat', 'x.o.x.o.x.o.x.oo', 0.25, s, bars)];

// The roda: berimbau, drums, and a chorus that answers.
const RODA_CALL = `G4:.5 A4:.5 C5:1 | E5:.5 D5:.5 C5:1 | A4:.5 C5:.5 D5:.5 C5:.5 | A4:1.5 -:.5`, RODA_BACK = `C5:.5 C5:.5 E5:1 | D5:.5 C5:.5 A4:1 | G4:.5 A4:.5 C5:.5 A4:.5 | G4:1.5 -:.5`;
const RODA_CALL2 = `E5:.5 G5:.5 G5:1 | A5:.5 G5:.5 E5:1 | D5:.5 E5:.5 G5:.5 E5:.5 | D5:1.5 -:.5`, RODA_BACK2 = `E5:.5 D5:.5 C5:1 | A4:.5 C5:.5 D5:1 | C5:.5 A4:.5 G4:.5 A4:.5 | C5:1.5 -:.5`;
const roda = (s, bars) => [...beat('buzz', 'xo......', 0.25, s, bars), ...Array.from({ length: bars }, (_, i) => [[s + i * 2 + 0.5, 'berimbau', 50, 1, 0.5], [s + i * 2 + 1, 'berimbau', 52, 0.95, 0.5], ...(i % 4 === 3 ? [[s + i * 2 + 1.5, 'berimbau', 52, 0.7, 0.25], [s + i * 2 + 1.75, 'berimbau', 50, 0.7, 0.25]] : [])]).flat()];
const wood = (s, bars) => [...beat('atabaque', 'X..x..x.', 0.25, s, bars), ...beat('slap', '..o.x..x', 0.25, s, bars), ...beat('pandeiro', 'xoxoXoxo', 0.25, s, bars)];

// The ring: a reed over two drums and small cymbals, faster and faster in spirit.
const RING_A = `A4:1 B4:.5 D5:.5 E5:2 | F#5:.5 E5:.5 D5:.5 E5:.5 B4:2 | D5:.5 E5:.5 F#5:.5 A5:.5 F#5:1 E5:1 | D5:.5 B4:.5 A4:.5 B4:.5 A4:2 | A4:.5 B4:.5 D5:.5 B4:.5 D5:.5 E5:.5 F#5:.5 E5:.5 | A5:1.5 F#5:.5 E5:.5 F#5:.5 D5:1 | B4:.5 D5:.5 E5:.5 D5:.5 B4:.5 A4:.5 F#4:.5 A4:.5 | A4:3 -:1`;
const RING_B = `A5:1 B5:.5 A5:.5 F#5:1 E5:1 | F#5:.5 A5:.5 F#5:.5 E5:.5 D5:2 | E5:.5 F#5:.5 E5:.5 D5:.5 B4:.5 D5:.5 E5:1 | F#5:3 -:1 | A5:.5 F#5:.5 A5:.5 B5:.5 A5:.5 F#5:.5 E5:.5 D5:.5 | E5:1 F#5:.5 E5:.5 D5:1 B4:1 | D5:.5 B4:.5 D5:.5 E5:.5 D5:.5 B4:.5 A4:.5 B4:.5 | A4:3 -:1`;
const ring = (s, bars) => [...beat('khlong', 'X..x..X.x..x..x. X..x..X.x.xxX.X.', 0.25, s, bars / 2), ...beat('khlongHigh', '..x..xo...x.xo.x', 0.25, s, bars), ...beat('ching', 'x.......x.......', 0.25, s, bars), ...beat('chap', '....x.......x...', 0.25, s, bars)];

// The temple: a two-stringed fiddle, a lute, wood blocks and a gong.
const TEMPLE_A = `D5:1.5 E5:.5 G5:1 E5:1 | D5:1 B4:1 A4:2 | B4:.5 D5:.5 E5:1 D5:.5 B4:.5 A4:1 | G4:3 -:1 | A4:1 B4:.5 D5:.5 E5:1 G5:1 | A5:1.5 G5:.5 E5:2 | D5:.5 E5:.5 D5:.5 B4:.5 A4:1 B4:1 | D5:3 -:1`;
const TEMPLE_B = `A5:1 G5:.5 A5:.5 B5:2 | A5:.5 G5:.5 E5:1 D5:2 | E5:.5 G5:.5 A5:.5 G5:.5 E5:1 D5:1 | B4:3 -:1 | D5:.5 E5:.5 G5:.5 A5:.5 B5:1 A5:1 | G5:1 E5:1 D5:1 E5:1 | B4:.5 D5:.5 A4:.5 B4:.5 G4:1 A4:1 | G4:3 -:1`;
const L = { g: 'G3:.5 D4:.5 G4:.5 B4:.5 D5:.5 B4:.5 G4:.5 D4:.5', d: 'D3:.5 A3:.5 D4:.5 E4:.5 A4:.5 E4:.5 D4:.5 A3:.5', e: 'E3:.5 B3:.5 E4:.5 G4:.5 B4:.5 G4:.5 E4:.5 B3:.5' };
const LUTE_A = [L.g, L.d, L.e, L.g, L.d, L.e, L.d, L.g].join(' | '), LUTE_B = [L.e, L.d, L.e, L.g, L.g, L.e, L.d, L.g].join(' | ');
const temple = (s, bars) => [...beat('taiko', 'X...x...X.x.x...', 0.25, s, bars).map(([b, i, k, v, d]) => [b, i, k, v * 0.6, d]), ...beat('block', 'x..x..x.x.x.x.xx', 0.25, s, bars), ...Array.from({ length: Math.ceil(bars / 4) }, (_, i) => [s + i * 16, 'gong', null, i ? 0.5 : 0.9, 8])];

const THEMES = {
  dojo: { bpm: 88, beats: 144, notes: [
    ...taiko(0, 4), ...line('koto', repeat(K.a, 2), 8, 0.8),
    ...line('shaku', DOJO_A, 16), ...line('koto', KOTO_A, 16, 0.75), ...beat('taiko', 'X.......x.......', 0.25, 16, 8),
    ...line('shaku', DOJO_B, 48), ...line('koto', KOTO_B, 48, 0.8), ...taiko(48, 8),
    ...beat('taiko', 'X.xxX.xxXxxxX.X. X.x.X.x.XxXxXXXX', 0.25, 80, 2), ...beat('shime', 'xoxoxoxoxxoxxoxx', 0.25, 80, 4),
    ...line('koto', DOJO_A, 96, 1, 0), ...line('shaku', DOJO_A, 96, 0.55, -12), ...line('koto', KOTO_A, 96, 0.5, -12), ...taiko(96, 8), [128, 'taiko', null, 1, 4], ...line('shaku', 'A4:4 E4:4 A4:6 -:2', 128, 0.8), ...line('koto', `${K.a} | ${K.f} | ${K.a} | A3:4`, 128, 0.6),
  ] },
  bag: { bpm: 104, beats: 144, notes: [
    [0, 'bell', null, 1, 4], ...kit(0, 4), ...line('ebass', BAG_LOW, 0),
    ...[16, 48, 80, 112].flatMap((s) => [...kit(s, 8), ...line('ebass', repeat(BAG_LOW, 2), s)]),
    ...line('brass', BAG_A, 16), ...line('brass', BAG_A, 16, 0.55, -12),
    ...chords('keys', 'E4,G4,B4 E4,G4,B4 E4,G4,C5 F#4,A4,D5 E4,G4,B4 E4,G4,B4 E4,G4,C5 F#4,A4,D5', 4, 48, 0.8, [[0.5, 0.3], [1.5, 0.3], [2.75, 0.5]]), ...line('brass', BAG_B, 48, 0.9),
    ...chords('keys', 'E4,G4,B4 E4,G4,D5 E4,G4,C5 F#4,A4,D5 E4,G4,B4 E4,G4,D5 E4,G4,C5 F#4,A4,D5', 4, 80, 0.9, [[0, 0.4], [0.75, 0.3], [2.5, 0.3], [3.25, 0.3]]),
    ...line('brass', BAG_A, 112), ...line('brass', BAG_A, 112, 0.5, -12), ...chords('keys', 'E4,G4,B4 E4,G4,B4 E4,G4,C5 F#4,A4,D5 E4,G4,B4 E4,G4,B4 E4,G4,C5 F#4,A4,D5', 4, 112, 0.6, [[0.5, 0.3], [1.5, 0.3]]),
  ] },
  roda: { bpm: 106, beats: 112, notes: [
    ...roda(0, 56), ...wood(8, 52),
    ...[16, 48, 80].flatMap((s) => [...line('flute', RODA_CALL, s), ...line('coro', RODA_BACK, s + 8), ...line('coro', RODA_BACK, s + 8, 0.7, -12), ...line('flute', RODA_CALL2, s + 16), ...line('coro', RODA_BACK2, s + 24), ...line('coro', RODA_BACK2, s + 24, 0.7, -12)]),
  ] },
  ring: { bpm: 126, beats: 144, notes: [
    ...ring(0, 36), ...line('pi', 'A4:4 E5:3 D5:1 B4:2 A4:6', 0, 0.7), ...line('pi', RING_A, 16), ...line('pi', RING_B, 48), ...line('pi', RING_A, 80), ...line('pi', RING_B, 112, 1),
  ] },
  temple: { bpm: 96, beats: 144, notes: [
    ...temple(0, 36), ...line('pipa', repeat(L.g, 4), 0, 0.8), ...line('erhu', TEMPLE_A, 16), ...line('pipa', LUTE_A, 16, 0.75), ...line('erhu', TEMPLE_B, 48), ...line('pipa', LUTE_B, 48, 0.75),
    ...line('pipa', TEMPLE_A, 80, 1), ...line('pipa', LUTE_A, 80, 0.45, -12), ...line('flute', TEMPLE_B, 112), ...line('erhu', TEMPLE_B, 112, 0.6, -12), ...line('pipa', LUTE_B, 112, 0.7),
  ] },
};
export const TUNES = Object.keys(THEMES);
/** Used by the tests: every tune must fill its bars exactly. */
export const lengths = () => Object.fromEntries(Object.entries({ DOJO_A, DOJO_B, KOTO_A, KOTO_B, BAG_A, BAG_B, BAG_LOW, RODA_CALL, RODA_BACK, RODA_CALL2, RODA_BACK2, RING_A, RING_B, TEMPLE_A, TEMPLE_B, LUTE_A, LUTE_B }).map(([k, v]) => [k, v.split('|').map(beats)]));

const baseOf = (k) => (k === null ? 69 : Math.round(k / 6) * 6);
class Band {
  constructor(ctx) {
    this.ctx = ctx; this.bank = new Map();
    this.master = ctx.createGain();
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12; limit.ratio.value = 5;
    this.master.connect(limit).connect(ctx.destination);
    // The room: a training hall.
    this.room = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (noise() - l) * (0.5 - 0.35 * t); d[i] = l * (1 - t) ** 3; } }
    this.room.buffer = ir;
    const back = ctx.createGain(); back.gain.value = 0.32;
    this.room.connect(back).connect(this.master);
  }
  buffer(name, k, ready) {
    const base = baseOf(k), id = name + base;
    if (!this.bank.has(id)) { const x = ready || make(name, base), b = this.ctx.createBuffer(1, x.length, RATE); b.copyToChannel(x, 0); this.bank.set(id, { b, base }); }
    return this.bank.get(id);
  }
  hit([, name, k, loud, long], when, out, beat) {
    const { b, base } = this.buffer(name, k), s = this.ctx.createBufferSource(), g = this.ctx.createGain(), pan = this.ctx.createStereoPanner?.(), level = LEVEL[name] * loud;
    s.buffer = b; s.playbackRate.value = k === null ? 1 : 2 ** ((k - base) / 12);
    g.gain.setValueAtTime(level, when); s.start(when);
    if (HELD.includes(name)) { const end = when + long * beat * (long <= 0.5 ? 0.78 : 0.93); g.gain.setValueAtTime(level, end); g.gain.setTargetAtTime(0, end, 0.035); s.stop(end + 0.3); } 
    s.connect(g);
    if (pan) { pan.pan.value = PAN[name] || 0; g.connect(pan).connect(out); } else g.connect(out);
  }
  bus(level) { const g = this.ctx.createGain(); g.gain.value = level; g.connect(this.master); g.connect(this.room); return g; }
}

let ctx = null, orchestra = null, music = null, quiet = store.get('mute') === '1', want = TUNES.includes(store.get('tune')) ? store.get('tune') : TUNES[0];
const VOLUME = 0.95;
/** Browsers only allow sound after a touch or a key. */
export function wake() {
  if (quiet) return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); orchestra = new Band(ctx); orchestra.master.gain.value = VOLUME;
    setInterval(pump, 200);
    begin(want);
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume();
}
function begin(name) {
  if (music) { const old = music.out; old.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => old.disconnect(), 2500); }
  const th = THEMES[name], notes = [...th.notes].sort((a, b) => a[0] - b[0]), mine = { name, notes, beat: 60 / th.bpm, i: 0, start: Infinity, length: (th.beats * 60) / th.bpm, out: orchestra.bus(1) };
  music = mine;
  const samples = [...new Map(notes.map((n) => [n[1] + baseOf(n[2]), n])).values()].filter((n) => !orchestra.bank.has(n[1] + baseOf(n[2])));
  Promise.all(samples.map(async ([, inst, k]) => orchestra.buffer(inst, k, await prepare(inst, baseOf(k))))).then(() => { if (music === mine) mine.start = ctx.currentTime + 0.25; });
}
const jobs = new Map();
let worker = null, count = 0;
/** Makes a sample away from the page, or here if workers are not allowed. */
function prepare(name, base) {
  if (worker === null) {
    try { worker = new Worker(new URL('./instruments.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data: [id, x] }) => { jobs.get(id)?.done(x); jobs.delete(id); }; worker.onerror = () => { worker = false; for (const j of jobs.values()) j.done(make(j.name, j.base)); jobs.clear(); }; } catch { worker = false; }
  }
  if (!worker) return new Promise((r) => { setTimeout(() => r(make(name, base)), 20 * count++); });
  return new Promise((done) => { jobs.set(++count, { done, name, base }); worker.postMessage([count, name, base]); });
}
function pump() {
  if (!music || ctx.state !== 'running' || music.start === Infinity) return;
  const ahead = ctx.currentTime + 0.8;
  for (; music.i < music.notes.length; music.i++) {
    const n = music.notes[music.i], when = music.start + n[0] * music.beat;
    if (when > ahead) return;
    if (when > ctx.currentTime - 0.1) orchestra.hit(n, Math.max(when, ctx.currentTime), music.out, music.beat);
  }
  if (ctx.currentTime > music.start + music.length + 1.5) { want = TUNES[(TUNES.indexOf(music.name) + 1) % TUNES.length]; begin(want); } // one after another
}
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!quiet) ctx.resume(); });

export const muted = () => quiet, tune = () => want;
export function mute(on) {
  quiet = on; store.set('mute', on ? '1' : '0');
  if (!on) wake(); else if (ctx) ctx.suspend();
}
export function play(name) { want = name; store.set('tune', name); if (quiet) { quiet = false; store.set('mute', '0'); } if (ctx) { ctx.resume(); if (music.name !== name) begin(name); } else wake(); }

/** The blow of the character: air for a kick, a thud for a punch. */
export function hit(pose) {
  if (!ctx || quiet || ctx.state !== 'running' || pose === 'bow') return;
  for (const [name, wait, loud] of pose === 'kick' ? [['swish', 0.1, 1], ['thud', 0.34, 0.8]] : [['swish', 0.05, 0.5], ['thud', 0.2, 1], ['swish', 0.65, 0.5], ['thud', 0.8, 0.8]]) orchestra.hit([0, name, null, loud, 1], ctx.currentTime + wait, orchestra.master, 0.5);
}

/** Renders a tune without playing it, to check its levels. */
export async function render(name, seconds) {
  const off = new OfflineAudioContext(2, seconds * 44100, 44100), b = new Band(off), out = b.bus(1), th = THEMES[name], beat = 60 / th.bpm;
  b.master.gain.value = VOLUME;
  for (const n of th.notes) if (n[0] * beat < seconds) b.hit(n, n[0] * beat + 0.05, out, beat);
  return off.startRendering();
}
