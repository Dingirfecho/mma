// Avisa si a un idioma le falta o le sobra una clave respecto de es.js.
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, p + k + '.') : [p + k]));
const dir = new URL('../apps/web/js/i18n/', import.meta.url);
const ref = keys((await import(new URL('es.js', dir))).default);
let bad = 0;
for (const c of ['en', 'pt', 'fr', 'el', 'hi']) {
  const k = keys((await import(new URL(c + '.js', dir))).default), miss = ref.filter((x) => !k.includes(x)), extra = k.filter((x) => !ref.includes(x));
  if (miss.length || extra.length) { bad = 1; console.log(c, 'falta', miss, 'sobra', extra); }
}
console.log(bad ? 'Hay diferencias' : 'Los seis idiomas están completos'); process.exit(bad);
