import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../src/cases.js';
import { conceptsIn, gradeMission, explainPlan, scoreCase, buildDebrief } from '../src/coach.js';

test('every case has a unique identity and mission ids', () => {
  const caseIds = cases.map(c => c.id);
  assert.equal(new Set(caseIds).size, caseIds.length);
  for (const c of cases) {
    assert.equal(new Set(c.objectives.map(o => o.id)).size, c.objectives.length);
    assert.ok(c.database.includes('CREATE TABLE'));
    for (const obj of c.objectives) assert.equal(obj.hints.length, 3);
  }
});

test('concept recognition skips SQL comments and string contents', () => {
  assert.deepEqual(conceptsIn("-- JOIN\nSELECT 'HAVING' AS text FROM orders WHERE status='x'"), ['SELECT','WHERE']);
  assert.ok(conceptsIn('WITH x AS (SELECT 1) SELECT * FROM x').includes('WITH'));
});

test('correct results are accepted regardless of row ordering', () => {
  const task = cases[0].objectives[0];
  const result = { columns: ['order_id'], values: [[509],[506],[501],[504],[502]] };
  assert.equal(gradeMission(task, task.solution, result).passed, true);
});

test('fails on extra/missing rows and missing aliases', () => {
  const task = cases[0].objectives[0];
  assert.equal(gradeMission(task, task.solution, {columns:['order_id'],values:[[501]]}).passed,false);
  assert.match(gradeMission(task,task.solution,{columns:['wrong'],values:task.expected.rows}).message,/Return/);
});

test('correct results still require the practised SQL concept', () => {
  const task=cases[0].objectives[1];
  const result={columns:['provider','failures'],values:[['NorthPay',5]]};
  const grade=gradeMission(task,"SELECT provider, failures FROM payments",result);
  assert.equal(grade.outputMatches,true);
  assert.equal(grade.passed,false);
  assert.deepEqual(grade.missing,['JOIN','GROUP BY']);
});

test('query plans are described without overstating performance', () => {
  const data=explainPlan([[1,0,0,'SCAN orders'],[2,0,0,'SEARCH payments USING INDEX idx_payments_order_id']]);
  assert.equal(data.scans,1);
  assert.equal(data.searches,1);
  assert.match(data.notes.join(' '),/not automatically inefficient/);
});

test('score is bounded and debrief contains actual evidence', () => {
  const c=cases[0];
  const rec={solved:c.objectives.map(o=>o.id),startedAt:1000,completedAt:121000,
    attempts:{'blast-radius':2,'provider':1,'affected-customers':1},hints:{provider:1},
    evidence:[{label:'Verified exhibit'}]};
  const score=scoreCase(c,rec);
  assert.equal(score.completed,true);
  assert.equal(score.elapsed,2);
  assert.equal(score.score,855);
  assert.match(buildDebrief(c,rec),/Verified exhibit/);
});
