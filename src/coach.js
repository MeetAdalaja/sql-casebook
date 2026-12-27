const cleanSql = sql => String(sql)
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/--[^\n]*/g, ' ')
  .replace(/'(?:''|[^'])*'/g, "''")
  .replace(/"(?:""|[^"])*"/g, '""');

export function conceptsIn(query) {
  const sql = cleanSql(query).toUpperCase();
  const concepts = ['SELECT', 'WHERE', 'DISTINCT', 'JOIN', 'GROUP BY', 'HAVING', 'WITH', 'ORDER BY', 'OVER', 'RANK', 'LIMIT', 'CASE', 'UNION', 'EXISTS'];
  return concepts.filter(concept => new RegExp(`\\b${concept.replace(/ /g, '\\s+')}\\b`, 'i').test(sql));
}

function normalizedCell(value) {
  if (value === null) return 'null:';
  if (typeof value === 'number') return `num:${value}`;
  return `str:${String(value).trim()}`;
}

export function gradeMission(mission, query, result) {
  const used = conceptsIn(query);
  const missing = (mission.required || []).filter(concept => !used.includes(concept));
  const expected = mission.expected;
  const columns = result?.columns || [];
  const indices = expected.columns.map(expectedName => columns.findIndex(name => name.toLowerCase() === expectedName.toLowerCase()));
  if (indices.some(index => index < 0)) {
    return { passed: false, outputMatches: false, used, missing,
      message: `Return the requested column(s): ${expected.columns.join(', ')}. Aliases are allowed.` };
  }
  const transform = values => JSON.stringify(values.map(normalizedCell));
  const actual = (result?.values || []).map(row => transform(indices.map(i => row[i]))).sort();
  const desired = expected.rows.map(row => transform(row)).sort();
  const outputMatches = JSON.stringify(actual) === JSON.stringify(desired);
  if (!outputMatches) return { passed: false, outputMatches: false, used, missing,
    message: `Not quite. Expected ${desired.length} matching row(s). Your result has ${actual.length}. Inspect the data and try again.` };
  if (missing.length) return { passed: false, outputMatches: true, used, missing,
    message: `Your result matches. Now demonstrate the technique being practised: ${missing.join(', ')}.` };
  return { passed: true, outputMatches: true, used, missing: [], message: 'Evidence verified. Objective cleared.' };
}

export function explainPlan(plan = []) {
  const details = plan.map(row => String(row[3] ?? row.at(-1) ?? ''));
  const scans = details.filter(line => /\bSCAN\b/i.test(line));
  const searches = details.filter(line => /\bSEARCH\b/i.test(line));
  const temporary = details.filter(line => /TEMP B-TREE/i.test(line));
  const notes = [];
  if (searches.length) notes.push(`${searches.length} indexed/key lookup${searches.length > 1 ? 's' : ''} identified.`);
  if (scans.length) notes.push(`${scans.length} scan step${scans.length > 1 ? 's' : ''}. A scan is not automatically inefficient on small tables.`);
  if (temporary.length) notes.push('SQLite used a temporary B-tree for sorting or grouping.');
  if (!details.length) notes.push('No query plan available.');
  return { details, scans: scans.length, searches: searches.length, notes };
}

export function scoreCase(caseData, record) {
  const objectives = caseData.objectives;
  const count = objectives.filter(obj => (record.solved || []).includes(obj.id)).length;
  const hints = Object.values(record.hints || {}).reduce((sum, value) => sum + Number(value || 0), 0);
  const attempts = Object.values(record.attempts || {}).reduce((sum, value) => sum + Number(value || 0), 0);
  const elapsed = record.completedAt && record.startedAt ?
    Math.max(0, Math.round((record.completedAt - record.startedAt) / 60000)) : 0;
  const completed = count === objectives.length;
  const score = completed ? Math.max(100, 1000 - Math.max(0, attempts - objectives.length) * 35 - hints * 110) : 0;
  return { completed, count, total: objectives.length, hints, attempts, elapsed, score,
    grade: !completed ? 'In progress' : score >= 900 ? 'Outstanding' : score >= 650 ? 'Strong' : 'Case closed' };
}

export function buildDebrief(caseData, record) {
  const score = scoreCase(caseData, record);
  const gathered = (record.evidence || []).map(item => `- ${item.label}`).join('\n') || '- No exhibits pinned';
  return `SQL CASEBOOK — INVESTIGATION DEBRIEF\n${caseData.title}\n\n` +
    `Result: ${score.completed ? 'Solved' : 'In progress'} | Score: ${score.score}/1000\n` +
    `Queries: ${score.attempts} | Hint reveals: ${score.hints} | Elapsed: ${score.elapsed} min\n` +
    `Concepts: ${caseData.tags.join(', ')}\n\nEvidence notebook:\n${gathered}\n\n` +
    `Case conclusion: ${caseData.resolution}\n\nPlay SQL Casebook and challenge a friend.\n`;
}
