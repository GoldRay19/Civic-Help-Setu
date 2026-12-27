/**
 * @file engine.js
 * @description Pure domain logic for Public Bicycle Sharing Dock Availability
 * and Safety Defect Reporting Map (#6108): freshness evaluation, jurisdiction
 * grouping, filtering, duplicate detection, reviewer permissions, auditable
 * change history, and printable summaries.
 */

import {
  DEFAULT_AS_OF_DATE,
  DEFECT_CATEGORIES,
  JURISDICTION_TIERS,
  STALE_AFTER_DAYS,
} from './catalog.js';
import { redactSensitiveText } from './privacy.js';
import { parseIsoDateStrict } from './schema.js';

const MS_PER_DAY = 86_400_000;

export function daysBetweenIso(olderIso, newerIso = DEFAULT_AS_OF_DATE) {
  const older = parseIsoDateStrict(olderIso);
  const newer = parseIsoDateStrict(newerIso);
  if (!older || !newer) return null;
  return Math.floor((newer.getTime() - older.getTime()) / MS_PER_DAY);
}

/**
 * Evaluates record freshness and review flags without mutating source data.
 */
export function evaluateRecordFreshness(
  record = {},
  asOfDate = DEFAULT_AS_OF_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
) {
  const ageDays = daysBetweenIso(record.lastVerifiedAt, asOfDate);
  const isDateMissing = ageDays === null;
  const isStale = !isDateMissing && ageDays > staleAfterDays;
  const flags = [];

  if (record.verificationStatus === 'superseded') flags.push('superseded');
  if (record.verificationStatus === 'conflicting') flags.push('conflicting');
  if (record.verificationStatus === 'unavailable') flags.push('unavailable');
  if (record.verificationStatus === 'incomplete') flags.push('incomplete');
  if (record.verificationStatus === 'unverified' || isDateMissing) flags.push('unverified');
  if (record.verificationStatus === 'stale' || (isStale && record.verificationStatus !== 'superseded')) {
    flags.push('stale');
  }
  if (record.publishedCapacity === null && !flags.includes('incomplete')) {
    flags.push('incomplete');
  }

  let effectiveStatus = record.verificationStatus || 'unverified';
  if (effectiveStatus === 'verified' && isStale) {
    effectiveStatus = 'stale';
  }
  if (effectiveStatus === 'verified' && isDateMissing) {
    effectiveStatus = 'unverified';
  }

  return {
    ageDays,
    isStale,
    isDateMissing,
    effectiveStatus,
    needsReview: flags.length > 0,
    flags: Array.from(new Set(flags)),
  };
}

/**
 * Keeps national, state, district, municipal, and agency rules strictly separated.
 */
export function groupRulesByJurisdiction(rules = [], asOfDate = DEFAULT_AS_OF_DATE) {
  const grouped = {};
  for (const tier of JURISDICTION_TIERS) {
    grouped[tier] = [];
  }

  for (const rule of rules) {
    const tier = JURISDICTION_TIERS.includes(rule.jurisdiction) ? rule.jurisdiction : 'agency';
    grouped[tier].push({
      ...rule,
      freshness: evaluateRecordFreshness(rule, asOfDate),
    });
  }

  return grouped;
}

/**
 * Filters docks or rules by search text, jurisdiction tier, effective status,
 * corridor, and flagged-only toggle.
 */
export function filterDirectoryItems(items = [], filters = {}, asOfDate = DEFAULT_AS_OF_DATE) {
  const query = String(filters.query || '').trim().toLowerCase();
  const jurisdiction = filters.jurisdiction || 'all';
  const status = filters.status || 'all';
  const corridor = filters.corridor || 'all';
  const onlyFlagged = Boolean(filters.onlyFlagged);

  return items
    .map((item) => ({
      ...item,
      freshness: evaluateRecordFreshness(item, asOfDate),
    }))
    .filter((item) => {
      if (jurisdiction !== 'all' && item.jurisdiction !== jurisdiction) return false;
      if (status !== 'all' && item.freshness.effectiveStatus !== status && !item.freshness.flags.includes(status)) {
        return false;
      }
      if (corridor !== 'all' && item.corridor && item.corridor !== corridor) return false;
      if (onlyFlagged && !item.freshness.needsReview) return false;

      if (query) {
        const haystack = [
          item.id,
          item.dockCode,
          item.name,
          item.title,
          item.corridor,
          item.wardLabel,
          item.issuingAuthority,
          item.jurisdiction,
          item.jurisdictionLabel,
          item.summary,
          item.accessNotes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokenSet(value) {
  return new Set(
    normalizeToken(value)
      .split(' ')
      .filter((t) => t.length >= 3),
  );
}

function jaccardSimilarity(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

/**
 * Detects duplicate dock records by normalized dockCode or identical name + ward.
 */
export function detectDuplicateDocks(docks = []) {
  const byCode = new Map();
  const byNameWard = new Map();
  const duplicates = [];

  for (const dock of docks) {
    const codeKey = normalizeToken(dock.dockCode);
    if (codeKey) {
      if (byCode.has(codeKey)) {
        duplicates.push({
          reason: 'duplicate_dock_code',
          firstId: byCode.get(codeKey),
          duplicateId: dock.id,
          matchValue: dock.dockCode,
        });
      } else {
        byCode.set(codeKey, dock.id);
      }
    }

    const nameWardKey = `${normalizeToken(dock.name)}::${normalizeToken(dock.wardLabel)}`;
    if (normalizeToken(dock.name)) {
      if (byNameWard.has(nameWardKey)) {
        const firstId = byNameWard.get(nameWardKey);
        const alreadyReported = duplicates.some(
          (d) => d.firstId === firstId && d.duplicateId === dock.id,
        );
        if (!alreadyReported) {
          duplicates.push({
            reason: 'matching_name_and_ward',
            firstId,
            duplicateId: dock.id,
            matchValue: `${dock.name} (${dock.wardLabel || 'unspecified ward'})`,
          });
        }
      } else {
        byNameWard.set(nameWardKey, dock.id);
      }
    }
  }

  return duplicates;
}

/**
 * Detects probable duplicate defect reports for the same dock.
 */
export function detectDuplicateDefects(candidate = {}, existingDefects = [], windowDays = 7) {
  const candidateTokens = tokenSet(candidate.summary);
  const candidateDock = normalizeToken(candidate.dockCode || candidate.dockId);
  const matches = [];

  for (const existing of existingDefects) {
    if (candidate.id && existing.id === candidate.id) continue;
    const existingDock = normalizeToken(existing.dockCode || existing.dockId);
    if (!candidateDock || candidateDock !== existingDock) continue;

    const sameCategory = candidate.categoryId && candidate.categoryId === existing.categoryId;
    const diffDays = daysBetweenIso(existing.observedAt, candidate.observedAt);
    const withinWindow = diffDays !== null && Math.abs(diffDays) <= windowDays;
    const similarity = jaccardSimilarity(candidateTokens, tokenSet(existing.summary));

    if ((sameCategory && withinWindow) || similarity >= 0.5) {
      matches.push({
        existingId: existing.id,
        dockCode: existing.dockCode,
        reason: sameCategory && withinWindow ? 'same_dock_category_and_window' : 'similar_description',
        similarity: Number(similarity.toFixed(2)),
        dayGap: diffDays === null ? null : Math.abs(diffDays),
        summaryPreview: redactSensitiveText(existing.summary, { maxLength: 140 }).text,
      });
    }
  }

  return matches;
}

const ROLE_PERMISSIONS = {
  resident: new Set(['read_directory', 'create_local_draft', 'export_summary']),
  reviewer: new Set([
    'read_directory',
    'create_local_draft',
    'export_summary',
    'verify_record',
    'flag_status',
    'append_reviewer_note',
    'supersede_record',
  ]),
};

export function canPerformAction(role, action) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return perms.has(action);
}

/**
 * Appends an immutable, privacy-redacted audit entry when authorized by role.
 */
export function appendChangeHistory(
  record,
  {
    actorRole,
    action,
    field = 'verificationStatus',
    summary = '',
    timestamp = '2026-12-27T12:00:00Z',
    newStatus = null,
    newReviewerNote = null,
  } = {},
) {
  const requiredPermission =
    action === 'verified'
      ? 'verify_record'
      : action === 'superseded'
        ? 'supersede_record'
        : action === 'reviewer_note'
          ? 'append_reviewer_note'
          : 'flag_status';

  if (!canPerformAction(actorRole, requiredPermission)) {
    return {
      ok: false,
      error: `Role "${actorRole || 'unknown'}" is not permitted to perform "${action}". Only reviewer accounts can update official verification or audit history.`,
      record,
    };
  }

  const cleanSummary = redactSensitiveText(summary, { maxLength: 300 }).text;
  if (!cleanSummary) {
    return {
      ok: false,
      error: 'A brief audit reason is required.',
      record,
    };
  }

  const existingHistory = Array.isArray(record.changeHistory) ? record.changeHistory : [];
  const entry = {
    id: `chg-${existingHistory.length + 1}-${record.id}`,
    timestamp,
    actorRole,
    action,
    field,
    summary: cleanSummary,
  };

  const nextRecord = {
    ...record,
    changeHistory: [...existingHistory, entry],
  };

  if (newStatus) {
    nextRecord.verificationStatus = newStatus;
    if (newStatus === 'verified') {
      nextRecord.lastVerifiedAt = timestamp.slice(0, 10);
    }
  }
  if (typeof newReviewerNote === 'string' && newReviewerNote.trim()) {
    nextRecord.reviewerNotes = redactSensitiveText(newReviewerNote, { maxLength: 500 }).text;
  }

  return { ok: true, entry, record: nextRecord };
}

export function getCategoryLabel(categoryId) {
  const found = DEFECT_CATEGORIES.find((c) => c.id === categoryId);
  return found ? found.label : 'Unspecified defect';
}

/**
 * Generates a privacy-safe, plain-language summary suitable for printing or saving offline.
 */
export function buildPrintableSummary({
  dock = null,
  draft = {},
  checkedEvidenceLabels = [],
  completedStepsCount = 0,
  totalStepsCount = 5,
  relatedRules = [],
  escalationChannels = [],
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const safeSummary = redactSensitiveText(draft.summary || '').text;
  const safeRisk = redactSensitiveText(draft.safetyRiskNote || '').text;
  const safeEvidenceNote = redactSensitiveText(draft.evidenceDescription || '').text;
  const safeRefNote = redactSensitiveText(draft.operatorRefNote || '').text;

  const lines = [
    'PUBLIC BICYCLE SHARING — CITIZEN SAFETY DEFECT SUMMARY',
    'Civic Help Setu (Independent civic-information platform — NOT a government authority)',
    `Prepared on: ${asOfDate}`,
    'Record label: USER-ENTERED LOCAL DRAFT (UNVERIFIED — NOT OFFICIAL CASE STATUS)',
    'Live dock availability feed: NOT CONNECTED',
    '',
    '1. SELECTED DOCK (DIRECTORY RECORD)',
    dock
      ? `${dock.dockCode} — ${dock.name} | Jurisdiction: ${dock.jurisdiction} | Authority: ${dock.issuingAuthority}`
      : `Dock code: ${draft.dockCode || 'Not selected'}`,
    dock ? `Source URL: ${dock.sourceUrl} (Last verified: ${dock.lastVerifiedAt}, Status: ${dock.verificationStatus})` : '',
    '',
    '2. DEFECT OBSERVATION (USER-ENTERED, REDACTED)',
    `Category: ${getCategoryLabel(draft.categoryId)}`,
    `Severity: ${draft.severity || 'Not specified'}`,
    `Observed date: ${draft.observedAt || 'Not specified'}`,
    `Summary: ${safeSummary || 'None entered'}`,
    safeRisk ? `Safety risk note: ${safeRisk}` : '',
    safeEvidenceNote ? `Optional photo/evidence note: ${safeEvidenceNote}` : '',
    safeRefNote ? `Optional operator ref note: ${safeRefNote}` : '',
    '',
    `3. GUIDED JOURNEY PROGRESS: ${completedStepsCount}/${totalStepsCount} steps completed`,
    checkedEvidenceLabels.length
      ? `Checklist items prepared: ${checkedEvidenceLabels.join('; ')}`
      : 'Checklist items prepared: None checked yet',
    '',
    '4. APPLICABLE JURISDICTION RULES (VERIFY BEFORE ACTING)',
    ...(relatedRules.length
      ? relatedRules.map(
          (r) =>
            `- [${String(r.jurisdiction).toUpperCase()}] ${r.title} (${r.verificationStatus}) — ${r.sourceUrl}`,
        )
      : ['- Confirm local municipal/operator rules directly at the physical dock board.']),
    '',
    '5. SUGGESTED OFFICIAL ESCALATION ORDER (NO GUARANTEED SLA)',
    ...escalationChannels.map((c) => `${c.order}. ${c.name} — ${c.sourceUrl}`),
    '',
    'NOTICE: Do not attach passwords, OTPs, bank credentials, or full identity documents.',
  ];

  return lines.filter((line) => line !== '').join('\n');
}
