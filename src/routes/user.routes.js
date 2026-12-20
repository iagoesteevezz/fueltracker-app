const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/user.controller');
const v = require('../middlewares/validate');
const { autenticar } = require('../middlewares/auth.middleware');
const { asyncHandler } = require('../lib/http');

const router = Router();

// Solo cuentan los intentos fallidos: frena a quien prueba contraseñas, no a quien entra bien.
const comun = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Demasiados intentos. Espera unos minutos y vuelve a probar' },
};
const limite = rateLimit({ ...comun, windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });
// Aquí cuentan todas: evita que una sola IP cree cuentas en masa.
const limiteAltas = rateLimit({ ...comun, windowMs: 60 * 60 * 1000, limit: 30 });

router.post('/register', limiteAltas, v.validarRegistro, asyncHandler(c.registrar));
router.post('/login', limite, v.validarLogin, asyncHandler(c.login));
router.get('/me', autenticar, asyncHandler(c.obtenerPerfil));
router.patch('/me', autenticar, v.validarPerfil, asyncHandler(c.actualizarPerfil));

module.exports = router;
