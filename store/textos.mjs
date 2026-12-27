// Lee los textos de las tiendas de store/texts/<idioma>.md y comprueba los largos máximos.
import { readFileSync } from 'node:fs';

const MAX = { name: 30, subtitle: 30, short: 80, keywords: 100, news: 500, description: 4000 };
export const texts = Object.fromEntries(['es', 'en', 'pt', 'fr', 'el', 'hi'].map((l) => {
  const file = readFileSync(new URL(`texts/${l}.md`, import.meta.url), 'utf8');
  const line = (title) => file.match(new RegExp(`^\\*\\*${title}\\*\\*[^:]*: (.+)$`, 'm'))?.[1].trim();
  const t = {
    name: line('Name'), subtitle: line('Subtitle'), short: line('Short description'), keywords: line('Keywords'), news: line('News'),
    description: file.split(/^## Description.*$/m)[1]?.trim(),
  };
  for (const [k, max] of Object.entries(MAX)) {
    if (!t[k]) throw new Error(`Falta ${k} en store/texts/${l}.md`);
    if ([...t[k]].length > max) throw new Error(`${k} en store/texts/${l}.md tiene ${[...t[k]].length} caracteres; el máximo es ${max}`);
  }
  return [l, t];
}));
if (process.argv[1] === new URL(import.meta.url).pathname) console.log(`Textos: ${Object.keys(texts).join(', ')}, dentro de los máximos.`);
