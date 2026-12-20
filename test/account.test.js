process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/db/connection');
const { migrar, pendientes } = require('../src/db/migrate');

const CLAVE = 'secreta123';
let servidor; let base;
const api = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const t = await r.text();
  return { status: r.status, ...(t ? JSON.parse(t) : {}) };
};
const alta = async (n) => (await api('POST', '/auth/register', { username: n, email: `${n}@x.es`, password: CLAVE })).data;
const entra = (email, password) => api('POST', '/auth/login', { email, password });
const conDatos = async (n) => {
  const { token } = await alta(n);
  const coche = (await api('POST', '/cars', { brand: 'Seat', model: 'León', year: 2020 }, token)).data;
  await api('POST', '/refuels', { car_id: coche.id, km_since_last: 500, liters_filled: 30 }, token);
  return { token, coche };
};

before(async () => {
  assert.ok((await pendientes()).includes('005_account.sql')); // base vacía: faltan todas
  await migrar(() => {});
  assert.deepEqual(await pendientes(), []);
  await db.query("DELETE FROM schema_migrations WHERE name = '005_account.sql'");
  assert.deepEqual(await pendientes(), ['005_account.sql']);
  await migrar(() => {}); // repetirla no falla
  servidor = app.listen(0);
  base = `http://localhost:${servidor.address().port}/api/v1`;
});
after(async () => { servidor.close(); servidor.closeAllConnections(); await db.close(); });

test('el usuario lleva los campos previstos y nada interno', async () => {
  const { user, token } = await alta('ana');
  assert.deepEqual(Object.keys(user).sort(), ['created_at', 'email', 'id', 'monthly_budget', 'password_changed_at', 'username']);
  assert.equal(user.password_changed_at, null);
  assert.equal(user.monthly_budget, null);
  assert.ok(Math.abs(Date.now() - new Date(user.created_at)) < 60_000);
  assert.deepEqual((await api('GET', '/auth/me', null, token)).data.user, user);
  assert.deepEqual((await entra('ana@x.es', CLAVE)).data.user, user);
});

test('el perfil cambia solo lo que se envía', async () => {
  const { token } = await alta('bea');
  const cambia = (b) => api('PATCH', '/auth/me', b, token);
  assert.equal((await cambia({ monthly_budget: 120.5 })).data.user.monthly_budget, 120.5);
  const r = (await cambia({ username: 'Beatriz' })).data.user;
  assert.equal(r.username, 'Beatriz');
  assert.equal(r.monthly_budget, 120.5);
  assert.equal((await cambia({ monthly_budget: null })).data.user.monthly_budget, null);
  for (const mal of [{}, { monthly_budget: 0 }, { monthly_budget: -5 }, { monthly_budget: 0.001 }, { monthly_budget: 'x' }, { monthly_budget: 1e9 }, { username: '' }]) {
    assert.equal((await cambia(mal)).status, 400, JSON.stringify(mal));
  }
});

test('cambiar el email pide la contraseña y no admite repetidos', async () => {
  const { token } = await alta('carlos');
  await alta('dora');
  const cambia = (email, password = CLAVE) => api('PUT', '/auth/email', { email, password }, token);
  assert.equal((await cambia('nuevo@x.es', 'mala')).status, 403);
  assert.equal((await cambia('nuevo@x.es', '')).status, 400);
  assert.equal((await cambia('no-es-email')).status, 400);
  assert.equal((await cambia('DORA@x.es')).status, 409);
  assert.equal((await cambia('Nuevo@X.es')).data.user.email, 'nuevo@x.es');
  assert.equal((await cambia('nuevo@x.es')).status, 200); // el suyo no cuenta como repetido
  assert.equal((await entra('nuevo@x.es', CLAVE)).status, 200);
  assert.equal((await entra('carlos@x.es', CLAVE)).status, 401);
});

test('cambiar la contraseña cierra las demás sesiones', async () => {
  const { token } = await alta('elsa');
  const otra = (await entra('elsa@x.es', CLAVE)).data.token;
  const cambia = (password, nueva) => api('PUT', '/auth/password', { password, new_password: nueva }, token);
  assert.equal((await cambia('mala', 'otra-larga-1')).status, 403);
  assert.equal((await cambia(CLAVE, 'corta')).status, 400);
  assert.equal((await cambia(CLAVE, 'ñ'.repeat(40))).status, 400);
  assert.equal((await cambia(CLAVE, CLAVE)).status, 400);
  assert.equal((await api('GET', '/auth/me', null, otra)).status, 200); // los fallos no cierran nada
  const r = await cambia(CLAVE, 'otra-larga-1');
  assert.equal(r.status, 200);
  assert.ok(r.data.user.password_changed_at);
  assert.equal((await api('GET', '/auth/me', null, r.data.token)).status, 200);
  for (const vieja of [token, otra]) assert.equal((await api('GET', '/cars', null, vieja)).status, 401);
  assert.equal((await entra('elsa@x.es', CLAVE)).status, 401);
  assert.equal((await entra('elsa@x.es', 'otra-larga-1')).status, 200);
});

test('dos cambios de contraseña a la vez: solo uno vale', async () => {
  const { token } = await alta('fran');
  const nuevas = ['primera-larga', 'segunda-larga'];
  const r = await Promise.all(nuevas.map((n) => api('PUT', '/auth/password', { password: CLAVE, new_password: n }, token)));
  assert.equal(r.filter((x) => x.status === 200).length, 1);
  assert.equal((await entra('fran@x.es', nuevas[r.findIndex((x) => x.status === 200)])).status, 200);
});

test('cerrar las demás sesiones conserva la actual con un token nuevo', async () => {
  const { token } = await alta('gema');
  const otra = (await entra('gema@x.es', CLAVE)).data.token;
  const nuevo = (await api('POST', '/auth/sessions/close', null, token)).data.token;
  assert.equal((await api('GET', '/auth/me', null, nuevo)).status, 200);
  assert.equal((await api('GET', '/auth/me', null, token)).status, 401);
  assert.equal((await api('GET', '/auth/me', null, otra)).status, 401);
  assert.equal((await entra('gema@x.es', CLAVE)).status, 200);
});

test('un token anterior a las versiones vale hasta que se cierran las sesiones', async () => {
  const { user } = await alta('hugo');
  const antiguo = jwt.sign({ userId: user.id, username: 'hugo' }, 'test', { expiresIn: '7d' });
  assert.equal((await api('GET', '/auth/me', null, antiguo)).status, 200);
  assert.equal((await api('POST', '/auth/sessions/close', null, antiguo)).status, 200);
  assert.equal((await api('GET', '/auth/me', null, antiguo)).status, 401);
});

test('vaciar el historial conserva los coches y no toca a nadie más', async () => {
  const [a, b] = [await conDatos('iris'), await conDatos('juan')];
  assert.equal((await api('DELETE', '/refuels', { password: 'mala' }, a.token)).status, 403);
  assert.equal((await api('GET', '/refuels', null, a.token)).total, 1);
  assert.equal((await api('DELETE', '/refuels', { password: CLAVE }, a.token)).status, 204);
  assert.equal((await api('GET', '/refuels', null, a.token)).total, 0);
  assert.equal((await api('GET', '/cars', null, a.token)).total, 1);
  assert.equal((await api('GET', '/refuels', null, b.token)).total, 1);
});

test('borrar la cuenta se lleva sus datos y deja el token inservible', async () => {
  const [a, b] = [await conDatos('kike'), await conDatos('lola')];
  assert.equal((await api('DELETE', '/auth/me', { password: 'mala' }, a.token)).status, 403);
  assert.equal((await api('DELETE', '/auth/me', null, a.token)).status, 400);
  assert.equal((await api('DELETE', '/auth/me', { password: CLAVE }, a.token)).status, 204);
  for (const ruta of ['/auth/me', '/cars', '/refuels']) assert.equal((await api('GET', ruta, null, a.token)).status, 401);
  assert.equal((await entra('kike@x.es', CLAVE)).status, 401);
  assert.equal((await db.query('SELECT 1 FROM cars WHERE id = $1', [a.coche.id])).rows.length, 0);
  assert.equal((await api('GET', '/refuels', null, b.token)).total, 1);
  assert.equal((await alta('kike')).user.username, 'kike'); // nombre y email quedan libres
});

test('solo su dueño edita un coche', async () => {
  const [a, b] = [await conDatos('mar'), await conDatos('nil')];
  const nuevo = { brand: 'Kia', model: 'Ceed', year: 2021 };
  assert.equal((await api('PUT', `/cars/${a.coche.id}`, nuevo, b.token)).status, 404);
  assert.equal((await api('PUT', `/cars/${a.coche.id}`, { ...nuevo, year: 1 }, a.token)).status, 400);
  assert.equal((await api('PUT', '/cars/abc', nuevo, a.token)).status, 400);
  const r = (await api('PUT', `/cars/${a.coche.id}`, nuevo, a.token)).data;
  assert.deepEqual([r.id, r.brand, r.model, r.year], [a.coche.id, 'Kia', 'Ceed', 2021]);
  assert.equal((await api('GET', '/refuels', null, a.token)).data[0].car_id, a.coche.id);
});

test('probar contraseñas se frena por usuario, sin sumar formularios mal rellenados', async () => {
  const [a, b] = [(await alta('olga')).token, (await alta('pau')).token];
  for (let i = 0; i < 12; i++) assert.equal((await api('PUT', '/auth/email', { email: 'x', password: 'mala' }, a)).status, 400);
  // Repartidas entre rutas: el límite es común.
  for (let i = 0; i < 10; i++) {
    assert.equal((await api('DELETE', i % 2 ? '/refuels' : '/auth/me', { password: 'mala' }, a)).status, 403);
  }
  assert.equal((await api('PUT', '/auth/password', { password: CLAVE, new_password: 'otra-larga-1' }, a)).status, 429);
  assert.equal((await api('GET', '/auth/me', null, a)).status, 200);
  assert.equal((await api('DELETE', '/refuels', { password: CLAVE }, b)).status, 204);
});

test('sin sesión no se toca nada', async () => {
  for (const [m, r] of [['PUT', '/auth/email'], ['PUT', '/auth/password'], ['DELETE', '/auth/me'], ['DELETE', '/refuels'], ['POST', '/auth/sessions/close'], ['PUT', '/cars/1']]) {
    assert.equal((await api(m, r, { password: CLAVE })).status, 401, `${m} ${r}`);
  }
});
