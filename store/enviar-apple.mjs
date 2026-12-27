// Envía a revisión de Apple la versión que está preparada, con su build. Solo con el sí de Fede.
// Las declaraciones (edad, derechos, privacidad) quedan como en la versión anterior.
import { readFileSync } from 'node:fs';
import { api } from './apple-api.mjs';

const wanted = JSON.parse(readFileSync(new URL('../apps/app/package.json', import.meta.url), 'utf8')).version;
const [app] = await api('GET', `/v1/apps?filter[bundleId]=${process.env.APP_ID}`);
const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`);
const version = versions.find((v) => v.attributes.versionString === wanted);
if (version?.attributes.appStoreState !== 'PREPARE_FOR_SUBMISSION') throw new Error(`La ${wanted} está en ${version?.attributes.appStoreState || 'ningún lado'}: no se envía.`);
if (!(await api('GET', `/v1/appStoreVersions/${version.id}/build`))) throw new Error('La versión no tiene build. Falta correr "Cargar ficha de Apple" cuando Apple termine de procesarlo.');

const link = (type, id) => ({ data: { type, id } });
const open = await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`);
const submission = open[0] || await api('POST', '/v1/reviewSubmissions', { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: link('apps', app.id) } });
const items = await api('GET', `/v1/reviewSubmissions/${submission.id}/items`);
if (!items.length) await api('POST', '/v1/reviewSubmissionItems', { type: 'reviewSubmissionItems', relationships: { reviewSubmission: link('reviewSubmissions', submission.id), appStoreVersion: link('appStoreVersions', version.id) } });
await api('PATCH', `/v1/reviewSubmissions/${submission.id}`, { type: 'reviewSubmissions', id: submission.id, attributes: { submitted: true } });
const sent = await api('GET', `/v1/appStoreVersions/${version.id}`);
console.log(`Versión ${wanted}: ${sent.attributes.appStoreState}`);
