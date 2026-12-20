const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { ipHeader } = require('../config');

const comun = {
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator((ipHeader && req.get(ipHeader)) || req.ip),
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

module.exports = { limiteLogin, limiteAltas, limiteContrasena };
