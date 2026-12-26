/**
 * Pure-JS FIPS 180-4 SHA-256 checksum utility, cross-department ingestion adapters,
 * validation, deduplication, immutable versioned updates, and source-health
 * monitoring (#5597).
 *
 * Works identically in browser, SSR, and Vitest without Node built-ins.
 */

import {
  DATA_LAYERS,
  DISPOSAL_STAGES,
  ENTITY_TYPES,
  HEALTH_STATUSES,
  JURISDICTION_LEVELS,
  RETRIEVAL_STATUSES,
  SCHEDULE_STATUSES,
  SCHEMA_VERSION,
  SENSITIVITY_TIERS,
  SHA256_HEX_PATTERN,
  SUPPORTED_LEGACY_VERSIONS,
  buildJurisdictionKey,
  compareSemver,
  createProvenance,
  findForbiddenKeys,
  findForbiddenOutOfScopePhrases,
  isOfficialGovernmentUrl,
  isSafeHttpUrl,
  isValidIsoDateTime,
  isValidSemver,
  migrateRecordToCurrentVersion,
  parseTimestampMs,
} from './schemas.js';

export const DEFAULT_STALE_AFTER_DAYS = 180;
export const REVIEW_DUE_SOON_DAYS = 120;
const MS_PER_DAY = 86_400_000;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value, bits) {
  return (value >>> bits) | (value << (32 - bits));
}

function encodeUtf8(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const encoded = unescape(encodeURIComponent(str));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    bytes[i] = encoded.charCodeAt(i);
  }
  return bytes;
}

/**
 * Pure-JS FIPS 180-4 SHA-256 digest returning lowercase 64-char hex string.
 */
export function sha256Hex(input) {
  const bytes = input instanceof Uint8Array ? input : encodeUtf8(String(input ?? ''));
  const bitLen = bytes.length * 8;
  const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(totalLen - 8, highBits, false);
  view.setUint32(totalLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== 'object') return value;
  const sorted = {};
  Object.keys(value)
    .sort()
    .forEach((key) => {
      if (key === 'versionHistory' || key === 'contentFingerprint') return;
      sorted[key] = canonicalize(value[key]);
    });
  return sorted;
}

export function computeContentFingerprint(record) {
  const serialized = JSON.stringify(canonicalize(record));
  let hash = 2166136261;
  for (let i = 0; i < serialized.length; i += 1) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function computeRecordDedupeKey(record) {
  const series = record.logicalSeriesId || record.id || '';
  const version = record.provenance?.documentVersion || '0.0.0';
  return `${record.entityType || 'unknown'}::${series}::${version}`;
}

export function sealDocumentRecord(doc) {
  const payload = [
    doc.id,
    doc.documentType,
    doc.title,
    doc.provenance?.sourceUrl,
    doc.provenance?.publishedAt,
    doc.provenance?.documentVersion,
    doc.digestText || '',
  ].join('|');
  const checksum = sha256Hex(payload);
  return {
    ...doc,
    provenance: {
      ...doc.provenance,
      checksum,
    },
  };
}

function validateProvenanceBlock(record, errors) {
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance metadata object.');
    return;
  }
  if (!prov.sourceName || typeof prov.sourceName !== 'string' || !prov.sourceName.trim()) {
    errors.push('provenance.sourceName is required.');
  }
  if (record.dataLayer === DATA_LAYERS.OFFICIAL) {
    if (!isOfficialGovernmentUrl(prov.sourceUrl)) {
      errors.push(
        'Official records require an HTTPS government domain URL (.gov.in, .nic.in, .gov, or .nic).'
      );
    }
  } else if (prov.sourceUrl && !isSafeHttpUrl(prov.sourceUrl)) {
    errors.push('provenance.sourceUrl must use https:// or http://.');
  }

  if (!isValidIsoDateTime(prov.publishedAt)) {
    errors.push('provenance.publishedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateTime(prov.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateTime(prov.lastVerifiedDate)) {
    errors.push('provenance.lastVerifiedDate must be a valid ISO-8601 date or timestamp.');
  }
  if (isValidIsoDateTime(prov.publishedAt) && isValidIsoDateTime(prov.retrievedAt)) {
    if (parseTimestampMs(prov.retrievedAt) < parseTimestampMs(prov.publishedAt)) {
      errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
    }
  }
  if (!isValidSemver(prov.documentVersion)) {
    errors.push('provenance.documentVersion must be a semantic version (e.g., 1.0.0).');
  }
  if (!RETRIEVAL_STATUSES.includes(prov.retrievalStatus)) {
    errors.push(`provenance.retrievalStatus must be one of: ${RETRIEVAL_STATUSES.join(', ')}.`);
  }
  if (prov.checksum && !SHA256_HEX_PATTERN.test(prov.checksum)) {
    errors.push('provenance.checksum must be a 64-character lowercase SHA-256 hex digest.');
  }
}

export function validateEntityRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { ok: false, errors: ['Record must be an object.'], warnings };
  }
  if (
    record.schemaVersion !== SCHEMA_VERSION &&
    !SUPPORTED_LEGACY_VERSIONS.includes(record.schemaVersion)
  ) {
    errors.push(`Unsupported schemaVersion: ${String(record.schemaVersion)}.`);
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Record id is required.');
  }
  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`entityType must be one of: ${ENTITY_TYPES.join(', ')}.`);
  }
  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`dataLayer must be one of: ${Object.values(DATA_LAYERS).join(', ')}.`);
  }

  const forbiddenHits = findForbiddenKeys(record);
  if (forbiddenHits.length > 0) {
    errors.push(`Forbidden PII or out-of-scope keys detected: ${forbiddenHits.join(', ')}.`);
  }

  const textChecks = [record.title, record.summary, record.notes, record.disposalMethod]
    .filter((value) => typeof value === 'string')
    .flatMap((value) => findForbiddenOutOfScopePhrases(value));
  if (textChecks.length > 0) {
    errors.push('Out-of-scope legal determination, auto-submission, or endorsement claims are forbidden.');
  }

  if (record.dataLayer === DATA_LAYERS.OFFICIAL && record.isOfficialSource === false) {
    errors.push('Official records cannot claim isOfficialSource: false.');
  }
  if (
    (record.dataLayer === DATA_LAYERS.DERIVED || record.dataLayer === DATA_LAYERS.COMMUNITY) &&
    record.isOfficialSource === true
  ) {
    errors.push('Derived or community records cannot claim isOfficialSource: true.');
  }

  validateProvenanceBlock(record, errors);

  switch (record.entityType) {
    case 'jurisdiction':
      if (!record.name || !String(record.name).trim()) errors.push('jurisdiction.name is required.');
      if (!JURISDICTION_LEVELS.includes(record.level)) {
        errors.push(`jurisdiction.level must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
      }
      if (!record.jurisdictionKey || !String(record.jurisdictionKey).trim()) {
        errors.push('jurisdiction.jurisdictionKey is required.');
      }
      break;

    case 'authority':
      if (!record.name || !String(record.name).trim()) errors.push('authority.name is required.');
      if (!record.department || !String(record.department).trim()) {
        errors.push('authority.department is required.');
      }
      if (!record.jurisdictionId) errors.push('authority.jurisdictionId is required.');
      if (record.portalUrl && !isOfficialGovernmentUrl(record.portalUrl)) {
        errors.push('authority.portalUrl must be an HTTPS government URL.');
      }
      break;

    case 'record_class':
      if (!record.title || !String(record.title).trim()) errors.push('record_class.title is required.');
      if (!record.department || !String(record.department).trim()) {
        errors.push('record_class.department is required.');
      }
      if (!record.jurisdictionId) errors.push('record_class.jurisdictionId is required.');
      if (!record.authorityId) errors.push('record_class.authorityId is required.');
      if (!SCHEDULE_STATUSES.includes(record.scheduleStatus)) {
        errors.push(`record_class.scheduleStatus must be one of: ${SCHEDULE_STATUSES.join(', ')}.`);
      }
      if (record.scheduleStatus === 'unknown' && record.retentionScheduleId) {
        errors.push('record_class with scheduleStatus "unknown" cannot bind a retentionScheduleId.');
      }
      if (record.scheduleStatus === 'known' && !record.retentionScheduleId) {
        errors.push('record_class with scheduleStatus "known" must link to a retentionScheduleId.');
      }
      if (record.sensitivityTier && !SENSITIVITY_TIERS.includes(record.sensitivityTier)) {
        errors.push(`record_class.sensitivityTier must be one of: ${SENSITIVITY_TIERS.join(', ')}.`);
      }
      break;

    case 'retention_schedule':
      if (!record.title || !String(record.title).trim()) {
        errors.push('retention_schedule.title is required.');
      }
      if (!record.jurisdictionId) errors.push('retention_schedule.jurisdictionId is required.');
      if (!record.authorityId) errors.push('retention_schedule.authorityId is required.');
      if (!SCHEDULE_STATUSES.includes(record.scheduleStatus)) {
        errors.push(
          `retention_schedule.scheduleStatus must be one of: ${SCHEDULE_STATUSES.join(', ')}.`
        );
      }
      if (!isValidIsoDateTime(record.effectiveFrom)) {
        errors.push('retention_schedule.effectiveFrom must be a valid ISO-8601 date.');
      }
      if (record.effectiveTo && !isValidIsoDateTime(record.effectiveTo)) {
        errors.push('retention_schedule.effectiveTo must be a valid ISO-8601 date.');
      }
      if (
        isValidIsoDateTime(record.effectiveFrom) &&
        record.effectiveTo &&
        isValidIsoDateTime(record.effectiveTo) &&
        parseTimestampMs(record.effectiveTo) < parseTimestampMs(record.effectiveFrom)
      ) {
        errors.push('retention_schedule.effectiveTo cannot precede effectiveFrom.');
      }
      if (record.scheduleStatus === 'unknown') {
        if (record.retentionYears !== null && record.retentionYears !== undefined) {
          errors.push('Unknown retention schedules must leave retentionYears as null.');
        }
      } else {
        const validYears =
          record.retentionYears === 'permanent' ||
          (typeof record.retentionYears === 'number' && record.retentionYears > 0);
        if (!validYears) {
          errors.push('Known retention schedules require retentionYears > 0 or "permanent".');
        }
        if (!Array.isArray(record.authorityOrderIds) || record.authorityOrderIds.length === 0) {
          errors.push(
            'Known retention schedules must cite at least one official authorityOrderId.'
          );
        }
      }
      break;

    case 'authority_order':
      if (!record.orderNumber || !String(record.orderNumber).trim()) {
        errors.push('authority_order.orderNumber is required.');
      }
      if (!record.title || !String(record.title).trim()) {
        errors.push('authority_order.title is required.');
      }
      if (!record.issuingAuthorityId) errors.push('authority_order.issuingAuthorityId is required.');
      if (!record.jurisdictionId) errors.push('authority_order.jurisdictionId is required.');
      if (!isValidIsoDateTime(record.effectiveFrom)) {
        errors.push('authority_order.effectiveFrom must be a valid ISO-8601 date.');
      }
      if (!record.documentId) errors.push('authority_order.documentId is required.');
      break;

    case 'archival_transfer_rule':
      if (!record.title || !String(record.title).trim()) {
        errors.push('archival_transfer_rule.title is required.');
      }
      if (!record.archivesAuthorityId) {
        errors.push('archival_transfer_rule.archivesAuthorityId is required.');
      }
      if (!record.jurisdictionId) errors.push('archival_transfer_rule.jurisdictionId is required.');
      if (!record.documentId) errors.push('archival_transfer_rule.documentId is required.');
      break;

    case 'destruction_notice':
      if (!record.noticeNumber || !String(record.noticeNumber).trim()) {
        errors.push('destruction_notice.noticeNumber is required.');
      }
      if (!record.title || !String(record.title).trim()) {
        errors.push('destruction_notice.title is required.');
      }
      if (!record.jurisdictionId) errors.push('destruction_notice.jurisdictionId is required.');
      if (!record.authorityId) errors.push('destruction_notice.authorityId is required.');
      if (!DISPOSAL_STAGES.includes(record.disposalStage)) {
        errors.push(
          `destruction_notice.disposalStage must be one of: ${DISPOSAL_STAGES.join(', ')}.`
        );
      }
      if (!Array.isArray(record.recordClassIds) || record.recordClassIds.length === 0) {
        errors.push('destruction_notice.recordClassIds must reference at least one record class.');
      }
      if (record.disposalStage === 'proposed') {
        if (record.completedDate || record.disposalCertificateRef) {
          errors.push(
            'Proposed destruction notices cannot record completedDate or disposalCertificateRef.'
          );
        }
        if (!record.proposedDisposalWindow && !record.objectionDeadline) {
          errors.push(
            'Proposed destruction notices must disclose proposedDisposalWindow or objectionDeadline.'
          );
        }
      }
      if (record.disposalStage === 'completed') {
        if (!isValidIsoDateTime(record.completedDate)) {
          errors.push('Completed destruction notices require a valid ISO-8601 completedDate.');
        }
        if (!record.authorityOrderId) {
          errors.push('Completed destruction notices require an authorizing authorityOrderId.');
        }
        if (!record.disposalMethod || !String(record.disposalMethod).trim()) {
          errors.push('Completed destruction notices require a disposalMethod.');
        }
        if (
          isValidIsoDateTime(record.completedDate) &&
          isValidIsoDateTime(record.provenance?.publishedAt) &&
          parseTimestampMs(record.completedDate) < parseTimestampMs(record.provenance.publishedAt)
        ) {
          warnings.push('completedDate precedes notice publishedAt (retrospective certificate).');
        }
      }
      break;

    case 'document':
      if (!record.title || !String(record.title).trim()) errors.push('document.title is required.');
      if (!record.documentType || !String(record.documentType).trim()) {
        errors.push('document.documentType is required.');
      }
      if (!record.provenance?.checksum && !record.provenance?.checksumUnavailableReason) {
        errors.push(
          'document requires either SHA-256 provenance.checksum or provenance.checksumUnavailableReason.'
        );
      }
      break;

    default:
      break;
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Adapter 1: Normalize Central Archives / DARPG retention & transfer feed entry.
 */
export function adaptCentralArchivesFeed(rawItem) {
  if (!rawItem || typeof rawItem !== 'object') {
    throw new Error('Central archives feed entry must be an object.');
  }
  const sourceUrl = rawItem.gazetteUrl || rawItem.portalUrl || '';
  const publishedAt = rawItem.publishedDate || '';
  const retrievedAt = rawItem.fetchedAt || publishedAt;
  const lastVerifiedDate = rawItem.verifiedDate || retrievedAt;
  const documentVersion = rawItem.revision || '1.0.0';
  const digestSource = `${rawItem.feedId}|${rawItem.title}|${rawItem.retentionYears ?? 'unknown'}|${documentVersion}`;

  const scheduleStatus =
    rawItem.retentionYears === 'permanent' ||
    (typeof rawItem.retentionYears === 'number' && rawItem.retentionYears > 0)
      ? 'known'
      : 'unknown';

  const normalized = {
    id: rawItem.feedId,
    logicalSeriesId: rawItem.seriesId || rawItem.feedId,
    schemaVersion: SCHEMA_VERSION,
    entityType: 'retention_schedule',
    dataLayer: DATA_LAYERS.OFFICIAL,
    isOfficialSource: true,
    title: rawItem.title,
    department: rawItem.ministryOrDepartment || 'Central Secretariat',
    jurisdictionId: rawItem.jurisdictionId || 'jur-in-central',
    authorityId: rawItem.authorityId || 'auth-darpg',
    authorityOrderIds: Array.isArray(rawItem.authorityOrderIds) ? rawItem.authorityOrderIds : [],
    recordClassIds: Array.isArray(rawItem.recordClassIds) ? rawItem.recordClassIds : [],
    scheduleStatus,
    retentionYears: scheduleStatus === 'known' ? rawItem.retentionYears : null,
    retentionTrigger: rawItem.trigger || (scheduleStatus === 'known' ? 'from_file_closure' : 'unknown'),
    disposalAction:
      rawItem.disposalAction ||
      (scheduleStatus === 'known' ? 'review_for_weed_out' : 'unknown'),
    effectiveFrom: rawItem.effectiveFrom || publishedAt,
    effectiveTo: rawItem.effectiveTo || null,
    inheritsToChildUnits: Boolean(rawItem.appliesAcrossCentralMinistries),
    applicableJurisdictionIds: Array.isArray(rawItem.applicableJurisdictionIds)
      ? rawItem.applicableJurisdictionIds
      : [],
    summary: rawItem.summary || '',
    provenance: createProvenance({
      sourceName: rawItem.sourceTitle || 'DARPG / National Archives Official Feed',
      sourceUrl,
      publishedAt,
      retrievedAt,
      lastVerifiedDate,
      documentVersion,
      checksum: sha256Hex(digestSource),
      retrievalStatus: rawItem.retrievalStatus || 'verified',
      unavailableReason: rawItem.unavailableReason || null,
    }),
    versionHistory: Array.isArray(rawItem.versionHistory) ? rawItem.versionHistory : [],
  };

  return {
    record: normalized,
    validation: validateEntityRecord(normalized),
  };
}

/**
 * Adapter 2: Normalize State Gazette / Municipal destruction notice feed.
 * Enforces strict separation between proposed and completed disposal.
 */
export function adaptStateGazetteNoticeFeed(rawNotice) {
  if (!rawNotice || typeof rawNotice !== 'object') {
    throw new Error('State gazette notice payload must be an object.');
  }
  const rawStage = String(rawNotice.stage || '').trim().toLowerCase();
  let disposalStage = 'unknown';
  if (rawStage === 'proposed' || rawStage === 'notice_for_objection') disposalStage = 'proposed';
  else if (rawStage === 'completed' || rawStage === 'destruction_certificate') {
    disposalStage = 'completed';
  } else if (rawStage === 'stayed' || rawStage === 'suspended') disposalStage = 'stayed';
  else if (rawStage === 'transferred_to_archives') disposalStage = 'transferred_to_archives';

  const publishedAt = rawNotice.gazetteDate || '';
  const retrievedAt = rawNotice.retrievedAt || publishedAt;
  const lastVerifiedDate = rawNotice.lastVerifiedDate || retrievedAt;
  const version = rawNotice.version || '1.0.0';

  const normalized = {
    id: rawNotice.id,
    logicalSeriesId: rawNotice.seriesId || rawNotice.id,
    schemaVersion: SCHEMA_VERSION,
    entityType: 'destruction_notice',
    dataLayer: DATA_LAYERS.OFFICIAL,
    isOfficialSource: true,
    noticeNumber: rawNotice.noticeNumber || '',
    title: rawNotice.title || '',
    department: rawNotice.department || '',
    jurisdictionId: rawNotice.jurisdictionId || '',
    authorityId: rawNotice.authorityId || '',
    authorityOrderId: rawNotice.authorityOrderId || '',
    retentionScheduleId: rawNotice.retentionScheduleId || null,
    recordClassIds: Array.isArray(rawNotice.recordClassIds) ? rawNotice.recordClassIds : [],
    disposalStage,
    proposedDisposalWindow:
      disposalStage === 'proposed' ? rawNotice.proposedWindow || null : null,
    objectionDeadline:
      disposalStage === 'proposed' ? rawNotice.objectionDeadline || null : null,
    completedDate: disposalStage === 'completed' ? rawNotice.completedDate || null : null,
    disposalCertificateRef:
      disposalStage === 'completed' ? rawNotice.certificateRef || null : null,
    disposalMethod: rawNotice.disposalMethod || null,
    supervisingOfficerRole: rawNotice.supervisingOfficerRole || null,
    recordBatchPeriod: rawNotice.recordBatchPeriod || '',
    summary: rawNotice.summary || '',
    provenance: createProvenance({
      sourceName: rawNotice.sourceName || 'State Gazette / Municipal Portal',
      sourceUrl: rawNotice.sourceUrl || '',
      publishedAt,
      retrievedAt,
      lastVerifiedDate,
      documentVersion: version,
      checksum: sha256Hex(
        `${rawNotice.id}|${rawNotice.noticeNumber}|${disposalStage}|${version}`
      ),
      retrievalStatus: rawNotice.retrievalStatus || 'verified',
      unavailableReason: rawNotice.unavailableReason || null,
    }),
    versionHistory: [],
  };

  return {
    record: normalized,
    validation: validateEntityRecord(normalized),
  };
}

/**
 * Adapter 3: Normalize departmental schedule register row; missing schedule
 * fields stay explicitly "unknown" rather than defaulting to arbitrary years.
 */
export function adaptDepartmentalScheduleRow(rawRow) {
  if (!rawRow || typeof rawRow !== 'object') {
    throw new Error('Departmental schedule row must be an object.');
  }
  const hasSchedule = Boolean(rawRow.retentionScheduleId);
  const normalized = {
    id: rawRow.id,
    logicalSeriesId: rawRow.seriesId || rawRow.id,
    schemaVersion: SCHEMA_VERSION,
    entityType: 'record_class',
    dataLayer: DATA_LAYERS.OFFICIAL,
    isOfficialSource: true,
    title: rawRow.recordClassTitle || '',
    department: rawRow.department || '',
    recordCategory: rawRow.recordCategory || 'General Departmental Files',
    jurisdictionId: rawRow.jurisdictionId || '',
    authorityId: rawRow.authorityId || '',
    scheduleStatus: hasSchedule ? 'known' : 'unknown',
    retentionScheduleId: hasSchedule ? rawRow.retentionScheduleId : null,
    archivalTransferRuleId: rawRow.archivalTransferRuleId || null,
    containsPersonalData: Boolean(rawRow.containsPersonalData),
    sensitivityTier: rawRow.sensitivityTier || 'public_non_personal',
    summary: rawRow.summary || '',
    provenance: createProvenance({
      sourceName: rawRow.sourceName || 'Departmental Record Register',
      sourceUrl: rawRow.sourceUrl || '',
      publishedAt: rawRow.publishedAt || '',
      retrievedAt: rawRow.retrievedAt || rawRow.publishedAt || '',
      lastVerifiedDate: rawRow.lastVerifiedDate || rawRow.retrievedAt || rawRow.publishedAt || '',
      documentVersion: rawRow.version || '1.0.0',
      checksum: sha256Hex(`${rawRow.id}|${rawRow.recordClassTitle}|${hasSchedule}`),
      retrievalStatus: rawRow.retrievalStatus || 'verified',
    }),
    versionHistory: [],
  };

  return {
    record: normalized,
    validation: validateEntityRecord(normalized),
  };
}

/**
 * Apply an immutable version update to an existing record.
 * Preserves superseded snapshots inside `versionHistory[]` and rejects silent
 * overwrites or regressive versions/effective dates.
 */
export function applyVersionedRecordUpdate(
  existingRecord,
  incomingRecord,
  { timestamp = new Date().toISOString() } = {}
) {
  const migratedIncoming =
    incomingRecord?.schemaVersion === '0.9.0'
      ? migrateRecordToCurrentVersion(incomingRecord)
      : incomingRecord;

  const check = validateEntityRecord(migratedIncoming);
  if (!check.ok) {
    return { ok: false, action: 'rejected_invalid', errors: check.errors, record: existingRecord };
  }

  if (!existingRecord) {
    return {
      ok: true,
      action: 'inserted',
      record: {
        ...migratedIncoming,
        contentFingerprint: computeContentFingerprint(migratedIncoming),
        versionHistory: Array.isArray(migratedIncoming.versionHistory)
          ? migratedIncoming.versionHistory
          : [],
      },
      errors: [],
    };
  }

  const prevSeries = existingRecord.logicalSeriesId || existingRecord.id;
  const nextSeries = migratedIncoming.logicalSeriesId || migratedIncoming.id;
  if (prevSeries !== nextSeries) {
    return {
      ok: false,
      action: 'series_mismatch',
      errors: [`Cannot merge series "${nextSeries}" into "${prevSeries}".`],
      record: existingRecord,
    };
  }

  const prevVer = existingRecord.provenance?.documentVersion || '1.0.0';
  const nextVer = migratedIncoming.provenance?.documentVersion || '1.0.0';
  const cmp = compareSemver(nextVer, prevVer);
  const prevFp = computeContentFingerprint(existingRecord);
  const nextFp = computeContentFingerprint(migratedIncoming);

  if (cmp === 0) {
    if (prevFp === nextFp) {
      return { ok: true, action: 'deduplicated_unchanged', record: existingRecord, errors: [] };
    }
    return {
      ok: false,
      action: 'immutable_version_conflict',
      errors: [
        `Version ${nextVer} already exists with a different payload; increment documentVersion instead of mutating history.`,
      ],
      record: existingRecord,
    };
  }

  if (cmp < 0) {
    return {
      ok: false,
      action: 'version_regression',
      errors: [`Incoming version ${nextVer} is older than active version ${prevVer}.`],
      record: existingRecord,
    };
  }

  if (
    existingRecord.effectiveFrom &&
    migratedIncoming.effectiveFrom &&
    parseTimestampMs(migratedIncoming.effectiveFrom) <
      parseTimestampMs(existingRecord.effectiveFrom)
  ) {
    return {
      ok: false,
      action: 'effective_date_regression',
      errors: ['Newer schedule version cannot carry an effectiveFrom date earlier than the superseded version.'],
      record: existingRecord,
    };
  }

  const { versionHistory: existingHistory = [], ...snapshotBody } = existingRecord;
  const archivedSnapshot = {
    ...snapshotBody,
    superseded: true,
    supersededAt: timestamp,
    supersededBy: nextVer,
    provenance: {
      ...snapshotBody.provenance,
      retrievalStatus: 'archived',
      supersededBy: nextVer,
    },
  };

  const merged = {
    ...migratedIncoming,
    previousChecksum: existingRecord.provenance?.checksum || null,
    contentFingerprint: nextFp,
    versionHistory: [...existingHistory, archivedSnapshot],
  };

  return { ok: true, action: 'version_superseded', record: merged, errors: [] };
}

/**
 * Detect exact ID duplicates, SHA-256 checksum collisions, and
 * entityType::series::version dedupe collisions across a record list.
 */
export function detectDuplicates(records = []) {
  const seenIds = new Set();
  const seenDedupeKeys = new Set();
  const checksumMap = new Map();

  const duplicateIds = [];
  const duplicateSeriesVersions = [];
  const checksumCollisions = [];

  records.forEach((record) => {
    if (!record || typeof record !== 'object') return;
    if (seenIds.has(record.id)) {
      duplicateIds.push(record.id);
    } else {
      seenIds.add(record.id);
    }

    const dedupeKey = computeRecordDedupeKey(record);
    if (seenDedupeKeys.has(dedupeKey)) {
      duplicateSeriesVersions.push(dedupeKey);
    } else {
      seenDedupeKeys.add(dedupeKey);
    }

    const checksum = record.provenance?.checksum;
    if (checksum) {
      const prev = checksumMap.get(checksum);
      if (prev && prev.entityType === record.entityType && prev.id !== record.id) {
        checksumCollisions.push({ checksum, existingId: prev.id, duplicateId: record.id });
      } else if (!prev) {
        checksumMap.set(checksum, { id: record.id, entityType: record.entityType });
      }
    }
  });

  return {
    hasDuplicates:
      duplicateIds.length > 0 ||
      duplicateSeriesVersions.length > 0 ||
      checksumCollisions.length > 0,
    duplicateIds,
    duplicateSeriesVersions,
    checksumCollisions,
  };
}

/**
 * Batch ingestion pipeline with normalization, validation, deduplication,
 * and immutable version updates.
 */
export function ingestRecordsBatch(existingRecords = [], incomingRawRecords = [], options = {}) {
  const { timestamp = new Date().toISOString() } = options;
  const byId = new Map(existingRecords.map((rec) => [rec.id, rec]));
  const bySeries = new Map(
    existingRecords.map((rec) => [`${rec.entityType}::${rec.logicalSeriesId || rec.id}`, rec])
  );

  const summary = {
    inserted: 0,
    superseded: 0,
    deduplicated: 0,
    rejected: 0,
    errors: [],
    events: [],
  };

  incomingRawRecords.forEach((candidate) => {
    const rec =
      candidate?.schemaVersion === '0.9.0' ? migrateRecordToCurrentVersion(candidate) : candidate;
    const validation = validateEntityRecord(rec);
    if (!validation.ok) {
      summary.rejected += 1;
      summary.errors.push({ id: rec?.id || 'unknown', errors: validation.errors });
      return;
    }

    const seriesKey = `${rec.entityType}::${rec.logicalSeriesId || rec.id}`;
    const existing = bySeries.get(seriesKey) || byId.get(rec.id) || null;
    const update = applyVersionedRecordUpdate(existing, rec, { timestamp });
    if (!update.ok) {
      summary.rejected += 1;
      summary.errors.push({ id: rec.id, errors: update.errors });
      return;
    }

    if (update.action === 'deduplicated_unchanged') {
      summary.deduplicated += 1;
      summary.events.push({ id: rec.id, action: update.action });
      return;
    }

    if (update.action === 'inserted') summary.inserted += 1;
    if (update.action === 'version_superseded') summary.superseded += 1;

    byId.set(update.record.id, update.record);
    bySeries.set(seriesKey, update.record);
    summary.events.push({ id: update.record.id, action: update.action });
  });

  return {
    records: Array.from(byId.values()),
    summary,
  };
}

/**
 * Detect active official schedule conflicts within the same recordClass /
 * jurisdiction boundary (e.g., differing retention years or disposal action).
 */
export function detectScheduleConflicts(records = []) {
  const schedules = records.filter(
    (rec) =>
      rec.entityType === 'retention_schedule' &&
      rec.dataLayer === DATA_LAYERS.OFFICIAL &&
      rec.provenance?.retrievalStatus !== 'archived' &&
      rec.provenance?.retrievalStatus !== 'withdrawn'
  );

  const conflicts = [];
  const conflictRecordIds = new Set();
  const byScope = new Map();

  schedules.forEach((sched) => {
    const classIds = Array.isArray(sched.recordClassIds) ? sched.recordClassIds : [];
    classIds.forEach((rcId) => {
      const key = `${sched.jurisdictionId}::${rcId}`;
      const list = byScope.get(key) || [];
      list.push(sched);
      byScope.set(key, list);
    });
  });

  byScope.forEach((group, scopeKey) => {
    if (group.length < 2) return;
    const retentionValues = new Set(group.map((s) => String(s.retentionYears)));
    const disposalActions = new Set(group.map((s) => String(s.disposalAction)));
    if (retentionValues.size > 1 || disposalActions.size > 1) {
      group.forEach((s) => conflictRecordIds.add(s.id));
      conflicts.push({
        scopeKey,
        jurisdictionId: group[0].jurisdictionId,
        recordClassIds: group[0].recordClassIds,
        conflictingScheduleIds: group.map((s) => s.id),
        claims: group.map((s) => ({
          scheduleId: s.id,
          title: s.title,
          retentionYears: s.retentionYears,
          disposalAction: s.disposalAction,
          sourceName: s.provenance?.sourceName,
          sourceUrl: s.provenance?.sourceUrl,
          lastVerifiedDate: s.provenance?.lastVerifiedDate,
        })),
        reason: 'Active official schedules disagree on retention period or disposal action.',
      });
    }
  });

  return { conflicts, conflictRecordIds };
}

/**
 * Evaluate individual record health with priority:
 * missing_provenance -> conflicting -> unavailable -> stale -> review_due_soon -> healthy.
 */
export function evaluateRecordHealth(
  record,
  {
    asOf = new Date().toISOString(),
    staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
    reviewDueSoonDays = REVIEW_DUE_SOON_DAYS,
    conflictRecordIds = new Set(),
  } = {}
) {
  if (!record || typeof record !== 'object') {
    return { status: HEALTH_STATUSES.MISSING_PROVENANCE, reason: 'Missing record object.', ageDays: null };
  }

  const prov = record.provenance || {};
  const hasRequiredMetadata =
    Boolean(prov.sourceName) &&
    isValidIsoDateTime(prov.publishedAt) &&
    isValidIsoDateTime(prov.retrievedAt) &&
    isValidIsoDateTime(prov.lastVerifiedDate) &&
    isValidSemver(prov.documentVersion) &&
    (record.dataLayer !== DATA_LAYERS.OFFICIAL || isOfficialGovernmentUrl(prov.sourceUrl));

  if (
    !hasRequiredMetadata ||
    prov.retrievalStatus === 'missing_provenance' ||
    (record.entityType === 'record_class' && record.scheduleStatus === 'unknown') ||
    (record.entityType === 'retention_schedule' && record.scheduleStatus === 'unknown')
  ) {
    return {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      reason:
        record.scheduleStatus === 'unknown'
          ? 'No official retention schedule published or linked (marked unknown).'
          : 'Required source URL, verification date, or semantic version is missing.',
      ageDays: null,
    };
  }

  if (record.hasConflict || conflictRecordIds.has(record.id)) {
    return {
      status: HEALTH_STATUSES.CONFLICTING,
      reason: 'Active official sources disagree on retention duration or disposal action.',
      ageDays: null,
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn') {
    return {
      status: HEALTH_STATUSES.UNAVAILABLE,
      reason:
        prov.unavailableReason ||
        `Official source document is ${prov.retrievalStatus}; last verified snapshot preserved without inference.`,
      ageDays: null,
    };
  }

  const asOfMs = parseTimestampMs(asOf);
  const verifiedMs = parseTimestampMs(prov.lastVerifiedDate);
  if (Number.isNaN(asOfMs) || Number.isNaN(verifiedMs)) {
    return {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      reason: 'Invalid verification timestamp.',
      ageDays: null,
    };
  }

  const ageDays = Math.floor((asOfMs - verifiedMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: HEALTH_STATUSES.REVIEW_DUE_SOON,
      reason: 'Verification date is ahead of reference date; verify clock/source.',
      ageDays,
    };
  }
  if (ageDays > staleAfterDays) {
    return {
      status: HEALTH_STATUSES.STALE,
      reason: `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day freshness threshold).`,
      ageDays,
    };
  }
  if (ageDays > reviewDueSoonDays) {
    return {
      status: HEALTH_STATUSES.REVIEW_DUE_SOON,
      reason: `Last verified ${ageDays} days ago; scheduled verification due soon.`,
      ageDays,
    };
  }

  return {
    status: HEALTH_STATUSES.HEALTHY,
    reason: `Verified ${ageDays} days ago against official portal.`,
    ageDays,
  };
}

/**
 * Compute aggregate source-health monitoring report across all records.
 */
export function assessSourceHealth(records = [], options = {}) {
  const { conflicts, conflictRecordIds } = detectScheduleConflicts(records);
  const healthById = {};
  const counts = {
    [HEALTH_STATUSES.HEALTHY]: 0,
    [HEALTH_STATUSES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATUSES.STALE]: 0,
    [HEALTH_STATUSES.UNAVAILABLE]: 0,
    [HEALTH_STATUSES.CONFLICTING]: 0,
    [HEALTH_STATUSES.MISSING_PROVENANCE]: 0,
  };

  records.forEach((record) => {
    const result = evaluateRecordHealth(record, { ...options, conflictRecordIds });
    healthById[record.id] = result;
    counts[result.status] = (counts[result.status] || 0) + 1;
  });

  const duplicates = detectDuplicates(records);

  return {
    totalRecords: records.length,
    counts,
    healthById,
    conflicts,
    conflictRecordIds: Array.from(conflictRecordIds),
    duplicates,
  };
}

export function normalizeJurisdictionInput({ level, stateCode, district, unit }) {
  return buildJurisdictionKey({ level, stateCode, district, unit });
}
