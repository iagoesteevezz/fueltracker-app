const bcrypt = require('bcrypt');
const { query } = require('../db/connection');

const COLUMNAS = 'id, username, email';

const crear = async ({ username, email, password }) =>
  (await query(
    `INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING ${COLUMNAS}`,
    [username, email, await bcrypt.hash(password, 10)],
  )).rows[0];

// Sin distinguir mayúsculas: hay cuentas antiguas guardadas tal como se escribieron.
const obtenerPorEmail = async (email) =>
  (await query(
    `SELECT ${COLUMNAS}, password_hash FROM users WHERE lower(email) = lower($1) ORDER BY (email = $1) DESC LIMIT 1`,
    [email],
  )).rows[0] || null;

const obtenerPorId = async (id) =>
  (await query(`SELECT ${COLUMNAS} FROM users WHERE id = $1`, [id])).rows[0] || null;

const actualizarNombre = async (id, username) =>
  (await query(`UPDATE users SET username = $1 WHERE id = $2 RETURNING ${COLUMNAS}`, [username, id])).rows[0] || null;

module.exports = { crear, obtenerPorEmail, obtenerPorId, actualizarNombre };
