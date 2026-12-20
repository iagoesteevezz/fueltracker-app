const bcrypt = require('bcrypt');
const { query } = require('../db/connection');

// created_at se guardó sin zona horaria, en UTC. token_version es interno: no sale en la API.
const COLUMNAS = `id, username, email, created_at AT TIME ZONE 'UTC' AS created_at, password_changed_at,
  monthly_budget::float8 AS monthly_budget, token_version`;

const una = async (sql, params) => (await query(sql, params)).rows[0] || null;

const crear = async ({ username, email, password }) =>
  una(
    `INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING ${COLUMNAS}`,
    [username, email, await bcrypt.hash(password, 10)],
  );

// Sin distinguir mayúsculas: hay cuentas antiguas guardadas tal como se escribieron.
const obtenerPorEmail = (email) =>
  una(
    `SELECT ${COLUMNAS}, password_hash FROM users WHERE lower(email) = lower($1) ORDER BY (email = $1) DESC LIMIT 1`,
    [email],
  );

const emailDeOtro = async (email, id) =>
  Boolean(await una('SELECT 1 AS si FROM users WHERE lower(email) = lower($1) AND id <> $2 LIMIT 1', [email, id]));

const obtenerPorId = (id) => una(`SELECT ${COLUMNAS} FROM users WHERE id = $1`, [id]);

const obtenerConHash = (id) => una(`SELECT ${COLUMNAS}, password_hash FROM users WHERE id = $1`, [id]);

const obtenerVersion = async (id) =>
  (await una('SELECT token_version FROM users WHERE id = $1', [id]))?.token_version ?? null;

const obtenerHash = async (id) =>
  (await una('SELECT password_hash FROM users WHERE id = $1', [id]))?.password_hash ?? null;

// Lo que no viene (undefined) se queda como está; un presupuesto null lo borra.
const actualizarPerfil = (id, { username, monthly_budget: presupuesto }) =>
  una(
    `UPDATE users SET username = COALESCE($1, username),
       monthly_budget = CASE WHEN $2::boolean THEN $3::numeric ELSE monthly_budget END
     WHERE id = $4 RETURNING ${COLUMNAS}`,
    [username ?? null, presupuesto !== undefined, presupuesto ?? null, id],
  );

// Las tres siguientes exigen el hash que se acaba de comprobar: si la contraseña
// cambió entre medias desde otra sesión, no tocan nada.
const actualizarEmail = (id, hash, email) =>
  una(`UPDATE users SET email = $1 WHERE id = $2 AND password_hash = $3 RETURNING ${COLUMNAS}`, [email, id, hash]);

const actualizarContrasena = async (id, hash, nueva) =>
  una(
    `UPDATE users SET password_hash = $1, password_changed_at = NOW(), token_version = token_version + 1
     WHERE id = $2 AND password_hash = $3 RETURNING ${COLUMNAS}`,
    [await bcrypt.hash(nueva, 10), id, hash],
  );

// Coches y repostajes se borran con la cuenta (ON DELETE CASCADE).
const eliminar = async (id, hash) =>
  Boolean(await una('DELETE FROM users WHERE id = $1 AND password_hash = $2 RETURNING id', [id, hash]));

const cerrarSesiones = (id, version) =>
  una(
    `UPDATE users SET token_version = token_version + 1 WHERE id = $1 AND token_version = $2 RETURNING ${COLUMNAS}`,
    [id, version],
  );

module.exports = {
  crear, obtenerPorEmail, emailDeOtro, obtenerPorId, obtenerConHash, obtenerVersion, obtenerHash,
  actualizarPerfil, actualizarEmail, actualizarContrasena, eliminar, cerrarSesiones,
};
