/**
 * @file schema.js
 * @description Strict validators for ISO dates, jurisdiction profiles (enforcing
 * the "never claim a repair deadline unless published and sourced" rule),
 * approximate-location report drafts, official status updates, and redacted
 * correction reports for Issue #8122.
 */

import {
  CORRECTION_ISSUE_TYPES,
  FACILITY_CATEGORIES,
  FAULT_TYPES,
  JURISDICTION_PROFILES,
  OFFICIAL_STATUS_OPTIONS,
  OWNERSHIP_TIERS,
} from './sources.js';
import {
  containsExactCoordinates,
  detectSensitiveData,
  isAllowlistedOfficialUrl,
  maskReferenceHint,
  safeHttpUrl,
  sanitizePlainText,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ASSET_REF_RE = /^[A-Z0-9][A-Z0-9/_-]{2,27}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function normalizeAssetRef(raw = '') {
  return sanitizePlainText(String(raw || ''), { max: 40, multiline: false })
    .toUpperCase()
    .replace(/\s+/g, '-');
}

export function validateJurisdictionProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') {
    return { valid: false, errors: ['Jurisdiction profile must be an object.'] };
  }
  for (const field of ['id', 'label', 'authorityName', 'deadlineNote']) {
    if (typeof profile[field] !== 'string' || !profile[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!isAllowlistedOfficialUrl(profile.officialPortalUrl)) {
    errors.push('officialPortalUrl must be an allowlisted HTTPS official URL.');
  }
  if (!isValidIsoDate(profile.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  // Enforce: do not claim a repair deadline unless published and backed by an official URL + date.
  if (profile.publishedRepairDeadline !== null && profile.publishedRepairDeadline !== undefined) {
    if (typeof profile.publishedRepairDeadline !== 'string' || !profile.publishedRepairDeadline.trim()) {
      errors.push('publishedRepairDeadline must be null or a non-empty published statement.');
    }
    if (!isAllowlistedOfficialUrl(profile.deadlineSourceUrl)) {
      errors.push('publishedRepairDeadline requires an allowlisted HTTPS deadlineSourceUrl.');
    }
    if (!isValidIsoDate(profile.deadlineVerifiedDate)) {
      errors.push('publishedRepairDeadline requires a valid deadlineVerifiedDate (YYYY-MM-DD).');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  for (const field of ['id', 'title', 'issuingAuthority', 'jurisdictionLabel', 'ruleVersion']) {
    if (typeof source[field] !== 'string' || !source[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (source.sourceUrl !== null && !isAllowlistedOfficialUrl(source.sourceUrl)) {
    errors.push('sourceUrl must be null (unavailable) or an allowlisted HTTPS official URL.');
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.publicationDate !== null && !isValidIsoDate(source.publicationDate)) {
    errors.push('publicationDate must be null or a valid YYYY-MM-DD date.');
  }
  if (source.publishedRepairDeadline !== null && source.publishedRepairDeadline !== undefined) {
    errors.push('Source catalog entries must not claim a repair deadline without verified SLA metadata.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateReportDraft(input = {}, referenceDate = '2026-12-30') {
  const errors = {};
  const validJurisdictions = new Set(JURISDICTION_PROFILES.map((j) => j.id));
  const validFacilities = new Set(FACILITY_CATEGORIES.map((f) => f.id));
  const validFaults = new Set(FAULT_TYPES.map((f) => f.id));
  const validOwnership = new Set(OWNERSHIP_TIERS.map((o) => o.id));
  const validStatuses = new Set(OFFICIAL_STATUS_OPTIONS.map((s) => s.id));

  const jurisdictionId = sanitizePlainText(input.jurisdictionId || '', { max: 60, multiline: false });
  const facilityCategoryId = sanitizePlainText(input.facilityCategoryId || '', { max: 60, multiline: false });
  const faultTypeId = sanitizePlainText(input.faultTypeId || '', { max: 60, multiline: false });
  const ownershipId = sanitizePlainText(input.ownershipId || '', { max: 60, multiline: false });
  const coarseZone = sanitizePlainText(input.coarseZone || '', { max: 60, multiline: false });
  const landmark = sanitizePlainText(input.landmark || '', { max: 160, multiline: false });
  const assetRef = normalizeAssetRef(input.assetRef || '');
  const observedDate = sanitizePlainText(input.observedDate || '', { max: 20, multiline: false });
  const officialStatusId = sanitizePlainText(input.officialStatusId || 'local_draft_only', {
    max: 60,
    multiline: false,
  });
  const lastStatusUpdateDate = sanitizePlainText(input.lastStatusUpdateDate || observedDate, {
    max: 20,
    multiline: false,
  });
  const rawRefHint = sanitizePlainText(input.referenceHint || '', { max: 40, multiline: false });
  const statusNote = sanitizePlainText(input.statusNote || '', { max: 400, multiline: true });

  if (!validJurisdictions.has(jurisdictionId)) {
    errors.jurisdictionId = 'Select a verified jurisdiction or choose "Other State / UT".';
  }
  if (!validFacilities.has(facilityCategoryId)) {
    errors.facilityCategoryId = 'Select the affected public access or emergency facility type.';
  }
  if (!validFaults.has(faultTypeId)) {
    errors.faultTypeId = 'Select the lighting fault or hazard type.';
  }
  if (!validOwnership.has(ownershipId)) {
    errors.ownershipId = 'Select who appears to own the pole/corridor, or choose "Unsure".';
  }
  if (!validStatuses.has(officialStatusId)) {
    errors.officialStatusId = 'Select a valid status label.';
  }

  if (coarseZone.length < 3) {
    errors.coarseZone = 'Enter an approximate ward, sector, or block label (3+ characters, no house number).';
  }
  if (landmark.length < 5 && !assetRef) {
    errors.landmark = 'Describe a public landmark or crossing (5+ characters), or provide a public pole stencil ID.';
  }

  if (assetRef) {
    const assetSens = detectSensitiveData(assetRef);
    if (assetSens.hasSensitive) {
      errors.assetRef = `Remove sensitive text from the pole/feeder code (${assetSens.categories.join(', ')}).`;
    } else if (!ASSET_REF_RE.test(assetRef)) {
      errors.assetRef = 'Use 3–28 letters, digits, hyphens, slashes, or underscores (e.g., W12-P04).';
    }
  }

  if (!isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter the date observed as YYYY-MM-DD.';
  } else if (isValidIsoDate(referenceDate) && observedDate > referenceDate) {
    errors.observedDate = 'Observed date cannot be in the future.';
  }

  if (lastStatusUpdateDate) {
    if (!isValidIsoDate(lastStatusUpdateDate)) {
      errors.lastStatusUpdateDate = 'Enter the last status update date as YYYY-MM-DD.';
    } else if (isValidIsoDate(referenceDate) && lastStatusUpdateDate > referenceDate) {
      errors.lastStatusUpdateDate = 'Last status update date cannot be in the future.';
    } else if (isValidIsoDate(observedDate) && lastStatusUpdateDate < observedDate) {
      errors.lastStatusUpdateDate = 'Status update date cannot be earlier than the observed date.';
    }
  }

  const textChecks = [
    ['coarseZone', coarseZone, 'ward/zone label'],
    ['landmark', landmark, 'public landmark description'],
    ['statusNote', statusNote, 'status note'],
  ];
  for (const [key, value, label] of textChecks) {
    if (!value) continue;
    if (containsExactCoordinates(value)) {
      errors[key] = `Remove exact GPS coordinates from ${label}. Use a coarse ward/landmark only.`;
      continue;
    }
    const sens = detectSensitiveData(value);
    if (sens.hasSensitive) {
      errors[key] = `Remove sensitive or personal information from ${label} (${sens.categories.join(', ')} detected; value not echoed).`;
    }
  }

  const maskedRefHint = maskReferenceHint(rawRefHint);
  const errorList = Object.values(errors);

  return {
    valid: errorList.length === 0,
    errors,
    errorList,
    sanitized: {
      jurisdictionId,
      facilityCategoryId,
      faultTypeId,
      ownershipId,
      coarseZone: coarseZone.toUpperCase().replace(/\s+/g, ' ').trim(),
      landmark,
      assetRef,
      observedDate,
      officialStatusId,
      lastStatusUpdateDate: lastStatusUpdateDate || observedDate,
      maskedRefHint,
      statusNote,
    },
  };
}

export function validateStatusUpdate(update = {}, existingObservedDate = '', referenceDate = '2026-12-30') {
  const errors = [];
  const validStatuses = new Set(OFFICIAL_STATUS_OPTIONS.map((s) => s.id));
  const statusId = sanitizePlainText(update.officialStatusId || '', { max: 60, multiline: false });
  const updateDate = sanitizePlainText(update.updateDate || '', { max: 20, multiline: false });
  const statusNote = sanitizePlainText(update.statusNote || '', { max: 400, multiline: true });
  const rawUrl = sanitizePlainText(update.officialUpdateUrl || '', { max: 500, multiline: false });
  const maskedRefHint = maskReferenceHint(update.referenceHint || '');

  if (!validStatuses.has(statusId)) {
    errors.push('Select a valid official status label.');
  }
  if (!isValidIsoDate(updateDate)) {
    errors.push('Provide a valid update date (YYYY-MM-DD).');
  } else {
    if (isValidIsoDate(referenceDate) && updateDate > referenceDate) {
      errors.push('Update date cannot be in the future.');
    }
    if (isValidIsoDate(existingObservedDate) && updateDate < existingObservedDate) {
      errors.push('Update date cannot be earlier than the report observed date.');
    }
  }
  if (rawUrl) {
    if (!safeHttpUrl(rawUrl) || !isAllowlistedOfficialUrl(rawUrl)) {
      errors.push('Official portal link must be an allowlisted HTTPS government or municipal URL.');
    }
  }
  if (statusNote) {
    const sens = detectSensitiveData(statusNote);
    if (sens.hasSensitive) {
      errors.push(`Remove sensitive information from update note (${sens.categories.join(', ')}).`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      officialStatusId: statusId,
      lastStatusUpdateDate: updateDate,
      statusNote,
      officialUpdateUrl: rawUrl && isAllowlistedOfficialUrl(rawUrl) ? safeHttpUrl(rawUrl) : '',
      maskedRefHint,
    },
  };
}

export function validateCorrectionDraft(input = {}, referenceDate = '2026-12-30') {
  const errors = [];
  const validIssueTypes = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));
  const sourceId = sanitizePlainText(input.sourceId || '', { max: 80, multiline: false });
  const issueType = sanitizePlainText(input.issueType || '', { max: 60, multiline: false });
  const observedDate = sanitizePlainText(input.observedDate || '', { max: 20, multiline: false });
  const proposedUrl = sanitizePlainText(input.proposedOfficialUrl || '', { max: 500, multiline: false });
  const summary = sanitizePlainText(input.summary || '', { max: 600, multiline: true });

  if (!sourceId) errors.push('Choose the source or authority entry that needs review.');
  if (!validIssueTypes.has(issueType)) errors.push('Select a valid correction category.');
  if (observedDate && (!isValidIsoDate(observedDate) || (isValidIsoDate(referenceDate) && observedDate > referenceDate))) {
    errors.push('Observed date must be blank or a valid non-future YYYY-MM-DD date.');
  }
  if (proposedUrl && !isAllowlistedOfficialUrl(proposedUrl)) {
    errors.push('Proposed URL must be a credential-free HTTPS link on an official allowlisted domain.');
  }
  if (summary.length < 10) {
    errors.push('Describe what appears outdated or incorrect (at least 10 characters, without personal data).');
  }
  if (summary) {
    const sens = detectSensitiveData(summary);
    if (sens.hasSensitive) {
      errors.push(`Remove personal or sensitive details from correction description (${sens.categories.join(', ')}).`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      sourceId,
      issueType,
      observedDate: observedDate || null,
      proposedOfficialUrl: proposedUrl && isAllowlistedOfficialUrl(proposedUrl) ? safeHttpUrl(proposedUrl) : '',
      summary,
      isPublicView: false,
    },
  };
}
