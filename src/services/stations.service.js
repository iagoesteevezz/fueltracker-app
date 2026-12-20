// Precios oficiales del Ministerio (Geoportal de Hidrocarburos).
// El listado nacional pesa unos 12 MB, así que se descarga aquí, se reduce a lo
// que usa la app y se guarda en memoria. El ministerio lo actualiza cada media hora.
const fs = require('fs/promises');
const path = require('path');
const { HttpError, tr } = require('../lib/http');

const URL_API = process.env.FUEL_API_URL
  || 'https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/';
// La misma lista, cerrada al final de un día: .../EstacionesTerrestresHist/19-12-2026
const URL_HISTORICO = URL_API.replace(/\/?$/, 'Hist/');
const DIA_MS = 24 * 60 * 60 * 1000;
const VIGENCIA_MS = 30 * 60 * 1000;
const REINTENTO_MS = 60 * 1000;
// Última lista buena. El ministerio a ratos responde con error o con la lista vacía.
const COPIA = process.env.STATIONS_CACHE || path.join(__dirname, '..', '..', '.data', 'gasolineras.json');

let cache = null; // { fecha, estaciones, leido }
let enCurso = null;
let ultimoFallo = 0;

const decimal = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const normalizar = (e) => {
  const lat = decimal(e.Latitud);
  const lon = decimal(e['Longitud (WGS84)']);
  // "Tipo Venta" R = restringida a socios o cooperativistas.
  if (lat === null || lon === null || e['Tipo Venta'] === 'R') return null;
  return {
    id: e.IDEESS,
    name: e['Rótulo'] || 'Gasolinera',
    address: e['Dirección'] || '',
    town: e.Municipio || e.Localidad || '',
    province: e.IDProvincia,
    hours: e.Horario || '',
    lat,
    lon,
    gasolina95: decimal(e['Precio Gasolina 95 E5']),
    gasolina98: decimal(e['Precio Gasolina 98 E5']),
    gasoleoA: decimal(e['Precio Gasoleo A']),
  };
};

const descargar = async (url = URL_API) => {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const json = await r.json();
  const estaciones = (json.ListaEESSPrecio || []).map(normalizar).filter(Boolean);
  if (!estaciones.length) throw new Error('listado vacío');
  return { fecha: json.Fecha, estaciones, leido: Date.now() };
};

// A ratos el ministerio da la lista de hoy vacía, pero la de días anteriores sigue ahí.
const descargarAnterior = async () => {
  for (const dias of [1, 2]) {
    const dia = new Date(Date.now() - dias * DIA_MS).toLocaleDateString('es-ES', {
      timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric',
    }).replaceAll('/', '-');
    try {
      // Sin marcarla como recién leída: así se sigue probando con la de hoy.
      return { ...(await descargar(URL_HISTORICO + dia)), leido: 0 };
    } catch (e) {
      console.error(`[gasolineras] ${dia}:`, e.message);
    }
  }
  return null;
};

const leerCopia = () => fs.readFile(COPIA, 'utf8').then(JSON.parse).catch(() => null);

const guardarCopia = async (c) => {
  try {
    await fs.mkdir(path.dirname(COPIA), { recursive: true });
    await fs.writeFile(COPIA, JSON.stringify(c));
  } catch (e) {
    console.error('[gasolineras] No se pudo guardar la copia:', e.message);
  }
};

const cargar = async () => {
  if (cache && Date.now() - cache.leido < VIGENCIA_MS) return cache;
  if (!enCurso && Date.now() - ultimoFallo > REINTENTO_MS) {
    enCurso = descargar()
      .then((c) => { cache = c; return guardarCopia(c); })
      .catch(async (e) => {
        ultimoFallo = Date.now();
        console.error('[gasolineras]', e.message);
        // "fecha" viaja con los datos, así que la web siempre dice de cuándo son.
        if (cache) return;
        const copia = await leerCopia();
        cache = copia && Date.now() - copia.leido < DIA_MS ? copia : await descargarAnterior() ?? copia;
      })
      .finally(() => { enCurso = null; });
  }
  // Con datos antiguos se responde ya y se refresca por detrás.
  if (!cache) await enCurso;
  if (!cache) throw new HttpError(503, tr('The ministry\'s price service is not responding. Try again in a few minutes', 'El servicio de precios del ministerio no responde. Prueba en unos minutos'));
  return cache;
};

const distanciaKm = (lat1, lon1, lat2, lon2) => {
  const rad = (g) => (g * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};

const buscarCerca = async (lat, lon, radio) => {
  const { fecha, estaciones } = await cargar();
  const data = [];
  for (const e of estaciones) {
    const distanceKm = distanciaKm(lat, lon, e.lat, e.lon);
    if (distanceKm <= radio) data.push({ ...e, distanceKm: Number(distanceKm.toFixed(2)) });
  }
  return { fecha, data: data.sort((a, b) => a.distanceKm - b.distanceKm) };
};

const buscarProvincia = async (provincia) => {
  const { fecha, estaciones } = await cargar();
  return { fecha, data: estaciones.filter((e) => e.province === provincia) };
};

/** Para que la primera visita no espere a la descarga. */
const precargar = () => cargar().catch(() => {});

module.exports = { precargar, buscarCerca, buscarProvincia };
