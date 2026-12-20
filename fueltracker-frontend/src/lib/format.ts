import { tr } from './i18n';
const LOCALE = tr('en-GB', 'es-ES');
const inEuros = (v: string): string => tr(`€${v}`, `${v} €`);

const number = (min: number, max = min) =>
  new Intl.NumberFormat(LOCALE, { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' } as Intl.NumberFormatOptions);

const n0 = number(0);
const n2 = number(2);
const n3 = number(3);
const n02 = number(0, 2);

export const euros = (v: number): string => inEuros(n2.format(v));
export const eurosRound = (v: number): string => inEuros(n0.format(v));
export const price = (v: number): string => inEuros(n3.format(v));
export const priceOnly = (v: number): string => n3.format(v);
export const km = (v: number): string => `${n0.format(v)} km`;
export const liters = (v: number): string => `${n02.format(v)} L`;
export const consumption = (v: number): string => n2.format(v);
export const plain = (v: number): string => String(v).replace('.', tr('.', ','));
export const plural = (n: number, one: string, many: string): string => `${n0.format(n)} ${n === 1 ? one : many}`;

// Las fechas son días sueltos (YYYY-MM-DD): se tratan en UTC para que no salten de día.
const asDate = (iso: string) => new Date(`${iso.length === 7 ? `${iso}-01` : iso}T00:00:00Z`);
const dateFormat = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...o });
const day = dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });
const monthLong = dateFormat({ month: 'long', year: 'numeric' });
const monthShort = dateFormat({ month: 'short' });

export const date = (iso: string): string => day.format(asDate(iso));
export const month = (iso: string): string => monthLong.format(asDate(iso));
export const monthTick = (iso: string): string => monthShort.format(asDate(iso)).replace('.', '');

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** El ministerio lo escribe todo en mayúsculas: "PALMAS DE GRAN CANARIA (LAS)" → "Las Palmas de Gran Canaria". */
export const calm = (text: string): string =>
  text.replace(/^(.+) \((EL|LA|LOS|LAS|A|O|AS|OS|L'|ELS|LES)\)$/i, (_, name: string, article: string) => `${article}${article.endsWith("'") ? '' : ' '}${name}`)
    .toLocaleLowerCase('es').replace(/(^|[\s(/.-])(\p{L}+)/gu, (all, gap: string, word: string) =>
    (gap && /[\s(]/.test(gap) && /^(de|del|la|las|los|el|y|a|en|km)$/.test(word) ? all : gap + word[0].toLocaleUpperCase('es') + word.slice(1)));

/** Lee un número escrito a la española o a la inglesa: "1,459", "1.459", "40". */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(clean)) return null;
  return Number(clean);
}
