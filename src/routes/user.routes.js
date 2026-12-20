const { Router } = require('express');
const c = require('../controllers/user.controller');
const v = require('../middlewares/validate');
const { autenticar } = require('../middlewares/auth.middleware');
const {
  limiteLogin, limiteAltas, limiteContrasena, limiteOlvido, limiteOlvidoEmail, limiteRestablecer,
} = require('../middlewares/limits');
const { asyncHandler } = require('../lib/http');

const router = Router();

router.post('/register', limiteAltas, v.validarRegistro, asyncHandler(c.registrar));
router.post('/login', limiteLogin, v.validarLogin, asyncHandler(c.login));
router.post('/forgot', limiteOlvido, v.validarOlvido, limiteOlvidoEmail, asyncHandler(c.pedirRecuperacion));
router.post('/reset', limiteRestablecer, v.validarRestablecer, asyncHandler(c.restablecerContrasena));
router.get('/me', autenticar, asyncHandler(c.obtenerPerfil));
router.patch('/me', autenticar, v.validarPerfil, asyncHandler(c.actualizarPerfil));
router.delete('/me', autenticar, limiteContrasena, v.validarContrasena, asyncHandler(c.eliminarCuenta));
router.put('/email', autenticar, limiteContrasena, v.validarEmail, asyncHandler(c.cambiarEmail));
router.put('/password', autenticar, limiteContrasena, v.validarCambioContrasena, asyncHandler(c.cambiarContrasena));
router.post('/sessions/close', autenticar, asyncHandler(c.cerrarOtrasSesiones));

module.exports = router;
