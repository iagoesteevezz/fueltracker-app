process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = 'test';
process.env.CLIENT_IP_HEADER = 'cf-connecting-ip';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../src/db/connection');
const { migrar } = require('../src/db/migrate');

let servidor;
before(async () => { await migrar(() => {}); servidor = app.listen(0); });
after(async () => { servidor.close(); servidor.closeAllConnections(); await db.close(); });

test('detrás del proxy, cada IP real tiene su propio límite', async () => {
  const quedan = async (ip) => {
    const r = await fetch(`http://localhost:${servidor.address().port}/api/v1/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': ip }, body: '{"email":"no@x.es","password":"incorrecta"}',
    });
    return Number(r.headers.get('ratelimit-remaining'));
  };
  assert.equal(await quedan('203.0.113.1'), 19);
  assert.equal(await quedan('203.0.113.1'), 18);
  assert.equal(await quedan('203.0.113.2'), 19);
});
