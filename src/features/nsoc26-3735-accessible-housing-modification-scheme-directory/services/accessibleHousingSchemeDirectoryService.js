//
// Accessible Housing Modification and Home-Retrofit Assistance Scheme Directory
// Feature #3735 | Level 3 Implementation
//
// Pure service functions for the accessible housing modification scheme directory.
// These take and return plain state ({ records: [] }), so the same rules run in
// the browser (localStorage) and in the serverless handler.
//
// Design notes
//  - The pure functions here take and return plain state ({ records: [] }), so the same rules run
//    in the browser and in the serverless handler.
//  - Only an admin may create, edit, publish, withdraw or delete an entry.
//  - Nothing is invented. Seed entries are clearly synthetic examples labelled as such.
//  - Sensitive information is not exposed in public views or analytics.
//  - Users can understand where information came from and when it was last verified.
//  - Schemes are jurisdiction-aware; never conflate PMAY housing allocation with retrofit funding.
//
// @see https://github.com/GoldRay19/Civic-Help-Setu/issues/3735
//

import { safeHttpUrl } from '../../utils/safeContent.js';

export const ACCESSIBLE_HOUSING_SCHEME_STORAGE_KEY = 'civicbridge_accessible_housing_scheme_directory_v1';

/** Verification status values. */
export const STATUS_VALUES = {
  ACTIVE: 'active',
  EXPIRED: 'expired',
  PAUSED: 'paused',
  UNAVAILABLE: 'unavailable',
  VERIFIED: 'verified',
  UNVERIFIED: 'unverified',
  WITHDRAWN: 'withdrawn',
};

/** A scheme not re-verified within this many days is shown with a re-verification warning. */
export const SCHEME_VERIFICATION_MAX_AGE_DAYS = 180;

/** Maximum number of records stored. */
export const MAX_RECORDS = 200;

/** Thrown for anything the caller should show to the editor as a message. */
export class DirectoryError extends Error {
  constructor(message, code = 'ERR_VALIDATION', details = []) {
    super(message);
    this.name = 'DirectoryError';
    this.code = code;
    this.details = details;
  }
}

/** Digits only, used for ID generation. */
export const normalizeId = (value) => String(value || '').replace(/\D/g, '');

/** Cleans an editor's input into the stored shape. Does not validate. */
export const normalizeSchemeInput = (input = {}) => ({
  name: typeof input.name === 'string' ? input.name.trim() : '',
  authority: typeof input.authority === 'string' ? input.authority.trim() : '',
  modificationType: typeof input.modificationType === 'string' ? input.modificationType.trim() : '',
  eligibleApplicants: Array.isArray(input.eligibleApplicants) ? input.eligibleApplicants.map((s) => String(s).trim()).filter((s) => s) : [],
  propertyTenure: typeof input.propertyTenure === 'string' ? input.propertyTenure.trim() : '',
  approvedWorks: Array.isArray(input.approvedWorks) ? input.approvedWorks.map((s) => String(s).trim()).filter((s) => s) : [],
  inspectionRequired: typeof input.inspectionRequired === 'boolean' ? input.inspectionRequired : false,
  inspectionDescription: typeof input.inspectionDescription === 'string' ? input.inspectionDescription.trim() : '',
  reimbursementProcess: typeof input.reimbursementProcess === 'string' ? input.reimbursementProcess.trim() : '',
  effectiveDate: typeof input.effectiveDate === 'string' ? input.effectiveDate.trim() : '',
  jurisdiction: typeof input.jurisdiction === 'string' ? input.jurisdiction.trim() : '',
  isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
  lastVerifiedAt: typeof input.lastVerifiedAt === 'string' ? input.lastVerifiedAt.trim() : '',
  sourceUrl: typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '',
  synthetic: false,
  version: 1,
});

/**
 * Derives a status label from the isActive and verification state.
 * Used by the UI to display a clear, colour-coded badge.
 */
export const deriveStatusLabel = (isActive, verificationStatus) => {
  if (verificationStatus === 'verified' && isActive) return 'active';
  if (verificationStatus === 'expired') return 'expired';
  if (verificationStatus === 'paused') return 'paused';
  if (verificationStatus === 'unavailable') return 'unavailable';
  if (verificationStatus === 'unverified') return 'unverified';
  return isActive ? 'active' : 'unverified';
};

/** 'verified' | 'stale' | 'unverified' for a scheme record at `now`. */
export const getSchemeVerificationStatus = (record, now = new Date()) => {
  const verified = record?.lastVerifiedAt ? new Date(record.lastVerifiedAt) : null;
  const sourceOk = safeHttpUrl(record?.sourceUrl);
  if (!verified || !sourceOk) return 'unverified';
  // If verification date is in the future, treat as unverified
  if (verified.getTime() > now.getTime()) return 'unverified';
  const ageDays = Math.floor((now.getTime() - verified.getTime()) / 86400000);
  if (ageDays > SCHEME_VERIFICATION_MAX_AGE_DAYS) return 'stale';
  return 'verified';
};

/** Small synthetic starter data so the page is not empty. Replace through the editor. */
export const createSeedState = (now = new Date('2026-12-01T00:00:00Z')) => {
  const at = now.toISOString();
  const makeId = (prefix) => `${prefix}_${normalizeId(at)}_${Math.random().toString(36).slice(2, 8)}`;

  // Sample scheme - ramp modification
  const makeScheme = (id, over) => ({
    id,
    state: STATUS_VALUES.ACTIVE,
    synthetic: true,
    version: 1,
    createdAt: at,
    updatedAt: at,
    name: 'National Accessibility Ramp Scheme',
    authority: 'Ministry of Social Justice and Empowerment',
    modificationType: 'ramp',
    eligibleApplicants: ['senior-citizens', 'persons-with-disabilities'],
    propertyTenure: 'owners',
    approvedWorks: ['ramp-installation', 'graded-path-construction'],
    inspectionRequired: true,
    inspectionDescription: 'Site inspection by approved accessibility consultant',
    reimbursementProcess: 'Submit invoices and inspection report to claims portal within 90 days',
    effectiveDate: '2024-04-01',
    jurisdiction: 'national',
    isActive: true,
    lastVerifiedAt: '2026-12-01',
    sourceUrl: 'https://socialjustice.gov.in/accessibility-schemes',
    history: [{ version: 1, at, by: 'System seed', action: 'created', changes: [] }],
    ...over,
  });

  // Sample scheme - accessible toilet
  const makeScheme2 = (id, over) => ({
    id,
    state: STATUS_VALUES.ACTIVE,
    synthetic: true,
    version: 1,
    createdAt: at,
    updatedAt: at,
    name: 'Accessible Toilet Conversion Subsidy',
    authority: 'State Government - Department of Disabled Welfare',
    modificationType: 'accessible-toilet',
    eligibleApplicants: ['persons-with-disabilities', 'low-income-families'],
    propertyTenure: 'both',
    approvedWorks: ['toilet-retrofit', 'grab-bar-installation', 'accessible-fixture-replacement'],
    inspectionRequired: true,
    inspectionDescription: 'Plumbing and accessibility compliance inspection',
    reimbursementProcess: 'Claim reimbursement within 60 days of work completion',
    effectiveDate: '2025-01-15',
    jurisdiction: 'state',
    isActive: true,
    lastVerifiedAt: '2026-11-01',
    sourceUrl: 'https://disability.welfare.gov.in/toilet-scheme',
    history: [{ version: 1, at, by: 'System seed', action: 'created', changes: [] }],
    ...over,
  });

  // Sample scheme - handrail
  const makeScheme3 = (id, over) => ({
    id,
    state: STATUS_VALUES.PAUSED,
    synthetic: true,
    version: 1,
    createdAt: at,
    updatedAt: at,
    name: 'Handrail Installation Grant',
    authority: 'Local Municipal Corporation',
    modificationType: 'handrail',
    eligibleApplicants: ['senior-citizens'],
    propertyTenure: 'owners',
    approvedWorks: ['handrail-installation', 'wall-mounted-support'],
    inspectionRequired: false,
    inspectionDescription: 'N/A - self-certification form',
    reimbursementProcess: 'Grant disbursed on application submission',
    effectiveDate: '2023-08-10',
    jurisdiction: 'city',
    isActive: false,
    lastVerifiedAt: '2024-06-01',
    sourceUrl: 'https://municipalcorp.gov.in/handrail-grant',
    history: [{ version: 1, at, by: 'System seed', action: 'created', changes: [] }],
    ...over,
  });

  // Sample scheme - doorway widening (NOT PMAY)
  const makeScheme4 = (id, over) => ({
    id,
    state: STATUS_VALUES.ACTIVE,
    synthetic: true,
    version: 1,
    createdAt: at,
    updatedAt: at,
    name: 'Doorway Widening Assistance',
    authority: 'State Housing Board',
    modificationType: 'doorway',
    eligibleApplicants: ['persons-with-disabilities', 'senior-citizens'],
    propertyTenure: 'renters',
    approvedWorks: ['doorway-widening-to-90cm', 'door-replacement'],
    inspectionRequired: true,
    inspectionDescription: 'Structural inspection and compliance sign-off',
    reimbursementProcess: 'Reimbursement up to ₹15,000 per doorway; receipts and inspection report required',
    effectiveDate: '2025-03-01',
    jurisdiction: 'state',
    isActive: true,
    lastVerifiedAt: '2026-11-15',
    sourceUrl: 'https://housingboard.gov.in/doorway-assistance',
    history: [{ version: 1, at, by: 'System seed', action: 'created', changes: [] }],
    ...over,
  });

  // Sample scheme - kitchen adaptation
  const makeScheme5 = (id, over) => ({
    id,
    state: STATUS_VALUES.EXPIRED,
    synthetic: true,
    version: 1,
    createdAt: at,
    updatedAt: at,
    name: 'Kitchen Adaptation Subsidy (Old Scheme)',
    authority: 'Ministry of Rural Development',
    modificationType: 'kitchen-adaptation',
    eligibleApplicants: ['low-income-families'],
    propertyTenure: 'owners',
    approvedWorks: ['kitchen-retrofit', 'accessible-counter-installation'],
    inspectionRequired: true,
    inspectionDescription: 'Kitchen compliance and safety inspection',
    reimbursementProcess: 'Claim submitted within 30 days; cheque issued within 60 days',
    effectiveDate: '2022-06-01',
    jurisdiction: 'national',
    isActive: false,
    lastVerifiedAt: '2023-01-01',
    sourceUrl: 'https://rd.gov.in/kitchen-adaptation-old',
    history: [{ version: 1, at, by: 'System seed', action: 'created', changes: [] }],
    ...over,
  });

  return {
    schemaVersion: 1,
    records: [makeScheme(makeId('scheme')), makeScheme2(makeId('scheme2')), makeScheme3(makeId('scheme3')), makeScheme4(makeId('scheme4')), makeScheme5(makeId('scheme5'))],
  };
};

/** Accept anything read from storage and returns a safe state object. */
export const migrateSchemeState = (raw) => {
  const validStates = Object.values(STATUS_VALUES);
  const records = Array.isArray(raw?.records)
    ? raw.records.filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && validStates.includes(r.state))
    : [];
  return { schemaVersion: 1, records: records.slice(0, MAX_RECORDS) };
};

/** What a citizen may see: published records only, with computed freshness. Never exposes history or drafts. */
export const listPublicSchemes = (state, { modificationType = '', authority = '', jurisdiction = '', now = new Date() } = {}) => {
  const q = String(modificationType || '').trim().toLowerCase();
  const auth = String(authority || '').trim().toLowerCase();
  const j = String(jurisdiction || '').trim().toLowerCase();
  return (state?.records || [])
    .filter((r) => r.state === STATUS_VALUES.ACTIVE)
    .filter((r) => {
      if (q && r.modificationType.toLowerCase() !== q) return false;
      if (auth && r.authority.toLowerCase().indexOf(auth) === -1) return false;
      if (j && r.jurisdiction.toLowerCase() !== j) return false;
      return true;
    })
    .map((r) => ({
      id: r.id,
      name: r.name,
      authority: r.authority,
      modificationType: r.modificationType,
      eligibleApplicants: r.eligibleApplicants,
      propertyTenure: r.propertyTenure,
      approvedWorks: r.approvedWorks,
      inspectionRequired: r.inspectionRequired,
      inspectionDescription: r.inspectionDescription,
      reimbursementProcess: r.reimbursementProcess,
      effectiveDate: r.effectiveDate,
      jurisdiction: r.jurisdiction,
      isActive: r.isActive,
      lastVerifiedAt: r.lastVerifiedAt,
      synthetic: r.synthetic === true,
      verification: getSchemeVerificationStatus(r, now),
      statusLabel: deriveStatusLabel(r.isActive, getSchemeVerificationStatus(r, now)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

/** What a citizen may see: all non-withdrawn schemes, including inactive ones. */
export const listAllSchemes = (state, { modificationType = '', authority = '', jurisdiction = '', now = new Date() } = {}) => {
  const q = String(modificationType || '').trim().toLowerCase();
  const auth = String(authority || '').trim().toLowerCase();
  const j = String(jurisdiction || '').trim().toLowerCase();
  return (state?.records || [])
    .filter((r) => {
      // Exclude withdrawn; include active, paused, expired, unverified
      if (r.state === STATUS_VALUES.WITHDRAWN) return false;
      if (q && r.modificationType.toLowerCase() !== q) return false;
      if (auth && r.authority.toLowerCase().indexOf(auth) === -1) return false;
      if (j && r.jurisdiction.toLowerCase() !== j) return false;
      return true;
    })
    .map((r) => ({
      id: r.id,
      name: r.name,
      authority: r.authority,
      modificationType: r.modificationType,
      eligibleApplicants: r.eligibleApplicants,
      propertyTenure: r.propertyTenure,
      approvedWorks: r.approvedWorks,
      inspectionRequired: r.inspectionRequired,
      inspectionDescription: r.inspectionDescription,
      reimbursementProcess: r.reimbursementProcess,
      effectiveDate: r.effectiveDate,
      jurisdiction: r.jurisdiction,
      isActive: r.isActive,
      lastVerifiedAt: r.lastVerifiedAt,
      synthetic: r.synthetic === true,
      verification: getSchemeVerificationStatus(r, now),
      statusLabel: deriveStatusLabel(r.isActive, getSchemeVerificationStatus(r, now)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

/** Editor view of every record, including drafts, withdrawn entries and change history. */
export const listEditorSchemes = (state) => {
  return [...(state?.records || [])].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
};

/** Checks for duplicate scheme names/authorities/jurisdictions in the same modification type. */
export const findDuplicateScheme = (records, fields, ignoreId = null) => {
  const name = (fields.name || '').toLowerCase();
  const authority = (fields.authority || '').toLowerCase();
  const modType = (fields.modificationType || '').toLowerCase();
  const jurisdiction = (fields.jurisdiction || '').toLowerCase();
  for (const rec of records || []) {
    if (!rec || rec.id === ignoreId) continue;
    if ((rec.modificationType || '').toLowerCase() !== modType) continue;
    if ((rec.authority || '').toLowerCase() !== authority) continue;
    if ((rec.jurisdiction || '').toLowerCase() !== jurisdiction) continue;
    if (rec.name.toLowerCase() === name) return { record: rec, field: 'name' };
  }
  return null;
};

/** Creates a draft scheme. Returns the next state and the new record. */
export const createScheme = (state, input, { actor = null, now = new Date() } = {}) => {
  if ((state.records || []).length >= MAX_RECORDS) {
    throw new DirectoryError(`The directory is full (${MAX_RECORDS} entries).`, 'ERR_LIMIT');
  }
  const fields = normalizeSchemeInput(input);
  // Basic validation: require name, authority, sourceUrl, effective date, last verified date
  const errors = {};
  if (!fields.name) errors.name = 'Enter the scheme name.';
  if (!fields.authority) errors.authority = 'Enter the government authority operating the scheme.';
  if (!fields.sourceUrl || !safeHttpUrl(fields.sourceUrl)) errors.sourceUrl = 'Enter a valid http or https source URL.';
  if (!fields.effectiveDate) errors.effectiveDate = 'Enter the effective/publication date (YYYY-MM-DD).';
  else {
    const parsed = new Date(fields.effectiveDate);
    if (!parsed || parsed.toString() === 'Invalid Date' || parsed.getTime() > now.getTime()) {
      errors.effectiveDate = 'Use a real date in the form YYYY-MM-DD and not in the future.';
    }
  }
  if (!fields.lastVerifiedAt) errors.lastVerifiedAt = 'Enter the date this scheme was last verified (YYYY-MM-DD).';
  else {
    const parsed = new Date(fields.lastVerifiedAt);
    if (!parsed || parsed.toString() === 'Invalid Date') {
      errors.lastVerifiedAt = 'Use a real date in the form YYYY-MM-DD.';
    } else if (parsed.getTime() > now.getTime()) {
      errors.lastVerifiedAt = 'The verification date cannot be in the future.';
    }
  }
  if (Object.keys(errors).length > 0) {
    throw new DirectoryError(Object.values(errors).join(' '), 'ERR_VALIDATION', Object.entries(errors).map(([field, message]) => ({ field, message })));
  }
  const dup = findDuplicateScheme(state.records, fields, null);
  if (dup) {
    throw new DirectoryError(
      `"${dup.record.name}" already lists this ${fields.modificationType || ''} scheme for ${fields.authority || ''}. Edit that entry instead of adding a copy.`,
      'ERR_DUPLICATE',
      [{ field: dup.field, message: 'Duplicate', existingId: dup.record.id }],
    );
  }
  const at = now.toISOString();
  const record = {
    ...fields,
    id: `scheme_${normalizeId(at)}_${Math.random().toString(36).slice(2, 8)}`,
    state: STATUS_VALUES.DRAFT,
    synthetic: false,
    version: 1,
    createdAt: at,
    updatedAt: at,
    history: [{ version: 1, at, by: actor ? actor.username || actor.id || 'Editor' : 'System', action: 'created', changes: [] }],
  };
  return { state: { ...state, records: [record, ...state.records] }, record };
};

/** Edits a scheme. `expectedVersion` guards against two editors overwriting each other. */
export const updateScheme = (state, id, input, { actor = null, now = new Date(), expectedVersion } = {}) => {
  return replaceRecord(state, id, (current) => {
    if (expectedVersion !== undefined && expectedVersion !== current.version) {
      throw new DirectoryError('Someone else changed this scheme. Reload it and try again.', 'ERR_CONFLICT');
    }
    const fields = normalizeSchemeInput(input);
    // Basic validation (same as create)
    const errors = {};
    if (!fields.name) errors.name = 'Enter the scheme name.';
    if (!fields.authority) errors.authority = 'Enter the government authority operating the scheme.';
    if (!fields.sourceUrl || !safeHttpUrl(fields.sourceUrl)) errors.sourceUrl = 'Enter a valid http or https source URL.';
    if (!fields.effectiveDate) errors.effectiveDate = 'Enter the effective/publication date (YYYY-MM-DD).';
    else {
      const parsed = new Date(fields.effectiveDate);
      if (!parsed || parsed.toString() === 'Invalid Date' || parsed.getTime() > now.getTime()) {
        errors.effectiveDate = 'Use a real date in the form YYYY-MM-DD and not in the future.';
      }
    }
    if (!fields.lastVerifiedAt) errors.lastVerifiedAt = 'Enter the date this scheme was last verified (YYYY-MM-DD).';
    else {
      const parsed = new Date(fields.lastVerifiedAt);
      if (!parsed || parsed.toString() === 'Invalid Date') {
        errors.lastVerifiedAt = 'Use a real date in the form YYYY-MM-DD.';
      } else if (parsed.getTime() > now.getTime()) {
        errors.lastVerifiedAt = 'The verification date cannot be in the future.';
      }
    }
    if (Object.keys(errors).length > 0) {
      throw new DirectoryError(Object.values(errors).join(' '), 'ERR_VALIDATION', Object.entries(errors).map(([field, message]) => ({ field, message })));
    }
    const changes = diff(current, fields);
    if (changes.length === 0) throw new DirectoryError('Nothing was changed.', 'ERR_NO_CHANGE');
    const version = current.version + 1;
    const at = now.toISOString();
    return pushHistory(
      { ...current, ...fields, synthetic: false, version, updatedAt: at },
      { version, at, by: actor ? actor.username || actor.id || 'Editor' : 'System', action: 'edited', changes },
    );
  });
};

/** Publishes a draft scheme. Publishing needs a verification date that is not stale. */
export const publishScheme = (state, id, { actor = null, now = new Date() } = {}) => {
  const current = (state.records || []).find((r) => r.id === id);
  if (!current) throw new DirectoryError('That scheme no longer exists.', 'ERR_NOT_FOUND');
  if (current.state !== STATUS_VALUES.DRAFT) {
    throw new DirectoryError('Only draft schemes can be published.', 'ERR_STATE');
  }
  // Validate before publishing
  const fields = normalizeSchemeInput(current);
  const { isValid } = validateSchemeFields(fields, now);
  if (!isValid) throw new DirectoryError('Fix validation errors before publishing.', 'ERR_VALIDATION');
  // Check verification status is not stale
  if (getSchemeVerificationStatus(current, now) === 'stale') {
    throw new DirectoryError(
      `Verify this scheme again before publishing: it was last verified more than ${SCHEME_VERIFICATION_MAX_AGE_DAYS} days ago.`,
      'ERR_STALE',
    );
  }
  const version = current.version + 1;
  const at = now.toISOString();
  return pushHistory(
    { ...current, state: STATUS_VALUES.ACTIVE, version, updatedAt: at },
    { version, at, by: actor ? actor.username || actor.id || 'Editor' : 'System', action: 'published', changes: [{ field: 'state', from: 'draft', to: 'active' }] },
  );
};

/** Withdraws a published or active scheme. */
export const withdrawScheme = (state, id, { actor = null, now = new Date() } = {}) => {
  const current = (state.records || []).find((r) => r.id === id);
  if (!current) throw new DirectoryError('That scheme no longer exists.', 'ERR_NOT_FOUND');
  const version = current.version + 1;
  const at = now.toISOString();
  return pushHistory(
    { ...current, state: STATUS_VALUES.WITHDRAWN, version, updatedAt: at },
    { version, at, by: actor ? actor.username || actor.id || 'Editor' : 'System', action: 'withdrawn', changes: [{ field: 'state', from: current.state, to: 'withdrawn' }] },
  );
};

/** Validates the editable fields for a scheme. */
export const validateSchemeFields = (fields, now = new Date()) => {
  const f = fields || {};
  const errors = {};

  if (!f.name) errors.name = 'Enter the scheme name.';
  else if (f.name.length > 200) errors.name = 'Scheme name must be under 200 characters.';

  if (!f.authority) errors.authority = 'Enter the government authority operating the scheme.';
  else if (f.authority.length > 150) errors.authority = 'Authority name must be under 150 characters.';

  if (!f.modificationType) errors.modificationType = 'Select a modification type.';
  else if (!['ramp', 'accessible-toilet', 'handrail', 'doorway', 'widening', 'bathroom-adaptation', 'kitchen-adaptation', 'other'].includes(f.modificationType)) {
    errors.modificationType = 'Select a valid modification type.';
  }

  if (!f.eligibleApplicants || f.eligibleApplicants.length === 0) errors.eligibleApplicants = 'Select at least one eligible applicant category.';

  if (!f.propertyTenure) errors.propertyTenure = 'Select property tenure rules.';
  else if (!['owners', 'renters', 'both', 'specific-conditions', 'all'].includes(f.propertyTenure)) {
    errors.propertyTenure = 'Select valid property tenure rules.';
  }

  if (!f.approvedWorks || f.approvedWorks.length === 0) errors.approvedWorks = 'List at least one approved work.';

  if (!f.inspectionRequired && !f.inspectionDescription) errors.inspectionDescription = 'Provide inspection description or confirm no inspection needed.';
  if (f.inspectionRequired && !f.inspectionDescription) errors.inspectionDescription = 'Enter the inspection process description.';

  if (!f.reimbursementProcess) errors.reimbursementProcess = 'Enter the reimbursement process.';

  if (!f.effectiveDate) errors.effectiveDate = 'Enter the effective/publication date (YYYY-MM-DD).';
  else {
    const parsed = new Date(f.effectiveDate);
    if (!parsed || parsed.toString() === 'Invalid Date') errors.effectiveDate = 'Use a real date in the form YYYY-MM-DD.';
    else if (parsed.getTime() > now.getTime()) errors.effectiveDate = 'The effective date cannot be in the future.';
  }

  if (!f.lastVerifiedAt) errors.lastVerifiedAt = 'Enter the date this scheme was last verified (YYYY-MM-DD).';
  else {
    const parsed = new Date(f.lastVerifiedAt);
    if (!parsed || parsed.toString() === 'Invalid Date') errors.lastVerifiedAt = 'Use a real date in the form YYYY-MM-DD.';
    else if (parsed.getTime() > now.getTime()) errors.lastVerifiedAt = 'The verification date cannot be in the future.';
  }

  if (!f.sourceUrl) errors.sourceUrl = 'Add the link to the official source confirming this scheme.';
  else if (!safeHttpUrl(f.sourceUrl)) errors.sourceUrl = 'The source link must be a valid http or https address.';

  return { isValid: Object.keys(errors).length === 0, errors };
};

/* ---------- Browser storage (the app keeps editor data in localStorage; see docs/ACCESS_CONTROL.md) ---------- */

/** Loads the directory; seeds sample entries the first time. Throws if storage is unavailable or corrupt. */
export const loadSchemeDirectory = (customStorage) => {
  const storage = typeof window !== 'undefined' ? window.localStorage : null;
  if (!storage) throw new DirectoryError('Browser storage is not available, so the directory cannot be loaded.', 'ERR_STORAGE');
  const raw = storage.getItem(ACCESSIBLE_HOUSING_SCHEME_STORAGE_KEY);
  if (raw === null || raw === undefined) return createSeedState();
  try {
    return migrateSchemeState(JSON.parse(raw));
  } catch {
    throw new DirectoryError('The saved directory could not be read. Retry, or ask an admin to reset it.', 'ERR_STORAGE');
  }
};

/** Saves the directory state to browser localStorage. */
export const saveSchemeDirectory = (state, customStorage) => {
  const storage = typeof window !== 'undefined' ? window.localStorage : null;
  if (!storage) throw new DirectoryError('Browser storage is not available, so the change was not saved.', 'ERR_STORAGE');
  try {
    storage.setItem(ACCESSIBLE_HOUSING_SCHEME_STORAGE_KEY, JSON.stringify(migrateSchemeState(state)));
  } catch {
    throw new DirectoryError('The change could not be saved. Browser storage may be full or blocked.', 'ERR_STORAGE');
  }
  return state;
};

/* ---------- Helper: diff of editable fields ---------- */

const EDITABLE_FIELDS_SCHEME = [
  'name', 'authority', 'modificationType', 'eligibleApplicants', 'propertyTenure',
  'approvedWorks', 'inspectionRequired', 'inspectionDescription', 'reimbursementProcess',
  'effectiveDate', 'lastVerifiedAt', 'sourceUrl',
];

const diff = (before, after) =>
  EDITABLE_FIELDS_SCHEME.filter((k) => (before?.[k] || '') !== (after?.[k] || '')).map((field) => ({
    field,
    from: before?.[field] || '',
    to: after?.[field] || '',
  }));

const pushHistory = (record, entry) => ({
  ...record,
  history: [entry, ...(record.history || [])].slice(0, 50),
});