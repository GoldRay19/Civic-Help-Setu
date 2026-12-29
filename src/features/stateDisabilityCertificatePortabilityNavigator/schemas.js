/**
 * schemas.js
 *
 * Boundary validators and normalizers for official catalog records,
 * jurisdiction profiles, escalation steps, milestone diary entries,
 * and citizen draft state.
 */

export const VALID_SOURCE_STATUSES = ['active', 'unavailable', 'conflicting', 'unverified', 'superseded'];
export const VALID_CERT_TYPES = ['temporary', 'permanent', 'unknown'];
export const VALID_TRACK_IDS = [
  'temporary_renewal',
  'reassessment',
  'udid_update',
  'interstate_portability',
  'legacy_to_udid',
];
export const VALID_HOSPITAL_CHOICES = ['same', 'different'];
export const VALID_ACCESSIBILITY_NEEDS = ['general', 'mobility', 'visual', 'hearing', 'communication', 'cognitive'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing source title.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!isHttpsUrl(record.url)) errors.push('Source URL must be a valid HTTPS URL.');
  if (!VALID_SOURCE_STATUSES.includes(record.status)) {
    errors.push(`Invalid source status: ${String(record.status)}.`);
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be YYYY-MM-DD or null.');
  }
  if (record.lastVerifiedAt !== null && record.lastVerifiedAt !== undefined && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD or null.');
  }
  if (record.status === 'active' && !record.lastVerifiedAt) {
    errors.push('Active source must include a lastVerifiedAt date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionRecord(record, knownSourceIds = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Jurisdiction record must be an object.'] };
  }
  for (const field of ['id', 'stateCode', 'stateName', 'department', 'nodalOfficeTitle']) {
    if (!record[field] || typeof record[field] !== 'string') {
      errors.push(`Missing jurisdiction field: ${field}.`);
    }
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push('Jurisdiction must reference at least one sourceId.');
  } else if (knownSourceIds) {
    record.sourceIds.forEach((id) => {
      if (!knownSourceIds.has(id)) {
        errors.push(`Unknown sourceId referenced: ${id}.`);
      }
    });
  }
  if (!Array.isArray(record.serviceVariations)) {
    errors.push('serviceVariations must be an array.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateServiceTrack(track, knownSourceIds = null) {
  const errors = [];
  if (!track || typeof track !== 'object') {
    return { valid: false, errors: ['Service track must be an object.'] };
  }
  if (!VALID_TRACK_IDS.includes(track.id)) errors.push(`Unknown track id: ${String(track.id)}.`);
  if (!track.label || typeof track.label !== 'string') errors.push('Missing track label.');
  if (!track.summary || typeof track.summary !== 'string') errors.push('Missing track summary.');
  if (!Array.isArray(track.officialSteps) || track.officialSteps.length < 2) {
    errors.push('Track must contain at least 2 officialSteps.');
  }
  if (!Array.isArray(track.sourceIds) || track.sourceIds.length === 0) {
    errors.push('Track must link at least one sourceId.');
  } else if (knownSourceIds) {
    track.sourceIds.forEach((id) => {
      if (!knownSourceIds.has(id)) errors.push(`Track references unknown sourceId: ${id}.`);
    });
  }
  return { valid: errors.length === 0, errors };
}

export function validateDocumentVariant(doc, knownSourceIds = null) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Document variant must be an object.'] };
  }
  for (const field of ['id', 'title', 'category', 'carryMode', 'plainLanguage']) {
    if (!doc[field] || typeof doc[field] !== 'string') {
      errors.push(`Missing document field: ${field}.`);
    }
  }
  if (!Array.isArray(doc.tracks) || doc.tracks.length === 0) {
    errors.push('Document variant must specify at least one track.');
  }
  if (!Array.isArray(doc.conditions) || doc.conditions.length === 0) {
    errors.push('Document variant must specify at least one condition.');
  }
  if (knownSourceIds && !knownSourceIds.has(doc.sourceId)) {
    errors.push(`Document references unknown sourceId: ${String(doc.sourceId)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateEscalationStep(step, knownSourceIds = null) {
  const errors = [];
  if (!step || typeof step !== 'object') {
    return { valid: false, errors: ['Escalation step must be an object.'] };
  }
  if (!/^L[1-5]$/.test(String(step.level || ''))) {
    errors.push(`Invalid escalation level: ${String(step.level)}.`);
  }
  for (const field of ['authority', 'role', 'channelType', 'jurisdictionScope', 'whatToBring']) {
    if (!step[field] || typeof step[field] !== 'string') {
      errors.push(`Missing escalation field: ${field}.`);
    }
  }
  if (!isHttpsUrl(step.url)) {
    errors.push('Escalation URL must be valid HTTPS.');
  }
  if (knownSourceIds && !knownSourceIds.has(step.sourceId)) {
    errors.push(`Escalation step references unknown sourceId: ${String(step.sourceId)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateMilestoneEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Milestone entry must be an object.'] };
  }
  if (!entry.date || !isValidIsoDate(entry.date)) {
    errors.push('Milestone date must use YYYY-MM-DD format.');
  }
  if (!entry.stage || !/^ms-[1-8]$/.test(String(entry.stage))) {
    errors.push('Select a valid status milestone stage.');
  }
  if (!entry.note || typeof entry.note !== 'string' || !entry.note.trim()) {
    errors.push('Enter a short non-sensitive status note.');
  }
  if (typeof entry.note === 'string' && entry.note.length > 240) {
    errors.push('Status note must stay under 240 characters.');
  }
  if (entry.referenceAlias && String(entry.referenceAlias).length > 64) {
    errors.push('Reference alias must stay under 64 characters.');
  }
  return { valid: errors.length === 0, errors };
}

export function createEmptyDraft() {
  return {
    caseAlias: '',
    stateCode: 'IN-NATIONAL',
    destinationStateCode: 'IN-NATIONAL',
    districtName: '',
    destinationDistrictName: '',
    certificateType: 'temporary',
    expiryDate: '',
    relocating: false,
    medicalChange: false,
    guidelineReview: false,
    needsAddressUpdate: false,
    needsNameCorrection: false,
    hasLegacyCert: false,
    isMinor: false,
    prefersNonAadhaar: false,
    originHospitalChoice: 'same',
    selectedTrackId: 'temporary_renewal',
    accessibilityNeeds: ['general'],
    checkedDocs: [],
    checkedAccessibility: [],
    milestoneChecks: {},
    diaryEntries: [],
  };
}

export function normalizeDraftState(raw) {
  const base = createEmptyDraft();
  if (!raw || typeof raw !== 'object') return base;

  const str = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const strArr = (v, maxItems = 40) =>
    Array.isArray(v)
      ? Array.from(new Set(v.filter((item) => typeof item === 'string' && item.trim()).slice(0, maxItems)))
      : [];

  const accessibilityNeeds = strArr(raw.accessibilityNeeds, 10).filter((id) =>
    VALID_ACCESSIBILITY_NEEDS.includes(id),
  );
  if (!accessibilityNeeds.includes('general')) accessibilityNeeds.unshift('general');

  const milestoneChecks = {};
  if (raw.milestoneChecks && typeof raw.milestoneChecks === 'object') {
    for (let i = 1; i <= 8; i += 1) {
      const key = `ms-${i}`;
      if (raw.milestoneChecks[key] === true) milestoneChecks[key] = true;
    }
  }

  const diaryEntries = Array.isArray(raw.diaryEntries)
    ? raw.diaryEntries
        .slice(0, 30)
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => ({
          id: str(item.id, 48) || `entry-${idx + 1}`,
          date: isValidIsoDate(item.date) ? item.date : '',
          stage: /^ms-[1-8]$/.test(String(item.stage || '')) ? item.stage : 'ms-1',
          referenceAlias: str(item.referenceAlias, 64),
          note: str(item.note, 240),
        }))
        .filter((item) => item.date && item.note)
    : [];

  return {
    caseAlias: str(raw.caseAlias, 64),
    stateCode: str(raw.stateCode, 24) || 'IN-NATIONAL',
    destinationStateCode: str(raw.destinationStateCode, 24) || 'IN-NATIONAL',
    districtName: str(raw.districtName, 100),
    destinationDistrictName: str(raw.destinationDistrictName, 100),
    certificateType: VALID_CERT_TYPES.includes(raw.certificateType) ? raw.certificateType : 'temporary',
    expiryDate: isValidIsoDate(raw.expiryDate) ? raw.expiryDate : '',
    relocating: Boolean(raw.relocating),
    medicalChange: Boolean(raw.medicalChange),
    guidelineReview: Boolean(raw.guidelineReview),
    needsAddressUpdate: Boolean(raw.needsAddressUpdate),
    needsNameCorrection: Boolean(raw.needsNameCorrection),
    hasLegacyCert: Boolean(raw.hasLegacyCert),
    isMinor: Boolean(raw.isMinor),
    prefersNonAadhaar: Boolean(raw.prefersNonAadhaar),
    originHospitalChoice: VALID_HOSPITAL_CHOICES.includes(raw.originHospitalChoice)
      ? raw.originHospitalChoice
      : 'same',
    selectedTrackId: VALID_TRACK_IDS.includes(raw.selectedTrackId)
      ? raw.selectedTrackId
      : 'temporary_renewal',
    accessibilityNeeds,
    checkedDocs: strArr(raw.checkedDocs, 40),
    checkedAccessibility: strArr(raw.checkedAccessibility, 40),
    milestoneChecks,
    diaryEntries,
  };
}

export function validateDraftState(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Draft must be an object.'] };
  }
  if (draft.expiryDate && !isValidIsoDate(draft.expiryDate)) {
    errors.push('Expiry date must be in YYYY-MM-DD format.');
  }
  if (!VALID_CERT_TYPES.includes(draft.certificateType)) {
    errors.push('Select a valid certificate validity type.');
  }
  if (!VALID_TRACK_IDS.includes(draft.selectedTrackId)) {
    errors.push('Select a valid service track.');
  }
  if (!VALID_HOSPITAL_CHOICES.includes(draft.originHospitalChoice)) {
    errors.push('Hospital choice must be same or different.');
  }
  return { valid: errors.length === 0, errors };
}
