/**
 * Pure domain engine for Emergency Control Room contact validation, freshness
 * evaluation, changed-number monitoring, duplicate-office detection, withdrawal
 * planning, and privacy-safe audit exports (#8049).
 */

import { REGISTRY_META, FALLBACK_CHANNELS } from './catalog.js';
import { isValidIsoDate, validateRegistryDataset } from './schema.js';
import { redactReviewerText } from './privacy.js';

const ACTIVE_STATUSES = new Set([
  'verified',
  'pending_review',
  'stale',
  'changed',
  'unavailable_source',
  'duplicate_flagged',
]);

const STATUS_SORT_PRIORITY = {
  duplicate_flagged: 0,
  changed: 1,
  unavailable_source: 2,
  stale: 3,
  pending_review: 4,
  verified: 5,
  superseded: 6,
  withdrawn: 7,
};

function parseUtcDay(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes age in whole days between `isoDate` and `referenceDate`.
 */
export function daysBetweenIso(isoDate, referenceDate = REGISTRY_META.referenceDate) {
  const from = parseUtcDay(isoDate);
  const to = parseUtcDay(referenceDate);
  if (from === null || to === null) return null;
  return Math.max(0, Math.floor((to - from) / 86_400_000));
}

/**
 * Classifies contact verification freshness against aging and stale SLAs.
 */
export function evaluateFreshness(
  lastVerifiedAt,
  referenceDate = REGISTRY_META.referenceDate,
  {
    agingAfterDays = REGISTRY_META.contactAgingAfterDays,
    staleAfterDays = REGISTRY_META.contactStaleAfterDays,
  } = {},
) {
  const ageDays = daysBetweenIso(lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return { level: 'missing', ageDays: null, label: 'No verified date' };
  }
  if (ageDays > staleAfterDays) {
    return { level: 'stale', ageDays, label: `Stale (${ageDays}d old)` };
  }
  if (ageDays > agingAfterDays) {
    return { level: 'aging', ageDays, label: `Aging (${ageDays}d old)` };
  }
  return { level: 'fresh', ageDays, label: `Current (${ageDays}d old)` };
}

/**
 * Normalizes an office name to catch near-duplicate listings across spellings.
 */
export function normalizeOfficeName(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(?:control room|emergency operations centre|operations center|deoc|seoc|disaster|emergency|cell|desk|office|temporary|legacy line|reference)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Normalizes a phone/SMS token for collision comparisons (ignores formatting).
 */
export function normalizeChannelToken(value = '') {
  const raw = String(value || '').trim().toUpperCase();
  if (!raw) return '';
  if (
    /^(?:NOT PUBLISHED|NOT CONFIRMED|WITHDRAWN|ARCHIVED|SOURCE|CHECK|WEB|GEO-)/.test(
      raw,
    )
  ) {
    return '';
  }
  return raw.replace(/[\s()/-]+/g, '');
}

/**
 * Detects changed phone/SMS/web/accessible values from change logs and checks
 * whether any previous number is still actively listed in another record.
 */
export function detectChangedNumbers(contacts = []) {
  const alerts = [];
  const activeRecords = contacts.filter((c) => ACTIVE_STATUSES.has(c.status));

  for (const record of contacts) {
    const history = Array.isArray(record.changeLog) ? record.changeLog : [];
    for (const entry of history) {
      if (!entry || !['phone', 'sms', 'web', 'accessible'].includes(entry.field)) {
        continue;
      }
      const prevNorm = normalizeChannelToken(entry.previousValue);
      const nextNorm = normalizeChannelToken(entry.newValue);
      if (!prevNorm || prevNorm === nextNorm) continue;

      const stillActiveElsewhere = activeRecords.filter((other) => {
        if (other.id === record.id) return false;
        const otherVal = normalizeChannelToken(other.channels?.[entry.field]?.value);
        return otherVal === prevNorm;
      });

      const linkedSuperseded = contacts.filter((other) => {
        if (other.id === record.id) return false;
        const otherVal = normalizeChannelToken(other.channels?.[entry.field]?.value);
        return otherVal === prevNorm && other.supersededById === record.id;
      });

      alerts.push({
        id: `${record.id}:${entry.changeId || entry.date}:${entry.field}`,
        recordId: record.id,
        officeName: record.officeName,
        jurisdiction: record.jurisdiction,
        field: entry.field,
        date: entry.date,
        previousValue: entry.previousValue,
        newValue: entry.newValue,
        summary: entry.summary || '',
        status: entry.status || 'pending_review',
        stillActiveElsewhereIds: stillActiveElsewhere.map((r) => r.id),
        supersededRecordIds: linkedSuperseded.map((r) => r.id),
        severity: stillActiveElsewhere.length > 0 ? 'high' : 'medium',
        needsWithdrawalCheck:
          stillActiveElsewhere.length > 0 ||
          record.status === 'changed' ||
          entry.status === 'pending_review',
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    return String(b.date).localeCompare(String(a.date));
  });
}

/**
 * Detects duplicate offices across active records using:
 * 1. Exact `officeKey` match
 * 2. Normalized office name within the same `(stateId, districtId, officeLevel)`
 * 3. Shared active phone token across different `officeKey`s
 *
 * Intentional `superseded` / `withdrawn` predecessor records are excluded so
 * valid replacement chains do not trigger false duplicate alerts.
 */
export function detectDuplicateOffices(contacts = []) {
  const active = contacts.filter((c) => ACTIVE_STATUSES.has(c.status));
  const groups = [];
  const seenSignatures = new Set();

  function addGroup(reason, matchKey, members) {
    if (members.length < 2) return;
    const ids = members.map((m) => m.id).sort();
    const signature = `${reason}:${ids.join('|')}`;
    if (seenSignatures.has(signature)) return;
    seenSignatures.add(signature);
    groups.push({
      id: `${reason}-${matchKey}`.replace(/[^a-zA-Z0-9:-]+/g, '-'),
      reason,
      matchKey,
      severity: reason === 'exact_office_key' || reason === 'shared_active_phone' ? 'high' : 'medium',
      recordIds: ids,
      records: members.map((m) => ({
        id: m.id,
        officeName: m.officeName,
        jurisdiction: m.jurisdiction,
        status: m.status,
        phone: m.channels?.phone?.value || '',
        lastVerifiedAt: m.lastVerifiedAt || '',
      })),
    });
  }

  // 1. Exact officeKey duplicates
  const byKey = new Map();
  for (const rec of active) {
    const k = String(rec.officeKey || '').trim().toLowerCase();
    if (!k) continue;
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(rec);
  }
  for (const [key, members] of byKey.entries()) {
    addGroup('exact_office_key', key, members);
  }

  // 2. Normalized name collision inside same scope
  const byScopeName = new Map();
  for (const rec of active) {
    const norm = normalizeOfficeName(rec.officeName);
    if (!norm) continue;
    const scopeKey = `${rec.stateId}:${rec.districtId}:${rec.officeLevel}:${norm}`;
    if (!byScopeName.has(scopeKey)) byScopeName.set(scopeKey, []);
    byScopeName.get(scopeKey).push(rec);
  }
  for (const [key, members] of byScopeName.entries()) {
    const distinctOfficeKeys = new Set(members.map((m) => m.officeKey));
    if (distinctOfficeKeys.size > 1) {
      addGroup('similar_office_name', key, members);
    }
  }

  // 3. Shared active phone token across distinct officeKeys
  const byPhone = new Map();
  for (const rec of active) {
    const token = normalizeChannelToken(rec.channels?.phone?.value);
    if (!token) continue;
    if (!byPhone.has(token)) byPhone.set(token, []);
    byPhone.get(token).push(rec);
  }
  for (const [token, members] of byPhone.entries()) {
    const distinctOfficeKeys = new Set(members.map((m) => m.officeKey));
    if (distinctOfficeKeys.size > 1) {
      addGroup('shared_active_phone', token, members);
    }
  }

  return groups;
}

/**
 * Builds a structured withdrawal plan so obsolete numbers can be retired
 * quickly with clear fallback guidance.
 */
export function buildWithdrawalPlan(
  record,
  replacementRecord = null,
  { reason = '', date = REGISTRY_META.referenceDate } = {},
) {
  if (!record) return null;
  const hasReplacement = Boolean(replacementRecord && replacementRecord.id !== record.id);
  return {
    recordId: record.id,
    officeName: record.officeName,
    nextStatus: hasReplacement ? 'superseded' : 'withdrawn',
    supersededById: hasReplacement ? replacementRecord.id : null,
    replacementOfficeName: hasReplacement ? replacementRecord.officeName : null,
    withdrawnAt: date,
    reason:
      redactReviewerText(reason, { max: 300, multiline: false }) ||
      (hasReplacement
        ? `Replaced by ${replacementRecord.id}.`
        : 'Withdrawn pending official replacement.'),
    fallbackChannels: hasReplacement
      ? []
      : FALLBACK_CHANNELS.slice(0, 3).map((ch) => ({
          number: ch.number,
          label: ch.label,
        })),
    checklist: [
      'Confirm obsolete number from official agency notice (never test-call).',
      'Disable click-to-dial links on the withdrawn/superseded entry.',
      hasReplacement
        ? `Link supersededById to ${replacementRecord.id} and keep old entry for audit history.`
        : 'Route users to recognized fallback channels (112, 1070, 1077) until a replacement is verified.',
      'Re-run duplicate-office and changed-number checks after approval.',
    ],
  };
}

/**
 * Applies approved/withdrawn local reviewer actions to an immutable copy of
 * the contact registry for instant reviewer feedback.
 */
export function applyLocalReviewAction(
  contacts = [],
  review = null,
  referenceDate = REGISTRY_META.referenceDate,
) {
  if (!review || !review.contactId) return contacts;
  if (review.reviewState !== 'approved_local' && review.reviewState !== 'withdrawn_local') {
    return contacts;
  }

  return contacts.map((record) => {
    if (record.id !== review.contactId) return record;
    const changeDate = isValidIsoDate(review.observedDate)
      ? review.observedDate
      : referenceDate;
    const baseLog = Array.isArray(record.changeLog) ? record.changeLog : [];
    const safeProposed = redactReviewerText(review.proposedValue || '', {
      max: 240,
      multiline: false,
    });
    const safeSummary = redactReviewerText(review.summary || '', {
      max: 400,
      multiline: true,
    });

    if (review.action === 'confirm_unchanged') {
      return {
        ...record,
        status: 'verified',
        lastVerifiedAt: changeDate,
        verifiedByRole: review.reviewerRole || record.verifiedByRole,
        changeLog: [
          {
            changeId: review.id,
            date: changeDate,
            field: 'verification',
            previousValue: record.lastVerifiedAt || 'none',
            newValue: changeDate,
            summary: safeSummary || 'Confirmed unchanged via official source.',
            sourceId: record.sourceIds?.[0] || 'ndma-main',
            recordedByRole: review.reviewerRole || 'Reviewer (Role)',
            status: 'approved',
          },
          ...baseLog,
        ],
      };
    }

    if (review.action === 'number_changed') {
      const targetField = ['phone', 'sms', 'web', 'accessible'].includes(review.fieldName)
        ? review.fieldName
        : 'phone';
      const prevValue = record.channels?.[targetField]?.value || '';
      const nextValue = safeProposed || prevValue;
      return {
        ...record,
        status: 'changed',
        lastVerifiedAt: changeDate,
        verifiedByRole: review.reviewerRole || record.verifiedByRole,
        channels: {
          ...record.channels,
          [targetField]: {
            ...record.channels?.[targetField],
            value: nextValue,
            allowDial:
              record.dataKind === 'illustrative_demo'
                ? false
                : record.channels?.[targetField]?.allowDial,
          },
        },
        changeLog: [
          {
            changeId: review.id,
            date: changeDate,
            field: targetField,
            previousValue: prevValue,
            newValue: nextValue,
            summary: safeSummary || 'Updated from reviewer workflow.',
            sourceId: record.sourceIds?.[0] || 'ndma-main',
            recordedByRole: review.reviewerRole || 'Reviewer (Role)',
            status: 'approved',
          },
          ...baseLog,
        ],
      };
    }

    if (review.action === 'mark_superseded' || review.action === 'withdraw_obsolete') {
      const isSuperseded =
        review.action === 'mark_superseded' &&
        Boolean(review.replacementContactId) &&
        review.replacementContactId !== record.id;
      const nextStatus = isSuperseded ? 'superseded' : 'withdrawn';
      return {
        ...record,
        status: nextStatus,
        supersededById: isSuperseded ? review.replacementContactId : null,
        supersededReason: safeSummary || 'Retired via reviewer workflow.',
        withdrawnAt: changeDate,
        channels: Object.fromEntries(
          Object.entries(record.channels || {}).map(([k, ch]) => [
            k,
            {
              ...ch,
              allowDial: false,
              status: k === 'phone' || k === 'sms' ? 'unavailable' : ch.status,
            },
          ]),
        ),
        changeLog: [
          {
            changeId: review.id,
            date: changeDate,
            field: 'status',
            previousValue: record.status,
            newValue: nextStatus,
            summary: safeSummary || `Marked ${nextStatus} locally.`,
            sourceId: record.sourceIds?.[0] || 'ndma-main',
            recordedByRole: review.reviewerRole || 'Reviewer (Role)',
            status: 'approved',
          },
          ...baseLog,
        ],
      };
    }

    if (review.action === 'flag_duplicate') {
      return {
        ...record,
        status: 'duplicate_flagged',
        changeLog: [
          {
            changeId: review.id,
            date: changeDate,
            field: 'status',
            previousValue: record.status,
            newValue: 'duplicate_flagged',
            summary: safeSummary || 'Flagged as potential duplicate office.',
            sourceId: record.sourceIds?.[0] || 'ndma-main',
            recordedByRole: review.reviewerRole || 'Reviewer (Role)',
            status: 'approved',
          },
          ...baseLog,
        ],
      };
    }

    if (review.action === 'source_unavailable') {
      return {
        ...record,
        status: 'unavailable_source',
        changeLog: [
          {
            changeId: review.id,
            date: changeDate,
            field: 'status',
            previousValue: record.status,
            newValue: 'unavailable_source',
            summary: safeSummary || 'Linked official source reported unavailable.',
            sourceId: record.sourceIds?.[0] || 'ndma-main',
            recordedByRole: review.reviewerRole || 'Reviewer (Role)',
            status: 'approved',
          },
          ...baseLog,
        ],
      };
    }

    return record;
  });
}

/**
 * Filters control-room contacts by search query, level, state, status,
 * freshness, channel availability, data kind, and obsolete visibility.
 */
export function filterContacts(
  contacts = [],
  filters = {},
  { sources = [], referenceDate = REGISTRY_META.referenceDate } = {},
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  return contacts.filter((rec) => {
    if (
      filters.hideObsolete &&
      (rec.status === 'superseded' || rec.status === 'withdrawn')
    ) {
      return false;
    }
    if (filters.officeLevel && filters.officeLevel !== 'all' && rec.officeLevel !== filters.officeLevel) {
      return false;
    }
    if (filters.stateId && filters.stateId !== 'all' && rec.stateId !== filters.stateId) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && rec.status !== filters.status) {
      return false;
    }
    if (filters.dataKind && filters.dataKind !== 'all' && rec.dataKind !== filters.dataKind) {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const fr = evaluateFreshness(rec.lastVerifiedAt, referenceDate);
      if (fr.level !== filters.freshness) return false;
    }
    if (filters.channel && filters.channel !== 'all') {
      const ch = rec.channels?.[filters.channel];
      if (!ch || ch.status !== 'published') return false;
    }
    if (filters.unavailableOnly) {
      const linkedUnavailable = (rec.sourceIds || []).some(
        (sid) => sourceMap.get(sid)?.sourceStatus === 'unavailable',
      );
      if (rec.status !== 'unavailable_source' && !linkedUnavailable) return false;
    }
    if (query) {
      const haystack = [
        rec.id,
        rec.officeKey,
        rec.officeName,
        rec.jurisdiction,
        rec.stateName,
        rec.districtName,
        rec.channels?.phone?.value,
        rec.channels?.sms?.value,
        rec.channels?.web?.value,
        rec.channels?.accessible?.value,
        rec.uncertaintyNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Sorts records by priority, freshness, jurisdiction, or office name.
 */
export function sortContacts(
  contacts = [],
  sortBy = 'priority',
  { referenceDate = REGISTRY_META.referenceDate } = {},
) {
  const list = [...contacts];
  if (sortBy === 'name') {
    return list.sort((a, b) => a.officeName.localeCompare(b.officeName));
  }
  if (sortBy === 'jurisdiction') {
    return list.sort((a, b) => a.jurisdiction.localeCompare(b.jurisdiction));
  }
  if (sortBy === 'newest_verified') {
    return list.sort((a, b) =>
      String(b.lastVerifiedAt || '').localeCompare(String(a.lastVerifiedAt || '')),
    );
  }
  if (sortBy === 'oldest_verified') {
    return list.sort((a, b) => {
      const ageA = daysBetweenIso(a.lastVerifiedAt, referenceDate) ?? Number.MAX_SAFE_INTEGER;
      const ageB = daysBetweenIso(b.lastVerifiedAt, referenceDate) ?? Number.MAX_SAFE_INTEGER;
      return ageB - ageA;
    });
  }
  return list.sort((a, b) => {
    const pa = STATUS_SORT_PRIORITY[a.status] ?? 99;
    const pb = STATUS_SORT_PRIORITY[b.status] ?? 99;
    if (pa !== pb) return pa - pb;
    return a.officeName.localeCompare(b.officeName);
  });
}

/**
 * Produces dataset-level summary counts, change alerts, duplicate groups, and
 * schema integrity results.
 */
export function buildDatasetAudit(
  contacts = [],
  sources = [],
  referenceDate = REGISTRY_META.referenceDate,
) {
  const schemaResult = validateRegistryDataset({ sources, contacts });
  const changedAlerts = detectChangedNumbers(contacts);
  const duplicateGroups = detectDuplicateOffices(contacts);
  const unavailableSources = sources.filter((s) => s.sourceStatus === 'unavailable');
  const unavailableSourceIds = new Set(unavailableSources.map((s) => s.id));

  let verifiedCount = 0;
  let staleCount = 0;
  let changedCount = 0;
  let pendingReviewCount = 0;
  let supersededCount = 0;
  let withdrawnCount = 0;
  let unavailableContactCount = 0;

  for (const rec of contacts) {
    const freshness = evaluateFreshness(rec.lastVerifiedAt, referenceDate);
    if (rec.status === 'verified') verifiedCount += 1;
    if (rec.status === 'stale' || (ACTIVE_STATUSES.has(rec.status) && freshness.level === 'stale')) {
      staleCount += 1;
    }
    if (rec.status === 'changed') changedCount += 1;
    if (rec.status === 'pending_review') pendingReviewCount += 1;
    if (rec.status === 'superseded') supersededCount += 1;
    if (rec.status === 'withdrawn') withdrawnCount += 1;
    if (
      rec.status === 'unavailable_source' ||
      (rec.sourceIds || []).some((sid) => unavailableSourceIds.has(sid))
    ) {
      unavailableContactCount += 1;
    }
  }

  return {
    referenceDate,
    totalContacts: contacts.length,
    verifiedCount,
    staleCount,
    changedCount,
    pendingReviewCount,
    supersededCount,
    withdrawnCount,
    unavailableContactCount,
    unavailableSourcesCount: unavailableSources.length,
    changedAlerts,
    duplicateGroups,
    schemaValid: schemaResult.valid,
    schemaIssues:
      schemaResult.sourceErrors.length + schemaResult.contactErrors.length,
  };
}

/**
 * Generates a privacy-safe, plain-language JSON audit export with zero personal
 * staff data.
 */
export function buildSanitizedAuditExport(
  contacts = [],
  sources = [],
  reviews = [],
  referenceDate = REGISTRY_META.referenceDate,
) {
  const audit = buildDatasetAudit(contacts, sources, referenceDate);
  return JSON.stringify(
    {
      generatedAt: referenceDate,
      mode: 'LOCAL_AUDIT_SUMMARY_NO_PERSONAL_DATA',
      noTestCallPolicy: true,
      summary: {
        totalContacts: audit.totalContacts,
        verifiedCount: audit.verifiedCount,
        staleCount: audit.staleCount,
        changedCount: audit.changedCount,
        duplicateGroups: audit.duplicateGroups.length,
        supersededCount: audit.supersededCount,
        withdrawnCount: audit.withdrawnCount,
        unavailableSourcesCount: audit.unavailableSourcesCount,
      },
      duplicateOfficeAlerts: audit.duplicateGroups.map((g) => ({
        reason: g.reason,
        matchKey: g.matchKey,
        recordIds: g.recordIds,
      })),
      changedNumberAlerts: audit.changedAlerts.map((a) => ({
        recordId: a.recordId,
        field: a.field,
        date: a.date,
        previousValue: redactReviewerText(a.previousValue, { max: 80, multiline: false }),
        newValue: redactReviewerText(a.newValue, { max: 80, multiline: false }),
        stillActiveElsewhereIds: a.stillActiveElsewhereIds,
      })),
      queuedLocalReviews: reviews.map((r) => ({
        id: r.id,
        contactId: r.contactId,
        action: r.action,
        reviewState: r.reviewState,
        observedDate: r.observedDate,
        summary: redactReviewerText(r.summary, { max: 300, multiline: false }),
      })),
    },
    null,
    2,
  );
}
