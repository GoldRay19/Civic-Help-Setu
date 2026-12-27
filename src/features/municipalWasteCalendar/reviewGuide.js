import { FEATURE } from './data.js';

export const REVIEW_GUIDE = FEATURE.tasks.map((task, index) => ({
  id: task.id,
  step: index + 1,
  section: task.group,
  prompt: task.label,
  evidenceHint: 'Keep the exact published wording and a page, section or official URL reference.',
  missingInformation: 'If the authority does not publish this detail, mark it unavailable instead of estimating it.',
}));

export function groupReviewGuide(entries = REVIEW_GUIDE) {
  return entries.reduce((groups, entry) => {
    const key = entry.section || 'General review';
    groups[key] = groups[key] || [];
    groups[key].push(entry);
    return groups;
  }, {});
}

export function reviewCoverage(entries = REVIEW_GUIDE, completedIds = []) {
  const completed = new Set(completedIds);
  const count = entries.filter((entry) => completed.has(entry.id)).length;

  return {
    total: entries.length,
    completed: count,
    remaining: entries.length - count,
    percentage: entries.length ? Math.round((count / entries.length) * 100) : 0,
  };
}
