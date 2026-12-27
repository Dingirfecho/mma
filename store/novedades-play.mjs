// Escribe las novedades de la versión, una por idioma, como las pide la subida a Google Play.
// Uso: node store/novedades-play.mjs <carpeta>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { texts } from './textos.mjs';

const LOCALES = { 'es-419': 'es', 'es-ES': 'es', 'en-US': 'en', 'pt-BR': 'pt', 'fr-FR': 'fr', 'el-GR': 'el', 'hi-IN': 'hi' };
const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
for (const [locale, l] of Object.entries(LOCALES)) writeFileSync(join(dir, `whatsnew-${locale}`), texts[l].news);
