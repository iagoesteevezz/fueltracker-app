// Ejecuta las migraciones pendientes en orden y recuerda las ya aplicadas.
const fs = require('fs');
const path = require('path');
const db = require('./connection');

const DIR = path.join(__dirname, 'migrations');

const archivos = () => fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

/** Migraciones que faltan por aplicar, sin escribir nada en la base. */
const pendientes = async () => {
  const { rows: [tabla] } = await db.query("SELECT to_regclass('schema_migrations') IS NOT NULL AS existe");
  if (!tabla.existe) return archivos();
  const hechas = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  return archivos().filter((f) => !hechas.has(f));
};

const migrar = async (log = console.log) => {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  for (const nombre of await pendientes()) {
    const sql = fs.readFileSync(path.join(DIR, nombre), 'utf8');
    // Un solo envío = una sola transacción: si algo falla, no queda a medias.
    try {
      await db.exec(`BEGIN;\n${sql}\n;INSERT INTO schema_migrations (name) VALUES ('${nombre}');\nCOMMIT;`);
    } catch (e) {
      await db.exec('ROLLBACK').catch(() => {});
      throw new Error(`${nombre}: ${e.message}`);
    }
    log(`Aplicada ${nombre}`);
  }
};

module.exports = { migrar, pendientes };

if (require.main === module) {
  migrar()
    .then(() => console.log('Base de datos al día'))
    .catch((e) => { console.error('Error en la migración:', e.message); process.exitCode = 1; })
    .finally(() => db.close());
}
