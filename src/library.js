// Pure discovery helpers: one source of truth for search, ordering and progress.
// This module has no browser dependencies, so it can be tested in Node.js.
import { learningOutcomes } from './curriculum.js';

export const difficultyOrder = Object.freeze({ Rookie: 0, Analyst: 1, Specialist: 2 });

export function sortedCases(caseList) {
  return [...caseList].sort((a,b) =>
    (difficultyOrder[a.difficulty] ?? 99) - (difficultyOrder[b.difficulty] ?? 99) ||
    Number(a.number) - Number(b.number));
}

export function findCases(caseList, { difficulty = 'all', query = '' } = {}) {
  const words = String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return sortedCases(caseList).filter(item => {
    if (difficulty !== 'all' && item.difficulty !== difficulty) return false;
    if (!words.length) return true;
    const learning = learningOutcomes(item).flatMap(entry => entry);
    const haystack = [
      item.number, item.title, item.kicker, item.category, item.difficulty,
      ...(item.tags || []), ...learning,
    ].join(' ').toLocaleLowerCase();
    return words.every(word => haystack.includes(word));
  });
}

export function summarizeProgress(caseList, progress = {}) {
  let completed = 0;
  let objectivesSolved = 0;
  let totalObjectives = 0;
  let inProgress = 0;
  for (const item of caseList) {
    const validIds = new Set(item.objectives.map(obj => obj.id));
    const solved = new Set((progress.cases?.[item.id]?.solved || []).filter(id => validIds.has(id)));
    objectivesSolved += solved.size;
    totalObjectives += item.objectives.length;
    if (solved.size === item.objectives.length) completed++;
    else if (solved.size > 0) inProgress++;
  }
  return {
    completed,
    inProgress,
    objectivesSolved,
    totalObjectives,
    totalCases: caseList.length,
    percentage: totalObjectives ? Math.round((objectivesSolved / totalObjectives) * 100) : 0,
  };
}

export function recommendedCase(caseList, progress = {}) {
  const ordered = sortedCases(caseList);
  // A partially completed case is a better return path than starting something new.
  const active = ordered.find(item => {
    const solved = new Set(progress.cases?.[item.id]?.solved || []);
    return solved.size > 0 && solved.size < item.objectives.length;
  });
  if (active) return { item: active, label: 'Continue your investigation', reason: 'Pick up your existing evidence trail.' };

  const rookie = ordered.find(item =>
    item.difficulty === 'Rookie' &&
    (progress.cases?.[item.id]?.solved || []).length < item.objectives.length &&
    item.id !== 'midnight-checkout');
  if (rookie) return { item: rookie, label: 'Recommended next case', reason: 'Build confidence with practical SQL fundamentals.' };

  const next = ordered.find(item =>
    (progress.cases?.[item.id]?.solved || []).length < item.objectives.length);
  if (next) return { item: next, label: 'Your next challenge', reason: 'Keep moving through the case library.' };
  return { item: ordered[0] || null, label: 'All cases completed', reason: 'You can replay a mystery in interview mode.' };
}
