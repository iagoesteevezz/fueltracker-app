const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError, asyncHandler } = require('../lib/http');
const userModel = require('../models/user.model');

const CADUCADA = 'Tu sesión ha caducado. Inicia sesión de nuevo';

const autenticar = asyncHandler(async (req, res, next) => {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'Inicia sesión para continuar');
  let datos;
  try {
    datos = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, CADUCADA);
  }
  // Los tokens anteriores a las versiones no la llevan: cuentan como la 0.
  const { userId, version = 0 } = datos;
  const actual = await userModel.obtenerVersion(userId);
  if (actual === null) throw new HttpError(401, 'Esta cuenta ya no existe');
  if (actual !== version) throw new HttpError(401, CADUCADA);
  req.user = { userId, version };
  next();
});

module.exports = { autenticar };
