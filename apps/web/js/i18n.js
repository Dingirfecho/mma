// es.js es la referencia: los demás idiomas tienen las mismas claves.
export const LANGS = [['es', 'Español'], ['en', 'English'], ['pt', 'Português'], ['fr', 'Français'], ['el', 'Ελληνικά'], ['hi', 'हिन्दी']];
const known = (c) => LANGS.some((l) => l[0] === c);
export function pickLanguage(saved) {
  if (known(saved)) return saved;
  for (const l of navigator.languages || []) { const c = l.slice(0, 2).toLowerCase(); if (known(c)) return c; }
  return 'es';
}
export const load = async (code) => (await import(`./i18n/${code}.js`)).default;
