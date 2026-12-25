// Carga las notas para la revisión de Apple (store/notas-apple.txt) y dice en qué estado está la versión. No envía nada.
import { readFileSync } from 'node:fs';
import { api } from './apple-api.mjs';

const notes = readFileSync(new URL('notas-apple.txt', import.meta.url), 'utf8').trim();
if (notes.length > 4000) throw new Error(`Las notas tienen ${notes.length} caracteres; el máximo es 4000`);
const [app] = await api('GET', `/v1/apps?filter[bundleId]=${process.env.APP_ID}`);
const [version] = await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=1`);
console.log(`Versión ${version.attributes.versionString}: ${version.attributes.appStoreState}`);
const detail = await api('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`);
await api('PATCH', `/v1/appStoreReviewDetails/${detail.id}`, { type: 'appStoreReviewDetails', id: detail.id, attributes: { notes } });
const saved = await api('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`);
if (saved.attributes.notes.trim() !== notes) throw new Error('Apple no guardó las notas completas.');
console.log(`Notas guardadas: ${notes.length} caracteres`);
