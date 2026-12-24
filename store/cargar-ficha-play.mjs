// Carga en Google Play los textos, el contacto y las imágenes de la ficha. No publica ninguna versión.
// Lo corre el workflow "Cargar ficha de Google Play", con la cuenta de servicio del repositorio.
import { sign } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { texts } from './textos.mjs';

const { PLAY, APP_ID } = process.env;
const here = new URL('.', import.meta.url);
const account = JSON.parse(PLAY.trim().startsWith('{') ? PLAY : Buffer.from(PLAY, 'base64').toString());
const LOCALES = { 'es-419': 'es', 'es-ES': 'es', 'en-US': 'en', 'pt-BR': 'pt', 'fr-FR': 'fr', 'el-GR': 'el', 'hi-IN': 'hi' };

const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const claim = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
const { access_token } = await (await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${claim}.${sign('sha256', Buffer.from(claim), account.private_key).toString('base64url')}` }),
})).json();
if (!access_token) throw new Error('Google no aceptó la cuenta de servicio (GOOGLE_PLAY_STORE).');

async function api(method, path, body, type = 'application/json') {
  const r = await fetch(`https://androidpublisher.googleapis.com${path}`, {
    method, headers: { authorization: `Bearer ${access_token}`, 'content-type': type },
    body: Buffer.isBuffer(body) ? body : body && JSON.stringify(body),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path.split('/').slice(-2).join('/')}: ${r.status} ${out.error?.message || ''}`);
  return out;
}
const app = `/androidpublisher/v3/applications/${APP_ID}`;
const { id } = await api('POST', `${app}/edits`, {});
const edit = `${app}/edits/${id}`;

for (const [language, l] of Object.entries(LOCALES)) {
  const t = texts[l];
  await api('PUT', `${edit}/listings/${language}`, { language, title: t.name, shortDescription: t.short, fullDescription: t.description });
  const shots = (device) => readdirSync(new URL(`screenshots/${l}/${device}/`, here)).sort().map((f) => `screenshots/${l}/${device}/${f}`);
  const images = { icon: ['play-icon-512.png'], featureGraphic: ['play-banner-1024x500.png'], phoneScreenshots: shots('android'), sevenInchScreenshots: shots('ipad'), tenInchScreenshots: shots('ipad') };
  for (const [kind, files] of Object.entries(images)) {
    await api('DELETE', `${edit}/listings/${language}/${kind}`);
    for (const f of files) await api('POST', `/upload${edit}/listings/${language}/${kind}?uploadType=media`, readFileSync(new URL(f, here)), f.endsWith('png') ? 'image/png' : 'image/jpeg');
  }
  console.log(`Ficha: ${language}`);
}
await api('PUT', `${edit}/details`, { defaultLanguage: 'es-419', contactEmail: 'fedeandino@ai-q.fit', contactWebsite: 'https://artesmarciales.fit' });
await api('POST', `${edit}:commit`);
console.log('Guardada.');
