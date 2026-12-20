const bcrypt = require('bcrypt');
const { HttpError, tr } = require('../lib/http');
const userModel = require('../models/user.model');

// 403 y no 401: la sesión sigue siendo válida, y con un 401 la web la cerraría.
const contrasenaIncorrecta = () => new HttpError(403, tr('The current password is wrong', 'La contraseña actual no es correcta'));

// Devuelve el hash comprobado, para que quien escriba después se asegure de que sigue siendo el mismo.
const exigirContrasena = async (userId, password) => {
  const hash = await userModel.obtenerHash(userId);
  if (!hash || !(await bcrypt.compare(password, hash))) throw contrasenaIncorrecta();
  return hash;
};

module.exports = { exigirContrasena, contrasenaIncorrecta };
