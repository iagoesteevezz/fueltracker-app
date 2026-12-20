// Error con código HTTP: los controladores lo lanzan y el manejador global responde.
class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Express 4 no captura errores de funciones async; este envoltorio sí.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const leerId = (valor, nombre = 'ID') => {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) throw new HttpError(400, `${nombre} inválido`);
  return id;
};

module.exports = { HttpError, asyncHandler, leerId };
