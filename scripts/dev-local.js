// Arranca la API con una base de datos embebida en .data/ (sin Supabase ni Postgres).
process.env.DATABASE_URL = 'pglite://.data';
process.env.JWT_SECRET ||= 'solo-para-desarrollo-local';
require('../src/server');
