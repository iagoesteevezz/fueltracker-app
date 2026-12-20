// Validación de entrada. Cada función deja en req.datos solo campos limpios y
// con su tipo correcto; los controladores nunca leen req.body directamente.
const { HttpError, tr } = require('../lib/http');

const validar = (leer) => (req, res, next) => {
  const errors = [];
  const cuerpo = req.body && typeof req.body === 'object' ? req.body : {};
  req.datos = leer(cuerpo, errors);
  next(errors.length ? new HttpError(400, tr(errors.map((e) => e.en).join('. '), errors.map((e) => e.es).join('. ')), errors) : undefined);
};

const vacio = (v) => v === undefined || v === null || v === '';

const texto = (v, nombre, { min = 1, max }, errors) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) {
    errors.push(min > 1
      ? tr(`${nombre.en} must be at least ${min} characters`, `${nombre.es} debe tener al menos ${min} caracteres`)
      : tr(`${nombre.en} is missing`, `Falta ${nombre.es.toLowerCase()}`));
  } else if (s.length > max) errors.push(tr(`${nombre.en} cannot be longer than ${max} characters`, `${nombre.es} no puede superar ${max} caracteres`));
  return s;
};

// min es lo más pequeño que cabe en la columna: algo menor se guardaría como 0.
const numero = (v, nombre, min, max, errors) => {
  const n = vacio(v) ? NaN : Number(v);
  if (!Number.isFinite(n)) errors.push(tr(`Enter ${nombre.en}`, `Faltan ${nombre.es}`));
  else if (n <= 0) errors.push(tr(`Check ${nombre.en}: it has to be more than 0`, `Revisa ${nombre.es}: el valor tiene que ser mayor que 0`));
  else if (n < min) errors.push(tr(`Check ${nombre.en}: the minimum is ${min}`, `Revisa ${nombre.es}: el mínimo es ${String(min).replace('.', ',')}`));
  else if (n > max) errors.push(tr(`Check ${nombre.en}: the maximum is ${max}`, `Revisa ${nombre.es}: el máximo es ${max}`));
  return n;
};

const fecha = (v, errors) => {
  if (vacio(v)) return new Date().toISOString().slice(0, 10);
  const s = String(v);
  const d = new Date(`${s}T00:00:00Z`);
  // La comparación descarta fechas imposibles como 2026-02-31.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    errors.push(tr('The date is not valid', 'La fecha no es válida'));
  } else if (d.getUTCFullYear() < 1900) {
    errors.push(tr('The date is too old', 'La fecha es demasiado antigua'));
  } else if (d.getTime() > Date.now() + 24 * 3600 * 1000) {
    errors.push(tr('The date cannot be in the future', 'La fecha no puede ser futura'));
  }
  return s;
};

const validarRepostaje = validar((b, errors) => {
  const datos = {
    refuel_date: fecha(b.refuel_date, errors),
    km_since_last: numero(b.km_since_last, tr('the kilometres', 'los kilómetros'), 0.01, 99999, errors),
    liters_filled: numero(b.liters_filled, tr('the litres', 'los litros'), 0.001, 999, errors),
    price_per_liter: vacio(b.price_per_liter) ? null : numero(b.price_per_liter, tr('the price per litre', 'los euros por litro'), 0.001, 99, errors),
    notes: vacio(b.notes) ? null : texto(b.notes, tr('The note', 'La nota'), { max: 200 }, errors),
    car_id: null,
  };
  if (!vacio(b.car_id)) {
    datos.car_id = Number(b.car_id);
    if (!Number.isInteger(datos.car_id) || datos.car_id <= 0) errors.push(tr('The car is not valid', 'El coche no es válido'));
  }
  if (!errors.length && (datos.liters_filled / datos.km_since_last) * 100 > 999) {
    errors.push(tr('That consumption is not possible: check the kilometres and litres', 'Ese consumo no es posible: revisa los kilómetros y los litros'));
  }
  return datos;
});

const validarCoche = validar((b, errors) => {
  const brand = texto(b.brand, tr('The make', 'La marca'), { max: 80 }, errors);
  const model = texto(b.model, tr('The model', 'El modelo'), { max: 80 }, errors);
  const year = Number(b.year);
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1) errors.push(tr('The year is not valid', 'El año no es válido'));
  return { brand, model, year };
});

const nombreUsuario = (b, errors) => texto(b.username, tr('The name', 'El nombre'), { min: 2, max: 50 }, errors);

const emailNuevo = (b, errors) => {
  const email = texto(b.email, tr('The email', 'El email'), { max: 100 }, errors).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push(tr('The email is not valid', 'El email no es válido'));
  return email;
};

const contrasenaNueva = (v, nombre, errors) => {
  const s = typeof v === 'string' ? v : '';
  if (s.length < 8) errors.push(tr(`${nombre.en} must be at least 8 characters`, `${nombre.es} debe tener al menos 8 caracteres`));
  // bcrypt ignora todo lo que pase de 72 bytes.
  else if (Buffer.byteLength(s) > 72) errors.push(tr(`${nombre.en} is too long`, `${nombre.es} es demasiado larga`));
  return s;
};

const contrasenaActual = (b, errors) => {
  const s = typeof b.password === 'string' ? b.password : '';
  if (!s) errors.push(tr('Enter your current password', 'Escribe tu contraseña actual'));
  return s;
};

const validarRegistro = validar((b, errors) => ({
  username: nombreUsuario(b, errors),
  email: emailNuevo(b, errors),
  password: contrasenaNueva(b.password, tr('The password', 'La contraseña'), errors),
}));

const validarLogin = validar((b, errors) => {
  const email = typeof b.email === 'string' ? b.email.trim() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (!email || !password) errors.push(tr('Enter your email and password', 'Escribe tu email y tu contraseña'));
  return { email, password };
});

// null o vacío quita el presupuesto.
const presupuesto = (v, errors) => {
  if (vacio(v)) return null;
  const n = typeof v === 'boolean' ? NaN : Number(v);
  if (!Number.isFinite(n)) errors.push(tr('The budget is not valid', 'El presupuesto no es válido'));
  else if (n < 0.01) errors.push(tr('The budget has to be more than 0', 'El presupuesto tiene que ser mayor que 0'));
  else if (n > 99999) errors.push(tr('The budget cannot be more than €99999', 'El presupuesto no puede superar 99999 €'));
  return n;
};

// Solo lleva los campos que se quieren cambiar.
const validarPerfil = validar((b, errors) => {
  const datos = {};
  if (b.username !== undefined) datos.username = nombreUsuario(b, errors);
  if (b.monthly_budget !== undefined) datos.monthly_budget = presupuesto(b.monthly_budget, errors);
  if (!Object.keys(datos).length) errors.push(tr('There is nothing to change', 'No hay nada que cambiar'));
  return datos;
});

const validarContrasena = validar((b, errors) => ({ password: contrasenaActual(b, errors) }));

const validarEmail = validar((b, errors) => ({ email: emailNuevo(b, errors), password: contrasenaActual(b, errors) }));

const validarCambioContrasena = validar((b, errors) => {
  const password = contrasenaActual(b, errors);
  const nueva = contrasenaNueva(b.new_password, tr('The new password', 'La contraseña nueva'), errors);
  if (!errors.length && nueva === password) errors.push(tr('The new password must be different from the current one', 'La contraseña nueva tiene que ser distinta de la actual'));
  return { password, new_password: nueva };
});

module.exports = {
  validarRepostaje, validarCoche, validarRegistro, validarLogin, validarPerfil, validarContrasena, validarEmail, validarCambioContrasena,
};
