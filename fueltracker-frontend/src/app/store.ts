import { api, type CarRecord, type Refuel, type User } from '../lib/api';

/** Coche elegido en el panel: uno concreto, todos, o los repostajes cuyo coche se borró. */
export type CarFilter = number | 'all' | 'none';

const FILTER = 'fuelTracker_car';
const DEFAULT = 'fuelTracker_defaultCar';

/** Coche con el que se abre el panel. Sin elegir, el último que se miró. */
export const defaultCar = {
  get(): number | 'all' | null {
    const v = localStorage.getItem(DEFAULT);
    return v === null ? null : v === 'all' ? v : Number(v);
  },
  set(v: number | 'all' | null): void {
    if (v === null) localStorage.removeItem(DEFAULT); else localStorage.setItem(DEFAULT, String(v));
  },
};

export const store = {
  user: null as User | null,
  cars: [] as CarRecord[],
  refuels: [] as Refuel[],
  filter: 'all' as CarFilter,
  /** Datos que "Repostar aquí" deja preparados para el formulario. */
  draft: null as { price: number | null; notes: string } | null,

  async load(): Promise<void> {
    const [{ user }, cars, refuels] = await Promise.all([api.me(), api.cars(), api.refuels()]);
    Object.assign(this, { user, cars, refuels });
    const choice = defaultCar.get();
    if (choice === 'all' || cars.some((c) => c.id === choice)) { this.setFilter(choice!); return; }
    const saved = localStorage.getItem(FILTER);
    if (saved === 'all' || saved === 'none') this.setFilter(saved);
    else this.setFilter(saved === null ? cars[0]?.id ?? 'all' : Number(saved));
  },

  setFilter(filter: CarFilter): void {
    const valid = filter === 'all' || (filter === 'none' ? this.hasOrphans : this.cars.some((c) => c.id === filter));
    this.filter = valid ? filter : 'all';
    localStorage.setItem(FILTER, String(this.filter));
  },

  get hasOrphans(): boolean { return this.refuels.some((r) => r.car_id === null); },

  get selected(): Refuel[] {
    const { filter } = this;
    if (filter === 'all') return this.refuels;
    return this.refuels.filter((r) => r.car_id === (filter === 'none' ? null : filter));
  },

  sort(): void {
    this.refuels.sort((a, b) => b.refuel_date.localeCompare(a.refuel_date) || b.id - a.id);
  },

  clear(): void {
    Object.assign(this, { user: null, cars: [], refuels: [], filter: 'all', draft: null });
  },
};

export const carName = (c: CarRecord): string => `${c.brand} ${c.model}`;
export const cost = (r: Refuel): number | null => (r.price_per_liter === null ? null : r.price_per_liter * r.liters_filled);

export interface Totals { count: number; km: number; liters: number; cost: number; consumption: number | null; per100: number | null }

export function totals(list: Refuel[]): Totals {
  let [km, liters, spent, pricedKm] = [0, 0, 0, 0];
  for (const r of list) {
    km += r.km_since_last;
    liters += r.liters_filled;
    const c = cost(r);
    if (c !== null) { spent += c; pricedKm += r.km_since_last; }
  }
  return {
    count: list.length,
    km,
    liters,
    cost: spent,
    // Litros totales entre kilómetros totales. La media de las medias falsea el
    // resultado cuando un depósito dura 100 km y otro 900.
    consumption: km ? (liters / km) * 100 : null,
    per100: pricedKm ? (spent / pricedKm) * 100 : null,
  };
}

export interface MonthTotals extends Totals { month: string }

/** Últimos n meses hasta el actual, incluidos los que no tienen repostajes. */
export function byMonth(list: Refuel[], today: string, n = 12): MonthTotals[] {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const month = new Date(Date.UTC(y, m - n + i, 1)).toISOString().slice(0, 7);
    return { month, ...totals(list.filter((r) => r.refuel_date.startsWith(month))) };
  });
}
