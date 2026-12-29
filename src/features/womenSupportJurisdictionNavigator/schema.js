import {
  AMBIGUITY_CATEGORIES,
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_STATES,
  AUTHORITY_TIERS,
  CONFIDENTIALITY_LEVELS,
  CORRECTION_ISSUE_TYPES,
  DATA_KINDS,
  FRESHNESS_STATES,
  USER_ROLES,
} from './catalog.js';
import {
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  sanitizeAndRedactText,
  scanForSensitiveContent,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIER_IDS = new Set(AUTHORITY_TIERS.map((t) => t.id));
const FRESHNESS_SET = new Set(FRESHNESS_STATES);
const DATA_KIND_SET = new Set(DATA_KINDS);
const ROLE_ID_SET = new Set(USER_ROLES.map((r) => r.id));
const CONF_LEVEL_SET = new Set(Object.keys(CONFIDENTIALITY_LEVELS));
const AMBIGUITY_CAT_SET = new Set(AMBIGUITY_CATEGORIES.map((c) => c.id));
const AMBIGUITY_SEV_SET = new Set(AMBIGUITY_SEVERITIES.map((s) => s.id));
const AMBIGUITY_STATE_SET = new Set(AMBIGUITY_STATES.map((s) => s.id));
const CORRECTION_TYPE_SET = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(source);
  if (forbidden.length > 0) {
    errors.push(`Forbidden sensitive key(s): ${forbidden.join(', ')}`);
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Source id is required.');
  if (!source.title || typeof source.title !== 'string') errors.push('Source title is required.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Source authority is required.');
  if (!isOfficialGovHttpsUrl(source.sourceUrl)) {
    errors.push('Source URL must be an official HTTPS .gov.in or .nic.in URL without embedded credentials.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Source lastVerifiedAt must be a valid YYYY-MM-DD ISO date.');
  }
  if (!TIER_IDS.has(source.tier)) errors.push(`Invalid authority tier: ${source.tier}`);
  if (!FRESHNESS_SET.has(source.freshnessState)) errors.push(`Invalid freshnessState: ${source.freshnessState}`);
  if (!DATA_KIND_SET.has(source.dataKind)) errors.push(`Invalid dataKind: ${source.dataKind}`);
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionProfile(profile, sourceIdSet = null) {
  const errors = [];
  if (!profile || typeof profile !== 'object') {
    return { valid: false, errors: ['Jurisdiction profile must be an object.'] };
  }
  const forbidden = findForbiddenKeys(profile);
  if (forbidden.length > 0) errors.push(`Forbidden sensitive key(s): ${forbidden.join(', ')}`);
  if (!profile.id || typeof profile.id !== 'string') errors.push('Jurisdiction id is required.');
  if (!profile.name || typeof profile.name !== 'string') errors.push('Jurisdiction name is required.');
  if (!TIER_IDS.has(profile.tier)) errors.push(`Invalid jurisdiction tier: ${profile.tier}`);
  if (!FRESHNESS_SET.has(profile.freshnessState)) errors.push(`Invalid freshnessState: ${profile.freshnessState}`);
  if (!isValidIsoDate(profile.lastVerifiedAt)) errors.push('lastVerifiedAt must be YYYY-MM-DD.');
  if (!Array.isArray(profile.sourceIds) || profile.sourceIds.length === 0) {
    errors.push('Jurisdiction profile must reference at least one official sourceId.');
  } else if (sourceIdSet) {
    profile.sourceIds.forEach((id) => {
      if (!sourceIdSet.has(id)) errors.push(`Unknown sourceId referenced: ${id}`);
    });
  }
  return { valid: errors.length === 0, errors };
}

export function validateConfidentialityRule(rule, sourceIdSet = null) {
  const errors = [];
  if (!rule || typeof rule !== 'object') {
    return { valid: false, errors: ['Confidentiality rule must be an object.'] };
  }
  if (!rule.id || !rule.title) errors.push('Rule id and title are required.');
  if (!CONF_LEVEL_SET.has(rule.levelId)) errors.push(`Invalid confidentiality levelId: ${rule.levelId}`);
  if (typeof rule.consentRequiredForReferral !== 'boolean') {
    errors.push('consentRequiredForReferral must be boolean.');
  }
  if (!Array.isArray(rule.statutoryExceptions) || rule.statutoryExceptions.length === 0) {
    errors.push('At least one statutory exception or limit note is required.');
  }
  if (!rule.retentionUncertainty || typeof rule.retentionUncertainty !== 'string') {
    errors.push('retentionUncertainty must be documented.');
  }
  if (!FRESHNESS_SET.has(rule.freshnessState)) errors.push(`Invalid freshnessState: ${rule.freshnessState}`);
  if (!Array.isArray(rule.sourceIds) || rule.sourceIds.length === 0) {
    errors.push('Confidentiality rule must cite at least one official sourceId.');
  } else if (sourceIdSet) {
    rule.sourceIds.forEach((id) => {
      if (!sourceIdSet.has(id)) errors.push(`Unknown sourceId referenced: ${id}`);
    });
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Enforces governance invariant: no in-app role (citizen, facilitator, reviewer)
 * may accept statutory submissions, issue official decisions, override
 * statutory confidentiality, or hold sensitive case data.
 */
export function validateRoleGovernance(roles = USER_ROLES) {
  const errors = [];
  if (!Array.isArray(roles) || roles.length === 0) {
    return { valid: false, errors: ['Roles list must be non-empty.'] };
  }
  let externalAuthorityCount = 0;
  for (const role of roles) {
    if (!role?.id || !role?.permissions) {
      errors.push(`Role missing id or permissions: ${role?.id}`);
      continue;
    }
    if (role.id === 'statutory_authority') {
      externalAuthorityCount += 1;
      if (role.permissions.canRecordAdvisoryReview || role.permissions.canResolveAmbiguityAdvisory) {
        errors.push('External statutory_authority must stay separate from in-app advisory triage.');
      }
      if (role.permissions.canOverrideConfidentiality) {
        errors.push('No role may override statutory confidentiality rules.');
      }
    } else {
      if (role.permissions.canIssueOfficialDecision) {
        errors.push(`Non-authority role "${role.id}" must not issue official decisions.`);
      }
      if (role.permissions.canAcceptSubmission) {
        errors.push(`Non-authority role "${role.id}" must not accept statutory submissions.`);
      }
      if (role.permissions.canAccessSensitiveCaseData) {
        errors.push(`Non-authority role "${role.id}" must not access sensitive case data.`);
      }
      if (role.permissions.canOverrideConfidentiality) {
        errors.push(`Role "${role.id}" must not override statutory confidentiality.`);
      }
    }
  }
  if (externalAuthorityCount !== 1) {
    errors.push('Exactly one external statutory_authority boundary role is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkflowStages(stages) {
  const errors = [];
  if (!Array.isArray(stages) || stages.length < 3) {
    return { valid: false, errors: ['At least 3 workflow stages are required.'] };
  }
  const seenIds = new Set();
  const seenOrders = new Set();
  stages.forEach((stage) => {
    if (!stage?.id || seenIds.has(stage.id)) errors.push(`Duplicate or missing stage id: ${stage?.id}`);
    seenIds.add(stage?.id);
    if (!Number.isInteger(stage?.order) || seenOrders.has(stage.order)) {
      errors.push(`Duplicate or invalid stage order: ${stage?.order}`);
    }
    seenOrders.add(stage?.order);
    if (!ROLE_ID_SET.has(stage?.ownerRoleId)) errors.push(`Invalid ownerRoleId on stage ${stage?.id}`);
    if (!stage?.title || !stage?.description) errors.push(`Stage ${stage?.id} requires title and description.`);
  });
  return { valid: errors.length === 0, errors };
}

export function validateAmbiguityInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Ambiguity payload must be an object.'], sensitiveIssues: [] };
  }
  const forbidden = findForbiddenKeys(input);
  if (forbidden.length > 0) {
    errors.push(`Sensitive or disallowed field(s) blocked: ${forbidden.join(', ')}.`);
  }
  if (!AMBIGUITY_CAT_SET.has(input.category)) errors.push('Select a valid ambiguity category.');
  if (!AMBIGUITY_SEV_SET.has(input.severity)) errors.push('Select a valid ambiguity severity.');
  const summaryRaw = String(input.summary ?? '');
  const summaryScan = scanForSensitiveContent(summaryRaw);
  if (summaryScan.hasSensitiveData) {
    errors.push(
      `Summary rejected for privacy: ${summaryScan.issues.map((i) => i.label).join('; ')}. Remove personal identifiers, credentials, or case details.`,
    );
  }
  const cleanSummary = sanitizeAndRedactText(summaryRaw, { max: 400, multiline: false });
  if (cleanSummary.length < 10) {
    errors.push('Provide a short non-identifying description (at least 10 characters).');
  }
  if (input.status && !AMBIGUITY_STATE_SET.has(input.status)) {
    errors.push('Invalid ambiguity status.');
  }
  return {
    valid: errors.length === 0,
    errors,
    sensitiveIssues: summaryScan.issues,
    cleanSummary,
  };
}

export function validateVersionHistoryEntry(entry, sourceIdSet = null) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Version history entry must be an object.'] };
  }
  if (!entry.id || !entry.version) errors.push('Version entry requires id and version.');
  if (!isValidIsoDate(entry.releasedAt)) errors.push('releasedAt must be a valid YYYY-MM-DD date.');
  if (!ROLE_ID_SET.has(entry.authorRole)) errors.push(`Invalid authorRole: ${entry.authorRole}`);
  if (!entry.summary || typeof entry.summary !== 'string') errors.push('Version summary is required.');
  if (sourceIdSet && Array.isArray(entry.officialSourceIds)) {
    entry.officialSourceIds.forEach((id) => {
      if (!sourceIdSet.has(id)) errors.push(`Unknown sourceId in version entry: ${id}`);
    });
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionDraftInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Correction draft must be an object.'], sensitiveIssues: [] };
  }
  const forbidden = findForbiddenKeys(input);
  if (forbidden.length > 0) {
    errors.push(`Disallowed credential/upload field(s) blocked: ${forbidden.join(', ')}.`);
  }
  if (!CORRECTION_TYPE_SET.has(input.issueType)) errors.push('Select a valid correction issue type.');
  const detailsRaw = String(input.details ?? '');
  const detailsScan = scanForSensitiveContent(detailsRaw);
  if (detailsScan.hasSensitiveData) {
    errors.push(
      `Correction draft blocked for privacy: ${detailsScan.issues.map((i) => i.label).join('; ')}.`,
    );
  }
  const cleanDetails = sanitizeAndRedactText(detailsRaw, { max: 600 });
  if (cleanDetails.length < 12) {
    errors.push('Describe the public source issue in at least 12 characters (no personal case details).');
  }
  if (input.suggestedUrl && !isOfficialGovHttpsUrl(input.suggestedUrl)) {
    errors.push('Suggested URL must be an official HTTPS .gov.in or .nic.in link.');
  }
  return {
    valid: errors.length === 0,
    errors,
    sensitiveIssues: detailsScan.issues,
    cleanDetails,
  };
}
