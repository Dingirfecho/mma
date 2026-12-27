// Carga en App Store Connect los textos, la categoría, las capturas, el precio (gratis), los países
// (todos menos China) y el último build. No envía nada a revisión ni completa declaraciones.
// Se puede correr otra vez: actualiza los textos y reemplaza las capturas.
// Lo corre el workflow "Cargar ficha de Apple", con las claves del repositorio.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { api } from './apple-api.mjs';
import { texts } from './textos.mjs';

const { APP_ID } = process.env;
const here = new URL('.', import.meta.url);
const version = JSON.parse(readFileSync(new URL('../apps/app/package.json', here))).version;
const site = 'https://artesmarciales.fit';
const LOCALES = { 'es-MX': 'es', 'es-ES': 'es', 'en-US': 'en', 'pt-BR': 'pt', 'fr-FR': 'fr', el: 'el', hi: 'hi' };
const SCREENS = { APP_IPHONE_67: 'iphone', APP_IPAD_PRO_3GEN_129: 'ipad' };

const link = (type, id) => ({ data: { type, id } });

// The identifier can be registered from here; Apple only lets a person create the app record.
const ids = await api('GET', `/v1/bundleIds?filter[identifier]=${APP_ID}&limit=200`);
if (!ids.some((i) => i.attributes.identifier === APP_ID)) {
  await api('POST', '/v1/bundleIds', { type: 'bundleIds', attributes: { identifier: APP_ID, name: 'Donde Entreno', platform: 'IOS' } });
  console.log(`Identificador registrado: ${APP_ID}`);
}
const [app] = await api('GET', `/v1/apps?filter[bundleId]=${APP_ID}`);
if (!app) throw new Error(`El identificador ${APP_ID} ya está registrado. Falta crear la app en App Store Connect: Apps, botón +.`);
console.log(`App: ${app.attributes.name}`);

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`);
if (!versions.length) throw new Error('La app no tiene ninguna versión de iOS.');
const stateOf = (v) => v.attributes.appStoreState, live = versions.find((v) => stateOf(v) === 'READY_FOR_SALE');
let current = versions.find((v) => stateOf(v) === 'PREPARE_FOR_SUBMISSION');
if (!current) {
  // Una versión nueva se abre solo cuando la anterior ya está en la tienda y el número cambió.
  const busy = versions.find((v) => !['READY_FOR_SALE', 'REPLACED_WITH_NEW_VERSION', 'REMOVED_FROM_SALE', 'DEVELOPER_REMOVED_FROM_SALE'].includes(stateOf(v)));
  if (busy || !live) throw new Error(`La versión está en ${stateOf(busy || versions[0])}: no se toca.`);
  if (live.attributes.versionString === version) throw new Error(`La ${version} ya está publicada. Falta subir el número en apps/app/package.json.`);
  current = await api('POST', '/v1/appStoreVersions', { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: version, releaseType: 'AFTER_APPROVAL' }, relationships: { app: link('apps', app.id) } });
  console.log(`Versión abierta: ${version}`);
}
await api('PATCH', `/v1/appStoreVersions/${current.id}`, { type: 'appStoreVersions', id: current.id, attributes: { versionString: version } });

const infos = await api('GET', `/v1/apps/${app.id}/appInfos`);
const info = infos.find((i) => i.attributes.appStoreState === 'PREPARE_FOR_SUBMISSION') || infos[0];
await api('PATCH', `/v1/appInfos/${info.id}`, {
  type: 'appInfos', id: info.id,
  relationships: { primaryCategory: link('appCategories', 'SPORTS'), secondaryCategory: link('appCategories', 'HEALTH_AND_FITNESS') },
});

/** Creates the text of a language or updates the one that is there. */
async function put(type, list, locale, parent, attributes) {
  const old = list.find((l) => l.attributes.locale === locale);
  return old
    ? api('PATCH', `/v1/${type}/${old.id}`, { type, id: old.id, attributes })
    : api('POST', `/v1/${type}`, { type, attributes: { locale, ...attributes }, relationships: parent });
}
let failed = 0;
const step = async (name, run) => { try { console.log(`${name}: ${await run()}`); } catch (e) { failed++; console.log(`::error::${name}: ${e.message}`); } };

await step('Build', async () => {
  const [build] = await api('GET', `/v1/builds?filter[app]=${app.id}&filter[preReleaseVersion.version]=${version}&sort=-uploadedDate&limit=1`);
  if (!build) return 'todavía no hay ninguno';
  const { version: number, processingState } = build.attributes;
  if (processingState === 'VALID') await api('PATCH', `/v1/appStoreVersions/${current.id}/relationships/build`, { type: 'builds', id: build.id });
  return `${number} ${processingState}`;
});
await step('Precio', async () => {
  if (live) return 'no se toca, la app ya está publicada';
  const [free] = (await api('GET', `/v1/apps/${app.id}/appPricePoints?filter[territory]=USA&limit=200`)).filter((p) => Number(p.attributes.customerPrice) === 0);
  await api('POST', '/v1/appPriceSchedules', {
    type: 'appPriceSchedules',
    relationships: { app: link('apps', app.id), baseTerritory: link('territories', 'USA'), manualPrices: { data: [{ type: 'appPrices', id: '${price}' }] } },
  }, [{ type: 'appPrices', id: '${price}', attributes: { startDate: null }, relationships: { appPricePoint: link('appPricePoints', free.id) } }]);
  return 'gratis';
});
await step('Países', async () => {
  const has = await api('GET', `/v1/apps/${app.id}/appAvailabilityV2`).catch(() => null);
  if (has) return 'ya estaban elegidos';
  const all = await api('GET', '/v1/territories?limit=200'); // Apple los pide todos, también el que queda afuera
  const ids = all.map((t) => `\${${t.id}}`);
  await api('POST', '/v2/appAvailabilities', {
    type: 'appAvailabilities', attributes: { availableInNewTerritories: true },
    relationships: { app: link('apps', app.id), territoryAvailabilities: { data: ids.map((id) => ({ type: 'territoryAvailabilities', id })) } },
  }, all.map((t, i) => ({ type: 'territoryAvailabilities', id: ids[i], attributes: { available: t.id !== 'CHN' }, relationships: { territory: link('territories', t.id) } })));
  return `${all.length - 1}, sin China`;
});

const names = await api('GET', `/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`);
for (const [locale, l] of Object.entries(LOCALES)) {
  const t = texts[l];
  try {
    await put('appInfoLocalizations', names, locale, { appInfo: link('appInfos', info.id) },
      { name: t.name, subtitle: t.subtitle, privacyPolicyUrl: `${site}/store/privacy.html?${l}` });
    // Creating a language above may create its version text too, so the list is read again each time.
    const listing = await api('GET', `/v1/appStoreVersions/${current.id}/appStoreVersionLocalizations?limit=50`);
    const words = await put('appStoreVersionLocalizations', listing, locale, { appStoreVersion: link('appStoreVersions', current.id) },
      { description: t.description, keywords: t.keywords, supportUrl: site, marketingUrl: site, ...(live && { whatsNew: t.news }) });
    console.log(`Textos: ${locale}`);
    if (!process.env.SOLO_TEXTOS) await screenshots(words.id, locale, l);
  } catch (e) { failed++; console.log(`::error::${locale}: ${e.message}`); }
}

async function screenshots(words, locale, l) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${words}/appScreenshotSets?limit=50`);
  for (const [screenshotDisplayType, device] of Object.entries(SCREENS)) {
    const old = sets.find((s) => s.attributes.screenshotDisplayType === screenshotDisplayType);
    if (old) await api('DELETE', `/v1/appScreenshotSets/${old.id}`);
    const set = await api('POST', '/v1/appScreenshotSets', {
      type: 'appScreenshotSets', attributes: { screenshotDisplayType },
      relationships: { appStoreVersionLocalization: link('appStoreVersionLocalizations', words) },
    });
    const files = readdirSync(new URL(`screenshots/${l}/${device}/`, here)).sort();
    for (const fileName of files) {
      const file = readFileSync(new URL(`screenshots/${l}/${device}/${fileName}`, here));
      const shot = await api('POST', '/v1/appScreenshots', {
        type: 'appScreenshots', attributes: { fileName, fileSize: file.length },
        relationships: { appScreenshotSet: link('appScreenshotSets', set.id) },
      });
      for (const o of shot.attributes.uploadOperations) {
        const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map((h) => [h.name, h.value])), body: file.subarray(o.offset, o.offset + o.length) });
        if (!r.ok) throw new Error(`No se pudo subir ${fileName}: ${r.status}`);
      }
      await api('PATCH', `/v1/appScreenshots/${shot.id}`, { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(file).digest('hex') } });
    }
    console.log(`Capturas: ${locale} ${device} ${files.length}`);
  }
}
if (failed) process.exit(1);
