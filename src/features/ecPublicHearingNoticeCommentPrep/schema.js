// eslint-disable-next-line no-control-regex -- rejecting control characters is intentional
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f]/;

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'parivesh.nic.in',
  'cpc.parivesh.nic.in',
  'environmentclearance.nic.in',
  'moef.gov.in',
  'cpcb.nic.in',
  'mpcb.gov.in',
  'kspcb.karnataka.gov.in',
  'tnpcb.gov.in',
  'gpcb.gujarat.gov.in',
  'kspcb.kerala.gov.in',
  'dpcc.delhi.gov.in',
  'greentribunal.gov.in',
  'indiacode.gov.in',
  'panchayat.gov.in',
  'tribal.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'rtionline.maharashtra.gov.in',
  'rtionline.karnataka.gov.in',
  'rtionline.tn.gov.in',
  'rtionline.delhi.gov.in',
]);

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const AUTHORITY_TIERS = Object.freeze(['central', 'state', 'district', 'local_body']);

export const PROJECT_CATEGORIES = Object.freeze(['cat_a', 'cat_b1', 'cat_b2', 'unknown']);

export const LOCAL_BODY_TYPES = Object.freeze(['gram_panchayat', 'urban_local_body', 'scheduled_pesa']);

export const WORKFLOW_TRACKS = Object.freeze([
  'notice_verification',
  'written_comment',
  'oral_statement',
  'corrigendum_postponement',
  'minutes_followup',
]);

export const DATA_QUALITY_STATES = Object.freeze([
  'complete',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'superseded',
]);

export const COMMENT_TOPICS = Object.freeze([
  'water',
  'air',
  'noise_vibration',
  'biodiversity_forest',
  'land_livelihood',
  'health_safety',
  'waste_traffic',
  'notice_procedure',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'broken_link',
  'outdated_rule',
  'wrong_authority',
  'conflicting_info',
  'missing_document',
  'accessibility_issue',
]);

/**
 * Strictly validates a YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Checks that a URL is HTTPS, has no embedded credentials/port, no control chars,
 * and belongs strictly to the curated ALLOWED_OFFICIAL_HOSTS list.
 */
export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const text = rawUrl.trim();
  if (!text || text.length > 2048 || CONTROL_CHAR_RE.test(text)) return false;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_OFFICIAL_HOSTS.includes(host);
  } catch {
    return false;
  }
}

/**
 * Validates an official source provenance record.
 */
export function validateOfficialSource(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing source title.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!AUTHORITY_TIERS.includes(record.tier)) errors.push('Invalid authority tier.');
  if (!record.geography || typeof record.geography !== 'string') errors.push('Missing geography.');
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (record.dataKind !== DATA_KINDS.OFFICIAL_REFERENCE) {
    errors.push('Official sources must declare dataKind="official_reference".');
  }
  if (!isAllowedOfficialUrl(record.sourceUrl)) {
    errors.push(`Disallowed or invalid official sourceUrl: ${record.sourceUrl}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (!DATA_QUALITY_STATES.includes(record.dataQuality)) {
    errors.push('Invalid dataQuality state.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a privacy-safe local comment preparation draft.
 */
export function validateCommentPrepDraft(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Please complete the comment preparation form.' } };
  }
  if (!draft.stateId || typeof draft.stateId !== 'string' || !draft.stateId.trim()) {
    fieldErrors.stateId = 'Select a State/UT (or Unlisted State/UT).';
  }
  if (!LOCAL_BODY_TYPES.includes(draft.localBodyType)) {
    fieldErrors.localBodyType = 'Select the local-body context.';
  }
  if (!PROJECT_CATEGORIES.includes(draft.projectCategory)) {
    fieldErrors.projectCategory = 'Select the project category (or Unknown).';
  }
  if (!COMMENT_TOPICS.includes(draft.topic)) {
    fieldErrors.topic = 'Select an impact or procedural topic.';
  }
  const docRef = typeof draft.documentRef === 'string' ? draft.documentRef.trim() : '';
  if (docRef.length < 3 || docRef.length > 200) {
    fieldErrors.documentRef = 'Name the official document (3–200 characters), e.g., Draft EIA Report or Hearing Notice.';
  }
  const pageOrSection = typeof draft.pageOrSection === 'string' ? draft.pageOrSection.trim() : '';
  if (!pageOrSection || pageOrSection.length > 80) {
    fieldErrors.pageOrSection = 'Add a page number, section, or annexure (up to 80 characters) so reviewers can locate it.';
  }
  const concern = typeof draft.concern === 'string' ? draft.concern.trim() : '';
  if (concern.length < 15) {
    fieldErrors.concern = 'Describe your factual concern in at least 15 characters.';
  } else if (concern.length > 1200) {
    fieldErrors.concern = 'Keep your concern summary within 1,200 characters.';
  }
  const question = typeof draft.question === 'string' ? draft.question.trim() : '';
  if (question.length > 800) {
    fieldErrors.question = 'Keep your clarifying question within 800 characters.';
  }
  if (draft.proposalRef && String(draft.proposalRef).trim().length > 80) {
    fieldErrors.proposalRef = 'Reference code must be 80 characters or fewer.';
  }
  if (draft.evidenceNote && String(draft.evidenceNote).trim().length > 600) {
    fieldErrors.evidenceNote = 'Keep your private evidence reference within 600 characters.';
  }
  if (!draft.privacyAck) {
    fieldErrors.privacyAck =
      'Confirm that drafts stay on this device and are not submitted to any government portal or authority.';
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/**
 * Validates a local correction-report draft for flagging outdated/broken/conflicting sources.
 */
export function validateCorrectionReport(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Please complete the correction report form.' } };
  }
  if (!draft.sourceId || typeof draft.sourceId !== 'string' || !draft.sourceId.trim()) {
    fieldErrors.sourceId = 'Choose the source or authority entry that needs review.';
  }
  if (!CORRECTION_ISSUE_TYPES.includes(draft.issueType)) {
    fieldErrors.issueType = 'Select the type of correction needed.';
  }
  const description = typeof draft.description === 'string' ? draft.description.trim() : '';
  if (description.length < 15) {
    fieldErrors.description = 'Describe what looks outdated, broken, or conflicting (at least 15 characters).';
  } else if (description.length > 600) {
    fieldErrors.description = 'Keep the description within 600 characters.';
  }
  if (draft.evidenceUrl && draft.evidenceUrl.trim()) {
    if (!isAllowedOfficialUrl(draft.evidenceUrl)) {
      fieldErrors.evidenceUrl =
        'Provide an HTTPS link from an approved official .gov.in or .nic.in portal, or leave this blank.';
    }
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}
