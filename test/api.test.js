process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = 'test';
process.env.STATIONS_CACHE = require('path').join(require('os').tmpdir(), `fueltracker-test-${process.pid}.json`);

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

// El ministerio se simula: los tests no dependen de la red.
const fetchReal = global.fetch;
global.fetch = (url, ...r) => (String(url).includes('serviciosmin')
  ? Promise.resolve(Response.json({ Fecha: 'hoy', ListaEESSPrecio: [
    { IDEESS: '1', 'Rótulo': 'CERCA', Latitud: '28,10', 'Longitud (WGS84)': '-15,41', IDProvincia: '35', 'Precio Gasolina 95 E5': '1,399', 'Precio Gasoleo A': '' },
    { IDEESS: '2', 'Rótulo': 'LEJOS', Latitud: '40,41', 'Longitud (WGS84)': '-3,70', IDProvincia: '28', 'Precio Gasolina 95 E5': '1,5' },
    { IDEESS: '3', 'Rótulo': 'SOCIOS', Latitud: '28,10', 'Longitud (WGS84)': '-15,41', IDProvincia: '35', 'Tipo Venta': 'R' },
  ] }))
  : fetchReal(url, ...r));

const app = require('../src/app');
const db = require('../src/db/connection');
const { migrar } = require('../src/db/migrate');

let servidor; let base;
const api = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'Accept-Language': 'es', ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const t = await r.text();
  return { status: r.status, ...(t ? JSON.parse(t) : {}) };
};
const alta = async (n) => (await api('POST', '/auth/register', { username: n, email: `${n}@x.es`, password: 'secreta123' })).data.token;

before(async () => {
  await migrar(() => {});
  await db.query('DELETE FROM schema_migrations'); // como una base migrada a mano
  await migrar(() => {});
  servidor = app.listen(0);
  base = `http://localhost:${servidor.address().port}/api/v1`;
});
after(async () => { servidor.close(); servidor.closeAllConnections(); await db.close(); require('fs').rmSync(process.env.STATIONS_CACHE, { force: true }); });

test('registro, login sin distinguir mayúsculas y errores', async () => {
  const r = await api('POST', '/auth/register', { username: 'Ana', email: 'Ana@X.es', password: 'secreta123' });
  assert.equal(r.status, 201);
  assert.equal(r.data.user.password_hash, undefined);
  assert.equal((await api('POST', '/auth/login', { email: 'ANA@x.es', password: 'secreta123' })).status, 200);
  assert.equal((await api('POST', '/auth/login', { email: 'ana@x.es', password: 'mal' })).status, 401);
  assert.equal((await api('POST', '/auth/register', { username: 'Otra', email: 'ana@x.es', password: 'secreta123' })).status, 409);
  const dup = await api('POST', '/auth/register', { username: 'Ana', email: 'b@x.es', password: 'secreta123' });
  assert.equal(dup.status, 409);
  assert.match(dup.message, /nombre/);
  assert.equal((await api('POST', '/auth/register', { username: 'C2', email: 'c@x.es', password: 'corta' })).status, 400);
  assert.equal((await api('GET', '/cars')).status, 401);
});

test('el listado devuelve car_id, números y la fecha sin desplazar', async () => {
  const t = await alta('luis');
  const coche = (await api('POST', '/cars', { brand: 'Seat', model: 'León', year: 2020 }, t)).data;
  const c = await api('POST', '/refuels', { car_id: coche.id, refuel_date: '2026-03-01', km_since_last: '500', liters_filled: '30.5', price_per_liter: '1.5', notes: '' }, t);
  assert.equal(c.status, 201);
  const [r] = (await api('GET', '/refuels', null, t)).data;
  assert.equal(r.car_id, coche.id);
  assert.equal(r.refuel_date, '2026-03-01');
  assert.equal(r.avg_consumption, 6.1);
  assert.equal(r.price_per_liter, 1.5);
  assert.equal(r.notes, null);
  // Borrar el coche conserva el gasto.
  assert.equal((await api('DELETE', `/cars/${coche.id}`, null, t)).status, 204);
  assert.equal((await api('GET', '/refuels', null, t)).data[0].car_id, null);
});

test('valida repostajes y usa hoy si falta la fecha', async () => {
  const t = await alta('eva');
  const { id } = (await api('POST', '/cars', { brand: 'Dacia', model: 'Sandero', year: 2022 }, t)).data;
  const envia = (x) => api('POST', '/refuels', { car_id: id, km_since_last: 400, liters_filled: 20, ...x }, t);
  assert.equal((await envia({})).data.refuel_date, new Date().toISOString().slice(0, 10));
  for (const mal of [{ km_since_last: 0 }, { km_since_last: '' }, { liters_filled: 'x' }, { refuel_date: '2026-02-31' },
    { refuel_date: '2999-01-01' }, { price_per_liter: -1 }, { km_since_last: 0.1, liters_filled: 90 }, { car_id: null }, { notes: 'x'.repeat(201) }]) {
    assert.equal((await envia(mal)).status, 400, JSON.stringify(mal));
  }
  assert.equal((await api('POST', '/cars', { brand: '', model: 'x', year: 1800 }, t)).status, 400);
});

test('lo que la base redondearía a 0 o no admite se rechaza con 400', async () => {
  const t = await alta('bordes');
  const bien = { km_since_last: 500, liters_filled: 30 };
  for (const mal of [{ liters_filled: 0.0001 }, { km_since_last: 0.001 }, { price_per_liter: 0.0001 }, { refuel_date: '0000-01-01' }]) {
    assert.equal((await api('POST', '/refuels', { ...bien, ...mal }, t)).status, 400, JSON.stringify(mal));
  }
});

test('nadie toca los datos de otra persona', async () => {
  const [a, b] = [await alta('uno'), await alta('dos')];
  const coche = (await api('POST', '/cars', { brand: 'Kia', model: 'Ceed', year: 2019 }, a)).data;
  const datos = { car_id: coche.id, km_since_last: 100, liters_filled: 6 };
  const r = (await api('POST', '/refuels', datos, a)).data;
  assert.equal((await api('POST', '/refuels', datos, b)).status, 404);
  assert.equal((await api('PUT', `/refuels/${r.id}`, { ...datos, car_id: null }, b)).status, 404);
  assert.equal((await api('DELETE', `/refuels/${r.id}`, null, b)).status, 404);
  assert.equal((await api('DELETE', `/cars/${coche.id}`, null, b)).status, 404);
  assert.equal((await api('GET', '/refuels', null, b)).total, 0);
  assert.equal((await api('PUT', `/refuels/${r.id}`, { ...datos, km_since_last: 200 }, a)).data.avg_consumption, 3);
  assert.equal((await api('DELETE', `/refuels/${r.id}`, null, a)).status, 204);
  assert.equal((await api('DELETE', '/refuels/abc', null, a)).status, 400);
});

test('perfil', async () => {
  const t = await alta('pepa');
  await alta('marta');
  assert.equal((await api('PATCH', '/auth/me', { username: 'Pepa G' }, t)).data.user.username, 'Pepa G');
  assert.equal((await api('GET', '/auth/me', null, t)).data.user.username, 'Pepa G');
  assert.equal((await api('PATCH', '/auth/me', { username: 'marta' }, t)).status, 409);
});

test('gasolineras por radio y por provincia', async () => {
  const r = await api('GET', '/stations?lat=28.1&lon=-15.4&radius=10');
  assert.deepEqual(r.data.map((s) => s.name), ['CERCA']);
  assert.equal(r.data[0].gasolina95, 1.399);
  assert.equal(r.data[0].gasoleoA, null);
  assert.equal((await api('GET', '/stations?province=28')).total, 1);
  assert.equal((await api('GET', '/stations?lat=&lon=')).status, 400);
});

test('JSON roto y rutas desconocidas responden 400 y 404', async () => {
  const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': 'es' }, body: '{mal' });
  assert.equal(r.status, 400);
  assert.equal((await api('GET', '/nada')).status, 404);
});
