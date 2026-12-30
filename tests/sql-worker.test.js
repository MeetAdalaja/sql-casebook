import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { cases } from '../src/cases.js';

const workerSource = readFileSync(new URL('../src/engine.worker.js', import.meta.url), 'utf8');
const context = createContext({ self: {}, importScripts() {} });
runInContext(workerSource, context);
const normalize = runInContext('normalizeReadOnlySql', context);

test('the exact reported SQL comment + SELECT query is accepted', () => {
  const query = '-- Boolean flags in WHERE\nSELECT * from receipts';
  assert.equal(normalize(query), 'SELECT * from receipts');
});

test('comments before SELECT and WITH are supported', () => {
  assert.equal(normalize('  -- starter\n\n SELECT receipt_id FROM receipts WHERE paid=0;'),
    'SELECT receipt_id FROM receipts WHERE paid=0');
  assert.equal(normalize('/* instructions */\nWITH x AS (SELECT 1) SELECT * FROM x;'),
    'WITH x AS (SELECT 1) SELECT * FROM x');
});

test('all 61 guided-mode SQL starter snippets pass the read-only gate', () => {
  for (const c of cases) {
    for (const obj of c.objectives) {
      assert.match(normalize(obj.starter), /^(SELECT|WITH)\b/i,
        'Guided starter rejected: ' + c.id + '/' + obj.id);
    }
  }
});

test('comments and literal semicolons cannot create fake additional statements', () => {
  assert.equal(normalize("SELECT ';' AS separator;"), "SELECT ';' AS separator");
  assert.equal(normalize("SELECT [some;column] FROM receipts;"),
    "SELECT [some;column] FROM receipts");
  assert.equal(normalize('SELECT 1 /* informational ; comment */;'), 'SELECT 1 /* informational ; comment */');
  assert.equal(normalize('SELECT 1; -- user note'), 'SELECT 1');
  assert.equal(normalize('SELECT 1; /* user note */'), 'SELECT 1');
});

test('the read-only gate continues to reject DML, DDL and multiple statements', () => {
  for (const sql of [
    'UPDATE receipts SET paid=1',
    '-- starter\nDELETE FROM receipts',
    '/* explanation */ DROP TABLE receipts',
    'SELECT * FROM receipts; UPDATE receipts SET paid=1',
    'WITH x AS (SELECT 1) SELECT * FROM x; SELECT 2',
  ]) assert.throws(() => normalize(sql), /read-only|one SQL statement/);
});

test('incomplete comments and unterminated string literals fail clearly', () => {
  assert.throws(() => normalize('/* missing end SELECT 1'), /Unterminated SQL comment/);
  assert.throws(() => normalize("SELECT 'missing end"), /Unterminated SQL string/);
});

test('the worker uses normalized SQL for execution and query plans', () => {
  context.mockdb = {
    prepare(sql) {
      context.executedSql = sql;
      return {
        getColumnNames() { return ['receipt_id']; },
        step() { return false; },
        free() {},
      };
    },
    exec(sql) { context.planSql = sql; return [{ values: [] }]; },
  };
  runInContext('db = mockdb', context);
  const query = '-- Boolean flags in WHERE\nSELECT receipt_id FROM receipts WHERE paid = 0;';
  const result = runInContext('querySql(' + JSON.stringify(query) + ')', context);
  assert.deepEqual([...result.columns], ['receipt_id']);
  assert.equal(context.executedSql, 'SELECT receipt_id FROM receipts WHERE paid = 0');
  assert.equal(context.planSql, 'EXPLAIN QUERY PLAN SELECT receipt_id FROM receipts WHERE paid = 0');
});
