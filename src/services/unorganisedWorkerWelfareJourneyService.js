import {
  EVIDENCE_CATEGORIES,
  OFFICIAL_SOURCES,
  STATE_UTS,
  WORKER_CATEGORIES,
} from '../data/unorganisedWorkerWelfareJourneyData';

const validIds = (items) => new Set(items.map(({ id }) => id));
const workerIds = validIds(WORKER_CATEGORIES);
const stateNames = new Set(STATE_UTS.map(({ name }) => name));
const evidenceIds = validIds(EVIDENCE_CATEGORIES);

export function validateWelfareJourneyInput(input = {}) {
  const errors = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: { input: 'Journey selections must be provided as an object.' } };
  }
  if (input.workerCategory && !workerIds.has(input.workerCategory)) {
    errors.workerCategory = 'Choose a listed broad work category.';
  }
  if (input.currentState && !stateNames.has(input.currentState)) {
    errors.currentState = 'Choose a listed State or Union Territory.';
  }
  if (input.previousState && !stateNames.has(input.previousState)) {
    errors.previousState = 'Choose a listed prior State or Union Territory.';
  }
  if (input.evidenceChecked && !Array.isArray(input.evidenceChecked)) {
    errors.evidenceChecked = 'Evidence selections must be a list.';
  } else if ((input.evidenceChecked || []).some((id) => !evidenceIds.has(id))) {
    errors.evidenceChecked = 'An evidence category is not recognized.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function getWelfareGap(input = {}) {
  const validation = validateWelfareJourneyInput(input);
  if (!validation.valid) return { status: 'invalid', errors: validation.errors, gaps: [] };

  const gaps = [];
  if (!input.workerCategory) gaps.push({ id: 'worker-category', message: 'Choose a broad work category before checking which official pathway to review.' });
  if (!input.currentState) gaps.push({ id: 'current-state', message: 'Select the current State/UT so the relevant local authority can be identified.' });
  if (input.currentState) {
    gaps.push({ id: 'state-source', message: `A current official State/UT board or welfare-enrolment source for ${input.currentState} has not been verified in this guide.` });
  }
  if (input.workerCategory && input.workerCategory !== 'other') {
    gaps.push({ id: 'scheme-selection', message: 'A work category alone does not identify a scheme. Check the relevant authority’s current rules and any separate application process.' });
  }
  if (input.previousState && input.currentState && input.previousState !== input.currentState) {
    gaps.push({ id: 'migration', message: 'A move between States/UTs does not establish that a registration or benefit transfers. Confirm requirements with the prior and destination authorities.' });
  }
  if (input.evidenceChecked?.length !== EVIDENCE_CATEGORIES.length) {
    gaps.push({ id: 'evidence-categories', message: 'Review identity, occupation, and residence evidence categories against the selected official process. Do not enter numbers or upload documents here.' });
  }

  return {
    status: input.currentState && input.workerCategory ? 'needs-official-confirmation' : 'incomplete',
    gaps,
    centralSources: OFFICIAL_SOURCES.filter(({ jurisdiction }) => jurisdiction === 'Central'),
  };
}

export function getWorkerCategory(categoryId) {
  return WORKER_CATEGORIES.find(({ id }) => id === categoryId) || null;
}

export function getSourceFreshness(record, asOf = new Date(), maxAgeDays = 180) {
  if (!record?.source && record?.status === 'unverified') return 'unverified';
  if (!record?.lastVerifiedAt) return 'unknown';
  const verifiedAt = new Date(`${record.lastVerifiedAt}T00:00:00Z`);
  const reference = asOf instanceof Date ? asOf : new Date(asOf);
  if (Number.isNaN(verifiedAt.getTime()) || Number.isNaN(reference.getTime())) return 'unknown';
  const ageDays = Math.floor((reference.getTime() - verifiedAt.getTime()) / 86400000);
  if (ageDays < 0) return 'unknown';
  return ageDays > maxAgeDays ? 'stale' : 'current';
}

export function buildWelfarePreparationSummary(input = {}, checkedEvidence = []) {
  const validation = validateWelfareJourneyInput({ ...input, evidenceChecked: checkedEvidence });
  if (!validation.valid) return { valid: false, errors: validation.errors };

  const category = getWorkerCategory(input.workerCategory);
  const lines = [
    'Unorganised worker welfare pathway preparation summary',
    `Prepared: ${new Date().toISOString().slice(0, 10)}`,
    `Work category: ${category?.label || 'Not selected'}`,
    `Current State/UT: ${input.currentState || 'Not selected'}`,
    `Prior State/UT: ${input.previousState || 'Not provided'}`,
    '',
    'Evidence categories reviewed (no documents or identifiers are included):',
    ...EVIDENCE_CATEGORIES.map(({ id, label }) => `${checkedEvidence.includes(id) ? '[x]' : '[ ]'} ${label}`),
    '',
    'Status: preparation aid only; no eligibility, registration, portability, or benefit decision has been made.',
    'State/UT board and welfare routes require confirmation from the responsible authority.',
    '',
    'Official sources reviewed:',
    ...OFFICIAL_SOURCES.map(({ title, authority, url, lastVerifiedAt }) => `- ${title} — ${authority}; checked ${lastVerifiedAt}; ${url}`),
  ];
  return { valid: true, text: lines.join('\n') };
}
