import { lang, tr } from './i18n';
export interface User {
  id: number; username: string; email: string;
  created_at: string | null; password_changed_at: string | null; monthly_budget: number | null;
}
export interface CarRecord { id: number; brand: string; model: string; year: number }
export interface Refuel {
  id: number;
  car_id: number | null;
  refuel_date: string;
  km_since_last: number;
  liters_filled: number;
  price_per_liter: number | null;
  avg_consumption: number;
  notes: string | null;
}
export interface RefuelInput {
  car_id: number | null;
  refuel_date: string;
  km_since_last: number;
  liters_filled: number;
  price_per_liter: number | null;
  notes: string | null;
}
export interface Station {
  id: string; name: string; address: string; town: string; province: string; hours: string;
  lat: number; lon: number; distanceKm?: number;
  gasolina95: number | null; gasolina98: number | null; gasoleoA: number | null;
}
export interface Stations { data: Station[]; updatedAt: string }
interface Session { token: string; user: User }

const TOKEN = 'token';
/** Vacío si la API sirve también la web. En GitHub Pages, la dirección de la API. */
const SERVER = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export const session = {
  get token(): string | null { return localStorage.getItem(TOKEN); },
  open(token: string): void { localStorage.setItem(TOKEN, token); },
  close(): void { localStorage.removeItem(TOKEN); },
};

/** La sesión caducó a mitad de uso: main.ts escucha esto y vuelve a la portada. */
export const EXPIRED = 'fueltracker:expired';
/** El servidor gratuito duerme si nadie lo usa: main.ts avisa de la espera. */
export const WAKING = 'fueltracker:waking';

/** Lo despierta al abrir la web, para que esté listo cuando haga falta. */
export const wake = (): void => { if (SERVER) void fetch(`${SERVER}/health`, { mode: 'no-cors' }).catch(() => {}); };

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = session.token;
  const slow = SERVER ? setTimeout(() => { if (!signal?.aborted) dispatchEvent(new Event(WAKING)); }, 5000) : undefined;
  let res: Response;
  try {
    res = await fetch(`${SERVER}/api/v1${path}`, {
      method,
      signal,
      headers: {
        'Accept-Language': lang,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error(tr('Cannot reach the server. Check your connection and try again', 'No hay conexión con el servidor. Comprueba tu red y prueba otra vez'));
  } finally {
    clearTimeout(slow);
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    if (res.status === 401 && token) dispatchEvent(new Event(EXPIRED));
    throw new Error(json?.message ?? tr('The server is not responding. Try again in a few minutes', 'El servidor no responde. Prueba en unos minutos'));
  }
  return json as T;
}

const data = async <T>(p: Promise<{ data: T }>): Promise<T> => (await p).data;

export const api = {
  register: (b: { username: string; email: string; password: string }) => data<Session>(request('POST', '/auth/register', b)),
  login: (b: { email: string; password: string }) => data<Session>(request('POST', '/auth/login', b)),
  me: () => data<{ user: User }>(request('GET', '/auth/me')),
  updateProfile: (b: { username?: string; monthly_budget?: number | null }) => data<{ user: User }>(request('PATCH', '/auth/me', b)),
  changeEmail: (email: string, password: string) => data<{ user: User }>(request('PUT', '/auth/email', { email, password })),
  changePassword: (password: string, new_password: string) => data<Session>(request('PUT', '/auth/password', { password, new_password })),
  closeSessions: () => data<{ token: string }>(request('POST', '/auth/sessions/close')),
  removeAccount: (password: string) => request<void>('DELETE', '/auth/me', { password }),
  cars: () => data<CarRecord[]>(request('GET', '/cars')),
  addCar: (b: Omit<CarRecord, 'id'>) => data<CarRecord>(request('POST', '/cars', b)),
  updateCar: (id: number, b: Omit<CarRecord, 'id'>) => data<CarRecord>(request('PUT', `/cars/${id}`, b)),
  removeCar: (id: number) => request<void>('DELETE', `/cars/${id}`),
  refuels: () => data<Refuel[]>(request('GET', '/refuels')),
  addRefuel: (b: RefuelInput) => data<Refuel>(request('POST', '/refuels', b)),
  updateRefuel: (id: number, b: RefuelInput) => data<Refuel>(request('PUT', `/refuels/${id}`, b)),
  clearRefuels: (password: string) => request<void>('DELETE', '/refuels', { password }),
  removeRefuel: (id: number) => request<void>('DELETE', `/refuels/${id}`),
  stationsNear: (lat: number, lon: number, radius: number, signal?: AbortSignal) =>
    request<Stations>('GET', `/stations?lat=${lat}&lon=${lon}&radius=${radius}`, undefined, signal),
  stationsIn: (province: string, signal?: AbortSignal) => request<Stations>('GET', `/stations?province=${province}`, undefined, signal),
};
