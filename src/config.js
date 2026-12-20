// Configuración central. Si falta algo imprescindible, la app no arranca:
// mejor un error claro al inicio que un fallo raro (o inseguro) más tarde.
require('dotenv').config({ quiet: true });

const exigir = (nombre) => {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}. Copia .env.example a .env y rellénala.`);
  return valor;
};

const { SMTP_USER: user, SMTP_PASS: pass } = process.env;

module.exports = {
  // Correo para recuperar la contraseña. Google enseña sus claves con espacios, pero no los llevan.
  smtp: user && pass ? {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 465,
    user,
    pass: process.env.SMTP_HOST ? pass : pass.replace(/\s/g, ''),
    from: process.env.MAIL_FROM || user,
  } : null,
  // Dirección pública de la web, para los enlaces de los correos. No se deduce de la petición: se podría falsear.
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  port: Number(process.env.PORT) || 3000,
  databaseUrl: exigir('DATABASE_URL'),
  jwtSecret: exigir('JWT_SECRET'),
  // Cuántos proxies hay delante (Render, Railway, Nginx: 1). Sin esto, todos compartirían IP.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // Solo hace falta si sirves el frontend desde otro dominio.
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean),
};
