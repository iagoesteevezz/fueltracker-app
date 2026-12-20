// Acceso a la base de datos.
//   postgres://...    → PostgreSQL / Supabase
//   pglite://carpeta  → PostgreSQL embebido en esa carpeta (desarrollo sin servidor)
//   pglite://memory   → PostgreSQL embebido en memoria (tests)
const { databaseUrl } = require('../config');

const crearPglite = () => {
  const { PGlite } = require('@electric-sql/pglite');
  const ruta = databaseUrl.slice('pglite://'.length);
  const db = ruta === 'memory' ? new PGlite() : new PGlite(ruta);
  return {
    query: (text, params) => db.query(text, params),
    exec: (sql) => db.exec(sql),
    close: () => db.close(),
  };
};

const crearPostgres = () => {
  const { Pool } = require('pg');
  const url = new URL(databaseUrl);
  const esLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  // El cifrado lo decidimos aquí, no en la URL. Supabase usa su propia CA:
  // indica su certificado con PGSSLROOTCERT si quieres verificarlo también.
  url.searchParams.delete('sslmode');
  const ca = process.env.PGSSLROOTCERT && require('fs').readFileSync(process.env.PGSSLROOTCERT, 'utf8');
  const pool = new Pool({
    connectionString: url.toString(),
    ssl: esLocal ? false : ca ? { ca } : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  // Una conexión inactiva que se cae no debe tumbar el servidor: el pool abre otra.
  pool.on('error', (err) => console.error('[pg] Conexión inactiva perdida:', err.message));
  return {
    query: (text, params) => pool.query(text, params),
    exec: (sql) => pool.query(sql),
    close: () => pool.end(),
  };
};

module.exports = databaseUrl.startsWith('pglite://') ? crearPglite() : crearPostgres();
