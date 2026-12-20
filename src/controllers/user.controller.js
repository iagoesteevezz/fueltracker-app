const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError } = require('../lib/http');
const userModel = require('../models/user.model');

// Se compara aunque el email no exista, para que el tiempo de respuesta no revele qué cuentas hay.
const HASH_FALSO = bcrypt.hashSync('cuenta-inexistente', 10);

const responderSesion = (res, status, { id, username, email }) => {
  const token = jwt.sign({ userId: id, username }, jwtSecret, { expiresIn: '7d' });
  res.status(status).json({ success: true, data: { token, user: { id, username, email } } });
};

const traducirDuplicado = (error) => {
  if (error.code !== '23505') return error;
  const esEmail = `${error.constraint} ${error.detail}`.includes('email');
  return new HttpError(409, esEmail ? 'Ya hay una cuenta con ese email' : 'Ese nombre ya está cogido. Prueba con otro');
};

const registrar = async (req, res) => {
  if (await userModel.obtenerPorEmail(req.datos.email)) throw new HttpError(409, 'Ya hay una cuenta con ese email');
  const usuario = await userModel.crear(req.datos).catch((e) => { throw traducirDuplicado(e); });
  responderSesion(res, 201, usuario);
};

const login = async (req, res) => {
  const usuario = await userModel.obtenerPorEmail(req.datos.email);
  const correcta = await bcrypt.compare(req.datos.password, usuario?.password_hash ?? HASH_FALSO);
  if (!usuario || !correcta) throw new HttpError(401, 'Email o contraseña incorrectos');
  responderSesion(res, 200, usuario);
};

const obtenerPerfil = async (req, res) => {
  const user = await userModel.obtenerPorId(req.user.userId);
  if (!user) throw new HttpError(401, 'Esta cuenta ya no existe');
  res.json({ success: true, data: { user } });
};

const actualizarPerfil = async (req, res) => {
  const user = await userModel.actualizarNombre(req.user.userId, req.datos.username)
    .catch((e) => { throw traducirDuplicado(e); });
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  res.json({ success: true, data: { user } });
};

module.exports = { registrar, login, obtenerPerfil, actualizarPerfil };
