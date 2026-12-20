// Configuración central. Si falta algo imprescindible, la app no arranca:
// mejor un error claro al inicio que un fallo raro (o inseguro) más tarde.
require('dotenv').config({ quiet: true });

const exigir = (nombre) => {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}. Copia .env.example a .env y rellénala.`);
  return valor;
};

module.exports = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: exigir('DATABASE_URL'),
  jwtSecret: exigir('JWT_SECRET'),
  // Cuántos proxies hay delante (Render, Railway, Nginx: 1). Sin esto, todos compartirían IP.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // Cabecera en la que el proxy escribe la IP real. Ponla solo si el proxy la sobrescribe siempre (Render: cf-connecting-ip).
  ipHeader: process.env.CLIENT_IP_HEADER || '',
  // Solo hace falta si sirves el frontend desde otro dominio.
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean),
};
