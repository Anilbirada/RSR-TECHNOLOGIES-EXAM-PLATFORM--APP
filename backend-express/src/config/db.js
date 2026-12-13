const mysql = require('mysql2/promise');
const { Pool } = require('pg');
const env = require('./env');

const mysqlPool = mysql.createPool({
  host: env.mysql.host,
  port: env.mysql.port,
  user: env.mysql.user,
  password: env.mysql.password,
  database: env.mysql.database,
  waitForConnections: true,
  connectionLimit: 40,
  queueLimit: 0,
  timezone: 'Z',
  ...(process.env.MYSQL_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
});

const pgPool = new Pool({
  host: env.pg.host,
  port: env.pg.port,
  user: env.pg.user,
  password: env.pg.password,
  database: env.pg.database,
  max: 10,
  idleTimeoutMillis: 30000,
  ...(process.env.PG_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
});

async function checkDatabases() {
  const [mysqlRows] = await mysqlPool.query('SELECT 1 AS ok');
  const pgRes = await pgPool.query('SELECT 1 AS ok');
  return {
    mysql: mysqlRows[0]?.ok === 1,
    postgresql: pgRes.rows[0]?.ok === 1,
  };
}

module.exports = {
  mysqlPool,
  pgPool,
  checkDatabases,
};
