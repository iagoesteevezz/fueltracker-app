export interface User { id: number; username: string; email: string }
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

export const session = {
  get token(): string | null { return localStorage.getItem(TOKEN); },
  open(token: string): void { localStorage.setItem(TOKEN, token); },
  close(): void { localStorage.removeItem(TOKEN); },
};

/** La sesión caducó a mitad de uso: main.ts escucha esto y vuelve a la portada. */
export const EXPIRED = 'fueltracker:expired';

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = session.token;
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      signal,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error('No hay conexión con el servidor. Comprueba tu red y prueba otra vez');
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    if (res.status === 401 && token) dispatchEvent(new Event(EXPIRED));
    throw new Error(json?.message ?? 'El servidor no responde. Prueba en unos minutos');
  }
  return json as T;
}

const data = async <T>(p: Promise<{ data: T }>): Promise<T> => (await p).data;

export const api = {
  register: (b: { username: string; email: string; password: string }) => data<Session>(request('POST', '/auth/register', b)),
  login: (b: { email: string; password: string }) => data<Session>(request('POST', '/auth/login', b)),
  me: () => data<{ user: User }>(request('GET', '/auth/me')),
  rename: (username: string) => data<{ user: User }>(request('PATCH', '/auth/me', { username })),
  cars: () => data<CarRecord[]>(request('GET', '/cars')),
  addCar: (b: Omit<CarRecord, 'id'>) => data<CarRecord>(request('POST', '/cars', b)),
  removeCar: (id: number) => request<void>('DELETE', `/cars/${id}`),
  refuels: () => data<Refuel[]>(request('GET', '/refuels')),
  addRefuel: (b: RefuelInput) => data<Refuel>(request('POST', '/refuels', b)),
  updateRefuel: (id: number, b: RefuelInput) => data<Refuel>(request('PUT', `/refuels/${id}`, b)),
  removeRefuel: (id: number) => request<void>('DELETE', `/refuels/${id}`),
  stationsNear: (lat: number, lon: number, radius: number, signal?: AbortSignal) =>
    request<Stations>('GET', `/stations?lat=${lat}&lon=${lon}&radius=${radius}`, undefined, signal),
  stationsIn: (province: string, signal?: AbortSignal) => request<Stations>('GET', `/stations?province=${province}`, undefined, signal),
};
