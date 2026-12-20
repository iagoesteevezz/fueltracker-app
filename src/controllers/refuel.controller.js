const { HttpError, leerId, tr } = require('../lib/http');
const refuelModel = require('../models/refuel.model');
const carModel = require('../models/car.model');
const { exigirContrasena } = require('../services/password.service');

const comprobarCoche = async (carId, userId) => {
  if (!(await carModel.obtenerPorIdYUsuario(carId, userId))) throw new HttpError(404, tr('That car is not in your garage', 'Ese coche no está en tu garaje'));
};

const crearRepostaje = async (req, res) => {
  const { userId } = req.user;
  if (!req.datos.car_id) throw new HttpError(400, tr('Choose the car you refuelled', 'Elige el coche que has repostado'));
  await comprobarCoche(req.datos.car_id, userId);
  res.status(201).json({ success: true, data: await refuelModel.crear(req.datos, userId) });
};

const obtenerRepostajes = async (req, res) => {
  const data = await refuelModel.obtenerTodos(req.user.userId);
  res.json({ success: true, total: data.length, data });
};

const actualizarRepostaje = async (req, res) => {
  const { userId } = req.user;
  const id = leerId(req.params.id);
  if (req.datos.car_id) await comprobarCoche(req.datos.car_id, userId);
  const data = await refuelModel.actualizar(id, req.datos, userId);
  if (!data) throw new HttpError(404, tr('Refuel not found', 'Repostaje no encontrado'));
  res.json({ success: true, data });
};

const eliminarRepostaje = async (req, res) => {
  const id = leerId(req.params.id);
  if (!(await refuelModel.eliminar(id, req.user.userId))) throw new HttpError(404, tr('Refuel not found', 'Repostaje no encontrado'));
  res.status(204).end();
};

const vaciarHistorial = async (req, res) => {
  await exigirContrasena(req.user.userId, req.datos.password);
  await refuelModel.eliminarTodos(req.user.userId);
  res.status(204).end();
};

module.exports = { crearRepostaje, obtenerRepostajes, actualizarRepostaje, eliminarRepostaje, vaciarHistorial };
