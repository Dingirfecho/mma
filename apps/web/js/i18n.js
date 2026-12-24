// Six languages. Each file in i18n/ has the same shape; es.js is the reference.
export const LANGS = [
  { code: 'en', label: 'English' }, { code: 'es', label: 'Español' }, { code: 'pt', label: 'Português' },
  { code: 'fr', label: 'Français' }, { code: 'el', label: 'Ελληνικά' }, { code: 'hi', label: 'हिन्दी' },
];
export let t = null;

/** Spanish, unless the person has chosen another one. */
export const pickLanguage = (saved) => (LANGS.some((l) => l.code === saved) ? saved : 'es');

export async function load(code) {
  const mod = await import(`./i18n/${code}.js`);
  t = { ...mod.default, code, label: LANGS.find((l) => l.code === code).label };
}
