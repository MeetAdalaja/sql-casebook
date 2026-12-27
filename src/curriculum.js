// Learner-facing syllabus. Every case displays skills before the user starts.
const originalOutcomes = {
  'midnight-checkout': [
    ['SELECT and WHERE', 'Filter incident data to an exact half-open time window.'],
    ['JOIN and GROUP BY', 'Connect payment events to order timestamps and count failures by provider.'],
    ['Multi-table JOIN and DISTINCT', 'Find unique customers across three linked tables without duplicate results.'],
  ],
  'ghost-logins': [
    ['GROUP BY and HAVING', 'Find accounts with repeated authentication failures.'],
    ['Error segmentation', 'Distinguish an affected identity provider using event-level aggregation.'],
    ['CTE and date filters', 'Correlate deployment timestamps with failures without assuming causation.'],
  ],
  'phantom-refunds': [
    ['SUM and HAVING', 'Reconcile multiple refunds against the original payment.'],
    ['CTE and audit joins', 'Trace approvals through a reproducible evidence trail.'],
    ['RANK() OVER', 'Rank refund exposure using SQL window functions.'],
  ],
};

export function learningOutcomes(caseData) {
  return caseData.learning || originalOutcomes[caseData.id] || caseData.tags.map(tag => [tag, 'Practise ' + tag + ' in a real incident scenario.']);
}

export function totalMissions(caseList) {
  return caseList.reduce((count, item) => count + item.objectives.length, 0);
}
