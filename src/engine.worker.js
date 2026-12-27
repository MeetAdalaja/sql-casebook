/* Dedicated worker: real SQL.js/SQLite, no queries sent to any backend. */
/* global importScripts, initSqlJs */
let db;
let SQL;
const sources = [
  'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.13.0/',
  'https://unpkg.com/sql.js@1.13.0/dist/'
];
async function setup(sqlText) {
  if (!SQL) {
    let error;
    for (const root of sources) {
      try {
        importScripts(`${root}sql-wasm.js`);
        SQL = await initSqlJs({ locateFile: file => `${root}${file}` });
        break;
      } catch (err) { error = err; }
    }
    if (!SQL) throw new Error(`Could not load the SQLite runtime. Check your internet connection. ${error?.message || ''}`);
  }
  if (db) db.close();
  db = new SQL.Database();
  db.run(sqlText);
  db.run('PRAGMA query_only=ON');
}

function querySql(text) {
  if (!db) throw new Error('Database is not ready.');
  const sql = String(text || '').trim().replace(/;\s*$/, '');
  if (!/^(SELECT|WITH)\b/i.test(sql)) throw new Error('This investigation accepts read-only SELECT or WITH queries only.');
  if (sql.includes(';')) throw new Error('Run one SQL statement at a time.');
  let stmt;
  try {
    stmt = db.prepare(sql);
    if (stmt.getColumnNames().length === 0) throw new Error('Your query must return a result set.');
    const columns = stmt.getColumnNames();
    const values = [];
    let truncated = false;
    while (stmt.step()) {
      if (values.length >= 200) { truncated = true; break; }
      values.push(stmt.get());
    }
    const plan = db.exec(`EXPLAIN QUERY PLAN ${sql}`);
    return { columns, values, truncated, plan: plan[0]?.values || [] };
  } finally { stmt?.free(); }
}

self.onmessage = async event => {
  const { id, type, sql } = event.data;
  try {
    if (type === 'init') { await setup(sql); self.postMessage({ id, ok: true, kind: 'ready' }); }
    else if (type === 'query') { self.postMessage({ id, ok: true, kind: 'query', data: querySql(sql) }); }
    else throw new Error('Unknown worker request');
  } catch (error) { self.postMessage({ id, ok: false, message: error?.message || 'Unknown SQL error' }); }
};
