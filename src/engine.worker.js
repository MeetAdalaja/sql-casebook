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

// Leading SQL comments are valid and must not be mistaken for unsafe SQL.
function skipSqlTrivia(sql, index = 0) {
  while (index < sql.length) {
    if (/\s/.test(sql[index])) { index++; continue; }
    if (sql.startsWith('--', index)) {
      const newline = sql.indexOf('\n', index + 2);
      index = newline === -1 ? sql.length : newline + 1;
      continue;
    }
    if (sql.startsWith('/*', index)) {
      const end = sql.indexOf('*/', index + 2);
      if (end === -1) throw new Error('Unterminated SQL comment.');
      index = end + 2;
      continue;
    }
    break;
  }
  return index;
}

// Permit a single SELECT/WITH statement and one optional terminal semicolon.
// Ignore semicolons inside SQL comments, strings, and quoted identifiers.
function normalizeReadOnlySql(input) {
  const raw = String(input ?? '');
  const sql = raw.slice(skipSqlTrivia(raw)).trim();
  if (!/^(SELECT|WITH)\b/i.test(sql))
    throw new Error('This investigation accepts read-only SELECT or WITH queries only.');
  for (let i = 0; i < sql.length; i++) {
    if (sql.startsWith('--', i)) {
      const newline = sql.indexOf('\n', i + 2);
      if (newline === -1) break;
      i = newline;
      continue;
    }
    if (sql.startsWith('/*', i)) {
      const end = sql.indexOf('*/', i + 2);
      if (end === -1) throw new Error('Unterminated SQL comment.');
      i = end + 1;
      continue;
    }
    const c = sql[i];
    if (c === "'" || c === '"' || c === '\x60' || c === '[') {
      const closing = c === '[' ? ']' : c;
      let closed = false;
      for (i++; i < sql.length; i++) {
        if (sql[i] === closing) {
          if (sql[i + 1] === closing) { i++; continue; }
          closed = true;
          break;
        }
      }
      if (!closed) throw new Error('Unterminated SQL string or quoted identifier.');
      continue;
    }
    if (c === ';') {
      if (skipSqlTrivia(sql, i + 1) < sql.length)
        throw new Error('Run one SQL statement at a time.');
      return sql.slice(0, i).trim();
    }
  }
  return sql;
}

function querySql(text) {
  if (!db) throw new Error('Database is not ready.');
  const sql = normalizeReadOnlySql(text);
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
