import {
  MARKET_AUCTION_SOURCES,
  MARKET_AUCTION_SCHEMA_VERSION,
  MARKET_SOURCE_REVIEW_DAYS,
  MARKET_STATES_UTS,
  MARKET_TOPICS,
  MARKET_TRANSPARENCY_DISCLOSURES,
  STATE_MARKET_RECORDS,
} from '../data/marketAuctionTransparencyData.js';
import { containsSensitivePII, redactSensitiveText } from './civicService3601Module.js';

const validIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const validHttpsUrl = (value) => {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
};
const nonEmptyString = (value) => typeof value === 'string' && Boolean(value.trim());
const validHistory = (history) => Array.isArray(history) && history.length > 0
  && history.every((item) => Number.isInteger(item?.version) && item.version > 0
    && validIsoDate(item?.changedAt) && nonEmptyString(item?.note));

export function validateMarketSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) return ['Source record must be an object.'];
  if (source.schemaVersion !== MARKET_AUCTION_SCHEMA_VERSION) errors.push('Source schema version is missing or unsupported.');
  if (typeof source.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source.id)) errors.push('Source ID must be a stable lowercase slug.');
  if (!nonEmptyString(source.title)) errors.push('Source title is required.');
  if (!nonEmptyString(source.issuingAuthority)) errors.push('Issuing authority is required.');
  if (!nonEmptyString(source.jurisdiction)) errors.push('Jurisdiction is required.');
  if (!nonEmptyString(source.authorityLevel) || !nonEmptyString(source.sourceType)) errors.push('Authority level and source type are required.');
  if (!nonEmptyString(source.recordStatus) || !nonEmptyString(source.bindingStatus) || !nonEmptyString(source.scopeNote)) errors.push('Source status, scope label, and scope note are required.');
  if (!nonEmptyString(source.summary)) errors.push('Source summary is required.');
  if (!validHttpsUrl(source.canonicalUrl)) errors.push('Canonical URL must use HTTPS.');
  if (!validIsoDate(source.lastVerifiedAt)) errors.push('A valid last-verified date is required.');
  if (source.publicationDate != null && !validIsoDate(source.publicationDate)) errors.push('Publication date must be YYYY-MM-DD or null.');
  if (source.effectiveDate != null && !validIsoDate(source.effectiveDate)) errors.push('Effective date must be YYYY-MM-DD or null.');
  if (!Number.isInteger(source.version) || source.version < 1) errors.push('Source version must be a positive integer.');
  if (!validHistory(source.changeHistory)) errors.push('Dated source change history is required.');
  return errors;
}

export function validateMarketDisclosure(record, sources = MARKET_AUCTION_SOURCES) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['Disclosure record must be an object.'];
  if (record.schemaVersion !== MARKET_AUCTION_SCHEMA_VERSION) errors.push('Disclosure schema version is missing or unsupported.');
  if (typeof record.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id)) errors.push('Disclosure ID must be a stable lowercase slug.');
  if (!MARKET_TOPICS.some(({ id }) => id === record.topic)) errors.push('Disclosure topic is not supported.');
  if (!nonEmptyString(record.title) || !nonEmptyString(record.plainLanguage)) errors.push('Disclosure title and explanation are required.');
  if (!nonEmptyString(record.jurisdiction) || !nonEmptyString(record.authorityLevel)) errors.push('Disclosure jurisdiction and authority scope are required.');
  if (!['verified-published', 'unverified'].includes(record.status)) errors.push('Disclosure status is not supported.');
  if (!nonEmptyString(record.bindingStatus)) errors.push('Disclosure scope/binding label is required.');
  if (!sources.some(({ id }) => id === record.sourceId)) errors.push('Disclosure must reference an included source.');
  if (!Number.isInteger(record.version) || record.version < 1) errors.push('Disclosure version must be a positive integer.');
  if (!validHistory(record.changeHistory)) errors.push('Dated disclosure change history is required.');
  return errors;
}

export function assessMarketSourceFreshness(source, asOf = new Date()) {
  if (!validIsoDate(source?.lastVerifiedAt)) return { state: 'unknown', ageDays: null, needsReview: true };
  const checkedAt = new Date(`${source.lastVerifiedAt}T00:00:00Z`);
  const ageDays = Math.floor((asOf.getTime() - checkedAt.getTime()) / 86400000);
  if (ageDays < 0) return { state: 'future-dated', ageDays, needsReview: true };
  if (ageDays > MARKET_SOURCE_REVIEW_DAYS) return { state: 'stale', ageDays, needsReview: true };
  return { state: 'current-review', ageDays, needsReview: false };
}

export function mergeMarketSources(existing = [], incoming = []) {
  const records = new Map();
  [...existing, ...incoming].forEach((source) => {
    if (!source?.id || validateMarketSource(source).length) return;
    const current = records.get(source.id);
    if (!current || source.version > current.version) records.set(source.id, source);
  });
  return [...records.values()].sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function searchMarketTransparencyRecords({
  query = '', topic = 'all', status = 'all', jurisdiction = 'all',
  records = [...MARKET_TRANSPARENCY_DISCLOSURES, ...STATE_MARKET_RECORDS],
} = {}) {
  const needle = String(query).trim().toLocaleLowerCase();
  return records.filter((record) => {
    if (topic !== 'all' && record.topic !== topic) return false;
    if (status !== 'all' && record.status !== status) return false;
    if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction && !String(record.jurisdiction || '').startsWith('India;')) return false;
    if (!needle) return true;
    const source = MARKET_AUCTION_SOURCES.find(({ id }) => id === record.sourceId);
    return [record.title, record.plainLanguage, record.jurisdiction, record.topic, source?.title, source?.issuingAuthority]
      .some((value) => String(value || '').toLocaleLowerCase().includes(needle));
  }).sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function getMarketJurisdictionStatus(stateOrUt, records = STATE_MARKET_RECORDS) {
  if (!MARKET_STATES_UTS.includes(stateOrUt)) {
    return { state: 'unsupported', jurisdiction: stateOrUt || null, records: [], explanation: 'Select an Indian State or Union Territory to check the coverage recorded by this hub.' };
  }
  const matching = records.filter((record) => record.jurisdiction === stateOrUt);
  if (!matching.length) {
    return { state: 'unknown', jurisdiction: stateOrUt, records: [], explanation: `No state or local market records have been verified in this hub for ${stateOrUt}. This does not mean no rules or notices exist.` };
  }
  return { state: 'available', jurisdiction: stateOrUt, records: matching, explanation: 'Only the linked, dated public records are shown; verify the current market notice with its issuing authority.' };
}

export function validateMarketObservation(draft = {}, asOf = new Date()) {
  const errors = [];
  if (!MARKET_STATES_UTS.includes(draft.jurisdiction)) errors.push('Select an Indian State or Union Territory.');
  if (!MARKET_TOPICS.some(({ id }) => id === draft.topic)) errors.push('Select a market transparency topic.');
  if (draft.observedAt && !validIsoDate(draft.observedAt)) errors.push('Observation date must be a valid YYYY-MM-DD date.');
  if (draft.observedAt && validIsoDate(draft.observedAt) && Date.parse(`${draft.observedAt}T00:00:00Z`) > asOf.getTime()) errors.push('Observation date cannot be in the future.');
  if (draft.notes != null && typeof draft.notes !== 'string') errors.push('Notes must be plain text.');
  if (draft.notes && String(draft.notes).length > 1000) errors.push('Notes must be 1000 characters or fewer.');
  const sensitiveContentDetected = containsSensitivePII(String(draft.notes || '')) || /\b(?:otp|password|passcode|pin)\b/i.test(String(draft.notes || ''));
  if (sensitiveContentDetected) errors.push('Remove personal identifiers, contact details, account information, or credentials.');
  return { valid: errors.length === 0, errors, sensitiveContentDetected };
}

export function buildMarketPreparationSummary(draft = {}) {
  const validation = validateMarketObservation(draft);
  if (!validation.valid) return { ok: false, errors: validation.errors, text: '' };
  const topic = MARKET_TOPICS.find(({ id }) => id === draft.topic);
  const jurisdictionStatus = getMarketJurisdictionStatus(draft.jurisdiction);
  const notes = redactSensitiveText(String(draft.notes || ''));
  const citations = MARKET_AUCTION_SOURCES.map((source) => `- ${source.title} — ${source.issuingAuthority}; publication: ${source.publicationDate || 'not stated'}; effective: ${source.effectiveDate || 'not stated'}; last verified: ${source.lastVerifiedAt}; status/scope: ${source.bindingStatus}; ${source.canonicalUrl}`);
  const checklist = Array.isArray(draft.checklist) ? draft.checklist : [];
  const coverageNote = jurisdictionStatus.state === 'available'
    ? `${jurisdictionStatus.records.length} state/local market record(s) are included for ${draft.jurisdiction}. Confirm the current notice and procedure with the issuing authority.`
    : `No state or local market records have been verified in this hub for ${draft.jurisdiction}. This does not mean no rules or notices exist. Confirm current local rules, fee schedule, auction notice, licence process, and reporting channel with the responsible official market authority.`;
  return {
    ok: true,
    errors: [],
    text: [
      'Civic Help Setu — Agricultural Market Auction and Trader Licence Preparation Summary',
      'Status: User-prepared draft. It has not been filed, verified, or sent to an authority.',
      `Jurisdiction selected: ${draft.jurisdiction}`,
      `Topic: ${topic.id}`,
      `Observation date: ${draft.observedAt || 'Not supplied'}`,
      `Factual notes: ${notes || 'None supplied'}`,
      '',
      'Preparation checklist (user-maintained):',
      ...checklist.map((item) => `- [${item.checked ? 'x' : ' '}] ${item.label}`),
      '',
      `Coverage note: ${coverageNote}`,
      'Do not treat an e-NAM platform statement as a state licence fee or a universal market-yard rule.',
      '',
      'Official source references (source publication/effective dates are shown where published):',
      ...citations,
      '',
      'No violation, eligibility decision, price guarantee, or legal outcome is asserted.',
    ].join('\n'),
  };
}
