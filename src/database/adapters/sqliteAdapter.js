const fs = require('node:fs');
const path = require('node:path');

function createSqliteAdapter(opts) {
  let sqlite = null;

  async function init() {
    const Database = require('better-sqlite3');
    const resolved = opts.dbPath === ':memory:' ? ':memory:' : path.resolve(opts.dbPath);
    if (resolved !== ':memory:') {
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
    }
    sqlite = new Database(resolved);
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
  }

  async function queryAll(sql, params = []) {
    return sqlite.prepare(sql).all(...params);
  }

  async function queryOne(sql, params = []) {
    return sqlite.prepare(sql).get(...params) || null;
  }

  async function execute(sql, params = []) {
    const info = sqlite.prepare(sql).run(...params);
    return { insertId: info.lastInsertRowid, affectedRows: info.changes };
  }

  async function exec(sql) {
    sqlite.exec(sql);
  }

  async function close() {
    if (sqlite) sqlite.close();
  }

  return {
    dialect: 'sqlite',
    init,
    queryAll,
    queryOne,
    execute,
    exec,
    close
  };
}

module.exports = {
  createSqliteAdapter
};
