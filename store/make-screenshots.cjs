// Takes the store screenshots from the real guide, in the six languages and the three sizes the stores ask for.
// Needs Playwright:  npx -p playwright node store/make-screenshots.cjs [es en ...] [iphone ipad android] [1-la-cueva ...]
const { chromium } = require('playwright');
const { mkdirSync, readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { extname, join } = require('node:path');

const WEB = join(__dirname, '../apps/web');
const SIZES = { iphone: [440, 956, 3], ipad: [1032, 1376, 2], android: [400, 800, 2.7] };   // 1320 × 2868, 2064 × 2752, 1080 × 2160
const ALL = ['es', 'en', 'pt', 'fr', 'el', 'hi'], asked = process.argv.slice(2), only = (all) => (all.some((x) => asked.includes(x)) ? all.filter((x) => asked.includes(x)) : all);
const LANGS = only(ALL);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const LOOK = { name: '', being: 'kitsune', form: 'f', skin: 0, hair: 'long', hairColor: 13, robe: 'hakama', color: 0, low: 9, trim: 3, shoes: 'bare', holds: 'bokken' };

const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  try { const body = readFileSync(join(WEB, path === '/' ? 'index.html' : path)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }); r.end(body); } catch { r.writeHead(404); r.end(); }
});

// Each scene leaves the screen as it should be seen. The page is the same for the whole size, so every scene puts back what it needs.
const SCENES = {
  '1-la-cueva': (g) => g.jump(g.home),
  // Open at the Japanese folklore, with the figure in view.
  '2-character': () => { document.getElementById('b-person').click(); document.querySelectorAll('#look-form .gallery')[2].scrollIntoView(); },
  '3-guide': (g) => { g.setFilter({ disc: 'bjj' }); document.getElementById('b-guide').click(); },
  '4-schedule': (g) => { g.setFilter({ disc: '' }); return import('/js/windows.js').then((m) => m.showGym(g, g.home)); },
  '5-map': (g) => g.overview(),
  '6-my-places': (g) => { const some = g.gyms.filter((x) => x.v && !x.casa).slice(0, 5).map((x) => x.id); g.setKept(some.slice(0, 3), some.slice(3)); document.getElementById('b-mine').click(); },
  '7-pick': () => { document.getElementById('b-more').click(); document.querySelectorAll('#p-body .list button')[1].click(); },
};

// The window says that it closed a moment later, and only then can another one open.
const shut = (page) => page.evaluate(() => new Promise((ok) => { const p = document.getElementById('panel'); if (!p.open) { ok(); return; } p.addEventListener('close', () => ok(), { once: true }); p.close(); }));

async function shoot(browser, size) {
  const [width, height, deviceScaleFactor] = SIZES[size];
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, reducedMotion: 'reduce' }), page = await context.newPage();
  await context.addInitScript((look) => { localStorage.clear(); for (const [k, v] of Object.entries({ lang: 'es', met: '1', mute: '1', look: JSON.stringify(look) })) localStorage.setItem(`entreno.${k}`, v); }, LOOK);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.entreno?.home && document.getElementById('fade').classList.contains('off'), null, { timeout: 60000 });
  // The clock is moved by hand, so a slow computer gives the same picture.
  await page.evaluate(() => { const g = window.entreno; g.still = true; self.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 10); let now = performance.now() + 100; self.steps = (n) => { for (let i = 0; i < n; i++) g.step(now += 50); }; });
  for (const [name, scene] of Object.entries(SCENES).filter(([name]) => only(Object.keys(SCENES)).includes(name))) {
    const onMap = ['1-la-cueva', '5-map'].includes(name);
    await shut(page);
    if (onMap) {
      // The camera travels once, in a small window that is quick to draw. After that only the words change.
      await page.setViewportSize({ width: 240, height: Math.round((240 * height) / width) });
      await page.evaluate(`(${scene})(window.entreno)`); await page.waitForTimeout(900); await page.evaluate(() => self.steps(40));
      await page.setViewportSize({ width, height }); await page.evaluate(() => self.steps(5)); await page.screenshot();
    }
    for (const lang of LANGS) {
      const dir = join(__dirname, 'screenshots', lang, size); mkdirSync(dir, { recursive: true });
      await shut(page);
      await page.evaluate((l) => window.entreno.setLang(l), lang);
      if (!onMap) { await page.evaluate(`(${scene})(window.entreno)`); await page.waitForTimeout(300); }
      if (name === '2-character') {
        await page.waitForFunction(() => [...document.querySelectorAll('#look canvas')].every((c) => c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3]), null, { timeout: 60000, polling: 200 });
        await page.evaluate(() => document.querySelectorAll('#look-form .gallery')[2].scrollIntoView());
      }
      await page.evaluate(() => { self.steps(1); document.activeElement?.blur(); });
      await page.waitForTimeout(150);
      await page.screenshot({ path: join(dir, `${name}.jpg`), type: 'jpeg', quality: 88, timeout: 60000 });
    }
  }
  await context.close();
}

server.listen(0, async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // One at a time: a browser slows down the pages that are not in front. To go faster, run the script once for each size.
  for (const size of only(Object.keys(SIZES))) await shoot(browser, size);
  await browser.close(); server.close();
});
