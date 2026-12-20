const { Router } = require('express');
const c = require('../controllers/car.controller');
const { validarCoche } = require('../middlewares/validate');
const { autenticar } = require('../middlewares/auth.middleware');
const { asyncHandler } = require('../lib/http');

const router = Router();
router.use(autenticar);
router.get('/', asyncHandler(c.obtenerCoches));
router.post('/', validarCoche, asyncHandler(c.crearCoche));
router.put('/:id', validarCoche, asyncHandler(c.actualizarCoche));
router.delete('/:id', asyncHandler(c.eliminarCoche));

module.exports = router;
