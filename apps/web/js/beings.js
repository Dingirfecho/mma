// The peoples a traveller can belong to, and the pieces that make each one different.
// Every one of them exists in a feminine, a masculine and a non-binary version.
import { CylinderGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three.min.js';

export const GROUPS = { everyday: ['human'], fantasy: [], japan: [], korea: [], china: [] };
const all = (h) => ({ f: h, m: h, n: h });
/** start: skin and hair colours, hair and beard for each version. All of it can be changed afterwards. */
export const BEINGS = {
  human: { group: 'everyday', skin: 1, hairColor: 0, hair: { f: 'long', m: 'short', n: 'bob' } },
  // fantasy
  elf: { group: 'fantasy', skin: 0, hairColor: 4, hair: { f: 'waves', m: 'long', n: 'pony' }, parts: ['pointedEars'] },
  dwarf: { group: 'fantasy', skin: 1, hairColor: 5, hair: { f: 'braids', m: 'long', n: 'buns' }, beard: { m: 'braided', n: 'short' }, tall: 0, build: 2 },
  halfling: { group: 'fantasy', skin: 1, hairColor: 2, hair: all('curly'), parts: ['tipEars'], tall: 0 },
  gnome: { group: 'fantasy', skin: 0, hairColor: 7, hair: { f: 'buns', m: 'short', n: 'bob' }, beard: { m: 'long' }, parts: ['tipEars', 'cone'], tall: 0 },
  orc: { group: 'fantasy', skin: 6, hairColor: 0, hair: { f: 'pony', m: 'topknot', n: 'mohawk' }, parts: ['tusks', 'tipEars'], build: 2, tall: 2 },
  goblin: { group: 'fantasy', skin: 6, hairColor: 3, hair: { f: 'buns', m: 'mohawk', n: 'short' }, parts: ['pointedEars'], face: 'fierce', tall: 0, build: 0 },
  faun: { group: 'fantasy', skin: 2, hairColor: 2, hair: { f: 'waves', m: 'curly', n: 'curly' }, beard: { m: 'goatee' }, parts: ['leafEars', 'horns', 'stubTail'] },
  fairy: { group: 'fantasy', skin: 12, hairColor: 10, hair: { f: 'waves', m: 'short', n: 'bob' }, parts: ['pointedEars', 'gauzeWings'], tall: 0, build: 0 },
  drake: { group: 'fantasy', skin: 9, hairColor: 13, hair: all('mohawk'), parts: ['horns', 'muzzle', 'batWings', 'snakeTail'], face: 'fierceBeast', build: 2, tall: 2 },
  minotaur: { group: 'fantasy', skin: 4, hairColor: 1, hair: all('shaved'), parts: ['bullHorns', 'leafEars', 'muzzle', 'noseRing', 'tuftTail'], face: 'beast', build: 2, tall: 2 },
  // Japanese folklore
  kitsune: { group: 'japan', skin: 0, hairColor: 13, hair: { f: 'long', m: 'topknot', n: 'pony' }, parts: ['foxEars', 'foxTails'] },
  oni: { group: 'japan', skin: 9, hairColor: 0, hair: { f: 'waves', m: 'curly', n: 'mohawk' }, parts: ['oniHorns', 'tusks', 'tipEars'], face: 'fierce', build: 2, tall: 2 },
  tengu: { group: 'japan', skin: 9, hairColor: 7, hair: { f: 'long', m: 'long', n: 'pony' }, beard: { m: 'long' }, parts: ['longNose', 'tokin', 'crowWings'], face: 'fierce' },
  kappa: { group: 'japan', skin: 6, hairColor: 0, hair: all('shaved'), parts: ['dish', 'duckBill', 'shell'], face: 'beast', tall: 0 },
  tanuki: { group: 'japan', patch: '#5a4034', skin: 2, hairColor: 2, hair: all('shaved'), parts: ['roundEars', 'snout', 'ringTail', 'leafHat'], face: 'beast', tall: 0, build: 2 },
  nekomata: { group: 'japan', skin: 1, hairColor: 6, hair: { f: 'bob', m: 'short', n: 'waves' }, parts: ['catEars', 'catWhiskers', 'twoTails'] },
  yukionna: { group: 'japan', skin: 11, hairColor: 0, hair: { f: 'long', m: 'long', n: 'long' }, parts: ['snow'], eyes: 3 },
  // Korean folklore
  dokkaebi: { group: 'korea', skin: 10, hairColor: 13, hair: { f: 'buns', m: 'curly', n: 'afro' }, parts: ['oneHorn', 'tusks', 'tipEars'], face: 'fierce' },
  gumiho: { group: 'korea', skin: 0, hairColor: 7, hair: { f: 'long', m: 'side', n: 'braids' }, parts: ['foxEars', 'nineTails', 'foxPearl'] },
  haetae: { group: 'korea', skin: 7, hairColor: 8, hair: all('shaved'), parts: ['mane', 'roundEars', 'snout', 'midHorn', 'bell', 'tuftTail'], face: 'beast', build: 2 },
  horangi: { group: 'korea', skin: 8, hairColor: 0, hair: all('shaved'), parts: ['roundEars', 'stripes', 'snout', 'ringTail'], face: 'beast', build: 2, tall: 2 },
  samjoko: { group: 'korea', skin: 9, hairColor: 0, hair: all('mohawk'), parts: ['beak', 'crowWings', 'sun', 'birdTail'], face: 'beast' },
  jeoseung: { group: 'korea', skin: 11, hairColor: 0, hair: all('topknot'), parts: ['gat'], eyes: 6 },
  // Chinese folklore
  long: { group: 'china', skin: 7, hairColor: 13, hair: all('mohawk'), parts: ['longHorns', 'muzzle', 'whiskers', 'snakeTail'], face: 'fierceBeast', tall: 2 },
  huli: { group: 'china', skin: 1, hairColor: 5, hair: { f: 'buns', m: 'topknot', n: 'bun' }, parts: ['foxEars', 'foxTails', 'foxPearl'] },
  hou: { group: 'china', patch: '#f0c49a', skin: 3, hairColor: 3, hair: all('shaved'), parts: ['tiara', 'monkey', 'snout', 'longTail'], face: 'beast' },
  qilin: { group: 'china', skin: 8, hairColor: 11, hair: all('mohawk'), parts: ['leafEars', 'antlers', 'muzzle', 'whiskers', 'tuftTail'], face: 'beast' },
  fenghuang: { group: 'china', skin: 13, hairColor: 13, hair: all('shaved'), parts: ['crest', 'beak', 'wings', 'plumes'], face: 'beast' },
  niu: { group: 'china', skin: 13, hairColor: 0, hair: all('topknot'), parts: ['bullHorns', 'leafEars', 'muzzle', 'noseRing', 'tuftTail'], face: 'fierceBeast', build: 2, tall: 2 },
  jiangshi: { group: 'china', skin: 12, hairColor: 0, hair: all('pony'), parts: ['mandarinHat', 'talisman'], eyes: 6 },
};
for (const [k, b] of Object.entries(BEINGS)) if (k !== 'human') GROUPS[b.group].push(k);

/** The look a being starts from, in one of its three versions. */
export function startOf(being, form) {
  const b = BEINGS[being];
  return { being, form, skin: b.skin, hairColor: b.hairColor, hair: b.hair[form], beard: b.beard?.[form] || 'none', tall: b.tall ?? 1, build: b.build ?? 1, eyes: b.eyes ?? 0 };
}

const GOLD = '#e8b742', LIT = '#f2cd63', BONE = '#fff8e0', DARK = '#2b1a24';
const both = (f) => { f(-1); f(1); };
const cone = (k, at, r, len, turn, color, more) => k.add(new CylinderGeometry(0.003, r, len, 9), { at, turn, color, ...more });
const chain = (k, pts, r0, r1, color, more) => { for (let i = 1; i < pts.length; i++) { const a = r0 + ((r1 - r0) * (i - 1)) / (pts.length - 1), b = r0 + ((r1 - r0) * i) / (pts.length - 1); k.limb(pts[i - 1], pts[i], a, b, color, more); k.ball(pts[i], b * 1.02, color, more); } };

// Pieces of the head. k: clay, c: { skin, hair, R, bare } with bare = nothing worn on the head.
const HEAD_PARTS = {
  tiara(k, { R, bare }) {
    if (!bare) return;
    k.add(new TorusGeometry(R * 1.09, 0.017, 8, 30), { at: [0, 0.1, 0], turn: [Math.PI / 2 - 0.12, 0, 0], color: GOLD });
    for (let i = -2; i <= 2; i++) { const a = i * 0.3, h = 0.15 - Math.abs(i) * 0.035; cone(k, [Math.sin(a) * R * 1.09, 0.11 + h / 2, Math.cos(a) * R * 1.09], 0.036, h, [0.06, a, 0], LIT, { size: [1, 1, 0.45] }); }
    k.ball([0, 0.15, R * 1.13], [0.02, 0.028, 0.014], '#d0453f');
  },
  spire(k, { R, bare }) {
    if (!bare) return;
    k.turned([[R * 1.1, 0.08], [R * 1.15, 0.1], [R * 1.1, 0.15], [0.17, 0.18], [0.185, 0.2], [0.125, 0.25], [0.135, 0.27], [0.08, 0.32], [0.09, 0.34], [0.035, 0.42], [0.012, 0.58], [0, 0.6]], GOLD);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; k.ball([Math.sin(a) * R * 1.16, 0.115, Math.cos(a) * R * 1.13], 0.019, i % 2 ? '#d0453f' : '#3f8a5c'); }
    both((s) => cone(k, [s * 0.27, 0.12, 0.02], 0.04, 0.2, [0, 0, -s * 0.35], LIT, { size: [0.5, 1, 1] }));
  },
  halo(k) { k.add(new TorusGeometry(0.33, 0.014, 8, 40), { at: [0, 0.06, -0.17], color: LIT }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.ball([Math.sin(a) * 0.36, 0.06 + Math.cos(a) * 0.36, -0.17], 0.017, GOLD); } },
  faces(k, { skin }) {
    both((s) => {
      k.ball([s * 0.175, -0.015, -0.055], [0.15, 0.175, 0.165], skin);
      const at = (u, y) => [s * (0.175 + Math.cos(u) * 0.152), y, -0.055 + Math.sin(u) * 0.166];
      for (const u of [0.05, 0.75]) { k.ball(at(u, 0.01), [0.02, 0.028, 0.02], '#fffaf2'); k.ball(at(u, 0.008).map((v, i) => v + (i === 0 ? s * 0.012 : 0)), [0.012, 0.018, 0.013], DARK); }
      k.limb(at(0.15, -0.075), at(0.62, -0.075), 0.007, 0.007, '#8b3f3a');
    });
  },
  tusks(k) { both((s) => cone(k, [s * 0.05, -0.095, 0.216], 0.011, 0.042, [0.15, 0, -s * 0.12], BONE)); },
  beak(k) { cone(k, [0, -0.05, 0.3], 0.074, 0.21, [Math.PI / 2 + 0.42, 0, 0], '#e58a2a', { size: [1, 1, 0.85] }); k.ball([0, -0.028, 0.23], [0.06, 0.04, 0.045], '#e58a2a'); },
  hood(k, { skin, hair }) {
    k.ball([0, 0.13, -0.21], [0.31, 0.33, 0.035], skin, { shade: (v) => 0.6 + v * 0.35 });
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.43, r = 0.4 - Math.abs(i) * 0.018, x = Math.sin(a) * r, y = 0.12 + Math.cos(a) * r;
      chain(k, [[Math.sin(a) * 0.12, 0.05, -0.23], [Math.sin(a) * 0.3, 0.12 + Math.cos(a) * 0.3, -0.21], [x, y, -0.15]], 0.045, 0.04, skin);
      k.ball([x, y + 0.004, -0.115], [0.05, 0.042, 0.07], skin);
      both((s) => k.ball([x + s * 0.026, y + 0.026, -0.075], 0.011, '#ffe08a'));
      cone(k, [x, y + 0.055, -0.14], 0.018, 0.05, [0, 0, 0], hair);
    }
  },
  mane(k, { hair, R }) {
    for (const [n, r, z, b] of [[15, 0.262, 0.02, 0.07], [13, 0.262, -0.1, 0.092], [9, 0.18, -0.2, 0.1]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      k.ball([Math.sin(a) * r, Math.cos(a) * r, z], [b, b, b * 0.85], hair, { shade: (v) => 0.78 + v * 0.3 });
    }
    for (let i = 0; i < 3; i++) cone(k, [0, 0.27 - i * 0.02, 0.06 - i * 0.11], 0.05, 0.13, [-0.5 - i * 0.3, 0, 0], hair);
  },
  roundEars(k, { skin }) { both((s) => { k.ball([s * 0.19, 0.225, 0.02], [0.068, 0.072, 0.034], skin); k.ball([s * 0.19, 0.222, 0.046], [0.04, 0.044, 0.015], '#e79aa8'); }); },
  tallEars(k, { skin }) { both((s) => { cone(k, [s * 0.12, 0.31, 0], 0.05, 0.2, [0, 0, -s * 0.2], skin, { size: [1, 1, 0.6] }); cone(k, [s * 0.12, 0.3, 0.02], 0.028, 0.13, [0, 0, -s * 0.2], '#e79aa8', { size: [1, 1, 0.6] }); }); },
  leafEars(k, { skin }) { both((s) => { k.ball([s * 0.295, 0.04, -0.01], [0.09, 0.042, 0.028], skin, { turn: [0, 0, s * 0.25] }); k.ball([s * 0.3, 0.04, 0.012], [0.058, 0.024, 0.016], '#e79aa8', { turn: [0, 0, s * 0.25] }); }); },
  bigEars(k, { skin }) { both((s) => { k.ball([s * 0.33, 0.01, -0.03], [0.155, 0.19, 0.03], skin); k.ball([s * 0.325, 0, 0], [0.11, 0.14, 0.015], '#e7a8b0'); }); },
  monkey(k, { skin }) { both((s) => { k.ball([s * 0.262, 0.01, 0], [0.062, 0.078, 0.032], skin); k.ball([s * 0.268, 0.008, 0.024], [0.038, 0.05, 0.014], '#e7a8b0'); }); },
  pointedEars(k, { skin }) { both((s) => { k.limb([s * 0.215, -0.02, 0.01], [s * 0.41, 0.085, -0.05], 0.045, 0.004, skin); k.limb([s * 0.235, -0.008, 0.032], [s * 0.35, 0.058, -0.012], 0.02, 0.003, '#d98a86'); }); },
  tipEars(k, { skin }) { both((s) => k.limb([s * 0.215, -0.02, 0.01], [s * 0.305, 0.06, -0.02], 0.045, 0.006, skin)); },
  snout(k, { skin }) {
    k.ball([0, -0.085, 0.205], [0.088, 0.062, 0.075], skin, { shade: (v) => 0.95 + v * 0.12 });
    k.ball([0, -0.05, 0.277], [0.032, 0.022, 0.018], '#6b3a3a'); k.limb([0, -0.07, 0.281], [0, -0.095, 0.277], 0.005, 0.005, DARK);
    both((s) => k.limb([0, -0.095, 0.278], [s * 0.042, -0.108, 0.262], 0.005, 0.005, DARK));
  },
  muzzle(k, { skin }) {
    k.ball([0, -0.085, 0.25], [0.084, 0.072, 0.16], skin, { shade: (v) => 0.84 + v * 0.2 });
    both((s) => k.ball([s * 0.034, -0.06, 0.39], [0.013, 0.016, 0.012], DARK));
    both((s) => k.limb([0, -0.115, 0.392], [s * 0.056, -0.106, 0.345], 0.005, 0.005, DARK));
  },
  trunk(k, { skin }) { chain(k, [[0, -0.05, 0.2], [0, -0.1, 0.29], [0, -0.2, 0.33], [0, -0.29, 0.34], [0, -0.34, 0.39], [0, -0.32, 0.44]], 0.07, 0.03, skin); both((s) => k.limb([s * 0.075, -0.1, 0.2], [s * 0.1, -0.13, 0.33], 0.02, 0.004, BONE)); },
  jewel(k) { k.turned([[0.05, 0.3], [0.065, 0.32], [0.05, 0.34]], GOLD); k.add(new OctahedronGeometry(1), { at: [0, 0.42, 0], size: [0.05, 0.075, 0.05], color: '#7fd4e0', shade: (v) => 0.9 + v * 0.3 }); both((s) => k.ball([s * 0.055, 0.36, 0], 0.026, '#d0453f')); },
  longHorns(k) { both((s) => { chain(k, [[s * 0.09, 0.2, 0.04], [s * 0.14, 0.32, -0.03], [s * 0.17, 0.4, -0.13], [s * 0.21, 0.5, -0.17]], 0.032, 0.008, BONE); k.limb([s * 0.14, 0.32, -0.03], [s * 0.21, 0.38, 0.02], 0.018, 0.004, BONE); }); },
  horns(k) { both((s) => chain(k, [[s * 0.09, 0.2, 0.09], [s * 0.115, 0.285, 0.075], [s * 0.115, 0.35, 0.02]], 0.03, 0.008, '#d9c7a0')); },
  antlers(k) {
    both((s) => {
      chain(k, [[s * 0.08, 0.2, 0.02], [s * 0.15, 0.33, -0.02], [s * 0.24, 0.43, -0.02], [s * 0.26, 0.55, 0.01]], 0.022, 0.009, '#b98a5a');
      k.limb([s * 0.15, 0.33, -0.02], [s * 0.12, 0.45, 0.04], 0.014, 0.005, '#b98a5a'); k.limb([s * 0.24, 0.43, -0.02], [s * 0.34, 0.5, 0.01], 0.013, 0.005, '#b98a5a');
      k.ball([s * 0.15, 0.33, -0.02], [0.024, 0.02, 0.024], '#d0453f');
    });
  },
  whiskers(k, { hair }) {
    both((s) => { chain(k, [[s * 0.06, -0.07, 0.33], [s * 0.18, -0.05, 0.37], [s * 0.26, -0.12, 0.35], [s * 0.33, -0.1, 0.32]], 0.011, 0.004, LIT); for (let i = 0; i < 4; i++) cone(k, [s * (0.225 + (i % 2) * 0.02), 0.09 - i * 0.075, -0.05], 0.045, 0.15, [0, 0, -s * (1.3 + i * 0.22)], hair); });
    for (let i = 0; i < 3; i++) cone(k, [(i - 1) * 0.045, -0.16, 0.2], 0.022, 0.1, [Math.PI - 0.3, 0, 0], hair);
  },
  leaves(k) {
    k.limb([0, 0.23, -0.02], [0.02, 0.38, -0.03], 0.016, 0.011, '#6d4a2c');
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.ball([Math.sin(a) * 0.15, 0.275 - (i % 2) * 0.03, Math.cos(a) * 0.14], [0.062, 0.016, 0.1], i % 2 ? '#5f9a3f' : '#7fb84f', { turn: [0.5, a, 0] }); }
    both((s) => k.ball([s * 0.05 + 0.02, 0.4, -0.03], [0.055, 0.014, 0.03], '#7fb84f', { turn: [0, 0, s * 0.5] }));
  },
  spiritMask(k, { R, bare }) {
    k.add(new SphereGeometry(R * 1.1, 26, 14, 0.2, Math.PI - 0.4, Math.PI * 0.2, Math.PI * 0.62), { size: [1, 1.08, 1], color: '#f6ecd2' });
    both((s) => { k.ball([s * 0.095, 0.035, 0.232], [0.05, 0.056, 0.02], '#d0453f'); k.ball([s * 0.095, 0.035, 0.244], [0.036, 0.041, 0.018], '#fffaf2'); k.ball([s * 0.09, 0.032, 0.256], [0.017, 0.021, 0.014], DARK); chain(k, [[s * 0.05, 0.12, 0.235], [s * 0.1, 0.145, 0.222], [s * 0.15, 0.11, 0.195]], 0.012, 0.007, '#2f8f8c'); chain(k, [[s * 0.18, -0.02, 0.19], [s * 0.2, -0.08, 0.15], [s * 0.17, -0.12, 0.17]], 0.012, 0.008, '#3b5db0'); cone(k, [s * 0.235, 0.03, 0.1], 0.05, 0.16, [0, 0, -s * 1.1], '#f7d469'); });
    chain(k, [[0, 0, 0.24], [0, 0.0, 0.34], [0, 0.04, 0.43], [0, 0.12, 0.47]], 0.036, 0.012, '#d0453f');
    k.ball([0, -0.115, 0.215], [0.098, 0.045, 0.04], '#7a1f2a'); for (let i = -3; i <= 3; i++) k.ball([i * 0.024, -0.1, 0.25 - Math.abs(i) * 0.005], [0.011, 0.016, 0.009], '#fffaf2');
    if (bare) { k.turned([[0.18, 0.17], [0.13, 0.26], [0.17, 0.36], [0.26, 0.45], [0.25, 0.46], [0.12, 0.34], [0, 0.32]], '#c9a05a'); for (const [y, r, q] of [[0.2, 0.168, '#d0453f'], [0.27, 0.136, '#3b5db0'], [0.37, 0.182, '#3f8a5c']]) k.add(new TorusGeometry(r, 0.013, 6, 28), { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], color: q }); }
  },
  fur(k, { skin, hair }) {
    for (let i = 0; i < 34; i++) { const a = i * 2.4, y = 0.24 - (i / 34) * 0.42, r = Math.sqrt(Math.max(0, 0.062 - y * y)) + 0.012, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 0.1 && y < 0.13) continue; k.ball([x, y, z], [0.07, 0.075, 0.07], i % 4 ? skin : hair, { shade: (v) => 0.76 + v * 0.3 }); }
    for (let i = -3; i <= 3; i++) k.ball([i * 0.058, -0.185 - (i % 2 ? 0 : 0.02), 0.14 - Math.abs(i) * 0.018], [0.05, 0.062, 0.05], skin, { shade: (v) => 0.76 + v * 0.3 });
    k.ball([0, -0.045, 0.232], [0.028, 0.02, 0.02], '#4a5686');
  },
  warHelmet(k, { R, bare }) {
    if (!bare) return;
    k.turned([[0.29, 0.07], [0.285, 0.12], [0.24, 0.22], [0.11, 0.31], [0.03, 0.35], [0.02, 0.42], [0, 0.43]], '#7a2440');
    k.add(new TorusGeometry(0.287, 0.018, 8, 30), { at: [0, 0.095, 0], turn: [Math.PI / 2, 0, 0], color: GOLD });
    for (let i = -1; i <= 1; i++) { k.limb([i * 0.07, 0.26, -0.08], [i * 0.16, 0.6, -0.12], 0.009, 0.007, '#7a4e30'); k.ball([i * 0.16 + 0.055, 0.54, -0.12], [0.06, 0.05, 0.008], ['#f7d469', '#d0453f', '#f7d469'][i + 1]); }
  },
  skullCrown(k, { bare }) {
    if (!bare) return;
    k.add(new TorusGeometry(0.252, 0.02, 8, 30), { at: [0, 0.11, 0], turn: [Math.PI / 2 - 0.1, 0, 0], color: GOLD });
    for (let i = -2; i <= 2; i++) { const a = i * 0.5, x = Math.sin(a) * 0.262, z = Math.cos(a) * 0.262; k.ball([x, 0.18, z], [0.04, 0.044, 0.036], '#fffaf2'); both((s) => k.ball([Math.sin(a + s * 0.06) * 0.295, 0.182, Math.cos(a + s * 0.06) * 0.295], 0.01, DARK)); cone(k, [x, 0.27, z], 0.022, 0.09, [0, 0, 0], ['#3b5db0', '#f7d469', '#d0453f', '#f7d469', '#3f8a5c'][i + 2]); }
    both((s) => k.ball([s * 0.27, -0.02, 0], [0.03, 0.12, 0.09], ['#d0453f', '#f7d469'][s > 0 ? 1 : 0]));
  },
  foxEars(k, { hair }) { both((s) => { cone(k, [s * 0.145, 0.31, -0.01], 0.082, 0.23, [0, 0, -s * 0.22], hair, { size: [1, 1, 0.55] }); cone(k, [s * 0.143, 0.29, 0.025], 0.048, 0.15, [0, 0, -s * 0.22], '#fff4e8', { size: [1, 1, 0.5] }); }); },
  catEars(k, { hair }) { both((s) => { cone(k, [s * 0.15, 0.28, 0], 0.075, 0.15, [0, 0, -s * 0.25], hair, { size: [1, 1, 0.6] }); cone(k, [s * 0.148, 0.268, 0.03], 0.042, 0.095, [0, 0, -s * 0.25], '#e79aa8', { size: [1, 1, 0.5] }); }); },
  catWhiskers(k) { k.ball([0, -0.05, 0.236], [0.016, 0.011, 0.01], '#c9657a'); both((s) => { for (const y of [-0.045, -0.07]) k.limb([s * 0.09, y, 0.215], [s * 0.25, y + (y < -0.05 ? -0.02 : 0.012), 0.16], 0.005, 0.002, '#f4f0ea'); }); },
  oniHorns(k) { both((s) => { chain(k, [[s * 0.1, 0.2, 0.08], [s * 0.14, 0.3, 0.09], [s * 0.14, 0.42, 0.06]], 0.042, 0.008, LIT); k.add(new TorusGeometry(0.043, 0.012, 6, 16), { at: [s * 0.104, 0.215, 0.082], turn: [Math.PI / 2, 0, -s * 0.35], color: GOLD }); }); },
  oneHorn(k) { chain(k, [[0, 0.22, 0.07], [0, 0.34, 0.1], [0, 0.47, 0.07]], 0.052, 0.008, LIT); k.add(new TorusGeometry(0.053, 0.013, 6, 16), { at: [0, 0.235, 0.072], turn: [Math.PI / 2 - 0.2, 0, 0], color: '#d0453f' }); },
  midHorn(k) { cone(k, [0, 0.3, 0.13], 0.04, 0.17, [0.35, 0, 0], LIT); },
  bell(k) { k.add(new TorusGeometry(0.15, 0.022, 8, 24), { at: [0, -0.215, 0.02], turn: [Math.PI / 2, 0, 0], color: '#d0453f' }); k.ball([0, -0.25, 0.17], [0.045, 0.045, 0.045], GOLD); k.ball([0, -0.268, 0.205], [0.012, 0.018, 0.01], DARK); },
  bullHorns(k) { both((s) => { chain(k, [[s * 0.18, 0.16, 0], [s * 0.33, 0.2, 0.01], [s * 0.42, 0.3, 0.03], [s * 0.42, 0.42, 0.06]], 0.052, 0.01, BONE); k.add(new TorusGeometry(0.05, 0.013, 6, 16), { at: [s * 0.27, 0.185, 0.005], turn: [0, Math.PI / 2, 0], color: GOLD }); }); },
  noseRing(k) { k.add(new TorusGeometry(0.03, 0.008, 8, 18), { at: [0, -0.115, 0.405], color: GOLD }); },
  longNose(k, { skin }) { chain(k, [[0, -0.03, 0.22], [0, -0.022, 0.34], [0, -0.005, 0.46]], 0.034, 0.022, skin); both((s) => k.ball([s * 0.022, -0.05, 0.235], [0.018, 0.014, 0.014], skin)); },
  tokin(k, { bare }) { if (!bare) return; k.add(new CylinderGeometry(0.05, 0.062, 0.075, 6), { at: [0, 0.225, 0.13], turn: [0.55, 0, 0], color: DARK }); both((s) => k.limb([s * 0.05, 0.205, 0.145], [s * 0.225, 0.02, 0.09], 0.007, 0.007, '#d0453f')); },
  dish(k, { bare }) {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; k.limb([Math.sin(a) * 0.12, 0.225, Math.cos(a) * 0.12], [Math.sin(a) * 0.255, 0.1, Math.cos(a) * 0.25], 0.035, 0.008, '#2b2a24'); }
    if (bare) { k.turned([[0.1, 0.2], [0.145, 0.235], [0.135, 0.245], [0.09, 0.225], [0, 0.222]], '#f4ead2'); k.add(new CylinderGeometry(0.115, 0.115, 0.012, 20), { at: [0, 0.232, 0], color: '#6fc3dc' }); }
  },
  duckBill(k) { k.ball([0, -0.07, 0.25], [0.085, 0.026, 0.085], '#e3b23c'); k.ball([0, -0.1, 0.235], [0.07, 0.02, 0.07], '#c98b3a'); both((s) => k.ball([s * 0.022, -0.05, 0.29], [0.008, 0.006, 0.01], DARK)); },
  leafHat(k, { bare }) { if (bare) { k.ball([0, 0.262, 0.03], [0.085, 0.014, 0.12], '#5f9a3f', { turn: [0.25, 0.3, 0] }); k.limb([-0.03, 0.27, -0.07], [-0.055, 0.31, -0.13], 0.009, 0.005, '#4b7a38'); } },
  snow(k) { k.ball([0, 0.1, 0.236], [0.02, 0.028, 0.012], '#8fd4f0'); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.33 + (i % 3) * 0.05; k.add(new OctahedronGeometry(1), { at: [Math.sin(a) * r, 0.28 - i * 0.075, Math.cos(a) * r - 0.06], size: i % 2 ? 0.022 : 0.032, color: i % 2 ? '#ffffff' : '#bfe6f7', shade: (v) => 0.9 + v * 0.25 }); } },
  foxPearl(k) { k.ball([0.3, 0.17, 0.2], 0.05, '#8fe3ff', { shade: (v) => 1 + v * 0.3 }); for (let i = 0; i < 3; i++) k.ball([0.3 + Math.sin(i * 2.1) * 0.07, 0.17 + Math.cos(i * 2.1) * 0.07, 0.19], 0.012, '#e9fbff'); },
  stripes(k) { // the mark on the brow and the stripes of a tiger
    const line = (a, b) => k.limb(a, b, 0.013, 0.007, DARK);
    for (const [y, w] of [[0.16, 0.045], [0.13, 0.06], [0.1, 0.045]]) line([-w, y, Math.sqrt(0.0576 - y * y - w * w) + 0.004], [w, y, Math.sqrt(0.0576 - y * y - w * w) + 0.004]); line([0, 0.175, 0.165], [0, 0.09, 0.224]);
    both((s) => { for (const y of [0.02, -0.03, -0.08]) line([s * 0.232, y, 0.045], [s * 0.19, y - 0.008, 0.142]); for (const z of [-0.02, -0.1]) line([s * 0.2, 0.13, z], [s * 0.11, 0.21, z]); });
  },
  sun(k) { k.add(new TorusGeometry(0.31, 0.016, 8, 40), { at: [0, 0.07, -0.18], color: '#f2a53c' }); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; cone(k, [Math.sin(a) * 0.37, 0.07 + Math.cos(a) * 0.37, -0.18], 0.026, 0.09, [0, 0, -a], i % 2 ? '#d0453f' : LIT); } },
  gat(k, { bare }) { // the black horsehair hat, with a string of beads
    if (!bare) return;
    const black = { shade: (v, a) => 0.9 + Math.cos(a * 30) * 0.1 };
    k.turned([[0.42, 0.115], [0.425, 0.125], [0.16, 0.15], [0.155, 0.15], [0.135, 0.37], [0, 0.372]], '#25232e', black);
    both((s) => { for (let i = 0; i < 6; i++) k.ball([s * (0.235 - i * 0.032), 0.08 - i * 0.07, 0.09 + i * 0.018], 0.016, i % 2 ? '#e3b23c' : '#25232e'); });
  },
  mandarinHat(k, { bare }) { if (!bare) return; k.turned([[0.262, 0.08], [0.31, 0.1], [0.315, 0.2], [0.275, 0.19]], '#23304f'); k.turned([[0.27, 0.15], [0.2, 0.26], [0.05, 0.31], [0, 0.312]], '#b03a36', { shade: (v, a) => 0.86 + Math.cos(a * 18) * 0.12 }); k.ball([0, 0.345, 0], 0.036, GOLD); },
  talisman(k) { k.ball([0.0, 0.02, 0.252], [0.043, 0.13, 0.006], '#f2d24e', { shade: () => 1 }); for (const [y, w] of [[0.1, 0.022], [0.065, 0.03], [0.03, 0.02], [-0.005, 0.03], [-0.045, 0.024]]) k.limb([-w, y, 0.261], [w, y + 0.012, 0.261], 0.006, 0.006, '#c0392f'); k.limb([0, 0.11, 0.261], [0, -0.07, 0.261], 0.005, 0.005, '#c0392f'); },
  crest(k) { for (let i = 0; i < 5; i++) { const a = -0.5 - i * 0.28, l = 0.2 + (i % 2) * 0.06, y = Math.cos(a) * 0.24, z = Math.sin(a) * 0.24 + 0.1; k.limb([0, y, z], [(i - 2) * 0.05, y + l, z - 0.06], 0.012, 0.006, GOLD); k.ball([(i - 2) * 0.05, y + l, z - 0.06], [0.03, 0.045, 0.02], ['#d0453f', '#3b78c0', '#3f8a5c', '#d47a9c', '#7d56b0'][i]); } },
  cone(k, { bare, trim }) { if (!bare) return; k.turned([[0.285, 0.07], [0.29, 0.1], [0.2, 0.26], [0.1, 0.45], [0.03, 0.62], [0, 0.64]], trim, { turn: [-0.12, 0, 0] }); k.add(new TorusGeometry(0.275, 0.026, 8, 30), { at: [0, 0.085, 0], turn: [Math.PI / 2 - 0.1, 0, 0], color: '#f4f0ea' }); },
};
/** Beings with ears of their own do not get human ones. */
export const OWN_EARS = ['foxEars', 'catEars', 'roundEars', 'tallEars', 'leafEars', 'bigEars', 'monkey', 'pointedEars', 'tipEars', 'fur', 'faces', 'spiritMask'];

export function headParts(being, clay, about) { for (const p of BEINGS[being].parts || []) HEAD_PARTS[p]?.(clay, about); }

/** Pieces of the body: put(name, clay, pivot) adds a part that can move on its own. */
export function bodyParts(being, make, put, { skin, hair, main, trim }) {
  const has = (p) => (BEINGS[being].parts || []).includes(p);
  if (has('wings')) both((s) => {
    const w = make(), top = '#e3493a', tip = '#f2cd63';
    chain(w, [[0, 0, 0], [s * 0.16, 0.12, -0.05], [s * 0.34, 0.1, -0.09]], 0.035, 0.024, top);
    for (let i = 0; i < 7; i++) { const f = i / 6, a = 0.15 + f * 1.05, len = 0.2 + f * 0.13, x = 0.04 + f * 0.27; w.ball([s * (x + Math.sin(a) * len * 0.45), 0.09 - Math.cos(a) * len * 0.75 + f * 0.04, -0.06 - f * 0.03], [0.044, len * 0.78, 0.014], i % 2 ? tip : top, { turn: [0, 0, s * a] }); }
    put(s < 0 ? 'wingR' : 'wingL', w, [s * 0.05, 0.62, -0.13]);
  });
  if (has('crowWings') || has('batWings') || has('gauzeWings')) both((s) => {
    const w = make();
    if (has('gauzeWings')) for (const [y, a, len, r] of [[0.14, 0.95, 0.24, 0.1], [-0.1, 1.95, 0.17, 0.075]]) { w.ball([s * Math.sin(a) * len, y + Math.cos(a) * len, -0.05], [r, len * 0.95, 0.008], '#bdeaf2', { turn: [0, 0, -s * a], shade: (v, q) => 0.92 + Math.cos(q * 7) * 0.12 }); w.ball([s * Math.sin(a) * len * 1.3, y + Math.cos(a) * len * 1.3, -0.045], [r * 0.4, len * 0.3, 0.01], '#f2a3c0', { turn: [0, 0, -s * a] }); }
    else {
      const bat = has('batWings'), top = bat ? skin : '#2c2a3d', tip = bat ? '#e8a05a' : '#4a4a68';
      chain(w, [[0, 0, 0], [s * 0.18, 0.2, -0.06], [s * 0.4, 0.17, -0.1]], 0.036, 0.018, top);
      for (let i = 0; i < 6; i++) { const f = i / 5, a = 0.12 + f * 1.05, len = 0.24 + f * 0.13, x = 0.05 + f * 0.3; if (bat) { if (i % 2) chain(w, [[s * x, 0.12 + f * 0.08, -0.06], [s * (x + Math.sin(a) * len), 0.12 - Math.cos(a) * len, -0.08]], 0.016, 0.006, top); w.ball([s * (x + Math.sin(a) * len * 0.42), 0.1 - Math.cos(a) * len * 0.5, -0.07], [0.055, len * 0.56, 0.008], tip, { turn: [0, 0, s * a] }); } else w.ball([s * (x + Math.sin(a) * len * 0.45), 0.13 - Math.cos(a) * len * 0.72 + f * 0.05, -0.06 - f * 0.03], [0.05, len * 0.8, 0.015], i % 2 ? tip : top, { turn: [0, 0, s * a] }); }
    }
    put(s < 0 ? 'wingR' : 'wingL', w, [s * 0.05, 0.62, -0.13]);
  });
  const t = make();
  const brush = (a, up, tone) => { const x = Math.sin(a), pts = [[0, 0, 0], [x * 0.13, up * 0.25, -0.15], [x * 0.29, up * 0.62, -0.26], [x * 0.38, up, -0.27]]; [0.04, 0.07, 0.085, 0.06].forEach((r, i) => { t.ball(pts[i], [r, r * 1.15, r], tone); if (i) t.limb(pts[i - 1], pts[i], [0.035, 0.06, 0.08][i - 1], [0.06, 0.08, 0.055][i - 1], tone); }); cone(t, [x * 0.42, up + 0.09, -0.26], 0.058, 0.15, [0, 0, -x * 0.35], '#fff8ee'); };
  if (has('foxTails')) for (const a of [-0.75, 0, 0.75]) brush(a, 0.34 - Math.abs(a) * 0.08, hair);
  if (has('nineTails')) for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.3; brush(a, 0.46 - Math.abs(a) * 0.24 + (i % 2) * 0.05, i % 2 ? '#f7ede2' : hair); }
  if (has('twoTails')) both((s) => chain(t, [[0, 0, 0], [s * 0.06, -0.08, -0.17], [s * 0.15, 0.05, -0.3], [s * 0.16, 0.24, -0.3], [s * 0.24, 0.36, -0.26]], 0.034, 0.024, hair));
  if (has('ringTail')) { const pts = [[0, 0, 0], [0, -0.06, -0.12], [0.02, -0.05, -0.24], [0.04, 0.04, -0.33], [0.05, 0.16, -0.36], [0.05, 0.27, -0.33]]; for (let i = 1; i < pts.length; i++) { const r = being === 'horangi' ? 0.04 : 0.07 + (i < 4 ? i * 0.006 : 0), col = i % 2 ? skin : being === 'horangi' ? DARK : '#5a4034'; t.limb(pts[i - 1], pts[i], r, r, col); t.ball(pts[i], r, col); } }
  if (has('plumes')) for (let i = -2; i <= 2; i++) { const c = ['#d0453f', '#3b78c0', '#e3b23c', '#3f8a5c', '#7d56b0'][i + 2]; chain(t, [[i * 0.02, 0, 0], [i * 0.07, -0.05, -0.18], [i * 0.13, -0.18, -0.32], [i * 0.17, -0.26, -0.46]], 0.026, 0.014, c); t.ball([i * 0.17, -0.265, -0.48], [0.05, 0.018, 0.075], c); t.ball([i * 0.17, -0.25, -0.485], [0.022, 0.012, 0.032], LIT); }
  if (has('birdTail')) for (let i = -2; i <= 2; i++) { t.ball([i * 0.07, 0.03 + (2 - Math.abs(i)) * 0.03, -0.2], [0.045, 0.02, 0.2], ['#c0472f', '#f2cd63', '#4fae8c', '#f2cd63', '#c0472f'][i + 2], { turn: [0.5, i * -0.32, 0] }); }
  if (has('snakeTail')) { chain(t, [[0, 0, 0], [0.02, -0.16, -0.16], [0.12, -0.25, -0.33], [0.3, -0.27, -0.36], [0.4, -0.27, -0.22], [0.47, -0.22, -0.12]], 0.095, 0.02, skin, { shade: (v) => 0.8 + v * 0.2 }); if (being === 'long' || being === 'drake') for (const [x, y, z] of [[0.02, -0.06, -0.2], [0.09, -0.15, -0.36], [0.24, -0.18, -0.4]]) cone(t, [x, y, z], 0.035, 0.09, [-0.4, 0, 0], hair); }
  if (has('longTail')) chain(t, [[0, 0, 0], [0, -0.12, -0.18], [0.03, -0.08, -0.36], [0.05, 0.12, -0.44], [0.05, 0.3, -0.38], [0.05, 0.36, -0.28], [0.05, 0.3, -0.24]], 0.03, 0.022, skin);
  if (has('tuftTail')) { chain(t, [[0, 0, 0], [0, -0.06, -0.17], [0.03, 0.06, -0.3], [0.05, 0.22, -0.33]], 0.028, 0.022, skin); for (const [x, y, z] of [[0.05, 0.3, -0.33], [0.01, 0.34, -0.3], [0.1, 0.35, -0.31], [0.05, 0.4, -0.36]]) t.ball([x, y, z], 0.065, hair); }
  if (has('hairTail')) { chain(t, [[0, 0, 0], [0, 0.03, -0.14], [0, -0.1, -0.25], [0, -0.26, -0.28]], 0.06, 0.02, hair, { shade: (v, a) => 0.8 + Math.cos(a * 5) * 0.14 }); }
  if (has('stubTail')) { t.ball([0, 0.02, -0.05], [0.05, 0.075, 0.05], hair); }
  if (t.p.length) put('tail', t, [0, 0.36, -0.13]);
  const x = make();
  if (has('shell')) { x.ball([0, 0.52, -0.15], [0.23, 0.27, 0.12], '#6b7a2f', { shade: (v, a) => 0.75 + v * 0.25 + Math.cos(a * 6) * 0.1 }); x.add(new TorusGeometry(0.225, 0.024, 8, 30), { at: [0, 0.52, -0.13], size: [1, 1.17, 1], color: '#d8c98a' }); }
  if (has('arms')) both((s) => { for (const [ex, ey, hx, hy] of [[0.33, 0.8, 0.36, 1.02], [0.36, 0.62, 0.5, 0.74]]) { x.limb([s * 0.14, 0.7, -0.06], [s * ex, ey, -0.07], 0.045, 0.036, skin); x.limb([s * ex, ey, -0.07], [s * hx, hy, -0.03], 0.036, 0.032, skin); x.ball([s * hx, hy + 0.03, -0.03], 0.042, skin); x.add(new TorusGeometry(0.038, 0.01, 6, 14), { at: [s * hx, hy - 0.03, -0.035], turn: [Math.PI / 2, 0, 0], color: GOLD }); } });
  if (has('garland')) for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; x.ball([Math.sin(a) * 0.165, 0.69 - Math.cos(a) * 0.085 - 0.02, 0.02 + Math.cos(a) * 0.15], 0.032, ['#f7a03c', '#fff6e0', '#f2a3c0'][i % 3]); }
  if (has('ribbon')) ribbon(x, '#bfe3f2');
  if (x.p.length) put('extra', x, [0, 0, 0]);
}

/** A scarf of cloud that floats behind the shoulders. */
export function ribbon(k, color) {
  let pts = [[-0.42, 0.2, 0.05], [-0.47, 0.42, 0.02], [-0.33, 0.62, -0.08], [-0.27, 0.9, -0.2], [-0.14, 1.12, -0.32], [0, 1.18, -0.36], [0.14, 1.12, -0.32], [0.27, 0.9, -0.2], [0.33, 0.62, -0.08], [0.47, 0.42, 0.02], [0.42, 0.2, 0.05]];
  for (let n = 0; n < 2; n++) pts = pts.flatMap((p, i) => (i ? [0.25, 0.75].map((f) => p.map((v, j) => pts[i - 1][j] + (v - pts[i - 1][j]) * f)) : [])); // round the corners
  for (let i = 1; i < pts.length; i++) k.limb(pts[i - 1], pts[i], 0.022, 0.022, color, { shade: () => 1.02 }).ball(pts[i], 0.022, color, { shade: () => 1.02 });
}
