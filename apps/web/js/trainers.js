// Who stands at the door of each place, dressed for what is taught there. They are invented, not portraits of anyone.
import { CLOTHS, FORMS, HAIR_STYLES } from './people.js';
import { rng } from './textures.js';

const DRESS = {
  mma: { robe: 'rash', legs: 'shorts', holds: 'mitts', shoes: 'bare' }, bjj: { robe: 'gi', legs: 'wide', shoes: 'bare', white: 1 }, box: { robe: 'top', legs: 'shorts', holds: 'gloves', shoes: 'tall', hat: 'headgear' },
  kick: { robe: 'top', legs: 'shorts', holds: 'gloves', shoes: 'shin' }, muay: { robe: 'top', legs: 'shorts', holds: 'gloves', shoes: 'bare', hat: 'mongkol' }, tkd: { robe: 'dobok', legs: 'wide', shoes: 'bare', white: 1 },
  kar: { robe: 'gi', legs: 'wide', shoes: 'bare', white: 1, hat: 'band' }, jud: { robe: 'gi', legs: 'wide', shoes: 'bare', color: 6, low: 6 }, kf: { robe: 'kungfu', legs: 'wide', shoes: 'boots' }, aik: { robe: 'hakama', color: 0, low: 9, shoes: 'bare', holds: 'bokken' },
  cap: { robe: 'abada', legs: 'wide', shoes: 'bare', white: 1 }, def: { robe: 'hoodie', legs: 'fitted', shoes: 'platform', holds: 'pads' }, tai: { robe: 'kungfu', legs: 'wide', shoes: 'boots', white: 1 }, otra: { robe: 'hakama', color: 9, low: 9, shoes: 'bare', holds: 'bo' }, none: { robe: 'hoodie', legs: 'fitted', shoes: 'platform' },
};
export const dressFor = (d, r) => { const { white, ...w } = DRESS[d] || DRESS.none, n = (k) => Math.floor(r() * k), color = n(CLOTHS.length); return { color: white ? 0 : color, low: white ? 0 : n(CLOTHS.length), trim: (color + 1 + n(CLOTHS.length - 1)) % CLOTHS.length, shoe: n(CLOTHS.length), belt: n(9), pattern: 'plain', ...w }; };
export function trainer(g, d = g.d?.[0]) {
  const r = rng(g.i * 977 + 3), n = (k) => Math.floor(r() * k), form = FORMS[n(3)];
  return { being: 'human', form, skin: n(6), eyes: n(5), hairColor: n(8), hair: HAIR_STYLES[n(HAIR_STYLES.length - 1)], beard: form !== 'f' && r() < 0.35 ? 'short' : 'none', build: n(3), tall: 1 + n(2), mala: false, ...dressFor(d, r) };
}
