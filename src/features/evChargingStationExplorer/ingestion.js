/**
 * @file ingestion.js
 * @description Record validation, duplicate station detection, versioned
 * ingestion, and structured correction workflow checks (#5508).
 */

import { findDuplicateCandidates } from '../../services/evChargingDirectoryService.js';
import {
  sanitizeCorrectionSubmission,
  stripForbiddenKeys,
} from './privacy.js';
import {
  CORRECTION_STATUSES,
  CORRECTION_TYPES,
  DATA_LAYERS,
  NOTICE_TYPES,
  findForbiddenKeysDeep,
  isSafeHttpsUrl,
  isValidIsoDate,
  isValidIsoDateTime,
  toTimestampMs,
} from './schemas.js';

const VALID_CORRECTION_TYPE_IDS = new Set(CORRECTION_TYPES.map((t) => t.id));

const ALLOWED_TRANSITIONS = Object.freeze({
  queued: ['under_review', 'needs_evidence', 'rejected'],
  under_review: ['needs_evidence', 'verified_for_draft', 'rejected'],
  needs_evidence: ['under_review', 'verified_for_draft', 'rejected'],
  verified_for_draft: [],
  rejected: ['under_review'],
});

export function canTransitionCorrectionStatus(fromStatus, toStatus) {
  if (!CORRECTION_STATUSES.includes(fromStatus) || !CORRECTION_STATUSES.includes(toStatus)) {
    return false;
  }
  return (ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

export function validateStationRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Station record must be an object.'] };
  }

  const forbidden = findForbiddenKeysDeep(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden privacy key(s) present: ${forbidden.join(', ')}`);
  }

  for (const field of ['id', 'name', 'operator', 'jurisdiction', 'locality']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required station field: ${field}`);
    }
  }

  if (!isSafeHttpsUrl(record.sourceUrl)) {
    errors.push('Station record requires a valid https:// sourceUrl.');
  }

  if (!isValidIsoDate(record.tariffEffectiveDate)) {
    errors.push('Station record requires a valid ISO tariffEffectiveDate (YYYY-MM-DD).');
  }

  if (!isValidIsoDateTime(record.lastVerifiedAt)) {
    errors.push('Station record requires a valid ISO lastVerifiedAt date/timestamp.');
  }

  if (!Array.isArray(record.connectors) || record.connectors.length === 0) {
    errors.push('Station record must declare at least one connector.');
  } else {
    record.connectors.forEach((conn, idx) => {
      if (!conn || typeof conn.type !== 'string' || !conn.type.trim()) {
        errors.push(`Connector [${idx}] is missing a connector type.`);
      }
      if (typeof conn.powerKw !== 'number' || !Number.isFinite(conn.powerKw) || conn.powerKw <= 0) {
        errors.push(`Connector [${idx}] must have a positive finite powerKw.`);
      }
    });
  }

  if (!record.tariff || typeof record.tariff !== 'object') {
    errors.push('Station record requires a published tariff block.');
  } else {
    if (
      typeof record.tariff.energyRatePerKwh !== 'number' ||
      !Number.isFinite(record.tariff.energyRatePerKwh) ||
      record.tariff.energyRatePerKwh < 0
    ) {
      errors.push('Tariff requires a non-negative numeric energyRatePerKwh.');
    }
    if (!isValidIsoDate(record.tariff.effectiveDate)) {
      errors.push('Tariff requires a valid ISO effectiveDate.');
    }
  }

  if (record.operatorFeed != null) {
    if (typeof record.operatorFeed !== 'object') {
      errors.push('operatorFeed must be null or an object.');
    } else {
      if (!isValidIsoDateTime(record.operatorFeed.updatedAt)) {
        errors.push('operatorFeed.updatedAt must be a valid ISO timestamp.');
      }
      const { available, total } = record.operatorFeed;
      if (
        typeof available !== 'number' ||
        typeof total !== 'number' ||
        !Number.isFinite(available) ||
        !Number.isFinite(total) ||
        available < 0 ||
        total < 0 ||
        available > total
      ) {
        errors.push('operatorFeed counts must satisfy 0 <= available <= total.');
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateNoticeRecord(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object' || Array.isArray(notice)) {
    return { valid: false, errors: ['Notice record must be an object.'] };
  }

  const forbidden = findForbiddenKeysDeep(notice);
  if (forbidden.length > 0) {
    errors.push(`Forbidden privacy key(s) present: ${forbidden.join(', ')}`);
  }

  for (const field of ['id', 'stationId', 'title', 'summary']) {
    if (typeof notice[field] !== 'string' || !notice[field].trim()) {
      errors.push(`Missing required notice field: ${field}`);
    }
  }

  if (!NOTICE_TYPES.includes(notice.noticeType)) {
    errors.push(`Unsupported noticeType: ${notice.noticeType}`);
  }
  if (!isValidIsoDate(notice.publishedAt)) {
    errors.push('Notice requires valid ISO publishedAt date.');
  }
  if (!isValidIsoDate(notice.effectiveFrom)) {
    errors.push('Notice requires valid ISO effectiveFrom date.');
  }
  if (notice.effectiveUntil != null) {
    if (!isValidIsoDate(notice.effectiveUntil)) {
      errors.push('Notice effectiveUntil must be null or a valid ISO date.');
    } else if (toTimestampMs(notice.effectiveUntil) < toTimestampMs(notice.effectiveFrom)) {
      errors.push('Notice effectiveUntil cannot precede effectiveFrom.');
    }
  }
  if (!isSafeHttpsUrl(notice.sourceUrl)) {
    errors.push('Notice requires a valid https:// sourceUrl.');
  }
  if (
    notice.noticeType === 'tariff_revision' &&
    (typeof notice.revisedTariffPerKwh !== 'number' ||
      !Number.isFinite(notice.revisedTariffPerKwh) ||
      notice.revisedTariffPerKwh < 0)
  ) {
    errors.push('Tariff revision notice requires a non-negative revisedTariffPerKwh.');
  }

  return { valid: errors.length === 0, errors };
}

export function ingestStationRecords(existingStations = [], incomingStations = []) {
  const byId = new Map(existingStations.map((s) => [s.id, { ...s }]));
  const accepted = [];
  const superseded = [];
  const rejected = [];

  for (const raw of incomingStations) {
    const validation = validateStationRecord(raw);
    if (!validation.valid) {
      rejected.push({ id: raw?.id || 'unknown', errors: validation.errors });
      continue;
    }

    const clean = stripForbiddenKeys({
      ...raw,
      dataLayer: raw.dataLayer || DATA_LAYERS.OFFICIAL,
    });

    const current = byId.get(clean.id);
    if (!current) {
      byId.set(clean.id, clean);
      accepted.push(clean.id);
      continue;
    }

    const incomingVerifiedMs = toTimestampMs(clean.lastVerifiedAt);
    const currentVerifiedMs = toTimestampMs(current.lastVerifiedAt);
    if (incomingVerifiedMs >= currentVerifiedMs) {
      const priorSnapshot = { ...current };
      delete priorSnapshot.archivedHistory;
      const archivedHistory = [
        ...(Array.isArray(current.archivedHistory) ? current.archivedHistory : []),
        priorSnapshot,
      ];
      byId.set(clean.id, { ...clean, archivedHistory });
      superseded.push(clean.id);
    } else {
      rejected.push({
        id: clean.id,
        errors: ['Incoming verification timestamp is older than the active station record.'],
      });
    }
  }

  return {
    stations: Array.from(byId.values()),
    accepted,
    superseded,
    rejected,
  };
}

/**
 * Combines proximity/same-locality detection (via evChargingDirectoryService.findDuplicateCandidates)
 * with cross-locality duplicate station name collision detection so residents do not
 * confuse similarly named stations across districts or operators.
 */
export function detectDuplicateStations(stations = []) {
  const list = Array.isArray(stations) ? stations : [];
  const servicePairs = findDuplicateCandidates(list, 50);
  const byId = new Map(list.map((s) => [s.id, s]));

  const exactOrClosePairs = servicePairs.map(([idA, idB]) => {
    const a = byId.get(idA);
    const b = byId.get(idB);
    return {
      stationIds: [idA, idB],
      kind: 'co_located_or_exact_duplicate',
      stationName: a?.name || b?.name || idA,
      reason:
        'Same station name in same locality or within 50 m under the same operator — verify whether one record is superseded.',
    };
  });

  const nameGroups = new Map();
  for (const station of list) {
    const key = String(station.name || '').trim().toLowerCase();
    if (!key) continue;
    if (!nameGroups.has(key)) nameGroups.set(key, []);
    nameGroups.get(key).push(station);
  }

  const nameCollisionGroups = [];
  for (const [, group] of nameGroups.entries()) {
    if (group.length > 1) {
      nameCollisionGroups.push({
        stationName: group[0].name,
        stationIds: group.map((s) => s.id),
        localities: group.map((s) => s.locality),
        operators: group.map((s) => s.operator),
        kind: 'duplicate_station_name',
      });
    }
  }

  const duplicateStationIds = new Set([
    ...exactOrClosePairs.flatMap((p) => p.stationIds),
    ...nameCollisionGroups.flatMap((g) => g.stationIds),
  ]);

  return {
    exactOrClosePairs,
    nameCollisionGroups,
    duplicateStationIds: Array.from(duplicateStationIds),
  };
}

export function validateCorrectionSubmission(raw = {}) {
  const forbiddenInputKeys = findForbiddenKeysDeep(raw);
  const { sanitized, redactedCount, warnings } = sanitizeCorrectionSubmission(raw);
  const errors = [];

  if (forbiddenInputKeys.length > 0) {
    errors.push(
      `Do not submit payment credentials, vehicle registration numbers, travel history, or personal keys (${forbiddenInputKeys.join(', ')}).`
    );
  }
  if (!sanitized.stationId) {
    errors.push('Select a target charging station.');
  }
  if (!VALID_CORRECTION_TYPE_IDS.has(sanitized.correctionType)) {
    errors.push('Select a valid correction category.');
  }
  if (sanitized.summary.length < 12) {
    errors.push('Provide a factual correction summary of at least 12 characters.');
  }
  if (sanitized.sourceUrl && !isSafeHttpsUrl(sanitized.sourceUrl)) {
    errors.push('Optional source URL must use https://.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
    redactedCount,
    warnings,
  };
}
