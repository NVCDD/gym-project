const mysql = require('mysql2/promise');

const e = process.env;
const pool = mysql.createPool({
  host: e.DB_HOST,
  port: Number(e.DB_PORT) || 3306,
  user: e.DB_USER,
  password: e.DB_PASSWORD,
  database: e.DB_NAME,
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  ssl: e.DB_SSL === 'true' ? {} : undefined,
  allowPublicKeyRetrieval: e.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
});

// Strict mode: the database rejects invalid values instead of silently changing them
pool.on('connection', c => c.query("SET SESSION sql_mode='STRICT_ALL_TABLES'"));

module.exports = pool;
