// The instruments that play the tunes, made from sine waves and noise. It also runs as a worker,
// so that preparing the sounds never slows the walk down.
export const RATE = 32000, TAU = Math.PI * 2;
export const noise = () => Math.random() * 2 - 1;

/** Fills a buffer and evens out its loudness. */
function sample(seconds, make) {
  const n = Math.floor(seconds * RATE), x = new Float32Array(n);
  make(x, n);
  let peak = 1e-6;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const tail = RATE * 0.04;
  for (let i = 0; i < n; i++) x[i] = (x[i] / peak) * 0.9 * Math.min(1, (n - i) / tail);
  return x;
}
/** Adds up harmonics: amp(h) is the loudness of each one, bend(t) a small change of pitch. */
function tones(x, f, amp, env, bend = () => 1, phase = 0) {
  const top = Math.min(24, Math.floor((RATE * 0.42) / f));
  for (let h = 1; h <= top; h++) {
    const a = amp(h);
    if (a < 0.002) continue;
    let p = phase * h * 0.37;
    for (let i = 0; i < x.length; i++) { const t = i / RATE; p += (f * h * bend(t)) / RATE; x[i] += Math.sin(TAU * p) * a * env(t, h); }
  }
}

/** A string: a burst of noise that goes round and loses its brightness. */
function pluck(x, f, keep, bright) {
  const n = RATE / f, size = Math.ceil(n) + 1, d = new Float32Array(size);
  let l = 0;
  for (let i = 0; i < size; i++) { l += (noise() - l) * bright; d[i] = l; }
  for (let i = 0, r = 0, prev = 0; i < x.length; i++) {
    const j = Math.floor(r), u = r - j, v = d[j % size] * (1 - u) + d[(j + 1) % size] * u, y = (v * 0.5 + prev * 0.5) * keep;
    x[i] += v; prev = v; d[(i + Math.ceil(n)) % size] = y; r = i + 0.5 - n; while (r < 0) r += size; r %= size;
  }
}
function breath(x, f, k) { let a = 0, b = 0; const c = Math.min(0.9, (TAU * f * 1.5) / RATE); for (let i = 0; i < x.length; i++) { a += (noise() - a) * c; b += (a - b) * c * 0.4; const t = i / RATE; x[i] += (a - b) * k * (1 + 2.5 * Math.exp(-t * 14)) * Math.min(1, t / 0.03); } }
function drum(x, f, fall, decay, skin, dry) { let p = 0, l = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE; p += (f * (1 + 1.1 * Math.exp(-t * fall))) / RATE; l += (noise() - l) * 0.35; x[i] += (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * p * 1.59) * Math.exp(-t * decay * 1.5)) * Math.exp(-t * decay) * Math.min(1, t * 900) + l * skin * Math.exp(-t * dry); } }
function metal(x, list, decay) { list.forEach((f, k) => { for (let i = 0; i < x.length; i++) { const t = i / RATE; x[i] += (Math.sin(TAU * f * t * (1 + 0.0004 * k)) / (1 + k * 0.45)) * Math.exp(-t * decay * (1 + k * 0.35)) * Math.min(1, t * 700); } }); }

// Each one makes a sample at a given pitch; samples are made every half octave and stretched in between.
const MAKE = {
  // Breath, a slow bloom and a wide vibrato that comes late.
  shaku: (f) => sample(3.4, (x) => {
    const bend = (t) => 1 + 0.011 * Math.sin(t * 29) * Math.min(1, Math.max(0, t - 0.35) * 2) - 0.03 * Math.exp(-t * 16);
    tones(x, f, (h) => [0, 1, 0.42, 0.3, 0.1, 0.07, 0.03][h] || 0, (t) => Math.min(1, t / 0.09) * (0.9 + 0.1 * Math.sin(t * 29)), bend);
    breath(x, f, 0.2);
  }),
  flute: (f) => sample(2.6, (x) => { tones(x, f, (h) => [0, 1, 0.3, 0.12, 0.05][h] || 0, (t) => Math.min(1, t / 0.045), (t) => 1 + 0.005 * Math.sin(t * 34) * Math.min(1, t * 3)); breath(x, f, 0.1); }),
  koto: (f) => sample(2.2, (x) => pluck(x, f, 0.996, 0.55)),
  pipa: (f) => sample(1.4, (x) => pluck(x, f, 0.99, 0.85)),
  ebass: (f) => sample(1.6, (x) => { pluck(x, f, 0.996, 0.22); for (let i = 0, p = 0; i < x.length; i++) { p += f / RATE; x[i] += Math.sin(TAU * p) * 0.6 * Math.exp((-i / RATE) * 1.6); } }),
  // A steel string on a gourd, and the caxixi with the coin half pressed.
  berimbau: (f) => sample(1.1, (x) => { pluck(x, f, 0.994, 0.7); const y = Float32Array.from(x); for (let i = 0, a = 0, b = 0; i < x.length; i++) { a += (y[i] - a) * 0.14; b += (a - b) * 0.05; x[i] = y[i] * 0.45 + (a - b) * 2.2; } }),
  buzz: () => sample(0.2, (x, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / RATE, w = noise(); l += (w - l) * 0.5; x[i] = (w - l) * Math.exp(-t * 26) + Math.sign(Math.sin(TAU * 155 * t)) * 0.3 * Math.exp(-t * 34); } }),
  brass: (f) => sample(2.4, (x) => { for (const d of [0.997, 1.003]) tones(x, f * d, (h) => 1 / h ** 0.9 / (1 + ((h * f) / 2600) ** 2), (t, h) => Math.min(1, t / (0.025 + h * 0.006)) * (0.78 + 0.22 * Math.exp(-t * 6)), (t) => 1 - 0.02 * Math.exp(-t * 45), d); }),
  keys: (f) => sample(1.6, (x) => { for (const d of [1, 1.004]) tones(x, f * d, (h) => [0, 1, 0.7, 0.4, 0.35, 0.1, 0.18][h] || 0, (t) => Math.min(1, t * 180) * (0.7 + 0.3 * Math.exp(-t * 9)), undefined, d); }),
  // Several voices on an open vowel.
  coro: (f) => sample(2.4, (x) => { const body = (q) => Math.exp(-(((q - 720) / 230) ** 2)) + 0.6 * Math.exp(-(((q - 1150) / 260) ** 2)) + 0.16 * Math.exp(-(((q - 2700) / 420) ** 2)) + 0.12; for (const [d, w] of [[0.991, 27], [1, 31], [1.008, 35]]) tones(x, f * d, (h) => body(h * f) / h ** 0.5, (t) => Math.min(1, t / 0.05), (t) => 1 + 0.006 * Math.sin(t * w) - 0.02 * Math.exp(-t * 22), w); }),
  // A loud reed with four small tongues.
  pi: (f) => sample(2.4, (x) => { const body = (q) => 0.25 + Math.exp(-(((q - 1250) / 500) ** 2)) + 0.7 * Math.exp(-(((q - 3000) / 800) ** 2)); tones(x, f, (h) => body(h * f) / h ** 0.35, (t) => Math.min(1, t / 0.018), (t) => 1 + 0.009 * Math.sin(t * 40) * Math.min(1, t * 5) - 0.035 * Math.exp(-t * 28)); }),
  erhu: (f) => sample(3, (x) => { const body = (q) => 0.2 + Math.exp(-(((q - 900) / 330) ** 2)) + 0.6 * Math.exp(-(((q - 2100) / 500) ** 2)); tones(x, f, (h) => body(h * f) / h ** 0.8, (t) => Math.min(1, t / 0.06), (t) => 1 + 0.009 * Math.sin(t * 37) * Math.min(1, Math.max(0, t - 0.1) * 4) - 0.03 * Math.exp(-t * 18)); breath(x, f * 3, 0.03); }),
  // Drums: a falling tone and a noise for the skin.
  taiko: () => sample(1.5, (x) => drum(x, 62, 46, 3.4, 0.5, 60)), kick: () => sample(0.4, (x) => drum(x, 52, 90, 11, 0.25, 160)), atabaque: () => sample(0.7, (x) => drum(x, 108, 40, 7, 0.35, 90)),
  khlong: () => sample(0.7, (x) => drum(x, 142, 44, 8, 0.35, 90)), khlongHigh: () => sample(0.4, (x) => drum(x, 228, 60, 14, 0.4, 120)), shime: () => sample(0.25, (x) => drum(x, 410, 80, 26, 0.6, 90)), slap: () => sample(0.2, (x) => drum(x, 330, 60, 34, 1.4, 55)), thud: () => sample(0.35, (x) => drum(x, 74, 80, 15, 0.9, 60)),
  snare: () => sample(0.3, (x, n) => { drum(x, 185, 50, 24, 0, 1); for (let i = 0; i < n; i++) x[i] += noise() * 0.9 * Math.exp((-i / RATE) * 17); }),
  hat: () => sample(0.09, (x, n) => { let l = 0; for (let i = 0; i < n; i++) { const w = noise(); l += (w - l) * 0.6; x[i] = (w - l) * Math.exp((-i / RATE) * 60); } }),
  pandeiro: () => sample(0.16, (x, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / RATE, w = noise(); l += (w - l) * 0.45; x[i] = (w - l) * Math.exp(-t * 32) + Math.sin(TAU * 5200 * t) * 0.2 * Math.exp(-t * 40); } }),
  swish: () => sample(0.26, (x, n) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = i / n, k = 0.08 + 0.3 * Math.sin(u * Math.PI); a += (noise() - a) * k; b += (a - b) * 0.06; x[i] = (a - b) * Math.sin(u * Math.PI) ** 2; } }),
  block: () => sample(0.16, (x) => metal(x, [820, 1330], 42)), kane: () => sample(0.5, (x) => metal(x, [2150, 3420, 5100], 13)), ching: () => sample(1.2, (x) => metal(x, [2890, 2912, 5480, 7900], 4.2)), chap: () => sample(0.2, (x) => metal(x, [2600, 4100, 6300], 34)),
  gong: () => sample(4, (x) => metal(x, [98, 163, 211, 287, 341, 452, 618, 803, 1130], 0.9)), bell: () => sample(2.4, (x) => metal(x, [740, 1480, 1998, 2960, 4210], 2.1)),
};
export const make = (name, base) => MAKE[name](440 * 2 ** ((base - 69) / 12));
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: [id, name, base] }) => { const x = make(name, base); self.postMessage([id, x], [x.buffer]); };
