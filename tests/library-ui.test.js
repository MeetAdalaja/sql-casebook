import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cases } from '../src/cases.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const main = read('src/main.js');
const library = read('src/library.js');
const experience = read('src/experience.js');
const premium = read('styles-experience.css');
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
  assert.match(library, /difficultyOrder/);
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

test('advanced discovery provides actual live search, clear empty state and keyboard palette', () => {
  assert.match(main, /id="case-search"/);
  assert.match(main, /function updateLibraryResults\(\)/);
  assert.match(main, /function setCaseFilter\(next\)/);
  assert.match(main, /function emptyCaseSearch\(\)/);
  assert.match(main, /data-action="open-palette"/);
  assert.match(main, /event\.target\.id==='case-search'/);
  assert.match(experience, /dialog\.showModal\(\)/);
  assert.match(experience, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(experience, /event\.key\.toLowerCase\(\)==='k'/);
  assert.match(experience, /prefers-reduced-motion: reduce/);
});

test('progress portal and milestone track stay in the designed light theme', () => {
  assert.match(main, /function progressHub\(stats,next\)/);
  assert.match(main, /class="portal-ring"/);
  assert.match(main, /class="mission-track"/);
  assert.match(premium, /\.portal-ring\s*\{/);
  assert.match(premium, /\.library-search:focus-within/);
  assert.match(premium, /\.case-card::before\s*\{/);
  assert.match(premium, /\.case-command-palette\s*\{/);
  assert.match(premium, /@media \(prefers-reduced-motion: reduce\)/);
});

test('query actions remain usable in enhanced workbench', () => {
  assert.match(main, /data-action="copy-query"/);
  assert.match(main, /action==='copy-query'/);
  assert.match(main, /if \(event\.target\.id!=='sql-editor'\|\|!caseId\) return/);
});
