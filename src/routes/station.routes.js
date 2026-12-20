const { Router } = require('express');
const { buscarGasolineras } = require('../controllers/station.controller');
const { asyncHandler } = require('../lib/http');

const router = Router();
// Pública: son datos abiertos y la portada también los muestra.
router.get('/', asyncHandler(buscarGasolineras));

module.exports = router;
