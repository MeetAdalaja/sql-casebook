import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const light = read('styles-light.css');
const workflow = read('.github/workflows/deploy.yml');

function token(name) {
  const match = light.match(new RegExp('\\-\\-' + name + ':\\s*(#[a-fA-F0-9]{6})\\s*;'));
  assert.ok(match, 'missing six-digit color token: ' + name);
  return match[1];
}
function luminance(hex) {
  const channels = [1, 3, 5].map(pos => parseInt(hex.slice(pos, pos + 2), 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}
function ratio(a, b) {
  const [lightest, darkest] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lightest + 0.05) / (darkest + 0.05);
}

test('light theme is linked after base styles for full override precedence', () => {
  assert.match(html, /<link rel="stylesheet" href="\.\/styles\.css"\s*\/>\s*<link rel="stylesheet" href="\.\/styles-light\.css"\s*\/>/);
  assert.match(light, /color-scheme:\s*light/);
  assert.match(html, /name="theme-color" content="#f7f9fc"/);
});

test('primary typography and secondary text meet WCAG AA contrast', () => {
  for (const key of ['text', 'muted', 'mint', 'red']) {
    assert.ok(ratio(token(key), token('surface')) >= 4.5, key + ' should have >=4.5:1 contrast on cards');
  }
  assert.ok(ratio(token('mint'), token('mint-dim')) >= 4.5, 'accent on pale accent surface');
});

test('SQL editor, data tables, sidebar and feedback all receive light surfaces', () => {
  for (const selector of ['.editor-shell', '#sql-editor', '.result-table th', '.workspace-sidebar',
    '.sidebar-case.active', '.feedback.success', '.hint-stack', '.case-card', '.dossier']) {
    assert.ok(light.includes(selector), 'missing light theme treatment for ' + selector);
  }
});

test('visible keyboard focus and mobile layouts are retained', () => {
  assert.match(light, /:focus-visible/);
  assert.match(light, /outline:\s*3px solid/);
  assert.match(light, /@media\s*\(max-width:\s*560px\)/);
});

test('GitHub Pages artifact includes both stylesheets', () => {
  assert.match(workflow, /cp index\.html styles\.css styles-light\.css/);
});

test('warm accent stylesheet is loaded and shipped after the light foundation', () => {
  const warm = read('styles-enhancements.css');
  assert.match(html, /styles-light\.css"\s*\/>\s*<link rel="stylesheet" href="\.\/styles-enhancements\.css"/);
  assert.match(workflow, /cp index\.html styles\.css styles-light\.css styles-enhancements\.css/);
  assert.match(warm, /\.case-learnings/);
  assert.match(warm, /\.learning-outcome/);
  assert.match(warm, /\.mission-focus/);
  assert.match(warm, /\.card-learning/);
  assert.match(warm, /\.case-card\.sun/);
  assert.match(warm, /#sql-editor\s*\{\s*font-size:\s*15px/);
  assert.ok(ratio('#945207', '#ffffff') >= 4.5, 'amber labels must be legible on white');
  assert.ok(ratio('#b55313', '#ffffff') >= 4.5, 'orange labels must be legible on white');
});
