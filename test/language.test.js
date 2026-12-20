process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = 'test';

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../src/db/connection');

const servidor = app.listen(0);
after(async () => { servidor.close(); servidor.closeAllConnections(); await db.close(); });

const pide = async (idioma, ruta, cuerpo) => (await fetch(`http://localhost:${servidor.address().port}/api/v1${ruta}`, {
  method: cuerpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'Accept-Language': idioma }, body: cuerpo && JSON.stringify(cuerpo),
})).json();

test('los errores salen en el idioma pedido, y en inglés si no es ninguno de los dos', async () => {
  for (const [idioma, texto] of [['en', 'Log in to continue'], ['es', 'Inicia sesión para continuar'], ['fr', 'Log in to continue']]) {
    assert.equal((await pide(idioma, '/auth/me')).message, texto);
  }
  const registro = { username: 'Ana', email: 'mal', password: 'corta' };
  const es = await pide('es', '/auth/register', registro);
  assert.deepEqual(es.errors, ['El email no es válido', 'La contraseña debe tener al menos 8 caracteres']);
  assert.equal(es.message, es.errors.join('. '));
  assert.equal((await pide('en', '/auth/register', registro)).message, 'The email is not valid. The password must be at least 8 characters');
  assert.match((await pide('en', '/nada')).message, /^Route not found/);
});
