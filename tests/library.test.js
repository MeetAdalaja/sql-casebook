import test from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../src/cases.js';
import { difficultyOrder, findCases, sortedCases, summarizeProgress, recommendedCase } from '../src/library.js';

test('library search matches SQL topics, titles and learning outcomes',()=>{
  const rookies=findCases(cases,{difficulty:'Rookie',query:'ORDER BY'});
  assert.ok(rookies.length>=1);
  assert.ok(rookies.every(c=>c.difficulty==='Rookie'));
  const login=findCases(cases,{query:'login'});
  assert.ok(login.some(c=>c.id==='ghost-logins'));
  assert.deepEqual(findCases(cases,{query:'not-a-real-sql-topic-zqxy'}),[]);
});

test('search requires every word and sorts by difficulty without mutating cases',()=>{
  const first=cases.map(c=>c.id);
  const matches=findCases(cases,{query:'refund finance'});
  assert.ok(matches.every(c=>[c.title,c.category,c.tags.join(' ')].join(' ').toLowerCase().includes('refund') ||
    c.id==='phantom-refunds'));
  const ordered=sortedCases(cases);
  assert.equal(ordered.length,cases.length);
  assert.deepEqual(cases.map(c=>c.id),first);
  for(let i=1;i<ordered.length;i++) assert.ok(difficultyOrder[ordered[i-1].difficulty] <= difficultyOrder[ordered[i].difficulty]);
});

test('progress totals are derived from real case definitions and ignore stale objectives',()=>{
  const empty=summarizeProgress(cases,{cases:{}});
  assert.deepEqual(empty,{completed:0,inProgress:0,objectivesSolved:0,totalObjectives:61,totalCases:16,percentage:0});
  const sample={cases:{'missing-library-books':{solved:['unavailable','made-up-objective']}}};
  const progress=summarizeProgress(cases,sample);
  assert.equal(progress.objectivesSolved,1);
  assert.equal(progress.inProgress,1);
  assert.equal(progress.completed,0);
  assert.ok(progress.percentage>=1);
});

test('recommended next case prioritizes partially completed cases and Rookie onboarding',()=>{
  assert.equal(recommendedCase(cases,{cases:{}}).item.id,'missing-library-books');
  const active={cases:{'ghost-logins':{solved:['failing-accounts']}}};
  assert.equal(recommendedCase(cases,active).item.id,'ghost-logins');
  assert.match(recommendedCase(cases,active).label,/Continue/);
});

test('completed cases do not inflate progress or become the next recommended lesson',()=>{
  const id='missing-library-books';
  const item=cases.find(c=>c.id===id);
  const state={cases:{[id]:{solved:item.objectives.map(o=>o.id)}}};
  const summary=summarizeProgress(cases,state);
  assert.equal(summary.completed,1);
  assert.equal(summary.objectivesSolved,item.objectives.length);
  assert.notEqual(recommendedCase(cases,state).item.id,id);
});
