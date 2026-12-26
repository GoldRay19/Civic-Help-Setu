import { FEATURE } from './data.js';

export const REVIEW_GUIDE = FEATURE.tasks.map((task, index) => ({
  id: task.id,
  sequence: index + 1,
  section: task.group,
  prompt: task.label,
  evidenceHint: 'Retain the exact published wording and a page, section or official URL reference.',
  unavailableRule: 'If the authority does not publish this detail, record it as unavailable. Do not estimate it.',
}));

export function groupReviewGuide(entries = REVIEW_GUIDE) {
  return entries.reduce((groups, entry) => {
    const key = entry.section || 'General review';
    if (!groups[key]) groups[key] = [];
    groups[key].push(entry);
    return groups;
  }, {});
}

export function reviewCoverage(entries = REVIEW_GUIDE, completedIds = []) {
  const selected = new Set(completedIds);
  const completed = entries.filter((entry) => selected.has(entry.id)).length;
  return {
    total: entries.length,
    completed,
    remaining: entries.length - completed,
    percentage: entries.length ? Math.round((completed / entries.length) * 100) : 0,
  };
}
