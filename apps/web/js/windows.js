// The windows: the guide with La Cueva always first, one page for each place, my places, music, languages and credits.
import { LANGS, t } from './i18n.js';
import { $, button, el, store } from './dom.js';
import { showCreator } from './creator.js';
import { GUIDE, whatsapp } from './guide.js';
import { portrait } from './studio.js';
import { trainer } from './trainers.js';
import { backup, hosted, poster, restore, saveFile } from './keep.js';
import { DOMAIN, STORES } from './config.js';
import { showPick } from './pick.js';
import * as audio from './audio.js';

const panel = $('panel'), PAGE = 24;
export const DISC = ['mma', 'bjj', 'box', 'kick', 'muay', 'tkd', 'kar', 'jud', 'kf', 'aik', 'cap', 'def', 'tai', 'otra'];
let onClose = null;
panel.addEventListener('close', () => { const f = onClose; onClose = null; f?.(); });
export const whenClosed = (f) => { onClose = f; };
export const close = () => panel.close();
export function show(title, ...body) {
  $('p-title').textContent = title;
  $('p-body').replaceChildren(...body.filter(Boolean));
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
$('p-close').onclick = () => panel.close();
let pressed = null;
panel.addEventListener('pointerdown', (e) => { pressed = e.target; });
panel.addEventListener('click', (e) => { if (e.target === panel && pressed === panel) panel.close(); });

export const fill = (text, data) => text.replace(/\{(\w+)\}/g, (_, k) => data[k]);
const number = (n, digits, unit) => new Intl.NumberFormat(t.code === 'es' ? 'es-AR' : t.code, { style: 'unit', unit, unitDisplay: 'short', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
/** 480 m, 1,5 km, with the units of the language */
export const far = (m) => (m < 950 ? number(Math.max(0, Math.round(m / 10) * 10), 0, 'meter') : number(m / 1000, m < 9950 ? 1 : 0, 'kilometer'));
export const place = (g) => [g.h !== g.zone && g.h, g.zone].filter(Boolean).join(', ');
export const discs = (g) => (g.d || []).filter((d) => d !== 'otra' || g.d.length === 1).map((d) => t.disc[d]).join(', ') || t.ask;
export const routeLink = (g) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${g.a}, ${place(g)}, Buenos Aires, Argentina`)}`;
const howMany = (n) => (n === 1 ? t.one : fill(t.count, { n }));

const outside = (href, text, cls = 'act') => { const a = el('a', text, cls); a.href = href; if (!href.startsWith('tel:')) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
export const list = (items, cls = 'list gyms') => { const u = el('ul', '', cls); u.append(...items); return u; };
export const face = (cfg, w = 200, h = 240) => { const c = el('canvas'); c.width = w; c.height = h; c.setAttribute('aria-hidden', 'true'); requestAnimationFrame(() => portrait(c, cfg, h > w)); return c; };

// --- La Cueva's week, always in Buenos Aires time ------------------------------------
function clock() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), at: `${p.hour}:${p.minute}` };
}
export const className = (n) => t.classNames[n] || n;
export const dayName = (d) => new Intl.DateTimeFormat(t.code, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + d)));
const classesOn = (g, day) => g.clases.flatMap(([, n, when]) => when.filter(([d]) => d === day).map(([, at]) => [at, className(n)])).sort();
/** One line with what is left of today at La Cueva. */
export function todayAt(g) {
  const now = clock(), next = classesOn(g, now.day).filter(([at]) => at >= now.at);
  return next.length ? `${t.today}: ${next.map(([at, n]) => `${at} ${n}`).join(' · ')}` : `${t.today}: ${t.noToday}`;
}
function weekOf(g) {
  const now = clock(), box = el('div', '', 'week');
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const classes = classesOn(g, d);
    if (!classes.length) continue;
    const day = el('section', '', d === now.day ? 'now' : ''), ul = el('ul');
    for (const [at, n] of classes) { const li = el('li', '', d === now.day && at < now.at ? 'past' : ''); li.append(el('b', at), ` ${n}`); ul.append(li); }
    day.append(el('h4', dayName(d)), ul); box.append(day);
  }
  return box;
}

// --- the guide --------------------------------------------------------------------
export function rowOf(game, g, back) {
  const li = el('li'), b = button('', () => showGym(game, g, back)), name = el('b', g.n);
  if (game.liked.has(g.id)) name.append(' ★');
  if (game.trained.has(g.id)) name.append(' ✓');
  b.append(name, el('span', `${g.a}, ${place(g)}`), el('span', discs(g)), el('i', game.me ? far(g.away) : ''), el('em', t[`v${g.v}`], `v${g.v}`));
  li.append(b);
  return li;
}
function homeCard(game) {
  const g = game.home, box = el('section', '', 'home'), text = el('div'), row = el('div', '', 'row');
  row.append(button(t.enter, () => { panel.close(); game.enter(); }, 'act main'), button(t.week, () => showGym(game, g), 'act'), outside(`https://www.instagram.com/${g.ig}/`, 'Instagram'));
  text.append(el('h3', g.n), el('p', `${g.a}, ${place(g)}${game.me ? ` · ${far(g.away)}` : ''}`), el('p', discs(g), 'soft'), el('p', todayAt(g), 'today'), row);
  box.append(face(GUIDE), text);
  return box;
}
const group = (label, options) => { const g = el('optgroup'); g.label = label; g.append(...options); return g; };
export function zoneSelect(game, change) {
  const s = el('select'), opt = (v, n) => { const o = el('option', n); o.value = v; return o; }, sorted = (f) => [...new Set(f)].sort((a, b) => a.localeCompare(b, 'es'));
  s.append(opt('', t.allZones), group('CABA', [opt('CABA', 'CABA'), ...sorted(game.gyms.filter((g) => g.zone === 'CABA').map((g) => g.h)).map((h) => opt(`~${h}`, h))]), group('Gran Buenos Aires', sorted(game.gyms.map((g) => g.zone)).filter((z) => z !== 'CABA').map((z) => opt(z, z))));
  s.setAttribute('aria-label', t.zone); s.value = game.filter.zone; if (s.selectedIndex < 0) s.value = '';
  s.onchange = () => change({ zone: s.value });
  return s;
}
export function showGuide(game, near = false) {
  let shown = PAGE;
  const box = el('div', '', 'guide'), results = el('div'), said = el('p', '', 'note'), q = el('input'), sure = el('label', '', 'check'), box2 = el('input'), chips = el('div', '', 'chips disc'), tools = el('div', '', 'row tools');
  said.setAttribute('role', 'status');
  const change = (more) => { shown = PAGE; game.setFilter(more); draw(); };
  Object.assign(q, { type: 'search', placeholder: t.search, value: game.filter.q, autocomplete: 'off' }); q.setAttribute('aria-label', t.search);
  let wait; q.oninput = () => { clearTimeout(wait); wait = setTimeout(() => change({ q: q.value }), 140); };
  for (const d of ['', ...DISC]) { const l = el('label'), i = el('input'); Object.assign(i, { type: 'radio', name: 'disc', checked: game.filter.disc === d }); i.onchange = () => change({ disc: d }); l.append(i, el('span', d ? t.disc[d] : t.all)); chips.append(l); }
  Object.assign(box2, { type: 'checkbox', checked: game.filter.sure }); box2.onchange = () => change({ sure: box2.checked }); sure.append(box2, el('span', t.sure));
  const here = button(t.near, async () => {
    if (game.me) { game.forget(); label(); said.textContent = ''; draw(); return; }
    here.disabled = true; said.textContent = t.locating;
    try { const at = await game.locate(true); said.textContent = at.inside ? t.locOk : t.outside; shown = PAGE; } catch (e) { said.textContent = hosted ? fill(t.preview, { a: DOMAIN }) : e.message === 'denied' ? t.locDenied : t.locFail; }
    here.disabled = false; label(); draw();
  }, 'act');
  const label = () => here.setAttribute('aria-pressed', String(!!game.me));
  label(); tools.append(q, zoneSelect(game, change), here, sure);
  function draw() {
    const found = game.list, more = button(t.more, () => { const at = shown; shown += PAGE; draw(); results.querySelectorAll('.gyms button')[at]?.focus(); }, 'act wide');
    const head = el('div', '', 'count'); head.append(el('p', howMany(found.length + 1)), button(t.onMap, () => { panel.close(); game.overview(); }, 'act'));
    results.replaceChildren(head, found.length ? list(found.slice(0, shown).map((g) => rowOf(game, g))) : el('p', t.none));
    if (found.length > shown) results.append(more);
  }
  draw(); box.append(homeCard(game), button(t.pick.open, () => showPick(game), 'act wide'), tools, chips, said, results);
  show(t.ui.guide, box);
  if (near && !game.me) here.click();
}

/** Everything about one place. `back` is where the last button returns, when it is not the guide. */
export function showGym(game, g, back) {
  const box = el('div', '', 'gym'), text = el('div'), acts = el('div', '', 'row'), marks = el('div', '', 'row'), src = el('p', `${t.sources}: `, 'note'), u = t.ui;
  const mark = (name, has, go) => { const b = button(name, () => { go(); b.setAttribute('aria-pressed', String(has())); }, 'act'); b.setAttribute('aria-pressed', String(has())); return b; };
  acts.append(button(t.seeIt, () => { panel.close(); game.jump(g); }, 'act main'), button(u.walk, () => { panel.close(); game.walk(g); }, 'act'), outside(routeLink(g), t.go));
  if (g.ig) acts.append(outside(`https://www.instagram.com/${g.ig}/`, 'Instagram'));
  if (g.w) acts.append(outside(g.w, t.site));
  if (g.t) acts.append(outside(`tel:${g.t.replace(/[^\d+]/g, '')}`, phone(g.t)));
  if (g.fb) acts.append(outside(g.fb, 'Facebook'));
  marks.append(mark(u.like, () => game.liked.has(g.id), () => game.like(g)), mark(u.trained, () => game.trained.has(g.id), () => game.train(g, !game.trained.has(g.id))));
  if (self.NATIVE) marks.append(button(u.share, () => self.NATIVE.share(g.n, game.link(g)), 'act'));
  else if (!hosted) { const copy = button(t.copy, async () => { try { await navigator.clipboard.writeText(game.link(g)); copy.textContent = t.copied; } catch { prompt(t.copy, game.link(g)); } }, 'act'); marks.append(copy); }
  g.s.forEach((k, i) => { if (i) src.append(', '); src.append(outside(game.sources[k], new URL(game.sources[k]).hostname.replace('www.', ''), '')); });
  text.append(el('p', `${g.a}, ${place(g)}${game.me ? ` · ${far(g.away)}` : ''}`, 'big'), el('p', discs(g)), el('p', t[`v${g.v}long`], g.v ? 'note' : 'note weak'), acts, marks);
  box.append(face(g.casa ? GUIDE : trainer(g)), text);
  show(g.n, box, g.casa && el('h3', t.week), g.casa && weekOf(g), g.casa && el('p', t.schedNote, 'note'), src, button(back ? t.pick.back : u.back, back || (() => showGuide(game)), 'act'));
}
const phone = (s) => { const m = /^\+54(9?)(11)(\d{4})(\d{4})$/.exec(s.replace(/[^\d+]/g, '')); return m ? `+54 ${m[1] ? '9 ' : ''}${m[2]} ${m[3]}-${m[4]}` : s; };

/** Favourites, places already trained at, and files to take away. */
export function showMine(game) {
  const u = t.ui, box = el('div'), said = el('p', '', 'note'), files = el('div', '', 'row'), pick = el('input'), of = (ids) => [game.home, ...game.gyms.filter((g) => !g.casa && ids.has(g.id))];
  said.setAttribute('role', 'status');
  const offer = (text, name, make) => button(text, async () => { said.textContent = ''; try { await saveFile(name, await make()); } catch (e) { if (e?.code !== 'declined' && e?.name !== 'AbortError') { console.error(e); said.textContent = u.failed; } } }, 'act');
  Object.assign(pick, { type: 'file', accept: '.json,application/json', hidden: true });
  pick.onchange = async () => { const f = pick.files[0]; pick.value = ''; if (!f) return; let ok = false; try { ok = restore(game, JSON.parse(await f.text())); } catch { /* not one of ours */ } if (ok) showMine(game); $('p-body').querySelector('[role=status]').textContent = ok ? u.restored : u.badFile; };
  files.append(offer(u.image, 'donde-entreno.png', () => poster(game)), offer(u.backup, 'donde-entreno.json', () => backup(game)), button(u.restore, () => pick.click(), 'act'), pick);
  const been = game.gyms.filter((g) => game.trained.has(g.id));
  // La Cueva opens the list here too.
  box.append(el('h3', u.liked), list(of(game.liked).map((g) => rowOf(game, g))), game.liked.size ? '' : el('p', u.noLiked, 'note'), el('h3', u.trained), been.length ? list(been.map((g) => rowOf(game, g))) : el('p', u.noTrained, 'note'), el('h3', u.keep), files, said, el('p', u.keepNote, 'note'));
  show(u.mine, box);
}

/** Fede says hello at the door of La Cueva. */
export function showWelcome(game) {
  const g = t.guide, box = el('div', '', 'hello'), c = el('canvas'), text = el('div'), row = el('div', '', 'row'), langs = el('div', '', 'chips langs');
  c.width = 380; c.height = 500; c.setAttribute('aria-hidden', 'true');
  for (const l of LANGS) { const b = button(l.label, async () => { await game.setLang(l.code); showWelcome(game); }, 'act'); b.lang = l.code; b.setAttribute('aria-pressed', String(l.code === t.code)); langs.append(b); }
  row.append(button(g.make, () => showCreator(game), 'act main'), button(t.pick.open, () => showPick(game), 'act main'), button(g.start, close, 'act'), button(t.ui.guide, () => showGuide(game), 'act'), whatsapp(), ...stores());
  text.append(el('p', g.hello, 'big'), el('p', g.why), el('p', g.how), row);
  box.append(c, text);
  store.set('met', '1');
  show(g.title, langs, box);
  portrait(c, GUIDE, true);
}

function showMusic(game) {
  const c = el('div', '', 'chips');
  for (const k of [...audio.TUNES, 'silence']) {
    const l = el('label'), i = el('input'); i.type = 'radio'; i.name = 'tune'; i.checked = audio.muted() ? k === 'silence' : k === audio.tune();
    i.onchange = () => { if (k === 'silence') audio.mute(true); else audio.play(k); game.write(); };
    l.append(i, el('span', t.tunes[k] || t.ui.silence)); c.append(l);
  }
  show(t.ui.music, c, el('p', t.ui.musicNote, 'note'));
}
const stores = () => (self.NATIVE ? [] : STORES.map(([name, href]) => outside(href, fill(t.ui.app, { a: name }))));
export function showMore(game) {
  const ul = el('ul', '', 'list'), u = t.ui;
  for (const [text, go] of [[u.again, () => showWelcome(game)], [t.pick.open, () => showPick(game)], [u.character, () => showCreator(game)], [u.mine, () => showMine(game)], [t.near, () => showGuide(game, true)], [u.music, () => showMusic(game)], [t.language, () => showLanguages(game)], [t.about, showAbout]]) { const li = el('li'); li.append(button(text, go)); ul.append(li); }
  const foot = el('div', '', 'row'); foot.append(whatsapp(), ...stores());
  show(u.more, ul, foot);
}
export function showLanguages(game) {
  const ul = el('ul', '', 'list');
  for (const l of LANGS) { const li = el('li'), b = button(l.label, async () => { await game.setLang(l.code); panel.close(); }); b.lang = l.code; if (l.code === t.code) b.setAttribute('aria-current', 'true'); li.append(b); ul.append(li); }
  show(t.language, ul);
}
function showAbout() { show(t.about, el('p', t.aboutText), el('p', t.aboutCity), el('p', t.aboutMap), el('p', t.ui.musicNote), el('p', t.ui.privacy), outside(`https://${DOMAIN}/store/privacy.html#${t.code}`, t.ui.policy)); }
