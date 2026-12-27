import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cases } from '../src/cases.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const main = read('src/main.js');
const css = read('styles-enhancements.css');

test('Case Library is a real navigation action with destination and focus', () => {
  assert.match(main, /function showLibrary\(\)/);
  assert.match(main, /data-action="library"/);
  assert.match(main, /id="case-files"/);
  assert.match(main, /id="case-library-title"/);
  assert.match(main, /scrollIntoView/);
  assert.match(main, /preventScroll: ?true/);
  assert.match(main, /action==='library'/);
});

test('beginner onboarding and case filtering cover all sixteen cases', () => {
  assert.match(main, /beginnerCaseId/);
  assert.match(main, /missing-library-books/);
  assert.match(main, /difficultyOrder/);
  assert.match(main, /data-action="filter"/);
  assert.equal(cases.length, 16);
  assert.equal(cases.filter(c => c.difficulty === 'Rookie').length, 7);
});

test('decorative art stays inside its own bounded card region', () => {
  assert.match(css, /\.case-card \.card-art\s*\{[^}]*overflow: hidden;[^}]*contain: paint;/s);
  assert.match(css, /\.case-card \.card-art::before\s*\{[^}]*top: 50%;[^}]*height: 60px;/s);
  assert.match(css, /\.case-card \.case-info\s*\{[^}]*flex: 0 0 auto;/s);
  assert.match(css, /\.case-card \.card-learning\s*\{[^}]*flex: 0 0 auto;/s);
  assert.match(css, /@media \(max-width: 680px\)/);
});

test('SQL editor has a left inset and the line numbers dynamically match', () => {
  assert.match(css, /\.editor-shell #sql-editor\s*\{[^}]*padding: 0 18px;/s);
  assert.match(css, /\.editor-shell \.line-guide\s*\{[^}]*border-right: 1px solid/s);
  assert.match(main, /function syncLineNumbers\(\)/);
  assert.match(main, /guide\.scrollTop=editor\.scrollTop/);
  assert.match(main, /if \(event\.target\.id==='sql-editor'\) syncLineNumbers\(\)/);
});

test('Rookie cases include beginner-friendly techniques and graduated difficulty', () => {
  const rookies=cases.filter(c=>c.difficulty==='Rookie');
  assert.ok(rookies.some(c=>c.tags.includes('LIMIT')));
  assert.ok(rookies.some(c=>c.tags.includes('IS NULL')));
  assert.ok(rookies.some(c=>c.tags.includes('JOIN')));
  assert.ok(rookies.some(c=>c.tags.includes('GROUP BY')));
  assert.ok(rookies.every(c=>c.objectives.length>=3));
});
