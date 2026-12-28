import { actorLabel, requirePermission } from '../../services/accessControl';

export const SOURCE_RECORD_TYPES = Object.freeze([
  { value: 'official-portal', label: 'Official transparency / grievance portal' },
  { value: 'official-notice', label: 'Official notice or circular' },
  { value: 'court-or-tribunal', label: 'Court / tribunal public order' },
  { value: 'other-public-source', label: 'Other public source — verify authority' },
]);

function isSafePublicSourceUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    const sensitiveKeys = ['token', 'access_token', 'auth', 'session', 'sessionid', 'api_key', 'apikey', 'email', 'phone'];
    return ![...url.searchParams.keys()].some((key) => sensitiveKeys.includes(key.toLocaleLowerCase()));
  } catch {
    return false;
  }
}

function containsLikelyIdentifier(value) {
  const text = String(value || '');
  return /\b[A-Z]{5}\d{4}[A-Z]\b/i.test(text)
    || /\b(?:\d{4}[ -]?){2}\d{4}\b/.test(text)
    || /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)
    || /(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}\b/.test(text);
}

export function normalizeSourceValue(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateSourceProvenance(input) {
  const errors = [];
  if (!input?.portalName?.trim() || input.portalName.length > 140) errors.push('Portal / issuing authority name is required.');
  if (!input?.jurisdiction?.trim() || input.jurisdiction.length > 120) errors.push('Jurisdiction is required.');
  if (!SOURCE_RECORD_TYPES.some((item) => item.value === input?.sourceType)) errors.push('Choose a supported public source type.');
  if (!input?.sourceUrl || !isSafePublicSourceUrl(input.sourceUrl)) errors.push('Source URL must be a public HTTPS link without embedded credentials or tracking tokens.');
  if (!input?.effectiveFrom || !Number.isFinite(Date.parse(input.effectiveFrom))) errors.push('Effective-from date is required.');
  if (input?.effectiveTo && !Number.isFinite(Date.parse(input.effectiveTo))) errors.push('Effective-to date is invalid.');
  if (!input?.lastVerifiedAt || !Number.isFinite(Date.parse(input.lastVerifiedAt))) errors.push('Last-verified date is required.');
  if (input?.effectiveTo && input?.effectiveFrom && Date.parse(input.effectiveTo) < Date.parse(input.effectiveFrom)) {
    errors.push('Effective-to date cannot precede effective-from date.');
  }
  if ((input?.caseReference || '').length > 100) errors.push('Case / notice reference must be 100 characters or fewer.');
  if (containsLikelyIdentifier(input?.caseReference)) errors.push('Do not include personal identifiers in a public case / notice reference.');
  if ((input?.sourceVersion || '').length > 60) errors.push('Source version must be 60 characters or fewer.');
  return [...new Set(errors)];
}

export function createSourceProvenance(input, id = 'redaction-source-' + Date.now()) {
  const errors = validateSourceProvenance(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    source: {
      id,
      portalName: input.portalName.trim(),
      jurisdiction: input.jurisdiction.trim(),
      sourceType: input.sourceType,
      sourceUrl: input.sourceUrl.trim(),
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo || null,
      lastVerifiedAt: input.lastVerifiedAt,
      caseReference: String(input.caseReference || '').trim(),
      sourceVersion: String(input.sourceVersion || '').trim(),
      provenanceStatus: 'user-entered-unverified',
      createdAt: new Date().toISOString(),
    },
  };
}

export function getSourceFreshness(source, selectedDate = new Date().toISOString().slice(0, 10), now = Date.now()) {
  if (!source) return { status: 'missing', label: 'Source missing', effective: false };
  const checked = Date.parse(source.lastVerifiedAt || '');
  const date = Date.parse(selectedDate);
  const start = Date.parse(source.effectiveFrom || '');
  const end = source.effectiveTo ? Date.parse(source.effectiveTo) : Infinity;
  if (![checked, date, start].every(Number.isFinite)) return { status: 'invalid', label: 'Source dates invalid', effective: false };
  if (date < start || date > end) return { status: 'out-of-period', label: 'Source not effective on selected date', effective: false };
  if (checked > now + 60000) return { status: 'invalid', label: 'Last-verified date is in the future', effective: true };
  if (now - checked > 180 * 86400000) return { status: 'stale', label: 'Source needs re-verification', effective: true };
  return { status: 'current', label: 'Source date is current', effective: true };
}

export function findSourceVersionConflicts(sources) {
  const conflicts = [];
  for (let index = 0; index < (sources || []).length; index += 1) {
    for (let next = index + 1; next < sources.length; next += 1) {
      const first = sources[index];
      const second = sources[next];
      const sameScope = normalizeSourceValue(first.portalName) === normalizeSourceValue(second.portalName)
        && normalizeSourceValue(first.jurisdiction) === normalizeSourceValue(second.jurisdiction)
        && first.sourceType === second.sourceType;
      if (!sameScope) continue;
      const firstStart = Date.parse(first.effectiveFrom);
      const secondStart = Date.parse(second.effectiveFrom);
      const firstEnd = first.effectiveTo ? Date.parse(first.effectiveTo) : Infinity;
      const secondEnd = second.effectiveTo ? Date.parse(second.effectiveTo) : Infinity;
      const overlaps = firstStart <= secondEnd && secondStart <= firstEnd;
      if (overlaps && (first.sourceVersion !== second.sourceVersion || first.sourceUrl !== second.sourceUrl)) {
        conflicts.push({
          id: 'source-conflict:' + first.id + ':' + second.id,
          firstSourceId: first.id,
          secondSourceId: second.id,
          portalName: first.portalName,
          jurisdiction: first.jurisdiction,
          effectiveOverlap: true,
          status: 'needs-human-resolution',
        });
      }
    }
  }
  return conflicts;
}

export function createSourceConflictDecision(conflict, decision, reason) {
  requirePermission('grievanceRedaction.review');
  if (!conflict?.id) return { ok: false, error: 'Source conflict not found.' };
  if (!['first-source-current', 'second-source-current', 'both-superseded', 'not-a-conflict'].includes(decision)) {
    return { ok: false, error: 'Choose a supported source conflict decision.' };
  }
  if (!String(reason || '').trim()) return { ok: false, error: 'A source conflict decision reason is required.' };
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(reason) || /\b(?:\d{4}[ -]?){2}\d{4}\b/.test(reason) || /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(reason) || /(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}\b/.test(reason)) return { ok: false, error: 'Do not include raw personal identifiers in source audit notes.' };
  return {
    ok: true,
    decision: {
      conflictId: conflict.id,
      decision,
      reason: String(reason).trim().slice(0, 500),
      actor: actorLabel(),
      decidedAt: new Date().toISOString(),
      status: 'human-resolved',
    },
  };
}

export function buildSourceProvenanceSummary(source) {
  if (!source) return { complete: false, lines: ['No public source provenance supplied.'] };
  const lines = [
    'Portal / authority: ' + source.portalName,
    'Jurisdiction: ' + source.jurisdiction,
    'Source type: ' + (SOURCE_RECORD_TYPES.find((item) => item.value === source.sourceType)?.label || 'Unknown'),
    'Effective period: ' + source.effectiveFrom + (source.effectiveTo ? ' to ' + source.effectiveTo : ' onward'),
    'Last verified: ' + source.lastVerifiedAt,
    'Source version: ' + (source.sourceVersion || 'Not stated'),
  ];
  if (source.caseReference) lines.push('Public case / notice reference: ' + source.caseReference);
  lines.push('Source URL: ' + source.sourceUrl);
  return { complete: true, lines };
}

export function getSourceGovernanceNotice() {
  return 'Source links and dates are user-entered provenance, not automatic verification. A reviewer must confirm authority, jurisdiction, effective dates and any superseding notice before approval.';
}
