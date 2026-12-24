// Fede, who receives people at the door of La Cueva. Change GUIDE to change how he looks.
import { t } from './i18n.js';
import { el } from './dom.js';

export const GUIDE = { form: 'm', skin: 1, eyes: 0, hair: 'short', hairColor: 6, hairTone: '#77757a', beardTone: '#c2bfbc', browTone: '#352c2c', tousled: true, beard: 'short', robe: 'hoodie', color: 9, trim: 1, pattern: 'plain', legs: 'wide', low: 9, shoes: 'platform', shoe: 1, build: 1, tall: 2, holds: 'none', mala: false };
export const WHATSAPP = 'https://wa.me/5491128575753';
export function whatsapp() {
  const a = el('a', t.ui.whatsapp, 'whats');
  a.href = `${WHATSAPP}?text=${encodeURIComponent(t.ui.whatsHello)}`; a.target = '_blank'; a.rel = 'noopener';
  return a;
}
