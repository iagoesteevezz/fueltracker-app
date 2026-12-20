const { port, databaseUrl } = require('./config');
const app = require('./app');
const db = require('./db/connection');

const iniciar = async () => {
  try {
    // La base embebida se prepara sola; las remotas, con npm run db:migrate.
    if (databaseUrl.startsWith('pglite://')) await require('./db/migrate').migrar();
    await db.query('SELECT 1');
  } catch (error) {
    console.error('No se pudo conectar a la base de datos:', error.message);
    if (/not found|not available/i.test(error.message)) {
      console.error('Si usas Supabase: comprueba que el proyecto no está en pausa y copia de nuevo la URL desde Connect.');
    }
    console.error('Para trabajar sin ella: npm run dev:local');
    process.exit(1);
  }
  app.listen(port, () => console.log(`API de FuelTracker en http://localhost:${port}`));
};

iniciar();
