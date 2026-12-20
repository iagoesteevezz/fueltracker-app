const { Router } = require('express');
const c = require('../controllers/refuel.controller');
const { validarRepostaje, validarContrasena } = require('../middlewares/validate');
const { limiteContrasena } = require('../middlewares/limits');
const { autenticar } = require('../middlewares/auth.middleware');
const { asyncHandler } = require('../lib/http');

const router = Router();
router.use(autenticar);
router.get('/', asyncHandler(c.obtenerRepostajes));
router.post('/', validarRepostaje, asyncHandler(c.crearRepostaje));
router.put('/:id', validarRepostaje, asyncHandler(c.actualizarRepostaje));
router.delete('/', limiteContrasena, validarContrasena, asyncHandler(c.vaciarHistorial));
router.delete('/:id', asyncHandler(c.eliminarRepostaje));

module.exports = router;
