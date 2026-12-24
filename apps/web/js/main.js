import { NAME, DOMAIN } from './config.js';
import { LANGS, load, pickLanguage } from './i18n.js';
import { createMap } from './map.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const KEY = 'donde-entreno', PAGE = 30, DISC = ['mma', 'bjj', 'box', 'kick', 'muay', 'tkd', 'kar', 'jud', 'kf', 'aik', 'cap', 'def', 'tai', 'otra'];
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* sin memoria */ }
const st = { lang: pickLanguage(saved.lang), disc: DISC.includes(saved.disc) ? saved.disc : '', zone: saved.zone || '', sure: !!saved.sure, q: '' };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lang: st.lang, disc: st.disc, zone: st.zone, sure: st.sure })); } catch { /* sin memoria */ } };
let t, gyms = [], home, fuentes = {}, map, shown = PAGE, open = null, week = false, me = null, found = [], msg = '';

const link = (href, text, cls) => { const a = el('a', cls, text); a.href = href; if (!href.startsWith('tel:')) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
const button = (text, fn, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const place = (g) => [g.h !== g.z && g.h, g.z].filter(Boolean).join(', ');
const km = (g) => { const [a, b] = me, r = Math.PI / 180, x = (g.p[0] - a) * r * Math.cos(b * r), y = (g.p[1] - b) * r; return Math.hypot(x, y) * 6371; };
const phone = (s) => { const m = /^\+54(9?)(11)(\d{4})(\d{4})$/.exec(s); return m ? `+54 ${m[1] ? '9 ' : ''}${m[2]} ${m[3]}-${m[4]}` : s; };
const maps = (g) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${g.a}, ${place(g)}, Buenos Aires, Argentina`);
const url = (g) => (location.protocol === 'https:' && location.hostname.endsWith(DOMAIN) ? location.href.split('#')[0] : `https://${DOMAIN}/`) + '#' + g.id;

function actions(g) {
  const box = el('div', 'acts');
  box.append(link(maps(g), t.go, 'go'));
  if (g.ig) box.append(link(`https://www.instagram.com/${g.ig}/`, 'Instagram'));
  if (g.w) box.append(link(g.w, t.site));
  if (g.t) box.append(link('tel:' + g.t.replace(/[^\d+]/g, ''), phone(g.t)));
  if (g.fb) box.append(link(g.fb, 'Facebook'));
  if (map) box.append(button(t.onMap, () => showMap(g)));
  const c = button(t.copy, async () => { try { await navigator.clipboard.writeText(url(g)); c.textContent = t.copied; } catch { c.textContent = url(g); } });
  box.append(c);
  return box;
}

const CAVE = `<svg viewBox="0 0 800 230" aria-hidden="true"><defs><linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0"/><stop offset="1" stop-color="#ff8f5c"/></linearGradient></defs>
<rect width="800" height="230" fill="#7d0a1a"/><path d="M0 0h800v60L700 20 560 48 430 12 300 40 170 14 0 70z" fill="#5a0613"/>
<path d="M120 230C130 120 190 62 290 52c70-14 170-16 240 6 90 26 140 80 150 172z" fill="url(#gl)"/>
<path d="M150 230l90-44h330l92 44z" fill="#f7f3ff"/><path d="M240 186h330l12 6H228z" fill="#1238c4"/>
<path d="M214 118h372M214 138h372M214 158h372" stroke="#fff" stroke-width="5"/><path d="M206 104h16v86h-16zM578 104h16v86h-16z" fill="#1238c4"/>
<g fill="#3d0310"><circle cx="352" cy="96" r="15"/><path d="M336 112c18-8 34-2 38 12l24-12 8 11-30 20-10-4 4 28 22 40-14 6-28-38-16 40-15-3 12-52-6-28z"/><circle cx="462" cy="94" r="15"/><path d="M478 110c-18-8-33-1-37 13l-25-17-8 11 29 26 11-3-5 26-20 41 14 6 27-38 17 39 15-3-13-52 5-28z"/></g>
<path d="M0 230V70l60 28 24 60 46 72zM800 230V60l-62 40-26 62-34 68z" fill="#5a0613"/><path d="M262 52l12 34 14-36zM404 40l10 26 12-26zM520 54l9 34 14-28z" fill="#5a0613"/></svg>`;

const clock = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value])); return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), at: `${p.hour}:${p.minute}` }; };
const dayName = (d) => new Intl.DateTimeFormat(st.lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + d)));

function homeCard() {
  const li = el('li', 'home'), box = el('div', 'in'); li.id = 'card-' + home.id; li.innerHTML = CAVE;
  box.append(el('h2', '', home.n), el('p', 'where', `${home.a}, ${place(home)}`));
  box.append(el('p', 'meta', home.d.filter((d) => d !== 'otra').map((d) => t.disc[d]).join(', ') + (me ? ` · ${t.km(dec(km(home)))}` : '')));
  const now = clock(), today = home.clases.flatMap(([, n, s]) => s.filter((x) => x[0] === now.day).map((x) => [x[1], t.classNames[n] || n])).sort();
  box.append(el('h4', '', t.today));
  if (today.length) { const ul = el('ul', 'today'); for (const [h, n] of today) ul.append(el('li', h < now.at ? 'past' : '', `${h} ${n}`)); box.append(ul); } else box.append(el('p', 'where', t.noToday));
  if (week) {
    const dl = el('dl');
    for (const [, n, s] of home.clases) {
      const days = {}; for (const [d, h] of s) (days[d] ||= []).push(h);
      const row = el('div'); row.append(el('dt', '', t.classNames[n] || n), el('dd', '', Object.entries(days).map(([d, h]) => `${dayName(+d)} ${h.join(', ')}`).join(' · '))); dl.append(row);
    }
    box.append(dl, el('p', 'meta', t.schedNote));
  }
  const acts = actions(home); acts.children[0].after(button(week ? t.hideWeek : t.week, () => { week = !week; cards(); }));
  box.append(acts); li.append(box); return li;
}
const dec = (n) => new Intl.NumberFormat(st.lang, { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);

function card(g) {
  const li = el('li', open === g ? 'sel' : ''), h = el('h3'), b = button(g.n, () => { open = open === g ? null : g; cards(); if (open) { map?.focus(g); $('card-' + g.id)?.querySelector('button').focus({ preventScroll: true }); } });
  li.id = 'card-' + g.id; b.setAttribute('aria-expanded', open === g); h.append(b); li.append(h, el('p', 'where', `${g.a}, ${place(g)}`));
  const m = el('p', 'meta'); m.append(el('b', '', (g.d || []).map((d) => t.disc[d]).join(', ') || t.ask));
  if (me) m.append(` · ${t.km(dec(km(g)))}`);
  m.append(' · ', el('span', g.v === 2 ? 'ok' : '', t['v' + g.v])); li.append(m);
  if (open === g) {
    const d = el('div', 'more'), s = el('p', '', t.sources + ': ');
    g.s.forEach((k, i) => { if (i) s.append(', '); s.append(link(fuentes[k], new URL(fuentes[k]).hostname.replace('www.', ''))); });
    d.append(el('p', '', t[`v${g.v}long`]), s, actions(g)); li.append(d);
  }
  return li;
}
function cards() {
  // La Cueva va siempre primero, con cualquier filtro.
  $('cards').replaceChildren(homeCard(), ...found.slice(0, shown).map(card));
  $('more').hidden = found.length <= shown;
}
function filter(refit) {
  const words = norm(st.q).split(/\s+/).filter(Boolean);
  found = gyms.filter((g) => g !== home && (!st.disc || (g.d || []).includes(st.disc)) && (!st.zone || g.z === st.zone || (st.zone[0] === '~' && g.z === 'CABA' && g.h === st.zone.slice(1))) && (!st.sure || g.v === 2) && words.every((w) => g.k.includes(w)));
  if (me) found.sort((a, b) => km(a) - km(b));
  shown = PAGE; if (open && !found.includes(open)) open = null;
  cards();
  $('count').textContent = t.count(found.length + 1);
  $('msg').textContent = found.length ? msg : t.none; $('msg').hidden = !$('msg').textContent;
  for (const b of $('chips').children) b.setAttribute('aria-pressed', b.dataset.d === st.disc);
  map?.set([home, ...found]); pick(null);
  if (refit) map?.fit(me ? [{ xy: map.px(me) }, ...found.slice(0, 12)] : found.length ? (st.zone ? found : [home, ...found]) : [home]);
  save();
}
function pick(g) {
  const b = $('pick'); b.hidden = !g; if (!g) return;
  b.replaceChildren(el('b', '', g.n), `${g.a}, ${place(g)}`); b.onclick = () => reveal(g);
}
function reveal(g) {
  document.body.classList.remove('map'); viewLabel();
  if (g !== home) { const i = found.indexOf(g); if (i < 0) return; if (i >= shown) shown = i + 1; open = g; }
  cards(); $('card-' + g.id).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function showMap(g) { document.body.classList.add('map'); viewLabel(); if (matchMedia('(max-width:860px)').matches) scrollTo(0, document.documentElement.scrollHeight); map.focus(g); pick(g); }
const viewLabel = () => { $('view').textContent = document.body.classList.contains('map') ? t.list : t.map; };

async function texts() {
  t = await load(st.lang); document.documentElement.lang = st.lang; document.title = NAME;
  $('name').textContent = NAME; $('lead').textContent = t.lead; $('lang').setAttribute('aria-label', t.language);
  $('q').placeholder = t.search; $('q').setAttribute('aria-label', t.search); $('near').textContent = t.near; $('more').textContent = t.more;
  document.querySelector('.bar label span').textContent = t.sure; document.querySelector('.k2').textContent = t.v2 + ' / ' + t.v1; document.querySelector('.k1').textContent = t.v0;
  $('zin').setAttribute('aria-label', t.zoomIn); $('zout').setAttribute('aria-label', t.zoomOut); $('map').setAttribute('aria-label', t.mapLabel); viewLabel();
  $('chips').replaceChildren(...['', ...DISC].map((d) => { const b = button(d ? t.disc[d] : t.all, () => { st.disc = st.disc === d ? '' : d; filter(true); }); b.dataset.d = d; return b; }));
}
function zones() {
  const z = $('zone'), opt = (v, n) => { const o = el('option', '', n); o.value = v; return o; }, by = (a, b) => a.localeCompare(b, 'es');
  const caba = el('optgroup'), gba = el('optgroup'); caba.label = 'CABA'; gba.label = 'Gran Buenos Aires';
  caba.append(opt('CABA', 'CABA'), ...[...new Set(gyms.filter((g) => g.z === 'CABA').map((g) => g.h))].sort(by).map((h) => opt('~' + h, h)));
  gba.append(...[...new Set(gyms.map((g) => g.z))].filter((x) => x !== 'CABA').sort(by).map((x) => opt(x, x)));
  z.replaceChildren(opt('', t.allZones), caba, gba); z.setAttribute('aria-label', t.allZones); z.value = st.zone; if (z.selectedIndex < 0) z.value = st.zone = '';
}
const about = () => $('foot').replaceChildren(el('h2', '', t.about), el('p', '', t.aboutText), el('p', '', t.aboutMap));

function locate() {
  const b = $('near');
  const end = (m) => { msg = m; filter(true); };
  if (me) { me = null; b.setAttribute('aria-pressed', false); map?.me(null); return end(''); }
  if (!navigator.geolocation) return end(t.locFail);
  msg = t.locating; $('msg').textContent = msg; $('msg').hidden = false;
  navigator.geolocation.getCurrentPosition((p) => { me = [p.coords.longitude, p.coords.latitude]; b.setAttribute('aria-pressed', true); map?.me(me); end(t.locOk); }, () => end(t.locFail), { timeout: 12000, maximumAge: 60000 });
}
function fromHash() {
  const g = gyms.find((x) => x.id === decodeURIComponent(location.hash.slice(1))); if (!g) return;
  if (g !== home && !found.includes(g)) { st.disc = st.zone = st.q = $('q').value = $('zone').value = ''; st.sure = $('sure').checked = false; filter(false); }
  map?.focus(g); reveal(g);
}

$('lang').append(...LANGS.map(([c, n]) => { const o = el('option', '', n); o.value = c; return o; })); $('lang').value = st.lang;
await texts();
try {
  const get = async (f) => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw Error(f); return r.json(); };
  const plan = get('plano').catch(() => null), data = await get('gimnasios');
  gyms = data.gimnasios; fuentes = data.fuentes; home = gyms.find((g) => g.casa);
  for (const g of gyms) g.k = norm([g.n, g.a, g.h, g.z].join(' '));
  zones(); about(); $('sure').checked = st.sure; $('near').setAttribute('aria-pressed', false); filter(false);
  const p = await plan;
  if (p) { map = createMap($('map'), p, (g) => { if (g) { pick(g); if (!matchMedia('(max-width:860px)').matches) reveal(g); } else pick(null); }); for (const g of gyms) g.xy = map.px(g.p); filter(true); }
  if (location.hash) fromHash();
  addEventListener('hashchange', fromHash);
  let wait; $('q').oninput = (e) => { st.q = e.target.value; clearTimeout(wait); wait = setTimeout(() => filter(true), 150); };
  $('zone').onchange = (e) => { st.zone = e.target.value; filter(true); };
  $('sure').onchange = (e) => { st.sure = e.target.checked; filter(true); };
  $('lang').onchange = async (e) => { st.lang = e.target.value; await texts(); if (msg) msg = me ? t.locOk : ''; zones(); about(); filter(false); };
  $('near').onclick = locate; $('more').onclick = () => { shown += PAGE; cards(); };
  $('zin').onclick = () => map?.zoom(1.5); $('zout').onclick = () => map?.zoom(1 / 1.5);
  $('view').onclick = () => { document.body.classList.toggle('map'); viewLabel(); if (document.body.classList.contains('map')) scrollTo(0, document.documentElement.scrollHeight); else scrollTo(0, 0); };
} catch (e) { console.error(e); $('msg').textContent = t.loadFail; $('msg').hidden = false; }
