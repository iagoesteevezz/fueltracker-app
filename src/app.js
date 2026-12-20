const path = require('path');
const express = require('express');
const cors = require('cors');
const { corsOrigins, trustProxy } = require('./config');
const { tr, idioma } = require('./lib/http');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', trustProxy);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});
if (corsOrigins.length) app.use(cors({ origin: corsOrigins }));
app.use(express.json({ limit: '50kb' }));

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
app.use('/api/v1/auth', require('./routes/user.routes'));
app.use('/api/v1/cars', require('./routes/car.routes'));
app.use('/api/v1/refuels', require('./routes/refuel.routes'));
app.use('/api/v1/stations', require('./routes/station.routes'));

// La web compilada (npm run build) se sirve desde el mismo servidor.
// Los archivos de /assets llevan hash en el nombre: pueden cachearse para siempre.
const DIST = path.join(__dirname, '..', 'fueltracker-frontend', 'dist');
app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y' }));
app.use(express.static(DIST, {
  maxAge: '1h',
  setHeaders: (res, archivo) => { if (archivo.endsWith('.html')) res.set('Cache-Control', 'no-cache'); },
}));

app.use((req, res) => {
  const message = tr('Route not found', 'Ruta no encontrada')[idioma(req)];
  res.status(404).json({ success: false, message: `${message}: ${req.method} ${req.path}` });
});

// Manejador global. Los 4 argumentos son obligatorios para que Express lo reconozca.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status === 500) console.error(`[${req.method} ${req.path}]`, err);
  let texto = err.texto || tr(err.message, err.message);
  if (status === 500) texto = tr('Something went wrong on the server. Try again', 'Algo ha fallado en el servidor. Prueba de nuevo');
  else if (err.type === 'entity.parse.failed') texto = tr('The request body is not valid JSON', 'El cuerpo de la petición no es JSON válido');
  const lengua = idioma(req);
  return res.status(status).json({ success: false, message: texto[lengua], errors: err.errors?.map((e) => e[lengua]) });
});

module.exports = app;
