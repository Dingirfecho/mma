// Draws the icons and launch screens of both apps, and the Google Play banner, with the guide's own figures.
// Needs Playwright:  npx -p playwright node make-assets.cjs   (only when the drawing changes)
const { chromium } = require('playwright');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { dirname, extname, join } = require('node:path');

const root = join(__dirname, '..'), web = join(root, 'web'), res = join(root, 'android/app/src/main/res'), xc = join(root, 'ios/App/App/Assets.xcassets'), store = join(root, '../store');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css' };
const server = createServer((q, r) => {
  if (q.url === '/blank') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<link rel="stylesheet" href="css/style.css">'); return; }
  try { const body = readFileSync(join(web, q.url.split('?')[0])); r.writeHead(200, { 'content-type': TYPES[extname(q.url)] || 'application/octet-stream' }); r.end(body); } catch { r.writeHead(404); r.end(); }
});

// Runs in the page. Android's adaptive icons are drawn on 108 × 108 and show the middle 72.
async function setup() {
  const { portrait } = await import('/js/studio.js'), { startOf } = await import('/js/beings.js');
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 40px Alegreya`, 'Dónde Entreno')));
  const RED = '#7d1424', gi = { robe: 'gi', color: 0, low: 0, trim: 1, legs: 'wide', shoes: 'bare' };
  const fighter = { being: 'human', form: 'n', skin: 2, eyes: 0, hair: 'topknot', hairColor: 0, beard: 'none', hat: 'band', belt: 7, tall: 1, build: 1, ...gi, trim: 1 };
  const figure = (look, w, h, full) => { const c = document.createElement('canvas'); c.width = w; c.height = h; portrait(c, look, full); return c; };
  // the floor of a dojo seen from the corner, in red and straw mats
  const mats = (x, cx, top, s, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const px = cx + (i - j) * s, py = top + (i + j) * s / 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + s, py + s / 2); x.lineTo(px, py + s); x.lineTo(px - s, py + s / 2); x.closePath(); x.fillStyle = (i + j) % 2 ? '#d9b56a' : '#e9cf8f'; x.fill(); x.lineWidth = s * 0.05; x.strokeStyle = '#8a5a2c'; x.stroke(); } };
  const back = (x, w, h, k) => { x.fillStyle = RED; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h * 0.44, 0, w / 2, h * 0.44, w * 0.7); g.addColorStop(0, '#b8283a'); g.addColorStop(1, '#5c0d1a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.beginPath(); x.arc(w / 2, h * 0.43, w * 0.29 * k, 0, 7); x.fillStyle = '#f0bf4c'; x.fill(); mats(x, w / 2, h * (0.5 + 0.13 * k), w * 0.2 * k, 6); };
  self.make = (kind, w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    const man = (size, cx, base) => { const f = figure(fighter, Math.round(size * 1.6), Math.round(size * 1.6), true); x.drawImage(f, cx - size / 2, base - size, size, size); };
    if (kind === 'bg') back(x, w, h, 0.72);
    if (kind === 'fg') man(w * 0.74, w / 2, h * 0.86);
    if (kind === 'icon' || kind === 'round') { if (kind === 'round') { x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.clip(); } back(x, w, h, 1.05); man(w * 1.08, w / 2, h * 1.02); }
    if (kind === 'splash') { x.fillStyle = RED; x.fillRect(0, 0, w, h); const s = Math.min(w, h) * 0.42; man(s, w / 2, h / 2 + s / 2); }
    if (kind === 'banner') {
      back(x, w, h, 0); x.fillStyle = '#f0bf4c'; x.beginPath(); x.arc(w / 2, 300, 210, 0, 7); x.fill(); mats(x, w / 2, 235, 128, 7);
      const all = [[{ ...startOf('horangi', 'm'), robe: 'top', legs: 'shorts', holds: 'gloves', color: 1, low: 9 }, 120], [{ ...startOf('kitsune', 'f'), robe: 'hakama', color: 0, low: 9, holds: 'bokken' }, 275], [{ ...startOf('orc', 'n'), robe: 'rash', legs: 'shorts', color: 5, low: 9 }, 750], [{ ...startOf('long', 'f'), robe: 'kungfu', legs: 'wide', color: 3, low: 9 }, 905]];
      for (const [look, cx] of all) x.drawImage(figure({ shoes: 'bare', trim: 3, ...look }, 800, 800, true), cx - 190, 104, 380, 380);
      man(420, w / 2, 512);
      x.textAlign = 'center'; x.font = '700 92px Alegreya'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = '#3b0811'; x.strokeText('Dónde Entreno', w / 2, 92); x.fillStyle = '#fff3d6'; x.fillText('Dónde Entreno', w / 2, 92);
    }
    return c.toDataURL('image/png').split(',')[1];
  };
}

server.listen(0, async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
  await page.goto(`http://localhost:${server.address().port}/blank`);
  await page.evaluate(setup);
  const cache = {};
  const make = async (kind, w, h) => (cache[`${kind} ${w} ${h}`] ??= await page.evaluate(([k, a, b]) => self.make(k, a, b), [kind, w, h]));
  // The stores refuse transparency in the icon and the banner. A screenshot has no alpha channel, a canvas always does.
  const paper = await browser.newPage();
  const flat = async (data, width, height) => {
    await paper.setViewportSize({ width, height });
    await paper.evaluate(async (src) => { const i = new Image(); i.src = src; i.style = 'position:fixed;inset:0'; await i.decode(); document.body.replaceChildren(i); }, 'data:image/png;base64,' + data);
    return paper.screenshot();
  };
  const save = async (file, kind, w, h = w) => {
    const data = await make(kind, w, h);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, ['bg', 'fg', 'round'].includes(kind) ? Buffer.from(data, 'base64') : await flat(data, w, h));
  };

  await save(join(store, 'play-icon-512.png'), 'icon', 512);
  await save(join(store, 'play-banner-1024x500.png'), 'banner', 1024, 500);
  await save(join(xc, 'AppIcon.appiconset/AppIcon-512@2x.png'), 'icon', 1024);
  for (const s of [1, 2, 3]) for (const d of ['', '-dark']) await save(join(xc, `Splash.imageset/Default@${s}x~universal~anyany${d}.png`), 'splash', 2732);
  for (const [d, k] of Object.entries({ ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const dir = join(res, 'mipmap-' + d);
    await save(join(dir, 'ic_launcher.png'), 'icon', 48 * k); await save(join(dir, 'ic_launcher_round.png'), 'round', 48 * k);
    await save(join(dir, 'ic_launcher_background.png'), 'bg', 108 * k); await save(join(dir, 'ic_launcher_foreground.png'), 'fg', 108 * k);
  }
  const sizes = { ldpi: [240, 320], mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  await save(join(res, 'drawable/splash.png'), 'splash', 320, 480);
  for (const [d, [a, b]] of Object.entries(sizes)) { await save(join(res, `drawable-port-${d}/splash.png`), 'splash', a, b); await save(join(res, `drawable-land-${d}/splash.png`), 'splash', b, a); }
  await browser.close(); server.close();
});
