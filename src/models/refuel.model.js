const { query } = require('../db/connection');

// La fecha sale como texto YYYY-MM-DD: si saliera como Date, la zona horaria
// la movería un día. Los NUMERIC salen como número, no como cadena.
const COLUMNAS = `id, car_id, to_char(refuel_date, 'YYYY-MM-DD') AS refuel_date,
  km_since_last::float8 AS km_since_last, liters_filled::float8 AS liters_filled,
  price_per_liter::float8 AS price_per_liter, avg_consumption::float8 AS avg_consumption,
  notes, created_at`;

// Litros a los 100 km.
const calcularConsumo = (litros, km) => Number(((litros / km) * 100).toFixed(2));

const valores = (d) => [
  d.refuel_date, d.km_since_last, d.liters_filled, d.price_per_liter,
  calcularConsumo(d.liters_filled, d.km_since_last), d.notes, d.car_id,
];

const crear = async (datos, userId) =>
  (await query(
    `INSERT INTO refuels
       (refuel_date, km_since_last, liters_filled, price_per_liter, avg_consumption, notes, car_id, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLUMNAS}`,
    [...valores(datos), userId],
  )).rows[0];

const obtenerTodos = async (userId) =>
  (await query(
    `SELECT ${COLUMNAS} FROM refuels WHERE user_id = $1 ORDER BY refuels.refuel_date DESC, created_at DESC`,
    [userId],
  )).rows;

const actualizar = async (id, datos, userId) =>
  (await query(
    `UPDATE refuels SET refuel_date = $1, km_since_last = $2, liters_filled = $3, price_per_liter = $4,
       avg_consumption = $5, notes = $6, car_id = $7
     WHERE id = $8 AND user_id = $9 RETURNING ${COLUMNAS}`,
    [...valores(datos), id, userId],
  )).rows[0] || null;

const eliminar = async (id, userId) =>
  (await query('DELETE FROM refuels WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId])).rows.length > 0;

const eliminarTodos = (userId) => query('DELETE FROM refuels WHERE user_id = $1', [userId]);

module.exports = { crear, obtenerTodos, actualizar, eliminar, eliminarTodos, calcularConsumo };
