const fs = require('node:fs');
const mysql = require('mysql2/promise');

function createMysqlAdapter(opts) {
  let pool = null;

  async function init() {
    const isServerless = process.env.VERCEL === '1';
    pool = mysql.createPool({
      host: opts.dbHost,
      port: opts.dbPort,
      user: opts.dbUser,
      password: opts.dbPassword,
      database: opts.dbName,
      waitForConnections: true,
      connectionLimit: isServerless ? Math.min(opts.dbConnectionLimit, 4) : opts.dbConnectionLimit,
      maxIdle: isServerless ? 2 : 10,
      idleTimeout: 60000,
      connectTimeout: 5000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      ssl: opts.dbSsl
        ? {
            rejectUnauthorized: true,
            ...(opts.dbSslCaBase64
              ? { ca: Buffer.from(opts.dbSslCaBase64, 'base64') }
              : opts.dbSslCa
                ? { ca: fs.readFileSync(opts.dbSslCa) }
                : {})
          }
        : undefined
    });
  }

  async function queryAll(sql, params = []) {
    const [rows] = await pool.execute(sql, params);
    return rows;
  }

  async function queryOne(sql, params = []) {
    const [rows] = await pool.execute(sql, params);
    return rows[0] || null;
  }

  async function execute(sql, params = []) {
    const [result] = await pool.execute(sql, params);
    return { insertId: result.insertId, affectedRows: result.affectedRows };
  }

  async function exec(sql) {
    await pool.query(sql);
  }

  async function close() {
    if (pool) await pool.end();
  }

  return {
    dialect: 'mysql',
    init,
    queryAll,
    queryOne,
    execute,
    exec,
    close
  };
}

module.exports = {
  createMysqlAdapter
};
