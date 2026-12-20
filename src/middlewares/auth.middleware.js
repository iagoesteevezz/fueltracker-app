const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError } = require('../lib/http');

const autenticar = (req, res, next) => {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return next(new HttpError(401, 'Inicia sesión para continuar'));
  try {
    req.user = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return next(new HttpError(401, 'Tu sesión ha caducado. Inicia sesión de nuevo'));
  }
  return next();
};

module.exports = { autenticar };
