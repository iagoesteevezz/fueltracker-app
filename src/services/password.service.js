const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError } = require('../lib/http');
const userModel = require('../models/user.model');

// 403 y no 401: la sesión sigue siendo válida, y con un 401 la web la cerraría.
const contrasenaIncorrecta = () => new HttpError(403, 'La contraseña actual no es correcta');

// Devuelve el hash comprobado, para que quien escriba después se asegure de que sigue siendo el mismo.
const exigirContrasena = async (userId, password) => {
  const hash = await userModel.obtenerHash(userId);
  if (!hash || !(await bcrypt.compare(password, hash))) throw contrasenaIncorrecta();
  return hash;
};

// La firma depende de la contraseña y el email de ese momento: en cuanto cambia uno, el
// enlace deja de valer. Así es de un solo uso sin guardar nada en la base.
const claveDeRecuperacion = ({ password_hash: hash, email }) =>
  crypto.createHmac('sha256', jwtSecret).update(`recuperar\n${hash}\n${email}`).digest('hex');

const crearRecuperacion = (usuario) => jwt.sign({ userId: usuario.id }, claveDeRecuperacion(usuario), { expiresIn: '30m' });

// Devuelve el usuario al que pertenece el enlace.
const leerRecuperacion = async (token) => {
  const userId = jwt.decode(token)?.userId;
  const usuario = Number.isInteger(userId) && userId > 0 && userId <= 2147483647 ? await userModel.obtenerConHash(userId) : null;
  try {
    jwt.verify(token, claveDeRecuperacion(usuario), { algorithms: ['HS256'] });
    return usuario;
  } catch {
    throw enlaceCaducado();
  }
};

const enlaceCaducado = () => new HttpError(400, 'Este enlace ya no sirve. Pide otro');

module.exports = { exigirContrasena, contrasenaIncorrecta, crearRecuperacion, leerRecuperacion, enlaceCaducado };
