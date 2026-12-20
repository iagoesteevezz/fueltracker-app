const { rateLimit } = require('express-rate-limit');

const comun = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Demasiados intentos. Espera unos minutos y vuelve a probar' },
};

// Solo cuentan los intentos fallidos: frena a quien prueba contraseñas, no a quien entra bien.
const limiteLogin = rateLimit({ ...comun, windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });

// Aquí cuentan todas: evita que una sola IP cree cuentas en masa.
const limiteAltas = rateLimit({ ...comun, windowMs: 60 * 60 * 1000, limit: 30 });

// Con sesión, por usuario y común a todo lo que pide la contraseña. Solo suman las
// contraseñas incorrectas (403), no un formulario mal rellenado. Va después de autenticar.
const limiteContrasena = rateLimit({
  ...comun,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `usuario:${req.user.userId}`,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 403,
});

// Recuperar la contraseña manda correos: se frena por IP y por destinatario.
const limiteOlvido = rateLimit({ ...comun, windowMs: 60 * 60 * 1000, limit: 20 });
const limiteOlvidoEmail = rateLimit({
  ...comun, windowMs: 60 * 60 * 1000, limit: 3, keyGenerator: (req) => `email:${req.datos.email}`,
});
const limiteRestablecer = rateLimit({ ...comun, windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });

module.exports = { limiteLogin, limiteAltas, limiteContrasena, limiteOlvido, limiteOlvidoEmail, limiteRestablecer };
