const { HttpError, tr } = require('../lib/http');
const servicio = require('../services/stations.service');

const buscarGasolineras = async (req, res) => {
  const { lat, lon, radius, province } = req.query;
  let resultado;
  if (province !== undefined) {
    if (!/^\d{2}$/.test(String(province))) throw new HttpError(400, tr('Invalid province', 'Provincia inválida'));
    resultado = await servicio.buscarProvincia(province);
  } else {
    const [la, lo, ra] = [lat, lon, radius ?? 15].map((v) => (v === '' || v === undefined ? NaN : Number(v)));
    if (!(Math.abs(la) <= 90 && Math.abs(lo) <= 180)) throw new HttpError(400, tr('Invalid location', 'Ubicación inválida'));
    if (!(ra > 0 && ra <= 100)) throw new HttpError(400, tr('The radius must be between 1 and 100 km', 'El radio debe estar entre 1 y 100 km'));
    resultado = await servicio.buscarCerca(la, lo, ra);
  }
  const { fecha, data } = resultado;
  res.json({ success: true, total: data.length, updatedAt: fecha, data });
};

module.exports = { buscarGasolineras };
