/**
 * @file schemas.js
 * @description Schema validation for scholarship scheme records, official source
 * entries, escalation ladders, chronology events, and user drafts (Issue #6440).
 */

import { checkSafeHttpsUrl, validateMaskedReference } from './privacy.js';

export const ALLOWED_FRESHNESS_STATES = [
  'current',
  'stale',
  'unavailable',
  'conflicting',
  'unverified',
  'superseded',
];

export const ALLOWED_WORKFLOW_TRACKS = [
  'renewal_deadlines',
  'attendance_exception',
  'institution_verification',
  'bank_validation',
  'rejection_correction',
];

export const ALLOWED_JURISDICTION_LEVELS = [
  'national',
  'state',
  'district',
  'institution',
  'bank_agency',
];

export function isValidIsoDate(value) {
  if (!value || typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!String(source.id || '').trim()) errors.push('Source id is required.');
  if (!String(source.label || '').trim()) errors.push('Source label is required.');
  if (!String(source.authority || '').trim()) errors.push('Source authority is required.');
  if (!String(source.jurisdiction || '').trim()) errors.push('Source jurisdiction is required.');

  const urlCheck = checkSafeHttpsUrl(source.url, { requireOfficialDomain: true });
  if (!urlCheck.valid) {
    errors.push(`Source URL rejected: ${urlCheck.reason}`);
  }

  if (source.lastVerifiedAt !== null && source.lastVerifiedAt !== undefined && source.lastVerifiedAt !== '') {
    if (!isValidIsoDate(source.lastVerifiedAt)) {
      errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
    }
  }

  if (source.status && !ALLOWED_FRESHNESS_STATES.includes(source.status)) {
    errors.push(`Unsupported source status "${source.status}".`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateEscalationStep(step) {
  const errors = [];
  if (!step || typeof step !== 'object') {
    return { valid: false, errors: ['Escalation step must be an object.'] };
  }
  if (typeof step.level !== 'number' || step.level < 1) {
    errors.push('Escalation level must be a positive integer.');
  }
  if (!String(step.authority || '').trim()) errors.push('Escalation authority is required.');
  if (!String(step.role || '').trim()) errors.push('Escalation role is required.');
  if (!ALLOWED_JURISDICTION_LEVELS.includes(step.jurisdictionLevel)) {
    errors.push(`Invalid jurisdictionLevel "${step.jurisdictionLevel}".`);
  }
  if (step.portalUrl) {
    const check = checkSafeHttpsUrl(step.portalUrl, { requireOfficialDomain: true });
    if (!check.valid) errors.push(`Escalation portalUrl rejected: ${check.reason}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateSchemeRecord(scheme) {
  const errors = [];
  if (!scheme || typeof scheme !== 'object') {
    return { valid: false, errors: ['Scheme record must be an object.'] };
  }

  const requiredStrings = [
    'id',
    'schemeCode',
    'name',
    'state',
    'department',
    'serviceVariation',
    'jurisdiction',
    'portalName',
    'effectivePeriod',
  ];
  for (const field of requiredStrings) {
    if (!String(scheme[field] || '').trim()) {
      errors.push(`Missing required field "${field}".`);
    }
  }

  if (typeof scheme.version !== 'number' || scheme.version < 1) {
    errors.push('Scheme version must be a positive number.');
  }

  const portalCheck = checkSafeHttpsUrl(scheme.portalUrl, { requireOfficialDomain: true });
  if (!portalCheck.valid) {
    errors.push(`portalUrl rejected: ${portalCheck.reason}`);
  }

  if (
    scheme.lastVerifiedAt !== null &&
    scheme.lastVerifiedAt !== undefined &&
    scheme.lastVerifiedAt !== '' &&
    !isValidIsoDate(scheme.lastVerifiedAt)
  ) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD or null.');
  }

  if (!ALLOWED_FRESHNESS_STATES.includes(scheme.declaredStatus)) {
    errors.push(`Invalid declaredStatus "${scheme.declaredStatus}".`);
  }

  if (!Array.isArray(scheme.officialSources) || scheme.officialSources.length === 0) {
    errors.push('At least one officialSource is required.');
  } else {
    scheme.officialSources.forEach((src, index) => {
      const res = validateSourceRecord(src);
      res.errors.forEach((msg) => errors.push(`officialSources[${index}]: ${msg}`));
    });
  }

  if (!Array.isArray(scheme.escalationPath) || scheme.escalationPath.length < 3) {
    errors.push('escalationPath must include at least 3 ordered levels.');
  } else {
    scheme.escalationPath.forEach((step, index) => {
      const res = validateEscalationStep(step);
      res.errors.forEach((msg) => errors.push(`escalationPath[${index}]: ${msg}`));
    });
  }

  if (!scheme.checklists || typeof scheme.checklists !== 'object') {
    errors.push('checklists object is required.');
  } else {
    for (const track of ALLOWED_WORKFLOW_TRACKS) {
      const items = scheme.checklists[track];
      if (!Array.isArray(items) || items.length === 0) {
        errors.push(`checklists.${track} must contain at least one item.`);
      } else {
        items.forEach((item, idx) => {
          if (!String(item?.id || '').trim()) {
            errors.push(`checklists.${track}[${idx}].id is required.`);
          }
          if (!String(item?.label || '').trim()) {
            errors.push(`checklists.${track}[${idx}].label is required.`);
          }
          if (!String(item?.evidence || '').trim()) {
            errors.push(`checklists.${track}[${idx}].evidence is required.`);
          }
        });
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateCatalog(schemes) {
  const errors = [];
  const seenIds = new Set();
  if (!Array.isArray(schemes) || schemes.length === 0) {
    return { valid: false, errors: ['Catalog must be a non-empty array of scheme records.'] };
  }
  schemes.forEach((scheme, idx) => {
    const res = validateSchemeRecord(scheme);
    res.errors.forEach((msg) => errors.push(`schemes[${idx}] (${scheme?.id || 'unknown'}): ${msg}`));
    if (scheme?.id) {
      if (seenIds.has(scheme.id)) {
        errors.push(`Duplicate scheme id "${scheme.id}".`);
      }
      seenIds.add(scheme.id);
    }
  });
  return { valid: errors.length === 0, errors };
}

export function validateAttendanceInputs({ attendedClasses, totalClasses, requiredPercent = 75 }) {
  const errors = [];
  const total = Number(totalClasses);
  const attended = Number(attendedClasses);
  const required = Number(requiredPercent);

  if (totalClasses === '' || totalClasses === null || totalClasses === undefined) {
    return { valid: false, empty: true, errors: [] };
  }
  if (!Number.isFinite(total) || total <= 0 || !Number.isInteger(total)) {
    errors.push('Total classes held must be a whole number greater than 0.');
  }
  if (!Number.isFinite(attended) || attended < 0 || !Number.isInteger(attended)) {
    errors.push('Classes attended must be a whole number of 0 or more.');
  }
  if (Number.isFinite(total) && Number.isFinite(attended) && total > 0 && attended > total) {
    errors.push('Classes attended cannot exceed total classes held.');
  }
  if (!Number.isFinite(required) || required <= 0 || required > 100) {
    errors.push('Scheme attendance threshold must be between 1 and 100 percent.');
  }

  return { valid: errors.length === 0, empty: false, errors };
}

export function validateChronologyEvent(event) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Chronology event must be an object.'] };
  }
  if (!isValidIsoDate(event.date)) {
    errors.push('Event date must be a valid YYYY-MM-DD date.');
  }
  if (!String(event.stage || '').trim()) {
    errors.push('Select a workflow stage for this entry.');
  }
  if (!String(event.summary || '').trim()) {
    errors.push('Enter a short factual summary.');
  }
  const refCheck = validateMaskedReference(event.referenceAlias);
  if (!refCheck.valid) {
    errors.push(refCheck.reason);
  }
  return { valid: errors.length === 0, errors };
}

export function normalizeDraftShape(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    selectedSchemeId: typeof raw.selectedSchemeId === 'string' ? raw.selectedSchemeId : '',
    customDistrict: typeof raw.customDistrict === 'string' ? raw.customDistrict.slice(0, 80) : '',
    customDepartment:
      typeof raw.customDepartment === 'string' ? raw.customDepartment.slice(0, 120) : '',
    customServiceVariation:
      typeof raw.customServiceVariation === 'string'
        ? raw.customServiceVariation.slice(0, 120)
        : '',
    caseAlias: typeof raw.caseAlias === 'string' ? raw.caseAlias.slice(0, 48) : '',
    academicYear: typeof raw.academicYear === 'string' ? raw.academicYear.slice(0, 20) : '',
    activeTrack: ALLOWED_WORKFLOW_TRACKS.includes(raw.activeTrack)
      ? raw.activeTrack
      : 'renewal_deadlines',
    checkedIds: Array.isArray(raw.checkedIds)
      ? raw.checkedIds.filter((id) => typeof id === 'string')
      : [],
    triage: raw.triage && typeof raw.triage === 'object' ? { ...raw.triage } : {},
    attendance:
      raw.attendance && typeof raw.attendance === 'object'
        ? {
            attendedClasses: String(raw.attendance.attendedClasses ?? ''),
            totalClasses: String(raw.attendance.totalClasses ?? ''),
            exceptionReason: String(raw.attendance.exceptionReason ?? 'medical'),
            hasMedicalCert: Boolean(raw.attendance.hasMedicalCert),
            hasHoiLetter: Boolean(raw.attendance.hasHoiLetter),
            customThreshold: String(raw.attendance.customThreshold ?? ''),
          }
        : {
            attendedClasses: '',
            totalClasses: '',
            exceptionReason: 'medical',
            hasMedicalCert: false,
            hasHoiLetter: false,
            customThreshold: '',
          },
    chronology: Array.isArray(raw.chronology)
      ? raw.chronology.filter((item) => item && typeof item === 'object').slice(0, 40)
      : [],
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 500) : '',
  };
}
