// Ejecuta las migraciones pendientes en orden y recuerda las ya aplicadas.
const fs = require('fs');
const path = require('path');
const db = require('./connection');

const DIR = path.join(__dirname, 'migrations');

const migrar = async (log = console.log) => {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const { rows } = await db.query('SELECT name FROM schema_migrations');
  const hechas = new Set(rows.map((r) => r.name));
  for (const nombre of fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
    if (hechas.has(nombre)) continue;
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

module.exports = { migrar };

if (require.main === module) {
  migrar()
    .then(() => console.log('Base de datos al día'))
    .catch((e) => { console.error('Error en la migración:', e.message); process.exitCode = 1; })
    .finally(() => db.close());
}
