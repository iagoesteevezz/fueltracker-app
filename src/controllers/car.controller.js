const { HttpError, leerId, tr } = require('../lib/http');
const carModel = require('../models/car.model');

const crearCoche = async (req, res) => {
  res.status(201).json({ success: true, data: await carModel.crear(req.user.userId, req.datos) });
};

const obtenerCoches = async (req, res) => {
  const data = await carModel.obtenerPorUsuario(req.user.userId);
  res.json({ success: true, total: data.length, data });
};

const actualizarCoche = async (req, res) => {
  const data = await carModel.actualizar(leerId(req.params.id), req.user.userId, req.datos);
  if (!data) throw new HttpError(404, tr('Car not found', 'Coche no encontrado'));
  res.json({ success: true, data });
};

const eliminarCoche = async (req, res) => {
  const eliminado = await carModel.eliminar(leerId(req.params.id), req.user.userId);
  if (!eliminado) throw new HttpError(404, tr('Car not found', 'Coche no encontrado'));
  res.status(204).end();
};

module.exports = { crearCoche, obtenerCoches, actualizarCoche, eliminarCoche };
