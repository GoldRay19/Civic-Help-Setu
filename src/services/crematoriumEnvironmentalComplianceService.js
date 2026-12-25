import {
  CONCERN_CATEGORIES,
  CREMATORIUM_ENVIRONMENTAL_SOURCES,
  INDIAN_STATE_UT_OPTIONS,
} from '../data/crematoriumEnvironmentalComplianceData.js';
import { containsSensitivePII, redactSensitiveText } from './civicService3601Module.js';

export const SOURCE_REVIEW_MAX_AGE_DAYS = 365;

const validIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};
const validPublicationDate = (value) => {
  if (typeof value !== 'string') return false;
  if (/^\d{4}$/.test(value)) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return validIsoDate(value);
  const range = value.match(/^(\d{4})-(\d{4})$/);
  return Boolean(range && Number(range[2]) === Number(range[1]) + 1);
};
const httpsUrl = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

export function validateEnvironmentalSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) return ['Source record must be an object.'];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source.id || '')) errors.push('Source id must be a stable lowercase slug.');
  if (!source.title?.trim()) errors.push('Source title is required.');
  if (!source.issuingAuthority?.trim()) errors.push('Issuing authority is required.');
  if (!source.jurisdiction?.trim()) errors.push('Jurisdiction is required.');
  if (!httpsUrl(source.canonicalUrl)) errors.push('Canonical source URL must use HTTPS.');
  if (!validIsoDate(source.lastVerifiedAt)) errors.push('A valid last-verified date is required.');
  if (source.effectiveDate != null && !validIsoDate(source.effectiveDate)) errors.push('Effective date must use YYYY-MM-DD or null.');
  if (source.publicationDate != null && !validPublicationDate(source.publicationDate)) {
    errors.push('Publication date must be an ISO date, year, year range, or null.');
  }
  if (!Array.isArray(source.changeHistory) || source.changeHistory.length === 0
    || source.changeHistory.some((entry) => !Number.isInteger(entry?.version) || !validIsoDate(entry?.changedAt) || !entry?.note?.trim())) {
    errors.push('A dated source change-history entry is required.');
  }
  return errors;
}

export function assessEnvironmentalSourceFreshness(source, asOf = new Date()) {
  const checkedAt = source?.lastVerifiedAt;
  if (!validIsoDate(checkedAt)) return { state: 'unknown', ageDays: null, needsReview: true };
  const verified = new Date(`${checkedAt}T00:00:00Z`);
  const ageDays = Math.floor((asOf.getTime() - verified.getTime()) / 86400000);
  if (ageDays < 0) return { state: 'future-dated', ageDays, needsReview: true };
  if (ageDays > SOURCE_REVIEW_MAX_AGE_DAYS) return { state: 'stale', ageDays, needsReview: true };
  return { state: 'current', ageDays, needsReview: false };
}

export function mergeEnvironmentalSources(existing = [], incoming = []) {
  const byId = new Map();
  for (const record of [...existing, ...incoming]) {
    if (!record?.id || validateEnvironmentalSource(record).length) continue;
    const previous = byId.get(record.id);
    if (!previous || Number(record.version || 0) > Number(previous.version || 0)) byId.set(record.id, record);
  }
  return [...byId.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function filterEnvironmentalSources(sources = CREMATORIUM_ENVIRONMENTAL_SOURCES, query = '') {
  const needle = String(query || '').trim().toLocaleLowerCase();
  if (!needle) return [...sources];
  return sources.filter((source) => [source.title, source.issuingAuthority, source.jurisdiction, source.summary, source.sourceType]
    .some((value) => String(value || '').toLocaleLowerCase().includes(needle)));
}

export function validateConcernDraft(draft = {}, asOf = new Date()) {
  const errors = [];
  if (!INDIAN_STATE_UT_OPTIONS.includes(draft.jurisdiction)) errors.push('Select a State or Union Territory.');
  if (!CONCERN_CATEGORIES.some(({ id }) => id === draft.category)) errors.push('Select a concern category.');
  if (draft.observedAt && !validIsoDate(draft.observedAt)) errors.push('Observation date must use YYYY-MM-DD.');
  if (draft.observedAt && validIsoDate(draft.observedAt) && Date.parse(`${draft.observedAt}T00:00:00Z`) > asOf.getTime()) {
    errors.push('Observation date cannot be in the future.');
  }
  if (draft.facilityLabel && String(draft.facilityLabel).length > 120) errors.push('Public facility label must be 120 characters or fewer.');
  if (draft.notes && String(draft.notes).length > 1000) errors.push('Notes must be 1000 characters or fewer.');
  return {
    valid: errors.length === 0,
    errors,
    sensitiveContentDetected: containsSensitivePII(`${draft.facilityLabel || ''} ${draft.notes || ''}`),
  };
}

export function getConcernRouting(category) {
  const pollutionCategories = new Set(['smoke', 'ash-waste', 'drainage']);
  const mayInvolveRegulator = pollutionCategories.has(category);
  return {
    status: 'confirm-with-authority',
    notice: 'This is a preparation aid. It does not decide which authority has jurisdiction or whether a rule was breached.',
    steps: [
      ...(mayInvolveRegulator ? [{
        label: 'Find the State Pollution Control Board or Pollution Control Committee',
        detail: 'Use the official CPCB directory, then confirm the current complaint channel and jurisdiction on the board or committee website.',
        sourceId: 'cpcb-spcb-pcc-directory',
      }] : []),
      {
        label: 'Confirm the facility-operating authority',
        detail: 'Check the facility or local-body publication for its current managing authority and published reporting channel.',
        href: '/crematorium-directory',
      },
    ],
  };
}

export function buildConcernPreparationSummary(draft = {}) {
  const validation = validateConcernDraft(draft);
  if (!validation.valid) return { ok: false, errors: validation.errors, text: '' };
  const category = CONCERN_CATEGORIES.find(({ id }) => id === draft.category);
  const notes = redactSensitiveText(String(draft.notes || ''));
  const facilityLabel = redactSensitiveText(String(draft.facilityLabel || ''));
  const selectedEvidence = Array.isArray(draft.evidence) ? draft.evidence : [];
  const evidenceLabels = selectedEvidence.map((id) => {
    const entry = [
      ['dated-observation', 'Dated observation notes'],
      ['public-notice', 'Relevant official notice or inspection record'],
      ['facility-reference', 'Public facility name or directory reference'],
      ['earlier-reference', 'Earlier complaint acknowledgement, if available'],
    ].find(([evidenceId]) => evidenceId === id);
    return entry?.[1] || 'Unrecognised evidence reference';
  });
  const sourceReferences = CREMATORIUM_ENVIRONMENTAL_SOURCES.map((source) =>
    `- ${source.title} — ${source.issuingAuthority}; published: ${source.publicationDate || 'not stated'}; effective: ${source.effectiveDate || 'not stated'}; last checked: ${source.lastVerifiedAt}; record status: ${source.bindingStatus}; ${source.canonicalUrl}`
  );
  const lines = [
    'Civic Help Setu — Crematorium and Burial Ground Environmental Concern Preparation',
    'Status: User-prepared draft. This has not been submitted or verified by an authority.',
    `Jurisdiction selected: ${draft.jurisdiction}`,
    `Concern category: ${category.id}`,
    `Observation date: ${draft.observedAt || 'Not supplied'}`,
    `Public facility label: ${facilityLabel || 'Not supplied'}`,
    `Preparation notes: ${notes || 'None supplied'}`,
    `Evidence references selected: ${evidenceLabels.length ? evidenceLabels.join('; ') : 'None selected'}`,
    '',
    'Before sharing: review this text and remove any details that could identify a bereaved family or disclose private information.',
    'Authority routing: confirm the responsible local authority and current submission channel from the official sources below. These general references do not establish jurisdiction for a specific facility.',
    'Official source references (each date is shown as recorded in this hub):',
    ...sourceReferences,
    '',
    'No allegation or finding of non-compliance is made by this preparation summary.',
  ];
  return { ok: true, errors: [], text: lines.join('\n'), sensitiveContentDetected: validation.sensitiveContentDetected };
}

export function redactPreparationSummaryText(value) {
  return redactSensitiveText(String(value || ''));
}

export function containsSensitivePreparationSummaryText(value) {
  return containsSensitivePII(String(value || ''));
}
