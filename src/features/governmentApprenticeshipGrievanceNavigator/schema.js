/**
 * @file schema.js
 * @description Strict validation schemas for the Government Apprenticeship
 * Contract and Stipend Grievance Navigator (#7300). Enforces real calendar
 * ISO dates, allowlisted HTTPS official authority URLs, bounded enums, and
 * normalized state structures for both citizen and local-admin workflows.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'apprenticeshipindia.gov.in',
  'nats.education.gov.in',
  'education.gov.in',
  'msde.gov.in',
  'dgt.gov.in',
  'indiacode.gov.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'skillindiadigital.gov.in',
  'ncvet.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'labour.gov.in',
  'samadhan.labour.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'bopter.gov.in',
  'boatwr.education.gov.in',
  'boat-srp.com',
  'boatnr.org',
  'rdsdemaharashtra.dgt.gov.in',
  'rdsdetamilnadu.dgt.gov.in',
  'rdsdekarnataka.dgt.gov.in',
  'rdsdeuttarpradesh.dgt.gov.in',
  'dvet.gov.in',
  'grievanceredressal.dvet.gov.in',
  'mahaswayam.gov.in',
  'sewayojan.up.nic.in',
  'services.india.gov.in',
  'india.gov.in',
]);

export const VALID_TRACK_IDS = Object.freeze([
  'registration',
  'contract_verification',
  'stipend_discrepancy',
  'training_provider_complaint',
  'completion_certification',
]);

export const VALID_STATUS_IDS = Object.freeze([
  'naps_designated',
  'nats_graduate_diploma',
  'state_linked_scheme',
  'unregistered_or_employee',
]);

export const VALID_PROVIDER_TYPES = Object.freeze([
  'employer_direct',
  'basic_training_provider',
  'third_party_aggregator',
  'government_iti_college',
]);

export const VALID_FRESHNESS_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'conflicting',
  'missing',
  'expired',
  'unavailable',
]);

export const VALID_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const VALID_JURISDICTION_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const VALID_GAP_REPORT_TYPES = Object.freeze([
  'broken_or_moved_url',
  'outdated_stipend_or_rule',
  'missing_state_authority',
  'conflicting_information',
  'expired_notice',
  'accessibility_or_clarity',
]);

export const VALID_REVIEW_STATUSES = Object.freeze([
  'open',
  'reviewed',
  'resolved',
  'dismissed',
]);

export const VALID_FOLLOW_UP_STATUSES = Object.freeze([
  'planned',
  'submitted_externally',
  'awaiting_response',
  'escalated',
  'closed',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1950 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [y1, m1, d1] = fromDate.split('-').map(Number);
  const [y2, m2, d2] = toDate.split('-').map(Number);
  const start = Date.UTC(y1, m1 - 1, d1);
  const end = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((end - start) / 86400000);
}

export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string') return false;
  const clean = hostname.trim().toLowerCase().replace(/^www\./, '');
  if (!clean) return false;
  return ALLOWED_OFFICIAL_HOSTS.some((allowed) => {
    const base = allowed.toLowerCase().replace(/^www\./, '');
    return clean === base || clean.endsWith(`.${base}`);
  });
}

export function validateOfficialHttpsUrl(rawUrl, { allowNull = false } = {}) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') {
    if (allowNull) return { valid: true, url: null, error: null };
    return { valid: false, url: null, error: 'URL is required.' };
  }
  if (typeof rawUrl !== 'string') {
    return { valid: false, url: null, error: 'URL must be a string.' };
  }
  const trimmed = rawUrl.trim();
  // eslint-disable-next-line no-control-regex -- rejecting control characters is intentional
  if (trimmed.length > 2048 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return { valid: false, url: null, error: 'URL contains invalid control characters.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, url: null, error: 'Enter a complete official HTTPS URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, url: null, error: 'Only HTTPS official portal URLs are accepted.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, url: null, error: 'URLs with embedded credentials are not allowed.' };
  }
  if (!isAllowedOfficialHost(parsed.hostname)) {
    return {
      valid: false,
      url: null,
      error: `Host "${parsed.hostname}" is not in the allowlisted official apprenticeship domains.`,
    };
  }
  return { valid: true, url: parsed.href, error: null };
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string' || !/^[a-z0-9_-]{3,64}$/i.test(record.id)) {
    errors.push('Invalid or missing source id.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 4) {
    errors.push('Source title must be at least 4 characters.');
  }
  if (!record.authority || typeof record.authority !== 'string' || record.authority.trim().length < 3) {
    errors.push('Issuing authority is required.');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string' || record.jurisdiction.trim().length < 3) {
    errors.push('Jurisdiction label is required.');
  }
  if (!VALID_JURISDICTION_TIERS.includes(record.tier)) {
    errors.push(`Invalid jurisdiction tier: ${record.tier}`);
  }
  if (!VALID_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${record.freshnessState}`);
  }
  if (!VALID_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${record.lastVerifiedDate}`);
  }
  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push(`Invalid publishedAt: ${record.publishedAt}`);
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push(`Invalid effectiveDate: ${record.effectiveDate}`);
  }
  if (record.expiresOn !== null && record.expiresOn !== undefined && !isValidIsoDate(record.expiresOn)) {
    errors.push(`Invalid expiresOn: ${record.expiresOn}`);
  }
  const allowNullUrl = ['missing', 'unavailable'].includes(record.freshnessState);
  const urlCheck = validateOfficialHttpsUrl(record.sourceUrl, { allowNull: allowNullUrl });
  if (!urlCheck.valid) {
    errors.push(urlCheck.error);
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
    errors.push('ruleVersion is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateStipendCheckInput(input = {}) {
  const errors = {};
  const raw = String(input.monthlyPaidInr ?? '').trim();
  if (raw === '') {
    return { valid: false, errors: { monthlyPaidInr: 'Enter the monthly stipend amount received (0 or higher).' }, value: null };
  }
  const amount = Number(raw);
  if (!Number.isFinite(amount) || Number.isNaN(amount)) {
    errors.monthlyPaidInr = 'Enter a valid numeric amount in INR.';
  } else if (amount < 0) {
    errors.monthlyPaidInr = 'Amount cannot be negative.';
  } else if (amount > 200000) {
    errors.monthlyPaidInr = 'Amount exceeds the sanity cap (₹2,00,000/month) for reference checks.';
  }
  const sanctionedLeaveDays = input.sanctionedLeaveDeducted === '' || input.sanctionedLeaveDeducted === undefined
    ? 0
    : Number(input.sanctionedLeaveDeducted);
  if (!Number.isFinite(sanctionedLeaveDays) || sanctionedLeaveDays < 0 || sanctionedLeaveDays > 31) {
    errors.sanctionedLeaveDeducted = 'Leave days deducted must be between 0 and 31.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: Object.keys(errors).length === 0
      ? { monthlyPaidInr: Math.round(amount), sanctionedLeaveDeducted: Math.round(sanctionedLeaveDays) }
      : null,
  };
}

export function validateGapReportInput(input = {}) {
  const errors = {};
  if (!VALID_GAP_REPORT_TYPES.includes(input.reportType)) {
    errors.reportType = 'Select a valid issue category.';
  }
  const scope = String(input.scopeLabel ?? '').trim();
  if (scope.length < 3 || scope.length > 160) {
    errors.scopeLabel = 'Describe the affected State/UT, track, or authority (3–160 characters).';
  }
  const summary = String(input.summary ?? '').trim();
  if (summary.length < 15 || summary.length > 1200) {
    errors.summary = 'Provide a factual, personal-data-free summary (15–1200 characters).';
  }
  const rawUrl = String(input.officialUrl ?? '').trim();
  if (rawUrl) {
    const check = validateOfficialHttpsUrl(rawUrl, { allowNull: false });
    if (!check.valid) errors.officialUrl = check.error;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAdminOverrideInput(input = {}) {
  const errors = {};
  if (!input.sourceId || typeof input.sourceId !== 'string') {
    errors.sourceId = 'Select a source record to maintain.';
  }
  const authority = String(input.authority ?? '').trim();
  if (authority.length < 3 || authority.length > 180) {
    errors.authority = 'Authority name must be 3–180 characters.';
  }
  const jurisdiction = String(input.jurisdiction ?? '').trim();
  if (jurisdiction.length < 3 || jurisdiction.length > 160) {
    errors.jurisdiction = 'Jurisdiction must be 3–160 characters.';
  }
  const ruleVersion = String(input.ruleVersion ?? '').trim();
  if (ruleVersion.length < 2 || ruleVersion.length > 120) {
    errors.ruleVersion = 'Rule/notice version must be 2–120 characters.';
  }
  if (!VALID_FRESHNESS_STATES.includes(input.freshnessState)) {
    errors.freshnessState = 'Choose a valid verification status.';
  }
  const allowNullUrl = ['missing', 'unavailable'].includes(input.freshnessState);
  const urlCheck = validateOfficialHttpsUrl(input.sourceUrl ?? '', { allowNull: allowNullUrl });
  if (!urlCheck.valid) errors.sourceUrl = urlCheck.error;

  const verifiedDate = String(input.lastVerifiedDate ?? '').trim();
  if (verifiedDate && !isValidIsoDate(verifiedDate)) {
    errors.lastVerifiedDate = 'Use a real calendar date in YYYY-MM-DD format.';
  }
  const expiresOn = String(input.expiresOn ?? '').trim();
  if (expiresOn && !isValidIsoDate(expiresOn)) {
    errors.expiresOn = 'Expiry date must be a real calendar date in YYYY-MM-DD format.';
  }
  const notes = String(input.notes ?? '').trim();
  if (notes.length < 5 || notes.length > 800) {
    errors.notes = 'Provide a brief disclosure note (5–800 characters).';
  }
  const actorLabel = String(input.actorLabel ?? '').trim();
  if (actorLabel.length < 2 || actorLabel.length > 80) {
    errors.actorLabel = 'Enter a non-PII maintainer role label (e.g., Catalog Reviewer).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateFollowUpEntry(input = {}) {
  const errors = {};
  const actionDate = String(input.actionDate ?? '').trim();
  if (!isValidIsoDate(actionDate)) {
    errors.actionDate = 'Enter a valid calendar date (YYYY-MM-DD).';
  }
  const channel = String(input.channel ?? '').trim();
  if (channel.length < 3 || channel.length > 120) {
    errors.channel = 'Enter the authority or portal channel (3–120 characters).';
  }
  if (!VALID_FOLLOW_UP_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid follow-up status.';
  }
  const note = String(input.note ?? '').trim();
  if (note.length < 5 || note.length > 600) {
    errors.note = 'Add a short, non-PII summary (5–600 characters).';
  }
  const nextFollowUpDate = String(input.nextFollowUpDate ?? '').trim();
  if (nextFollowUpDate && !isValidIsoDate(nextFollowUpDate)) {
    errors.nextFollowUpDate = 'Next follow-up date must be valid YYYY-MM-DD or left blank.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function createDefaultNavigatorState() {
  return {
    schemaVersion: 1,
    storageConsent: false,
    lang: 'en',
    trackId: 'stipend_discrepancy',
    statusId: 'naps_designated',
    stateId: 'maharashtra',
    providerType: 'employer_direct',
    areaType: 'urban',
    flags: {
      safetyRisk: false,
      minorUnder18: false,
      retaliationRisk: false,
      feeOrOtpScam: false,
      stipendUnpaidOrDelayed: true,
    },
    qualificationBandId: 'iti_certificate',
    checkedEvidenceIds: [],
    followUpEntries: [],
    gapReports: [],
    adminOverrides: {},
    adminAuditLog: [],
  };
}

export function normalizeNavigatorState(raw) {
  const defaults = createDefaultNavigatorState();
  if (!raw || typeof raw !== 'object') return defaults;
  const rawFlags = raw.flags && typeof raw.flags === 'object' ? raw.flags : {};
  return {
    schemaVersion: 1,
    storageConsent: raw.storageConsent === true,
    lang: raw.lang === 'hi' ? 'hi' : 'en',
    trackId: VALID_TRACK_IDS.includes(raw.trackId) ? raw.trackId : defaults.trackId,
    statusId: VALID_STATUS_IDS.includes(raw.statusId) ? raw.statusId : defaults.statusId,
    stateId: typeof raw.stateId === 'string' && raw.stateId.trim() ? raw.stateId.trim() : defaults.stateId,
    providerType: VALID_PROVIDER_TYPES.includes(raw.providerType) ? raw.providerType : defaults.providerType,
    areaType: raw.areaType === 'rural' ? 'rural' : 'urban',
    flags: {
      safetyRisk: Boolean(rawFlags.safetyRisk),
      minorUnder18: Boolean(rawFlags.minorUnder18),
      retaliationRisk: Boolean(rawFlags.retaliationRisk),
      feeOrOtpScam: Boolean(rawFlags.feeOrOtpScam),
      stipendUnpaidOrDelayed: Boolean(rawFlags.stipendUnpaidOrDelayed),
    },
    qualificationBandId:
      typeof raw.qualificationBandId === 'string' && raw.qualificationBandId.trim()
        ? raw.qualificationBandId.trim()
        : defaults.qualificationBandId,
    checkedEvidenceIds: Array.isArray(raw.checkedEvidenceIds)
      ? Array.from(new Set(raw.checkedEvidenceIds.filter((id) => typeof id === 'string').slice(0, 80)))
      : [],
    followUpEntries: Array.isArray(raw.followUpEntries) ? raw.followUpEntries.slice(0, 50) : [],
    gapReports: Array.isArray(raw.gapReports) ? raw.gapReports.slice(0, 50) : [],
    adminOverrides:
      raw.adminOverrides && typeof raw.adminOverrides === 'object' && !Array.isArray(raw.adminOverrides)
        ? raw.adminOverrides
        : {},
    adminAuditLog: Array.isArray(raw.adminAuditLog) ? raw.adminAuditLog.slice(0, 100) : [],
  };
}
