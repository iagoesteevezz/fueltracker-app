import type { CarRecord, Refuel } from '../lib/api';
import { today } from '../lib/format';
import { carName, cost, store } from './store';
import { tr } from '../lib/i18n';

const HEAD = [tr('Date', 'Fecha'), tr('Car', 'Coche'), tr('Kilometres', 'Kilómetros'), tr('Litres', 'Litros'), tr('Price/L', 'Precio/L'), 'Total', 'L/100 km', tr('Note', 'Nota')];

// La hoja de cálculo espera los separadores del ordenador, no los del idioma elegido en la web.
const comma = (1.5).toLocaleString().includes(',');
const SEPARATOR = comma ? ';' : ',';

const number = (v: number | null): string => (v === null ? '' : comma ? String(v).replace('.', ',') : String(v));

/** Un texto que empieza por = + - @ lo ejecutaría la hoja de cálculo: el apóstrofo lo deja en texto. */
const text = (v: string): string => {
  const safe = /^\s*[=+\-@]|^[\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function toCsv(cars: CarRecord[], refuels: Refuel[]): string {
  const names = new Map<number | null, string>(cars.map((c) => [c.id, carName(c)]));
  const rows = refuels.map((r) => {
    const total = cost(r);
    return [
      r.refuel_date, text(names.get(r.car_id) ?? tr('No car', 'Sin coche')), number(r.km_since_last), number(r.liters_filled), number(r.price_per_liter),
      number(total === null ? null : Number(total.toFixed(2))), number(r.avg_consumption), text(r.notes ?? ''),
    ].join(SEPARATOR);
  });
  // La marca inicial hace que Excel lea bien las tildes.
  return `\ufeff${[HEAD.join(SEPARATOR), ...rows].join('\r\n')}\r\n`;
}

export function toJson(): string {
  const { username, email, created_at, monthly_budget } = store.user!;
  const copy = { exported_at: new Date().toISOString(), user: { username, email, created_at, monthly_budget }, cars: store.cars, refuels: store.refuels };
  return JSON.stringify(copy, null, 2);
}

export function download(content: string, type: string, extension: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `fueltracker-${today()}.${extension}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
