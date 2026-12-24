// The character: who walks the city, how they look and what they train in.
import { t } from './i18n.js';
import { button, el } from './dom.js';
import { BEARDS, BELTS, CLOTHS, DEFAULT, EYES, FACES, FIGHT, FORMS, HAIRS, HAIR_STYLES, HATS, HOLDS, LEGS, PATTERNS, randomLook, ROBES, COUTURE, SHOES, SHORT, SKINS } from './people.js';
import { BEINGS, GROUPS, startOf } from './beings.js';
import { portrait, preview } from './studio.js';
import { close, show, whenClosed } from './windows.js';

const NECKS = ['none', 'scarf', 'pearls'], BACKS = ['none', 'cape', 'pack', 'parasol'], BELTED = ['gi', 'dobok', 'hakama', 'kungfu', 'abada', 'samurai'];
const START = { ...DEFAULT, being: 'human', form: 'n', skin: 2, hair: 'curly', hairColor: 1, robe: 'gi', color: 0, trim: 6, pattern: 'plain', legs: 'wide', low: 0, shoes: 'bare', shoe: 1, belt: 0, holds: 'none', mala: false };
const LISTS = { being: Object.keys(BEINGS), form: FORMS, hair: HAIR_STYLES, beard: BEARDS, robe: [...FIGHT, ...ROBES, ...COUTURE], pattern: PATTERNS, legs: LEGS, shoes: SHOES, hat: HATS, face: FACES, neck: NECKS, back: BACKS, holds: HOLDS };
const SIZES = { skin: SKINS.length, eyes: EYES.length, hairColor: HAIRS.length, color: CLOTHS.length, trim: CLOTHS.length, low: CLOTHS.length, shoe: CLOTHS.length, belt: BELTS.length, build: 3, tall: 3 };

/** Keeps only what the figures know how to draw, whatever a saved file says. */
export function cleanLook(from) {
  const look = { ...START };
  for (const [k, list] of Object.entries(LISTS)) if (list.includes(from?.[k])) look[k] = from[k];
  for (const [k, n] of Object.entries(SIZES)) if (Number.isInteger(from?.[k]) && from[k] >= 0 && from[k] < n) look[k] = from[k];
  look.name = typeof from?.name === 'string' ? from.name.slice(0, 24) : '';
  return look;
}
const anyLook = (name) => cleanLook({ ...randomLook(Math.random, { fight: 0.75 }), name });

let ids = 0;
/** options: [value, label, colour?] */
function choose(legend, options, value, change) {
  const f = el('fieldset', '', 'field'), row = el('div', '', 'chips'), name = `f${++ids}`;
  f.append(el('legend', legend), row);
  for (const [v, label, colour] of options) {
    const l = el('label'), i = el('input'), s = el('span', colour ? '' : label, colour ? 'dot' : '');
    Object.assign(i, { type: 'radio', name, checked: v === value });
    if (colour) { s.style.setProperty('--c', colour); i.setAttribute('aria-label', label); l.title = label; }
    i.onchange = () => change(v);
    l.append(i, s); row.append(l);
  }
  return f;
}
const named = (keys, names) => keys.map((k, i) => [k, names[i]]);
let drawing = 0; // only the pictures of the open tab are drawn, one in each frame
function gallery(legend, options, value, change, lookOf, full) {
  const f = choose(legend, options, value, change), mine = drawing, todo = [];
  f.classList.add('gallery');
  [...f.querySelectorAll('label')].forEach((l, i) => { const c = el('canvas'); c.width = 132; c.height = full ? 176 : 132; c.setAttribute('aria-hidden', 'true'); l.querySelector('span').prepend(c); todo.push([c, options[i][0]]); });
  f.start = () => { const job = mine === drawing && todo.shift(); if (!job) return; portrait(job[0], lookOf(job[1]), full); requestAnimationFrame(f.start); };
  return f;
}

const TABS = ['who', 'body', 'clothes', 'extras'];
export function showCreator(game) {
  const c = t.look, look = { ...game.look }, box = el('div'), stand = el('div'), canvas = el('canvas'), side = el('div', '', 'side'), form = el('div'), tabs = el('div', '', 'tabs'), right = el('div');
  let tab = 'who', drag = null;
  box.id = 'look'; stand.id = 'stand'; form.id = 'look-form';
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = 230 * d; canvas.height = 300 * d; canvas.setAttribute('aria-hidden', 'true');
  whenClosed(null);
  const stage = preview(canvas, look, matchMedia('(prefers-reduced-motion: reduce)').matches);
  canvas.onpointerdown = (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (drag !== null) { stage.turn((e.clientX - drag) * 0.012); drag = e.clientX; } };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };

  const nameOf = (id) => { const n = c.beings[id]; return n[FORMS.indexOf(look.form)] || n[0]; };
  const change = (more) => { Object.assign(look, more); stage.set(look); };
  const set = (k) => (v) => change({ [k]: v });
  const pick = (k, names, values, title = c[k]) => choose(title, named(values, names), look[k], set(k));
  const tint = (k, hex) => choose(c[k], hex.map((x, i) => [i, `${c[k]} ${i + 1}`, x]), look[k], set(k));
  const drawn = (k, names, values, full, title = c[k]) => gallery(title, named(values, names), look[k], set(k), (v) => ({ ...look, [k]: v }), full);
  const pages = {
    who: () => {
      const name = el('div', '', 'field'), l = el('label', c.name), i = el('input');
      Object.assign(i, { type: 'text', maxLength: 24, value: look.name, id: 'look-name', autocomplete: 'off' }); l.htmlFor = i.id;
      i.oninput = () => { look.name = i.value.trim(); };
      name.append(l, i);
      const lore = el('p', c.lore[look.being], 'lore'); lore.setAttribute('role', 'status');
      const groups = Object.entries(GROUPS).map(([k, ids]) => { const f = gallery(c.kinds[k], ids.map((id) => [id, nameOf(id)]), look.being, (id) => { change(startOf(id, look.form)); lore.textContent = c.lore[id]; }, (id) => (id === look.being ? { ...look } : { ...look, ...startOf(id, look.form), hat: 'none', face: 'none' })); f.querySelectorAll('input').forEach((x) => { x.name = 'being'; }); return f; });
      return [name, choose(c.form, named(FORMS, c.forms), look.form, (v) => { change(startOf(look.being, v)); fill(); }), lore, ...groups];
    },
    body: () => [choose(c.build, c.builds.map((n, k) => [k, n]), look.build, set('build')), choose(c.tall, c.talls.map((n, k) => [k, n]), look.tall, set('tall')), tint('skin', SKINS), tint('eyes', EYES), drawn('hair', c.hairs, HAIR_STYLES), tint('hairColor', HAIRS), pick('beard', c.beards, BEARDS)],
    clothes: () => {
      const legs = [pick('legs', c.legsList, LEGS), tint('low', CLOTHS)], belt = choose(c.belt, c.belts.map((n, i) => [i, n, BELTS[i]]), look.belt, set('belt')), hide = () => { legs[0].hidden = !SHORT.includes(look.robe); legs[1].hidden = legs[0].hidden && look.robe !== 'hakama'; belt.hidden = !BELTED.includes(look.robe); };
      const robes = [['fight', FIGHT], ['daily', ROBES], ['show', COUTURE]].map(([k, list]) => { const f = gallery(c.robeKinds[k], list.map((id) => [id, c.robes[id]]), look.robe, set('robe'), (v) => ({ ...look, robe: v }), true); f.querySelectorAll('input').forEach((x) => { x.name = 'robe'; }); f.addEventListener('change', hide); return f; });
      hide();
      return [robes[0], belt, tint('color', CLOTHS), tint('trim', CLOTHS), pick('pattern', c.patterns, PATTERNS), ...legs, pick('shoes', c.shoesList, SHOES), tint('shoe', CLOTHS), robes[1], robes[2]];
    },
    extras: () => [drawn('holds', c.holds, HOLDS, true, c.hold), drawn('hat', c.hats, HATS), drawn('face', c.faces, FACES), pick('neck', c.necks, NECKS), pick('back', c.backs, BACKS)],
  };
  function fill() {
    drawing++;
    const fields = pages[tab]();
    form.replaceChildren(...fields);
    fields.reduce((wait, f) => { if (f.start) setTimeout(f.start, wait); return wait + (f.start ? 60 : 0); }, 0);
    tabs.replaceChildren(...TABS.map((k, i) => { const b = button(c.tabs[i], () => { tab = k; fill(); tabs.children[i].focus(); }); b.setAttribute('aria-pressed', String(k === tab)); return b; }));
  }
  side.append(button(c.random, () => { change(anyLook(look.name)); fill(); }, 'act'), button(c.save, close, 'act main'));
  stand.append(canvas, side); right.append(tabs, form); box.append(stand, right);
  // Saved and put on when the window closes.
  whenClosed(() => { drawing++; stage.stop(); game.dress(look); });
  show(c.title, el('p', c.intro), box, el('p', c.kept, 'note'));
  fill();
}
