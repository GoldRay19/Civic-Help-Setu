import { FEATURE } from './data.js';

export const REVIEW_GUIDE = FEATURE.tasks.map((task, index) => ({
  id: task.id,
  step: index + 1,
  heading: task.group,
  prompt: task.label,
  evidenceHint: 'Capture the exact public notice wording and the page, section or official URL that supports this item.',
  decision: 'If the source does not publish this detail, record it as unavailable rather than estimating it.',
}));

export function groupReviewGuide(entries = REVIEW_GUIDE) {
  return entries.reduce((groups, entry) => {
    const key = entry.heading || 'General review';
    if (!groups[key]) groups[key] = [];
    groups[key].push(entry);
    return groups;
  }, {});
}

export function reviewCoverage(entries = REVIEW_GUIDE, completed = []) {
  const selected = new Set(completed);
  const total = entries.length;
  const done = entries.filter((entry) => selected.has(entry.id)).length;
  return { total, done, remaining: total - done, percentage: total ? Math.round(done / total * 100) : 0 };
}
