import {
  AGRI_PROCUREMENT_SCHEMA_VERSION,
  AGRI_PROCUREMENT_SOURCES,
  AGRI_SOURCE_REVIEW_DAYS,
  AGRI_STATES_UTS,
  PROCUREMENT_CHANNELS,
  PROCUREMENT_DISPUTE_TYPES,
  PROCUREMENT_EVIDENCE,
  PROCUREMENT_EVENT_TYPES,
  PROCUREMENT_WORKFLOW_STATES,
} from '../data/agriculturalProcurementDisputeData.js';
import { containsSensitivePII, redactSensitiveText } from './civicService3601Module.js';

/** @typedef {'regulated-market'|'public-procurement'|'private-buyer'|'unknown'} ProcurementChannel */
/** @typedef {'weighment'|'quality'|'deduction'|'payment'|'records'} ProcurementDisputeType */
/** @typedef {{id:string, channel:ProcurementChannel, type:ProcurementDisputeType, state:string, notes:string, observedAt:string, evidenceIds:string[], events:Array<{id:string,date:string,type:string,note:string}>, workflowState:string}} ProcurementDisputeDraft */

const isIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};
const nonEmpty = (value) => typeof value === 'string' && Boolean(value.trim());
const validUrl = (value) => {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
};
const validHistory = (value) => Array.isArray(value) && value.length > 0
  && value.every((item) => Number.isInteger(item?.version) && item.version > 0 && isIsoDate(item.changedAt) && nonEmpty(item.note));
const containsCredentialText = (value) => /\b(?:otp|password|passcode|pin|cvv|ifsc|upi)\b/i.test(value);

export function validateProcurementSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) return ['Source record must be an object.'];
  if (source.schemaVersion !== AGRI_PROCUREMENT_SCHEMA_VERSION) errors.push('Source schema version is missing or unsupported.');
  if (typeof source.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source.id)) errors.push('Source ID must be a stable lowercase slug.');
  for (const field of ['title', 'issuingAuthority', 'jurisdiction', 'authorityLevel', 'sourceType', 'ruleType', 'summary', 'scopeNote']) {
    if (!nonEmpty(source[field])) errors.push(`${field} is required.`);
  }
  if (!validUrl(source.canonicalUrl)) errors.push('Source URL must use HTTPS.');
  if (!isIsoDate(source.lastVerifiedAt)) errors.push('A valid last-verified date is required.');
  if (source.publicationDate != null && !isIsoDate(source.publicationDate)) errors.push('Publication date must be YYYY-MM-DD or null.');
  if (source.effectiveDate != null && !isIsoDate(source.effectiveDate)) errors.push('Effective date must be YYYY-MM-DD or null.');
  if (!Number.isInteger(source.version) || source.version < 1) errors.push('Source version must be a positive integer.');
  if (!Array.isArray(source.channels) || source.channels.some((channel) => !PROCUREMENT_CHANNELS.some(({ id }) => id === channel))) errors.push('Source channel mapping is invalid.');
  if (!validHistory(source.changeHistory)) errors.push('Dated source change history is required.');
  return errors;
}

export function assessProcurementSourceFreshness(source, asOf = new Date()) {
  if (!isIsoDate(source?.lastVerifiedAt)) return { state: 'unknown', ageDays: null, needsReview: true };
  const days = Math.floor((asOf.getTime() - Date.parse(`${source.lastVerifiedAt}T00:00:00Z`)) / 86400000);
  if (days < 0) return { state: 'future-dated', ageDays: days, needsReview: true };
  if (days > AGRI_SOURCE_REVIEW_DAYS) return { state: 'stale', ageDays: days, needsReview: true };
  return { state: 'current-review', ageDays: days, needsReview: false };
}

export function mergeProcurementSources(existing = [], incoming = []) {
  const byId = new Map();
  [...existing, ...incoming].forEach((source) => {
    if (validateProcurementSource(source).length) return;
    const prior = byId.get(source.id);
    if (!prior || source.version > prior.version) byId.set(source.id, source);
  });
  return [...byId.values()].sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function searchProcurementSources({ query = '', channel = 'all', sources = AGRI_PROCUREMENT_SOURCES } = {}) {
  const needle = String(query).trim().toLocaleLowerCase();
  return sources.filter((source) => {
    if (channel !== 'all' && !source.channels.includes(channel)) return false;
    if (!needle) return true;
    return [source.title, source.issuingAuthority, source.jurisdiction, source.summary, source.scopeNote, source.ruleType]
      .some((value) => String(value || '').toLocaleLowerCase().includes(needle));
  }).sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function routeProcurementDispute({ channel = 'unknown', state = '', fciCmrRiceMiller = false } = {}) {
  const supportedChannel = PROCUREMENT_CHANNELS.some(({ id }) => id === channel);
  const supportedState = AGRI_STATES_UTS.includes(state);
  const sourceIds = [];
  const guidance = [];
  if (channel === 'regulated-market') {
    sourceIds.push('enam-trader-information', 'enam-market-integration-faq');
    guidance.push('Check the dated notice or records published by the market or committee involved; this hub has no verified state or local market directory.');
  } else if (channel === 'public-procurement') {
    sourceIds.push('cpgrams-public-grievance');
    guidance.push('Use the procurement agency’s current notice or its published grievance route. CPGRAMS scope and exclusions must be checked before use.');
    if (fciCmrRiceMiller) sourceIds.push('fci-cmr-rice-miller-notice');
  } else if (channel === 'private-buyer') {
    guidance.push('Review the written transaction terms and the buyer’s published contact route. This hub does not identify a public authority or decide contract rights.');
  } else {
    guidance.push('The transaction channel is not identified. Confirm whether the records concern a regulated market, public procurement agency, or private buyer before choosing a route.');
  }
  return {
    channel: supportedChannel ? channel : 'unknown',
    jurisdiction: supportedState ? state : null,
    jurisdictionState: supportedState ? 'unknown-local-route' : 'unsupported-or-missing',
    sourceIds: [...new Set(sourceIds)],
    guidance,
    explanation: supportedState
      ? `No state-specific grievance route is verified in this workspace for ${state}; the source links below are limited to their stated scope.`
      : 'Choose a State/UT to see the jurisdiction label. No local authority is inferred from an incomplete location.',
  };
}

export function validateProcurementDraft(draft = {}) {
  const errors = [];
  if (!AGRI_STATES_UTS.includes(draft.state)) errors.push('Select an Indian State or Union Territory.');
  if (!PROCUREMENT_CHANNELS.some(({ id }) => id === draft.channel)) errors.push('Select a procurement channel.');
  if (!PROCUREMENT_DISPUTE_TYPES.some(({ id }) => id === draft.type)) errors.push('Select a dispute topic.');
  if (draft.observedAt && !isIsoDate(draft.observedAt)) errors.push('Observation date must be a valid YYYY-MM-DD date.');
  if (draft.notes != null && typeof draft.notes !== 'string') errors.push('Notes must be plain text.');
  if (String(draft.notes || '').length > 1500) errors.push('Notes must be 1,500 characters or fewer.');
  if (draft.districtOrMarket != null && (typeof draft.districtOrMarket !== 'string' || draft.districtOrMarket.length > 160)) errors.push('District/market label must be 160 characters or fewer.');
  const eventList = Array.isArray(draft.events) ? draft.events : [];
  if (eventList.length > 20) errors.push('Keep the timeline to 20 events or fewer.');
  eventList.forEach((event, index) => {
    if (!event || !isIsoDate(event.date)) errors.push(`Timeline item ${index + 1} needs a valid date.`);
    if (!PROCUREMENT_EVENT_TYPES.includes(event?.type)) errors.push(`Timeline item ${index + 1} has an unsupported event type.`);
    if (typeof event?.note !== 'string' || event.note.length > 1000) errors.push(`Timeline item ${index + 1} notes must be 1,000 characters or fewer.`);
  });
  const evidenceIds = Array.isArray(draft.evidenceIds) ? draft.evidenceIds : [];
  if (evidenceIds.some((id) => !PROCUREMENT_EVIDENCE.some((item) => item.id === id))) errors.push('Evidence checklist contains an unsupported item.');
  if (draft.workflowState && !Object.hasOwn(PROCUREMENT_WORKFLOW_STATES, draft.workflowState)) errors.push('Workflow state is not supported.');
  const fields = draft.recordDetails || {};
  for (const field of ['quantityOnRecord', 'quantityObserved', 'amountShown', 'amountReceived']) {
    if (fields[field] !== '' && fields[field] != null && (!Number.isFinite(Number(fields[field])) || Number(fields[field]) < 0)) {
      errors.push(`${field} must be a non-negative number or blank.`);
    }
  }
  if (fields.expectedPaymentDate && !isIsoDate(fields.expectedPaymentDate)) errors.push('Expected date shown on a record must be a valid YYYY-MM-DD date.');
  if (fields.paymentDate && !isIsoDate(fields.paymentDate)) errors.push('Payment date shown on a record must be a valid YYYY-MM-DD date.');
  for (const field of ['qualityReason', 'deductionLabel']) {
    if (fields[field] != null && (typeof fields[field] !== 'string' || fields[field].length > 500)) errors.push(`${field} must be text of 500 characters or fewer.`);
  }
  const privateText = [draft.notes || '', draft.districtOrMarket || '', fields.qualityReason || '', fields.deductionLabel || '', ...eventList.map((event) => event?.note || '')].join('\n');
  const sensitiveContentDetected = containsSensitivePII(privateText) || containsCredentialText(privateText);
  if (sensitiveContentDetected) errors.push('Remove personal identifiers, account details, contact details, and credentials from the notes.');
  return { valid: errors.length === 0, errors, sensitiveContentDetected };
}

const transitions = Object.freeze({
  draft: { prepare: 'prepared' },
  prepared: { edit: 'draft', markContacted: 'user-marked-contacted' },
  'user-marked-contacted': { logResponse: 'response-recorded', edit: 'draft' },
  'response-recorded': { markContacted: 'user-marked-contacted', close: 'closed-by-user', edit: 'draft' },
  'closed-by-user': { reopen: 'draft' },
});

export function transitionProcurementWorkflow(state = 'draft', action) {
  const next = transitions[state]?.[action];
  return next
    ? { ok: true, state: next }
    : { ok: false, state, error: `Action ${action} is not allowed from workflow state ${state}.` };
}

export function buildProcurementDisputeSummary(draft = {}) {
  const validation = validateProcurementDraft(draft);
  if (!validation.valid) return { ok: false, errors: validation.errors, text: '' };
  const route = routeProcurementDispute(draft);
  const sources = route.sourceIds.map((id) => AGRI_PROCUREMENT_SOURCES.find((source) => source.id === id)).filter(Boolean);
  const topic = PROCUREMENT_DISPUTE_TYPES.find(({ id }) => id === draft.type);
  const channel = PROCUREMENT_CHANNELS.find(({ id }) => id === draft.channel);
  const events = [...(draft.events || [])].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  const citations = sources.length
    ? sources.map((source) => `- ${source.title} — ${source.issuingAuthority}; publication date: ${source.publicationDate || 'not stated'}; effective date: ${source.effectiveDate || 'not stated'}; last verified: ${source.lastVerifiedAt}; scope: ${source.scopeNote}; ${source.canonicalUrl}`)
    : ['- No source-specific local or private-buyer route is verified in this workspace. Confirm the correct route from the current official notice or written terms.'];
  const notes = redactSensitiveText(String(draft.notes || ''));
  const recordDetails = draft.recordDetails || {};
  const evidence = PROCUREMENT_EVIDENCE.filter((item) => (draft.evidenceIds || []).includes(item.id));
  return {
    ok: true,
    errors: [],
    route,
    text: [
      'Civic Help Setu — Agricultural Procurement Dispute Preparation Summary',
      'Status: User-prepared notes for review. This summary has not been filed, verified, or sent.',
      `Jurisdiction entered by user: ${draft.state}`,
      `District/market label entered by user: ${draft.districtOrMarket || 'Not supplied'}`,
      `Transaction channel entered by user: ${channel.id}`,
      `Issue category entered by user: ${topic.id}`,
      `Observation date entered by user: ${draft.observedAt || 'Not supplied'}`,
      `Worksheet state: ${draft.workflowState || 'draft'} (user-maintained; not an authority status)`,
      `Factual notes entered by user: ${notes || 'None supplied'}`,
      `Quantity on record (user entered): ${recordDetails.quantityOnRecord || 'Not supplied'}`,
      `Quantity observed (user entered): ${recordDetails.quantityObserved || 'Not supplied'}`,
      `Quality explanation copied by user: ${redactSensitiveText(recordDetails.qualityReason || '') || 'Not supplied'}`,
      `Deduction label copied by user: ${redactSensitiveText(recordDetails.deductionLabel || '') || 'Not supplied'}`,
      `Amount shown on record (user entered): ${recordDetails.amountShown || 'Not supplied'}`,
      `Amount received (user entered): ${recordDetails.amountReceived || 'Not supplied'}`,
      `Expected payment date shown on record (user entered): ${recordDetails.expectedPaymentDate || 'Not supplied'}`,
      `Payment date shown on record (user entered): ${recordDetails.paymentDate || 'Not supplied'}`,
      '',
      'Evidence checklist (checked items are user-reported; no documents were uploaded):',
      ...PROCUREMENT_EVIDENCE.map((item) => `- [${evidence.some(({ id }) => id === item.id) ? 'x' : ' '}] ${item.label}`),
      '',
      'User-entered chronology:',
      ...(events.length ? events.map((event) => `- ${event.date} — ${event.type}: ${redactSensitiveText(event.note || '') || 'No note supplied'}`) : ['- No timeline events supplied.']),
      '',
      'Route guidance:',
      ...route.guidance.map((item) => `- ${item}`),
      `- ${route.explanation}`,
      '- Ask which current notice, written term, or record describes the process that applies to this transaction.',
      '- Ask for the source and calculation basis for any recorded weighment, quality result, deduction, or payment entry that needs clarification.',
      '- Ask whether an acknowledgement or review route applies and where that procedure is currently published.',
      'No fee, quality standard, payment deadline, deduction legality, entitlement, or dispute outcome is determined here.',
      '',
      'Official source references (dates shown only where the source states them):',
      ...citations,
      '',
      'Review and confirm every user-entered detail and source scope before sharing. External action is user-controlled; no application or grievance was submitted.',
    ].join('\n'),
  };
}
