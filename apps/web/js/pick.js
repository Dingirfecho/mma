// "What should I train?": three questions that end in a martial art, the reason for it and where to train it.
// La Cueva always comes first, with the classes that fit. Change AIMS to change what is recommended.
import { t } from './i18n.js';
import { button, el } from './dom.js';
import { GUIDE, whatsapp } from './guide.js';
import { trainer } from './trainers.js';
import { apart } from './near.js';
import { DISC, className, dayName, face, fill, list, rowOf, show, showGuide, showGym, zoneSelect } from './windows.js';

/** The arts that suit each reason, best first. */
const AIMS = {
  fun: ['mma', 'bjj', 'kick', 'cap', 'box', 'tkd'],
  health: ['kick', 'bjj', 'tai', 'box', 'tkd', 'aik'],
  social: ['bjj', 'cap', 'mma', 'kick', 'jud'],
  ufc: ['mma', 'bjj', 'muay', 'kick', 'box'],
  compete: ['mma', 'bjj', 'box', 'kick', 'tkd', 'jud', 'muay'],
  vent: ['box', 'muay', 'kick', 'mma', 'bjj'],
  defense: ['bjj', 'def', 'mma', 'muay', 'box'],
  samurai: ['sam', 'aik', 'jud', 'kar'],
  kungfu: ['kf', 'tai', 'kar', 'cap', 'tkd'],
};
const KIDS = { small: ['tkd', 'jud', 'bjj', 'kar', 'cap'], mid: ['bjj', 'tkd', 'jud', 'kar', 'cap'], teen: ['bjj', 'kick', 'mma', 'tkd', 'box'] };
const GOALS = ['fun', 'health', 'kids', 'social', 'ufc', 'compete', 'vent', 'defense', 'samurai', 'kungfu'];
const STYLES = { strike: ['box', 'kick', 'muay', 'tkd', 'kar', 'kf'], grip: ['bjj', 'jud'], both: ['mma', 'def'], soft: ['tai', 'aik', 'cap'] };
const arts = () => [...DISC.filter((d) => d !== 'otra'), 'sam'];
// Japanese sword schools and ninjutsu have no discipline of their own in the guide: they are told by their names.
const SWORD = /kendo|iai|ninjut|bujinkan|komei/i;

/** The arts for some answers, best first. A style that matches weighs more than two places in the list. */
export function rank({ goal, style, age }) {
  const wanted = goal === 'kids' ? KIDS[age] : AIMS[goal];
  const score = (a) => {
    const i = wanted.indexOf(a), kind = STYLES[style];
    return (i < 0 ? 0 : 10 - i * 1.5) + (!kind || a === 'sam' ? 0 : kind.includes(a) ? 6 : -3);
  };
  return (goal === 'kids' ? wanted : arts()).map((a) => [score(a), a]).sort((a, b) => b[0] - a[0]).map(([, a]) => a);
}
const teaches = (g, art) => (art === 'sam' ? SWORD.test(g.n) : (g.d || []).includes(art));

/** La Cueva's classes of an art for that person. Boxing shares its class with kick boxing, and BJJ Kids has no age limits. */
export function classesFor(home, art, { goal, age }) {
  const kid = goal === 'kids' ? age : 'adult', key = { box: 'kick', sam: 'otra' }[art] || art;
  const fits = (n) => (n === 'Taekwondo 4 a 7' ? kid === 'small' : n === 'BJJ Kids' ? kid !== 'adult' : kid === 'teen' || kid === 'adult' || (kid === 'mid' && n === 'Taekwondo +8'));
  return home.clases.filter(([d, n]) => d === key && fits(n));
}
const EXTRAS = { health: ['Funcional', 'Stretching'] };

const lower = (s) => (s === s.toUpperCase() ? s : s[0].toLocaleLowerCase(t.code) + s.slice(1));
const artName = (a) => (a === 'sam' ? t.pick.sword : t.disc[a]);
const inText = (text, a) => fill(text, { a: lower(artName(a)) });

export function showPick(game) {
  const answers = {}, p = t.pick;
  const page = (title, ...body) => { show(title, ...body); const h = document.getElementById('p-title'); h.tabIndex = -1; h.focus({ preventScroll: true }); };
  const nav = (back) => { const row = el('div', '', 'row'); if (back) row.append(button(p.back, back, 'act')); return row; };
  const choices = (options, go) => list(options.map(([key, name]) => { const li = el('li'); li.append(button(name, () => go(key), 'act')); return li; }), 'choices');
  const ask = (n, title, options, go, back) => page(title, n === 1 && el('p', p.intro), el('p', fill(p.step, { n }), 'note'), choices(options, go), back && nav(back));

  const first = () => ask(1, p.q1, GOALS.map((k) => [k, p.goals[k]]), (goal) => { answers.goal = goal; second(); });
  const second = () => (answers.goal === 'kids'
    ? ask(2, p.q2kids, Object.entries(p.ages), (age) => { answers.age = age; third(); }, first)
    : ask(2, p.q2, Object.entries(p.styles), (style) => { answers.style = style; third(); }, first));
  const third = () => ask(3, p.q3, [['', p.no], ...arts().map((a) => [a, artName(a)])], (art) => { answers.art = art; result(art || rank(answers)[0]); }, second);

  function atHome(art) {
    const { home } = game, order = rank(answers), has = (a) => classesFor(home, a, answers).length > 0, best = has(art) ? art : order.find(has);
    const box = el('section', '', 'home'), text = el('div'), row = el('div', '', 'row'), times = el('ul', '', 'times');
    const extras = home.clases.filter(([, n]) => (EXTRAS[answers.goal] || []).includes(n));
    for (const [, n, when] of [...classesFor(home, best, answers), ...extras]) {
      const days = new Map(), li = el('li');
      for (const [d, at] of when) days.set(d, [...(days.get(d) || []), at]);
      li.append(el('b', className(n)), ` ${[...days].map(([d, at]) => `${dayName(d)} ${at.join(', ')}`).join(' · ')}`); times.append(li);
    }
    text.append(el('h3', home.n), el('p', `${home.a}, ${home.h}`));
    if (best !== art) text.append(el('p', fill(p.instead, { a: lower(artName(art)), b: lower(artName(best)) })));
    text.append(times);
    if (answers.age === 'teen' && answers.goal === 'kids') text.append(el('p', p.askAge, 'soft'));
    row.append(whatsapp(), button(t.week, () => showGym(game, home, () => result(art)), 'act'));
    text.append(row); box.append(face(GUIDE), text);
    return box;
  }
  function nearby(art) {
    const box = el('div'), from = (g) => (game.me ? g.away : apart(g.p, game.home.p)), { zone } = game.filter;
    // A place that somebody checked goes ahead of an unconfirmed one up to 3 km closer.
    const found = game.gyms.filter((g) => !g.casa && teaches(g, art) && (!zone || g.zone === zone || (zone[0] === '~' && g.zone === 'CABA' && g.h === zone.slice(1)))).map((g) => [from(g) + (g.v ? 0 : 3000), g]).sort((a, b) => a[0] - b[0]).map(([, g]) => g).slice(0, 5);
    const all = button(p.all, () => { game.setFilter({ q: '', disc: art === 'sam' ? 'otra' : art, sure: false }); showGuide(game); }, 'act');
    box.append(found.length ? list(found.map((g) => rowOf(game, g, () => result(art)))) : el('p', inText(p.noPlaces, art)), all);
    return box;
  }
  function result(art) {
    const [what, why] = p.arts[art], aim = p.aims[answers.goal], card = el('div', '', 'gym'), words = el('div'), places = el('div');
    words.append(el('h3', inText(p.why, art)), el('p', why), el('p', aim), el('h3', p.what), el('p', what));
    card.append(face(trainer({ i: arts().indexOf(art) + 2 }, art === 'sam' ? 'aik' : art)), words);
    const others = list(rank(answers).filter((a) => a !== art).slice(0, 3).map((a) => { const li = el('li'); li.append(button(artName(a), () => result(a), 'act')); return li; }), 'choices');
    const draw = () => places.replaceChildren(nearby(art));
    draw();
    const foot = nav(third); foot.append(button(p.again, first, 'act'));
    page(fill(answers.art === art ? p.chosen : p.advice, { a: artName(art) }), card, el('h3', p.where), atHome(art), el('h3', inText(p.nearby, art)), zoneSelect(game, (change) => { game.setFilter(change); draw(); }), el('p', game.me ? p.fromMe : p.from, 'note'), places, el('h3', p.others), others, el('p', p.note, 'note'), foot);
  }
  first();
}
