import { containsSensitivePII } from './civicService3601Module.js';

export const FACILITY_CORRECTION_SCHEMA_VERSION = 'public-facility-correction/v1';
export const FACILITY_CORRECTION_TYPES = Object.freeze([
  'incorrect_hours',
  'facility_closed',
  'outdated_contact',
  'incorrect_map_pin',
  'other',
]);

export const FACILITY_CORRECTION_STATUSES = Object.freeze({
  submitted: 'Submitted — awaiting moderator review',
  under_review: 'Under review',
  verified_pending_catalog_update: 'Verified — listing update pending',
  not_verified: 'Not verified',
  closed_no_change: 'Closed without a listing change',
});

const cleanText = (value, maxLength) => (typeof value === 'string'
  ? value
      .replace(/<[^>]*>/g, '')
      .replace(/\p{Cc}/gu, '')
      .trim()
      .slice(0, maxLength)
  : '');

const isDate = (value) => {
  if (!value) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

function normalizeReferenceUrl(value) {
  if (!value) return '';
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.search) return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

const isSensitive = (value) => containsSensitivePII(String(value || ''))
  || /\b(?:password|passcode|otp|one[- ]time password|cvv|bank account)\b/i.test(String(value || ''));

export function validateFacilityCorrectionReport(input = {}) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Enter a valid report.'] };
  }

  const facilityId = cleanText(input.facilityId, 128);
  const facilityName = cleanText(input.facilityName, 160);
  const correctionType = cleanText(input.correctionType, 48);
  const state = cleanText(input.jurisdiction?.state, 100);
  const district = cleanText(input.jurisdiction?.district, 100);
  const listedInformation = cleanText(input.listedInformation, 300);
  const proposedInformation = cleanText(input.proposedInformation, 500);
  const description = cleanText(input.description, 1200);
  const referenceAuthority = cleanText(input.referenceAuthority, 160);
  const referenceDate = cleanText(input.referenceDate, 10);
  const referenceUrl = normalizeReferenceUrl(input.referenceUrl);

  if (!/^[a-z0-9][a-z0-9_-]{1,127}$/i.test(facilityId)) errors.push('Select a valid public facility record.');
  if (!facilityName) errors.push('Facility name is required.');
  if (!FACILITY_CORRECTION_TYPES.includes(correctionType)) errors.push('Choose a listed correction category.');
  if (!state) errors.push('State or Union Territory is required.');
  if (!description || description.length < 10) errors.push('Description must be between 10 and 1,200 characters.');
  if (typeof input.listedInformation === 'string' && input.listedInformation.length > 300) errors.push('Current listing text must be 300 characters or fewer.');
  if (typeof input.proposedInformation === 'string' && input.proposedInformation.length > 500) errors.push('Suggested correction must be 500 characters or fewer.');
  if (typeof input.description === 'string' && input.description.length > 1200) errors.push('Description must be 1,200 characters or fewer.');
  if (input.referenceUrl && !referenceUrl) errors.push('Reference URL must be a public HTTPS link without account credentials or query parameters.');
  if (input.referenceDate && (typeof input.referenceDate !== 'string' || !isDate(referenceDate))) {
    errors.push('Reference date must be a real date in YYYY-MM-DD format.');
  }
  if (referenceAuthority && !referenceUrl) errors.push('Add a reference URL before adding its issuing authority.');

  const privateText = [facilityName, listedInformation, proposedInformation, description, state, district, referenceAuthority].join(' ');
  if (isSensitive(privateText)) errors.push('Remove personal identifiers, private contact details, and credentials. Link to a public facility contact page instead.');
  if (referenceUrl && isSensitive(referenceUrl)) errors.push('Reference URL must not include personal contact details or account identifiers.');

  return {
    valid: errors.length === 0,
    errors,
    value: errors.length ? null : {
      schemaVersion: FACILITY_CORRECTION_SCHEMA_VERSION,
      facilityId,
      facilityName,
      correctionType,
      jurisdiction: { country: 'IN', state, district },
      listedInformation,
      proposedInformation,
      description,
      reference: referenceUrl ? {
        url: referenceUrl,
        issuingAuthority: referenceAuthority || null,
        publicationDate: referenceDate || null,
        verificationState: 'user_supplied_unverified',
      } : null,
    },
  };
}

export function validateFacilityCorrectionReview(input = {}) {
  const errors = [];
  const actions = ['start_review', 'verify', 'reject', 'close_no_change'];
  const reason = cleanText(input.reason, 500);
  let verifiedSource = null;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: ['Enter a valid review action.'] };
  if (!/^[a-f0-9]{64}$/.test(String(input.reportId || ''))) errors.push('Report ID is invalid.');
  if (!actions.includes(input.action)) errors.push('Review action is not supported.');
  if (!Number.isInteger(input.expectedRevision) || input.expectedRevision < 1) errors.push('Expected revision is required.');
  if (['verify', 'reject', 'close_no_change'].includes(input.action) && reason.length < 10) {
    errors.push('Add a review reason of at least 10 characters.');
  }
  if (typeof input.reason === 'string' && input.reason.length > 500) errors.push('Review reason must be 500 characters or fewer.');
  if (isSensitive(reason)) errors.push('Remove personal identifiers, private contact details, and credentials from the review reason.');
  if (input.action === 'verify') {
    const url = normalizeReferenceUrl(input.verifiedSource?.url);
    const issuingAuthority = cleanText(input.verifiedSource?.issuingAuthority, 160);
    const publicationDate = cleanText(input.verifiedSource?.publicationDate, 10);
    if (!url) errors.push('Add the public HTTPS source checked by the moderator.');
    if (!issuingAuthority) errors.push('Name the issuing authority shown by the checked source.');
    if (input.verifiedSource?.publicationDate != null
      && input.verifiedSource.publicationDate !== ''
      && (typeof input.verifiedSource.publicationDate !== 'string' || !isDate(publicationDate))) {
      errors.push('The checked source publication date must be a real YYYY-MM-DD date or left blank if not stated.');
    }
    if (isSensitive(`${url} ${issuingAuthority}`)) errors.push('Remove personal identifiers and private contact details from the checked source fields.');
    if (url && issuingAuthority) {
      verifiedSource = { url, issuingAuthority, publicationDate: publicationDate || null };
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    value: errors.length ? null : {
      reportId: input.reportId,
      action: input.action,
      expectedRevision: input.expectedRevision,
      reason,
      ...(verifiedSource ? { verifiedSource } : {}),
    },
  };
}

const transitions = Object.freeze({
  submitted: { start_review: 'under_review' },
  under_review: {
    verify: 'verified_pending_catalog_update',
    reject: 'not_verified',
    close_no_change: 'closed_no_change',
  },
  verified_pending_catalog_update: {},
  not_verified: {},
  closed_no_change: {},
});

export function transitionFacilityCorrection(status, action) {
  const nextStatus = transitions[status]?.[action];
  return nextStatus
    ? { valid: true, previousStatus: status, nextStatus }
    : { valid: false, error: `Action ${action} is not allowed from ${status}.` };
}
