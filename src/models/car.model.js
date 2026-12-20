const { query } = require('../db/connection');

const COLUMNAS = 'id, brand, model, year, created_at';

const crear = async (userId, { brand, model, year }) =>
  (await query(
    `INSERT INTO cars (user_id, brand, model, year) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNAS}`,
    [userId, brand, model, year],
  )).rows[0];

const obtenerPorUsuario = async (userId) =>
  (await query(`SELECT ${COLUMNAS} FROM cars WHERE user_id = $1 ORDER BY created_at DESC, id DESC`, [userId])).rows;

const obtenerPorIdYUsuario = async (id, userId) =>
  (await query(`SELECT ${COLUMNAS} FROM cars WHERE id = $1 AND user_id = $2`, [id, userId])).rows[0] || null;

const actualizar = async (id, userId, { brand, model, year }) =>
  (await query(
    `UPDATE cars SET brand = $1, model = $2, year = $3 WHERE id = $4 AND user_id = $5 RETURNING ${COLUMNAS}`,
    [brand, model, year, id, userId],
  )).rows[0] || null;

const eliminar = async (id, userId) =>
  (await query('DELETE FROM cars WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId])).rows.length > 0;

module.exports = { crear, obtenerPorUsuario, obtenerPorIdYUsuario, actualizar, eliminar };
