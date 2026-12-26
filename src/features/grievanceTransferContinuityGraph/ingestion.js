/**
 * Pure-JS FIPS 180-4 SHA-256 digest engine, ingestion adapter validation,
 * deduplication, immutable versioned record updates, and source-health monitor
 * for the Inter-Department Public Grievance Transfer & Ownership Continuity Graph (#5598).
 *
 * Works identically in browser, SSR, and Vitest without Node built-ins.
 */

import {
  BOUNDARY_PRECISION_LEVELS,
  DEFAULT_STALE_AFTER_DAYS,
  DEPARTMENT_TIERS,
  DEPENDENCY_STATUSES,
  DOCUMENT_TYPES,
  EDITORIAL_STATUSES,
  JURISDICTION_LEVELS,
  PROVENANCE_LAYERS,
  SAFE_CASE_ALIAS_REGEX,
  SHA256_HEX_REGEX,
  buildJurisdictionKey,
  computeDataState,
  daysSince,
  findForbiddenClaimKeys,
  findForbiddenClaimPhrases,
  isValidHttpsUrl,
  isValidIsoDate,
  isValidIsoTimestamp,
  validateUserConfirmedHandoff,
} from './models.js';

const K = new Uint32Array([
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
 * Pure-JS FIPS 180-4 SHA-256 returning lowercase 64-char hex digest.
 */
export function sha256Hex(input) {
  const bytes = input instanceof Uint8Array ? input : encodeUtf8(String(input ?? ''));
  const bitLen = bytes.length * 8;
  const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalLen - 4, bitLen >>> 0, false);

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
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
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
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * Normalize URL for deterministic deduplication (strip hash, trailing slash, lowercase host).
 */
export function canonicalizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${host}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

/**
 * Compute canonical SHA-256 checksum for an official source document extract.
 */
export function computeDocumentChecksum(doc) {
  const payload = JSON.stringify({
    referenceCode: doc?.referenceCode || '',
    title: doc?.title || '',
    docType: doc?.docType || '',
    sourceUrl: canonicalizeUrl(doc?.sourceUrl || ''),
    effectiveFrom: doc?.effectiveFrom || '',
    effectiveTo: doc?.effectiveTo || null,
    extractSummary: doc?.extractSummary || '',
    departmentIds: [...(doc?.departmentIds || [])].sort(),
  });
  return sha256Hex(payload);
}

/**
 * Seal a document with SHA-256 checksum and initial immutable versionHistory[].
 */
export function sealDocument(doc) {
  const version = doc.version || '1.0';
  if (doc.sourceStatus === 'unavailable' && !doc.checksum) {
    return {
      ...doc,
      checksum: null,
      checksumAlgorithm: null,
      version,
      versionHistory:
        Array.isArray(doc.versionHistory) && doc.versionHistory.length > 0
          ? doc.versionHistory
          : [
              {
                version,
                checksum: null,
                checksumUnavailableReason:
                  doc.checksumUnavailableReason || doc.unavailableReason || 'Source unavailable at check time.',
                sourceUrl: doc.sourceUrl,
                effectiveFrom: doc.effectiveFrom,
                effectiveTo: doc.effectiveTo || null,
                retrievedAt: doc.retrievedAt,
                lastVerifiedDate: doc.lastVerifiedDate,
                superseded: false,
                changeNote: 'Indexed with unavailable source notice; prior baseline metadata retained.',
              },
            ],
    };
  }

  const checksum = doc.checksum || computeDocumentChecksum(doc);
  return {
    ...doc,
    checksum,
    checksumAlgorithm: 'SHA-256',
    version,
    versionHistory:
      Array.isArray(doc.versionHistory) && doc.versionHistory.length > 0
        ? doc.versionHistory
        : [
            {
              version,
              checksum,
              sourceUrl: doc.sourceUrl,
              effectiveFrom: doc.effectiveFrom,
              effectiveTo: doc.effectiveTo || null,
              retrievedAt: doc.retrievedAt,
              lastVerifiedDate: doc.lastVerifiedDate,
              superseded: false,
              changeNote: 'Initial verified source snapshot.',
            },
          ],
  };
}

function validateJurisdictionEntity(record, errors) {
  if (!record.name || !record.stateCode || !record.district) {
    errors.push('Jurisdiction requires name, stateCode, and district.');
  }
  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push(`Invalid jurisdictionLevel "${record.jurisdictionLevel}".`);
  }
  if (!BOUNDARY_PRECISION_LEVELS.includes(record.boundaryPrecision)) {
    errors.push(`Invalid boundaryPrecision "${record.boundaryPrecision}".`);
  }
  const expectedKey = buildJurisdictionKey(record);
  if (record.jurisdictionKey !== expectedKey) {
    errors.push(`jurisdictionKey "${record.jurisdictionKey}" does not match expected "${expectedKey}".`);
  }
}

function validateDepartmentEntity(record, context, errors) {
  if (!record.name || !record.shortCode) {
    errors.push('Department requires name and shortCode.');
  }
  if (!DEPARTMENT_TIERS.includes(record.tier)) {
    errors.push(`Invalid department tier "${record.tier}".`);
  }
  if (!isValidHttpsUrl(record.portalUrl)) {
    errors.push('Department portalUrl must be a valid HTTPS URL.');
  }
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('Department lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (context.jurisdictionIds && !context.jurisdictionIds.has(record.jurisdictionId)) {
    errors.push(`Unknown jurisdictionId "${record.jurisdictionId}".`);
  }
  if (record.parentDepartmentId && context.departmentIds && !context.departmentIds.has(record.parentDepartmentId)) {
    errors.push(`Unknown parentDepartmentId "${record.parentDepartmentId}".`);
  }
}

function validateDocumentEntity(record, context, errors, warnings) {
  if (!record.title || !record.referenceCode) {
    errors.push('Document requires title and referenceCode.');
  }
  if (!DOCUMENT_TYPES.includes(record.docType)) {
    errors.push(`Invalid docType "${record.docType}".`);
  }
  if (record.provenance !== 'official') {
    errors.push('Source document records must carry provenance "official".');
  }
  if (!isValidHttpsUrl(record.sourceUrl)) {
    errors.push('Document sourceUrl must be a valid HTTPS URL.');
  }
  if (!isValidIsoTimestamp(record.retrievedAt)) {
    errors.push('Document retrievedAt must be a valid ISO-8601 timestamp.');
  }
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('Document lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (!isValidIsoDate(record.effectiveFrom)) {
    errors.push('Document effectiveFrom must be a valid YYYY-MM-DD date.');
  }
  if (record.effectiveTo && !isValidIsoDate(record.effectiveTo)) {
    errors.push('Document effectiveTo must be a valid YYYY-MM-DD date when set.');
  }
  if (record.effectiveTo && record.effectiveFrom && record.effectiveTo < record.effectiveFrom) {
    errors.push('Document effectiveTo cannot precede effectiveFrom.');
  }
  if (record.sourceStatus === 'unavailable' && !record.unavailableReason) {
    errors.push('Unavailable source document must document unavailableReason.');
  }
  if (record.checksum) {
    if (!SHA256_HEX_REGEX.test(record.checksum)) {
      errors.push('Document checksum must be a 64-character lowercase SHA-256 hex digest.');
    }
  } else if (!record.checksumUnavailableReason && !record.unavailableReason) {
    errors.push('Document without checksum must document checksumUnavailableReason or unavailableReason.');
  } else {
    warnings.push(`Document ${record.id} has unavailable checksum: ${record.checksumUnavailableReason || record.unavailableReason}`);
  }
  if (context.jurisdictionIds && record.jurisdictionId && !context.jurisdictionIds.has(record.jurisdictionId)) {
    errors.push(`Unknown jurisdictionId "${record.jurisdictionId}".`);
  }
}

function validateCaseGraphEntity(record, context, errors) {
  if (!record.title || !SAFE_CASE_ALIAS_REGEX.test(record.caseReferenceAlias || '')) {
    errors.push('Case graph requires title and masked safe caseReferenceAlias (4-48 chars, alphanumeric/-/_/).');
  }
  if (record.provenance !== 'official' && record.provenance !== 'derived') {
    errors.push('Case graph baseline must have provenance "official" or "derived".');
  }
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('Case graph lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (!isValidIsoDate(record.effectiveFrom)) {
    errors.push('Case graph effectiveFrom must be a valid YYYY-MM-DD date.');
  }
  if (context.jurisdictionIds && !context.jurisdictionIds.has(record.jurisdictionId)) {
    errors.push(`Unknown jurisdictionId "${record.jurisdictionId}".`);
  }
  if (!Array.isArray(record.handoffEdges) || record.handoffEdges.length === 0) {
    errors.push('Case graph must include at least one handoff edge.');
    return;
  }

  for (const edge of record.handoffEdges) {
    const check = validateUserConfirmedHandoff(edge);
    if (!check.valid) {
      for (const msg of check.errors) {
        errors.push(`Handoff "${edge?.id || 'unknown'}": ${msg}`);
      }
    }
    if (context.departmentIds) {
      if (!context.departmentIds.has(edge.fromDepartmentId)) {
        errors.push(`Handoff "${edge.id}" references unknown fromDepartmentId "${edge.fromDepartmentId}".`);
      }
      if (!context.departmentIds.has(edge.toDepartmentId)) {
        errors.push(`Handoff "${edge.id}" references unknown toDepartmentId "${edge.toDepartmentId}".`);
      }
    }
    if (context.documentIds && edge.sourceDocumentId && !context.documentIds.has(edge.sourceDocumentId)) {
      errors.push(`Handoff "${edge.id}" references unknown sourceDocumentId "${edge.sourceDocumentId}".`);
    }
    if (context.evidenceIds && Array.isArray(edge.requestedEvidenceIds)) {
      for (const evId of edge.requestedEvidenceIds) {
        if (!context.evidenceIds.has(evId)) {
          errors.push(`Handoff "${edge.id}" references unknown evidenceId "${evId}".`);
        }
      }
    }
  }

  for (const dep of record.dependencies || []) {
    if (!DEPENDENCY_STATUSES.includes(dep.status)) {
      errors.push(`Dependency "${dep.id}" has invalid status "${dep.status}".`);
    }
    if (context.departmentIds && !context.departmentIds.has(dep.ownerDepartmentId)) {
      errors.push(`Dependency "${dep.id}" references unknown ownerDepartmentId "${dep.ownerDepartmentId}".`);
    }
    if (context.documentIds && dep.sourceDocumentId && !context.documentIds.has(dep.sourceDocumentId)) {
      errors.push(`Dependency "${dep.id}" references unknown sourceDocumentId "${dep.sourceDocumentId}".`);
    }
  }
}

/**
 * Validate a single normalized entity record during ingestion.
 */
export function validateIngestionRecord(entityType, record, context = {}) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be a non-null object.'], warnings };
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Missing required string id.');
  }

  const forbiddenKeys = findForbiddenClaimKeys(record);
  if (forbiddenKeys.length > 0) {
    errors.push(`Prohibited official-access/endorsement/verdict key(s): ${forbiddenKeys.join(', ')}.`);
  }

  for (const field of ['title', 'summary', 'extractSummary', 'note', 'reason', 'transferReason', 'guidance']) {
    if (typeof record[field] === 'string') {
      const hits = findForbiddenClaimPhrases(record[field]);
      if (hits.length > 0) {
        errors.push(`Field "${field}" contains prohibited system-access/endorsement/legal-determination wording.`);
      }
    }
  }

  if (record.provenance !== undefined && !PROVENANCE_LAYERS.includes(record.provenance)) {
    errors.push(`Invalid provenance "${record.provenance}".`);
  }

  switch (entityType) {
    case 'jurisdictions':
      validateJurisdictionEntity(record, errors);
      break;
    case 'departments':
      validateDepartmentEntity(record, context, errors);
      break;
    case 'documents':
      validateDocumentEntity(record, context, errors, warnings);
      break;
    case 'evidenceCatalog':
      if (!record.label || !record.canonicalKey) {
        errors.push('Evidence item requires label and canonicalKey.');
      }
      break;
    case 'caseGraphs':
      validateCaseGraphEntity(record, context, errors);
      break;
    case 'communityNotes':
      if (record.provenance !== 'community') {
        errors.push('Community note must have provenance "community".');
      }
      if (record.verifiedOfficial === true) {
        errors.push('Community note cannot set verifiedOfficial=true.');
      }
      if (!record.note || record.note.trim().length < 8) {
        errors.push('Community note requires at least 8 characters.');
      }
      break;
    case 'editorialReviews':
      if (!EDITORIAL_STATUSES.includes(record.status)) {
        errors.push(`Invalid editorial status "${record.status}".`);
      }
      if (!record.targetId || !record.reason) {
        errors.push('Editorial review requires targetId and reason.');
      }
      break;
    default:
      errors.push(`Unknown entityType "${entityType}".`);
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Detect exact ID duplicates, SHA-256 checksum collisions, canonical URL + reference
 * collisions, and duplicate case handoff hops.
 */
export function detectDuplicates(dataset) {
  const findings = [];
  const collections = [
    'jurisdictions',
    'departments',
    'documents',
    'evidenceCatalog',
    'caseGraphs',
    'communityNotes',
    'editorialReviews',
  ];

  for (const name of collections) {
    const seen = new Set();
    for (const item of dataset?.[name] || []) {
      if (seen.has(item.id)) {
        findings.push({
          type: 'duplicate_id',
          severity: 'error',
          collection: name,
          ids: [item.id],
          message: `Duplicate id "${item.id}" in ${name}.`,
        });
      }
      seen.add(item.id);
    }
  }

  const checksumMap = new Map();
  const compositeDocMap = new Map();
  for (const doc of dataset?.documents || []) {
    if (doc.checksum) {
      if (checksumMap.has(doc.checksum)) {
        findings.push({
          type: 'checksum_collision',
          severity: 'error',
          collection: 'documents',
          ids: [checksumMap.get(doc.checksum), doc.id],
          message: `Documents "${checksumMap.get(doc.checksum)}" and "${doc.id}" share SHA-256 checksum ${doc.checksum.slice(0, 12)}….`,
        });
      } else {
        checksumMap.set(doc.checksum, doc.id);
      }
    }
    const key = `${canonicalizeUrl(doc.sourceUrl)}|${doc.referenceCode || ''}|${doc.effectiveFrom || ''}`;
    if (compositeDocMap.has(key)) {
      findings.push({
        type: 'url_reference_collision',
        severity: 'warning',
        collection: 'documents',
        ids: [compositeDocMap.get(key), doc.id],
        message: `Documents "${compositeDocMap.get(key)}" and "${doc.id}" share canonical URL, referenceCode, and effectiveFrom.`,
      });
    } else {
      compositeDocMap.set(key, doc.id);
    }
  }

  for (const graph of dataset?.caseGraphs || []) {
    const edgeFingerprints = new Set();
    for (const edge of graph.handoffEdges || []) {
      const fp = `${edge.fromDepartmentId}|${edge.toDepartmentId}|${edge.transferredAt}`;
      if (edgeFingerprints.has(fp)) {
        findings.push({
          type: 'duplicate_handoff_hop',
          severity: 'error',
          collection: 'caseGraphs',
          ids: [graph.id, edge.id],
          message: `Duplicate handoff edge (${fp}) inside case "${graph.id}".`,
        });
      }
      edgeFingerprints.add(fp);
    }
  }

  return findings;
}

/**
 * Validate schema, referential links, and deduplication across an entire dataset.
 */
export function validateDatasetIntegrity(dataset) {
  const errors = [];
  const warnings = [];

  if (!dataset || typeof dataset !== 'object') {
    return { valid: false, errors: ['Dataset must be an object.'], warnings, duplicates: [], counts: {} };
  }

  const context = {
    jurisdictionIds: new Set((dataset.jurisdictions || []).map((j) => j.id)),
    departmentIds: new Set((dataset.departments || []).map((d) => d.id)),
    documentIds: new Set((dataset.documents || []).map((d) => d.id)),
    evidenceIds: new Set((dataset.evidenceCatalog || []).map((e) => e.id)),
  };

  const collections = [
    'jurisdictions',
    'departments',
    'documents',
    'evidenceCatalog',
    'caseGraphs',
    'communityNotes',
    'editorialReviews',
  ];

  const counts = {};
  for (const name of collections) {
    const items = Array.isArray(dataset[name]) ? dataset[name] : [];
    counts[name] = items.length;
    for (const item of items) {
      const res = validateIngestionRecord(name, item, context);
      for (const err of res.errors) {
        errors.push(`[${name}:${item?.id || 'unknown'}] ${err}`);
      }
      for (const warn of res.warnings) {
        warnings.push(`[${name}:${item?.id || 'unknown'}] ${warn}`);
      }
    }
  }

  const duplicates = detectDuplicates(dataset);
  for (const dup of duplicates) {
    if (dup.severity === 'error') {
      errors.push(`[duplicate:${dup.type}] ${dup.message}`);
    } else {
      warnings.push(`[duplicate:${dup.type}] ${dup.message}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    duplicates,
    counts,
  };
}

/**
 * Apply an immutable versioned update to an official document or case record.
 * Preserves prior snapshots in versionHistory[] / changeHistory[], marks older
 * entries superseded: true, records effective dates, and flags material conflicts.
 */
export function applyVersionedUpdate(existingDoc, incomingDoc, options = {}) {
  const { updateTimestamp = new Date().toISOString() } = options;
  if (!existingDoc || !incomingDoc) {
    throw new Error('applyVersionedUpdate requires both existingDoc and incomingDoc.');
  }

  const verifiedDate = incomingDoc.lastVerifiedDate || updateTimestamp.slice(0, 10);
  const isUnavailable = incomingDoc.sourceStatus === 'unavailable';
  const incomingChecksum = isUnavailable && !incomingDoc.checksum
    ? null
    : incomingDoc.checksum || computeDocumentChecksum({ ...existingDoc, ...incomingDoc });

  const prevHistory = Array.isArray(existingDoc.versionHistory) ? existingDoc.versionHistory : [];

  if (!isUnavailable && incomingChecksum && existingDoc.checksum === incomingChecksum) {
    const urlChanged =
      incomingDoc.sourceUrl &&
      canonicalizeUrl(existingDoc.sourceUrl) !== canonicalizeUrl(incomingDoc.sourceUrl);

    return {
      status: urlChanged ? 'updated_with_conflict' : 'unchanged_reverified',
      conflictFlags: urlChanged ? ['source_url_changed_same_checksum'] : [],
      document: {
        ...existingDoc,
        sourceUrl: incomingDoc.sourceUrl || existingDoc.sourceUrl,
        retrievedAt: incomingDoc.retrievedAt || updateTimestamp,
        lastVerifiedDate: verifiedDate,
        hasConflict: urlChanged ? true : Boolean(existingDoc.hasConflict),
        conflictNotes: urlChanged
          ? [...(existingDoc.conflictNotes || []), 'Source URL changed while content digest remained identical.']
          : [...(existingDoc.conflictNotes || [])],
        versionHistory: [...prevHistory],
      },
    };
  }

  const [majorStr, minorStr] = String(existingDoc.version || '1.0').split('.');
  const nextVersion = `${Number(majorStr) || 1}.${(Number(minorStr) || 0) + 1}`;
  const conflictFlags = [];

  if (
    incomingDoc.sourceUrl &&
    canonicalizeUrl(existingDoc.sourceUrl) !== canonicalizeUrl(incomingDoc.sourceUrl)
  ) {
    conflictFlags.push('source_url_changed');
  }
  if (
    incomingDoc.effectiveFrom &&
    existingDoc.effectiveFrom &&
    incomingDoc.effectiveFrom !== existingDoc.effectiveFrom
  ) {
    conflictFlags.push('effective_date_changed');
  }
  if (isUnavailable) {
    conflictFlags.push('source_became_unavailable');
  }

  const supersededHistory = prevHistory.map((entry, idx) => ({
    ...entry,
    superseded: true,
    effectiveTo:
      entry.effectiveTo ||
      (idx === prevHistory.length - 1 ? incomingDoc.effectiveFrom || verifiedDate : null),
  }));

  const newEntry = {
    version: nextVersion,
    checksum: incomingChecksum,
    previousChecksum: existingDoc.checksum || null,
    ...(isUnavailable
      ? {
          sourceStatus: 'unavailable',
          unavailableReason: incomingDoc.unavailableReason || 'Source unavailable at check.',
        }
      : {}),
    sourceUrl: incomingDoc.sourceUrl || existingDoc.sourceUrl,
    effectiveFrom: incomingDoc.effectiveFrom || existingDoc.effectiveFrom || verifiedDate,
    effectiveTo: incomingDoc.effectiveTo || null,
    retrievedAt: incomingDoc.retrievedAt || updateTimestamp,
    lastVerifiedDate: verifiedDate,
    superseded: false,
    changeNote:
      incomingDoc.changeNote ||
      (conflictFlags.length > 0
        ? `Version ${nextVersion} recorded change(s): ${conflictFlags.join(', ')}.`
        : `Updated verified snapshot to v${nextVersion}.`),
  };

  return {
    status: conflictFlags.length > 0 ? 'updated_with_conflict' : 'updated_new_version',
    conflictFlags,
    document: {
      ...existingDoc,
      ...incomingDoc,
      id: existingDoc.id,
      version: nextVersion,
      checksum: incomingChecksum,
      checksumAlgorithm: incomingChecksum ? 'SHA-256' : null,
      previousChecksum: existingDoc.checksum || null,
      effectiveFrom: newEntry.effectiveFrom,
      effectiveTo: newEntry.effectiveTo,
      retrievedAt: newEntry.retrievedAt,
      lastVerifiedDate: verifiedDate,
      hasConflict: conflictFlags.some((f) => f !== 'source_became_unavailable') || Boolean(existingDoc.hasConflict),
      conflictNotes:
        conflictFlags.length > 0
          ? [...(existingDoc.conflictNotes || []), `v${nextVersion}: ${conflictFlags.join(', ')}`]
          : [...(existingDoc.conflictNotes || [])],
      versionHistory: [...supersededHistory, newEntry],
    },
  };
}

/**
 * Assess source-health metrics across all official source documents and case baselines.
 */
export function assessSourceHealth(dataset, options = {}) {
  const {
    referenceDate = dataset?.meta?.referenceDate || new Date().toISOString().slice(0, 10),
    staleAfterDays = dataset?.meta?.staleAfterDays || DEFAULT_STALE_AFTER_DAYS,
  } = options;

  const docs = Array.isArray(dataset?.documents) ? dataset.documents : [];
  const cases = Array.isArray(dataset?.caseGraphs) ? dataset.caseGraphs : [];

  const documentChecks = docs.map((doc) => {
    const state = computeDataState(doc, { referenceDate, staleAfterDays });
    const ageDays = daysSince(doc.lastVerifiedDate, referenceDate);
    const issues = [];
    if (!isValidHttpsUrl(doc.sourceUrl)) issues.push('invalid_or_non_https_url');
    if (doc.sourceStatus === 'unavailable') issues.push('source_unavailable');
    if (!doc.checksum && doc.sourceStatus !== 'unavailable') issues.push('missing_checksum');
    if (ageDays === null) issues.push('missing_verified_date');
    else if (ageDays > staleAfterDays) issues.push('stale_verification');
    if (doc.hasConflict) issues.push('conflicting_record');

    let health = 'healthy';
    if (
      issues.includes('invalid_or_non_https_url') ||
      issues.includes('source_unavailable') ||
      issues.includes('conflicting_record')
    ) {
      health = 'attention_required';
    } else if (
      issues.includes('stale_verification') ||
      issues.includes('missing_checksum') ||
      issues.includes('missing_verified_date')
    ) {
      health = 'degraded';
    }

    return {
      documentId: doc.id,
      referenceCode: doc.referenceCode,
      title: doc.title,
      sourceUrl: doc.sourceUrl,
      sourceStatus: doc.sourceStatus || 'available',
      unavailableReason: doc.unavailableReason || null,
      lastVerifiedDate: doc.lastVerifiedDate,
      effectiveFrom: doc.effectiveFrom,
      effectiveTo: doc.effectiveTo || null,
      ageDays,
      version: doc.version,
      checksumPrefix: doc.checksum ? doc.checksum.slice(0, 12) : null,
      state,
      health,
      issues,
      versionCount: Array.isArray(doc.versionHistory) ? doc.versionHistory.length : 0,
    };
  });

  return {
    referenceDate,
    staleAfterDays,
    totalDocuments: documentChecks.length,
    healthyCount: documentChecks.filter((d) => d.health === 'healthy').length,
    degradedCount: documentChecks.filter((d) => d.health === 'degraded').length,
    attentionRequiredCount: documentChecks.filter((d) => d.health === 'attention_required').length,
    staleCount: documentChecks.filter((d) => d.issues.includes('stale_verification')).length,
    unavailableCount: documentChecks.filter((d) => d.issues.includes('source_unavailable')).length,
    conflictingCaseCount: cases.filter((c) => c.hasConflict || c.dataState === 'conflicting').length,
    documents: documentChecks,
  };
}
