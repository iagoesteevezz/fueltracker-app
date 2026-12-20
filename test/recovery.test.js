process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = 'test';
process.env.APP_URL = 'https://mi-web.es/';
process.env.SMTP_USER = '';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/db/connection');
const correo = require('../src/services/mail.service');
const { migrar } = require('../src/db/migrate');

let servidor; let base; let buzon = [];
correo.enviar = async (m) => { buzon.push(m); };
const api = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(base + ruta, {
    method: metodo, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: cuerpo && JSON.stringify(cuerpo),
  });
  const t = await r.text();
  return { status: r.status, ...(t ? JSON.parse(t) : {}) };
};
const alta = async (n) => (await api('POST', '/auth/register', { username: n, email: `${n}@x.es`, password: 'secreta123' })).data;
const pide = async (email) => {
  buzon = [];
  const r = await api('POST', '/auth/forgot', { email });
  for (let i = 0; i < 50 && !buzon.length; i++) await new Promise((ok) => setTimeout(ok, 5));
  return { ...r, token: buzon[0]?.text.match(/token=(\S+)/)[1] };
};
const cambia = (token, new_password = 'otra-clave-1') => api('POST', '/auth/reset', { token, new_password });

before(async () => { await migrar(() => {}); servidor = app.listen(0); base = `http://localhost:${servidor.address().port}/api/v1`; });
after(async () => { servidor.close(); servidor.closeAllConnections(); await db.close(); });

test('el enlace cambia la contraseña una sola vez y cierra las sesiones', async () => {
  const { token: sesion } = await alta('ana');
  const r = await pide('ANA@x.es');
  assert.equal(r.status, 200);
  assert.equal(buzon[0].to, 'ana@x.es');
  assert.match(buzon[0].text, /https:\/\/mi-web\.es\/#\/restablecer\?token=/);
  assert.equal((await cambia(r.token, 'corta')).status, 400);
  const hecho = await cambia(r.token);
  assert.equal(hecho.status, 200);
  assert.equal((await api('GET', '/auth/me', null, hecho.data.token)).status, 200);
  assert.equal((await api('GET', '/auth/me', null, sesion)).status, 401);
  assert.equal((await api('POST', '/auth/login', { email: 'ana@x.es', password: 'otra-clave-1' })).status, 200);
  assert.equal((await api('POST', '/auth/login', { email: 'ana@x.es', password: 'secreta123' })).status, 401);
  assert.equal((await cambia(r.token, 'tercera-clave')).status, 400);
});

test('no revela si el email tiene cuenta', async () => {
  await alta('luis');
  const [si, no] = [await pide('luis@x.es'), await pide('nadie@x.es')];
  assert.equal(no.status, si.status);
  assert.deepEqual(no.data, si.data);
  assert.equal(no.token, undefined);
});

test('cada token sirve solo para lo suyo', async () => {
  const { token: sesion, user } = await alta('eva');
  const { token } = await pide('eva@x.es');
  assert.equal((await api('GET', '/auth/me', null, token)).status, 401);
  assert.equal((await cambia(sesion)).status, 400);
  assert.equal((await cambia(jwt.sign({ userId: user.id }, 'test'))).status, 400);
  for (const mal of ['', 'x', 'a.b.c', null, 7, jwt.sign({ userId: 'x' }, 'test'), jwt.sign({ userId: 999999 }, 'test')]) {
    assert.equal((await cambia(mal)).status, 400, String(mal));
  }
  assert.equal((await cambia(token)).status, 200);
});

test('cambiar el email o la contraseña anula el enlace, y dos a la vez solo valen una', async () => {
  const { token: sesion } = await alta('mar');
  const viejo = (await pide('mar@x.es')).token;
  assert.equal((await api('PUT', '/auth/email', { email: 'mar2@x.es', password: 'secreta123' }, sesion)).status, 200);
  assert.equal((await cambia(viejo)).status, 400);
  const { token } = await pide('mar2@x.es');
  const estados = (await Promise.all([cambia(token, 'primera-clave'), cambia(token, 'segunda-clave')])).map((r) => r.status);
  assert.deepEqual(estados.sort(), [200, 400]);
});

test('limita los correos a una misma dirección', async () => {
  await alta('pau');
  for (let i = 0; i < 3; i++) assert.equal((await pide('pau@x.es')).status, 200);
  assert.equal((await pide('PAU@x.es')).status, 429);
});
