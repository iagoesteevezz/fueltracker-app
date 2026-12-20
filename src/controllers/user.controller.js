const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError } = require('../lib/http');
const userModel = require('../models/user.model');
const correo = require('../services/mail.service');
const {
  exigirContrasena, contrasenaIncorrecta, crearRecuperacion, leerRecuperacion, enlaceCaducado,
} = require('../services/password.service');

// Se compara aunque el email no exista, para que el tiempo de respuesta no revele qué cuentas hay.
const HASH_FALSO = bcrypt.hashSync('cuenta-inexistente', 10);

const EMAIL_REPETIDO = 'Ya hay una cuenta con ese email';

const publico = ({ id, username, email, created_at, password_changed_at, monthly_budget }) =>
  ({ id, username, email, created_at, password_changed_at, monthly_budget });

const firmar = ({ id, token_version: version }) => jwt.sign({ userId: id, version }, jwtSecret, { expiresIn: '7d' });

const responderSesion = (res, status, usuario) =>
  res.status(status).json({ success: true, data: { token: firmar(usuario), user: publico(usuario) } });

const responderUsuario = (res, usuario) => res.json({ success: true, data: { user: publico(usuario) } });

const traducirDuplicado = (error) => {
  if (error.code !== '23505') throw error;
  const esEmail = `${error.constraint} ${error.detail}`.includes('email');
  throw new HttpError(409, esEmail ? EMAIL_REPETIDO : 'Ese nombre ya está cogido. Prueba con otro');
};

const registrar = async (req, res) => {
  if (await userModel.obtenerPorEmail(req.datos.email)) throw new HttpError(409, EMAIL_REPETIDO);
  responderSesion(res, 201, await userModel.crear(req.datos).catch(traducirDuplicado));
};

const login = async (req, res) => {
  const usuario = await userModel.obtenerPorEmail(req.datos.email);
  const correcta = await bcrypt.compare(req.datos.password, usuario?.password_hash ?? HASH_FALSO);
  if (!usuario || !correcta) throw new HttpError(401, 'Email o contraseña incorrectos');
  responderSesion(res, 200, usuario);
};

const mandarRecuperacion = async (email) => {
  const usuario = await userModel.obtenerPorEmail(email);
  if (usuario) await correo.enviarRecuperacion(usuario.email, crearRecuperacion(usuario));
};

// Responde lo mismo y al momento exista o no la cuenta: si no, se podría averiguar quién está registrado.
const pedirRecuperacion = async (req, res) => {
  if (!correo.disponible()) throw new HttpError(503, 'Ahora mismo no se puede recuperar la contraseña. Escríbenos desde Contacto');
  mandarRecuperacion(req.datos.email).catch((e) => console.error('[correo] No se pudo enviar:', e.code || '', e.message));
  res.json({ success: true, data: {} });
};

const restablecerContrasena = async (req, res) => {
  const { id, password_hash: hash } = await leerRecuperacion(req.datos.token);
  const usuario = await userModel.actualizarContrasena(id, hash, req.datos.new_password);
  if (!usuario) throw enlaceCaducado();
  responderSesion(res, 200, usuario);
};

const obtenerPerfil = async (req, res) => {
  const usuario = await userModel.obtenerPorId(req.user.userId);
  if (!usuario) throw new HttpError(401, 'Esta cuenta ya no existe');
  responderUsuario(res, usuario);
};

const actualizarPerfil = async (req, res) => {
  const usuario = await userModel.actualizarPerfil(req.user.userId, req.datos).catch(traducirDuplicado);
  if (!usuario) throw new HttpError(401, 'Esta cuenta ya no existe');
  responderUsuario(res, usuario);
};

const cambiarEmail = async (req, res) => {
  const { userId } = req.user;
  const { email, password } = req.datos;
  const hash = await exigirContrasena(userId, password);
  if (await userModel.emailDeOtro(email, userId)) throw new HttpError(409, EMAIL_REPETIDO);
  const usuario = await userModel.actualizarEmail(userId, hash, email).catch(traducirDuplicado);
  if (!usuario) throw contrasenaIncorrecta();
  responderUsuario(res, usuario);
};

// Cierra las demás sesiones: la de quien la cambia sigue con el token nuevo.
const cambiarContrasena = async (req, res) => {
  const { userId } = req.user;
  const hash = await exigirContrasena(userId, req.datos.password);
  const usuario = await userModel.actualizarContrasena(userId, hash, req.datos.new_password);
  if (!usuario) throw contrasenaIncorrecta();
  responderSesion(res, 200, usuario);
};

const cerrarOtrasSesiones = async (req, res) => {
  const usuario = await userModel.cerrarSesiones(req.user.userId, req.user.version);
  // Otra sesión las cerró en este mismo instante, y esta era una de ellas.
  if (!usuario) throw new HttpError(401, 'Tu sesión ha caducado. Inicia sesión de nuevo');
  res.json({ success: true, data: { token: firmar(usuario) } });
};

const eliminarCuenta = async (req, res) => {
  const { userId } = req.user;
  const hash = await exigirContrasena(userId, req.datos.password);
  if (!(await userModel.eliminar(userId, hash))) throw contrasenaIncorrecta();
  res.status(204).end();
};

module.exports = {
  registrar, login, pedirRecuperacion, restablecerContrasena, obtenerPerfil, actualizarPerfil, cambiarEmail, cambiarContrasena, cerrarOtrasSesiones, eliminarCuenta,
};
