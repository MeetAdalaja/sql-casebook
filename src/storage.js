const KEY = 'sql-casebook:v1';
const empty = () => ({ cases: {} });
export function loadProgress() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (data && typeof data === 'object' && data.cases && typeof data.cases === 'object') return data;
  } catch { /* private mode or corrupted storage */ }
  return empty();
}
export function saveProgress(progress) {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}
export function ensureRecord(progress, id) {
  if (!progress.cases[id]) {
    progress.cases[id] = { solved: [], attempts: {}, hints: {}, history: [], evidence: [], startedAt: Date.now(), completedAt: null };
  }
  return progress.cases[id];
}
export function resetCase(progress, id) {
  delete progress.cases[id];
  return ensureRecord(progress, id);
}
export function clearProgress() {
  try { localStorage.removeItem(KEY); } catch { /* no-op */ }
}
