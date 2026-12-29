import { formatRupees, freshness, JURISDICTIONS, KINDS } from './catalog.js';
import { validDate } from '../roadSafetyAudit/catalog.js';

export const REQUIRED = [
  'Check the road-owning authority and jurisdiction.',
  'Read the dated source and identify the figure type.',
  'Check whether a later notice or outcome report is available.',
];
export const OPTIONAL = ['Note whether a public work order is available.', 'Prepare a neutral question for the authority.'];
export const STAGES = ['not-started', 'source-reviewed', 'checklist-ready', 'enquiry-prepared', 'follow-up'];
export const STAGE_LABELS = {
  'not-started': 'Not started', 'source-reviewed': 'Source reviewed by you', 'checklist-ready': 'Checklist ready',
  'enquiry-prepared': 'Enquiry prepared locally', 'follow-up': 'Follow-up planned',
};
export const createDraft = () => ({ stage: 'not-started', checked: [], history: [] });

export function advanceDraft(draft, target, date, today) {
  if (!draft || !STAGES.includes(draft.stage) || STAGES.indexOf(target) !== STAGES.indexOf(draft.stage) + 1 ||
      !STAGES.includes(target)) return { error: 'Choose the next available step.' };
  if (!validDate(date) || !validDate(today) || date > today || (draft.history.at(-1)?.date || '') > date) {
    return { error: 'Use a valid date no later than today and in chronological order.' };
  }
  if (target === 'checklist-ready' && !REQUIRED.every(item => draft.checked.includes(item))) {
    return { error: 'Complete the preparation checks first.' };
  }
  return { draft: { ...draft, stage: target, history: [...draft.history, { stage: target, date }] } };
}

export function isDisputed(row, review) {
  return Boolean(row.conflicting || (review && review.state !== 'dismissed' && review.reason === 'conflicting-value'));
}

export function exportSummary(row, draft, review, referenceDate = new Date().toISOString().slice(0, 10)) {
  const disputed = isDisputed(row, review);
  return {
    title: row.project.name, jurisdiction: JURISDICTIONS[row.jurisdiction], locality: row.project.locality, recordId: row.id, version: row.version,
    figureType: KINDS[row.kind], recordDate: row.date, amount: disputed || row.kind === 'outcome' ? null : formatRupees(row.rupees),
    counts: !disputed && row.kind === 'outcome' ? row.counts : null, conflicting: disputed,
    source: { title: row.source.title, url: row.source.url, locator: row.source.locator, period: row.source.period || null,
      published: row.source.published, checked: row.source.checked },
    sourceFreshness: freshness(row.source.checked, referenceDate), editorialState: review?.state || 'unavailable',
    preparation: { stage: draft.stage, checked: draft.checked, history: draft.history },
    disclaimer: 'Preparation history is self-reported. Tender estimates are not sanctions or spending. Reported progress and counts do not establish the safety effect of a specific project. No enquiry is submitted here.',
  };
}
