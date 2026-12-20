process.env.DATABASE_URL = 'pglite://memory';
process.env.JWT_SECRET = 'test';
process.env.FUEL_API_URL = 'http://ministerio.test/EstacionesTerrestres/';
process.env.STATIONS_CACHE = require('path').join(require('os').tmpdir(), `fueltracker-hist-${process.pid}.json`);

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { buscarProvincia } = require('../src/services/stations.service');

after(() => require('fs').rmSync(process.env.STATIONS_CACHE, { force: true }));

test('si la lista de hoy llega vacía, usa la del día anterior y dice de cuándo es', async (t) => {
  const pedidas = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url) => {
    pedidas.push(url);
    const dia = url.match(/Hist\/(\d\d)-(\d\d)-(\d{4})$/);
    const lista = dia ? [{ IDEESS: '1', IDProvincia: '28', Latitud: '40,4', 'Longitud (WGS84)': '-3,7', 'Precio Gasolina 95 E5': '1,5' }] : [];
    return Response.json({ Fecha: dia ? `${dia[1]}/${dia[2]}/${dia[3]} 0:00:00` : 'hoy', ListaEESSPrecio: lista });
  });
  const r = await buscarProvincia('28');
  assert.equal(r.data.length, 1);
  assert.match(r.fecha, /^\d\d\/\d\d\/\d{4} /);
  assert.equal(pedidas.length, 2);
  await buscarProvincia('28'); // ya en memoria: no insiste hasta pasado un minuto
  assert.equal(pedidas.length, 2);
});
