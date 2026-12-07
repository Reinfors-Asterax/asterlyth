const fs = require('node:fs');
const path = require('node:path');

function createSqliteAdapter(opts) {
  let sqlite = null;
  const stmtCache = new Map();
  const MAX_STMT_CACHE = 250;

  function prepare(sql) {
    let stmt = stmtCache.get(sql);
    if (!stmt) {
      if (stmtCache.size >= MAX_STMT_CACHE) {
        stmtCache.delete(stmtCache.keys().next().value);
      }
      stmt = sqlite.prepare(sql);
      stmtCache.set(sql, stmt);
    }
    return stmt;
  }

  async function init() {
    stmtCache.clear();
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
    return prepare(sql).all(...params);
  }

  async function queryOne(sql, params = []) {
    return prepare(sql).get(...params) || null;
  }

  async function execute(sql, params = []) {
    const info = prepare(sql).run(...params);
    return { insertId: info.lastInsertRowid, affectedRows: info.changes };
  }

  async function exec(sql) {
    sqlite.exec(sql);
  }

  async function close() {
    stmtCache.clear();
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
