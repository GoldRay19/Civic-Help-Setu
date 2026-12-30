import { describe, expect, it } from 'vitest';
import {
  AUTHORITIES,
  DOCUMENTS,
  FACILITIES,
  INGESTION_PRESETS,
  JURISDICTIONS,
  MODULE_META,
  STATUSES,
  EDITORIAL_REVIEW_QUEUE,
} from './catalog.js';
import {
  DATA_STATES,
  DOCUMENT_TYPES,
  RECOGNITION_STATUSES,
  compareVersions,
  detectCrossAuthorityMix,
  detectForbiddenDecisionClaims,
  isEffectiveOnDate,
  isEffectivePeriodLapsed,
  isValidIsoDate,
  jurisdictionMatches,
  normalizeDateInput,
  periodsOverlap,
  validateAuthorityRecord,
  validateDocumentRecord,
  validateFacilityRecord,
  validateJurisdictionRecord,
  validateStatusRecord,
  validateUserObservation,
} from './schemas.js';
import {
  findForbiddenPersonalKeys,
  inspectLegalAmbiguity,
  inspectSensitiveContent,
  isOfficialSourceUrl,
  isValidMaskedFacilityCode,
  neutralizeCsvCell,
  sanitizeExportObject,
} from './privacy.js';
import {
  applyDocumentIngestion,
  detectDocumentConflicts,
  detectDuplicateDocument,
  evaluateDocumentIngestion,
  evaluateRecordFreshness,
  normalizeIngestedDocument,
} from './ingestion.js';

describe('schemas and validators', () => {
  it('validates every bundled authority, jurisdiction, facility, document, and status record', () => {
    AUTHORITIES.forEach((auth) => {
      expect(validateAuthorityRecord(auth).valid).toBe(true);
    });
    JURISDICTIONS.forEach((jur) => {
      expect(validateJurisdictionRecord(jur).valid).toBe(true);
    });
    FACILITIES.forEach((fac) => {
      expect(validateFacilityRecord(fac).valid).toBe(true);
      expect(isValidMaskedFacilityCode(fac.maskedCode)).toBe(true);
      expect(findForbiddenPersonalKeys(fac)).toEqual([]);
    });
    DOCUMENTS.forEach((doc) => {
      const check = validateDocumentRecord(doc);
      expect(check.valid, `${doc.id}: ${check.errors.join(', ')}`).toBe(true);
      expect(findForbiddenPersonalKeys(doc)).toEqual([]);
    });
    STATUSES.forEach((status) => {
      expect(validateStatusRecord(status).valid).toBe(true);
    });
  });

  it('rejects impossible calendar dates and normalizes DD/MM/YYYY inputs', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(normalizeDateInput('15/11/2026')).toBe('2026-11-15');
    expect(normalizeDateInput('31/02/2026')).toBe('');
  });

  it('compares document version tuples accurately', () => {
    expect(compareVersions('1.0', '2.0')).toBe(-1);
    expect(compareVersions('v2.1', '2.1.0')).toBe(0);
    expect(compareVersions('3.10', '3.2')).toBe(1);
  });

  it('evaluates effective periods and overlaps deterministically', () => {
    const active = { effectiveFrom: '2025-04-01', effectiveTo: '2028-03-31' };
    const lapsed = { effectiveFrom: '2023-04-01', effectiveTo: '2026-03-31' };
    const overlapping = { effectiveFrom: '2026-06-01', effectiveTo: '2027-05-31' };

    expect(isEffectiveOnDate(active, '2026-12-30')).toBe(true);
    expect(isEffectiveOnDate(lapsed, '2026-12-30')).toBe(false);
    expect(isEffectivePeriodLapsed(lapsed, '2026-12-30')).toBe(true);
    expect(periodsOverlap(active, overlapping)).toBe(true);
    expect(periodsOverlap(lapsed, overlapping)).toBe(false);
  });

  it('enforces strict jurisdiction matching and hierarchy opt-in', () => {
    const map = new Map(JURISDICTIONS.map((j) => [j.id, j]));
    const mhDoc = DOCUMENTS.find((d) => d.id === 'doc-mh-rec-v3');
    const kaStateDoc = DOCUMENTS.find((d) => d.id === 'doc-ka-rec-state');
    const kaDeoDoc = DOCUMENTS.find((d) => d.id === 'doc-ka-rec-deo');

    expect(jurisdictionMatches(mhDoc, { stateName: 'Maharashtra', districtName: 'Pune' }, map)).toBe(true);
    expect(jurisdictionMatches(mhDoc, { stateName: 'Karnataka' }, map)).toBe(false);
    expect(jurisdictionMatches(kaDeoDoc, { jurisdictionId: 'jur-ka-state' }, map)).toBe(false);
    expect(
      jurisdictionMatches(kaDeoDoc, { jurisdictionId: 'jur-ka-state', matchHierarchy: true }, map),
    ).toBe(true);

    const mix = detectCrossAuthorityMix([kaStateDoc, kaDeoDoc]);
    expect(mix.hasMultipleAuthorities).toBe(true);
    expect(mix.authorityCount).toBe(2);
  });

  it('blocks out-of-scope compliance or legal-rights claims', () => {
    expect(detectForbiddenDecisionClaims('This facility is legally certified compliant.')).not.toEqual([]);
    const check = validateUserObservation({
      facilityId: 'fac-mh-pun-01',
      observationType: 'missing_renewal_notice',
      summary: 'Platform grants legal rights for guaranteed renewal now.',
    });
    expect(check.valid).toBe(false);
  });
});

describe('privacy-by-design controls', () => {
  it('accepts only HTTPS official Indian education/government domains', () => {
    expect(isOfficialSourceUrl('https://education.maharashtra.gov.in/orders/1')).toBe(true);
    expect(isOfficialSourceUrl('https://edudel.nic.in/circular')).toBe(true);
    expect(isOfficialSourceUrl('http://edudel.nic.in/circular')).toBe(false);
    expect(isOfficialSourceUrl('https://unofficial-blog.example.com/notice')).toBe(false);
    expect(isOfficialSourceUrl('javascript:alert(1)')).toBe(false);
  });

  it('detects forbidden keys, redacts sensitive tokens, and flags legal ambiguity', () => {
    expect(findForbiddenPersonalKeys({ nested: { principalName: 'Redacted', aadhaar: '1234' } })).toEqual([
      'nested.principalName',
      'nested.aadhaar',
    ]);
    const sensitive = inspectSensitiveContent('Contact 9876543210 or 1234 5678 9012 roll no: STU-9012');
    expect(sensitive.hasSensitiveContent).toBe(true);
    expect(sensitive.redactedText).not.toContain('9876543210');
    expect(sensitive.redactedText).not.toContain('1234 5678 9012');

    const legal = inspectLegalAmbiguity('Notice mentions a High Court writ petition stay order.');
    expect(legal.hasLegalAmbiguity).toBe(true);
  });

  it('neutralizes CSV formula prefixes and strips forbidden export keys', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    const cleaned = sanitizeExportObject({
      facilityCode: 'SCH-MH-PUN-01',
      aadhaar: '1234 5678 9012',
      note: 'Call 9876543210 for info',
    });
    expect(cleaned).not.toHaveProperty('aadhaar');
    expect(cleaned.note).toContain('[REDACTED_PHONE]');
  });
});

describe('ingestion, deduplication, staleness, conflicts, and immutable updates', () => {
  const context = {
    existingDocuments: [...DOCUMENTS],
    facilities: [...FACILITIES],
    authorities: [...AUTHORITIES],
    jurisdictions: [...JURISDICTIONS],
    referenceDate: MODULE_META.referenceDate,
  };

  it('detects exact duplicates and lineage version collisions', () => {
    const dupPreset = INGESTION_PRESETS.find((p) => p.id === 'preset-duplicate').payload;
    const normalized = normalizeIngestedDocument(dupPreset);
    const dup = detectDuplicateDocument(normalized, DOCUMENTS);
    expect(dup.isDuplicate).toBe(true);

    const evalRes = evaluateDocumentIngestion(dupPreset, context);
    expect(evalRes.accepted).toBe(false);
    expect(evalRes.action).toBe('skip_duplicate');
  });

  it('rejects payloads containing PII keys or non-official URLs', () => {
    const badPreset = INGESTION_PRESETS.find((p) => p.id === 'preset-pii-rejected').payload;
    const evalRes = evaluateDocumentIngestion(badPreset, context);
    expect(evalRes.accepted).toBe(false);
    expect(evalRes.action).toBe('reject');
    expect(evalRes.errors.some((e) => e.includes('principalName'))).toBe(true);
    expect(evalRes.errors.some((e) => e.includes('sourceUrl'))).toBe(true);
  });

  it('detects stale records, missing updates, unavailable records, and conflicts explicitly', () => {
    const staleDoc = DOCUMENTS.find((d) => d.id === 'doc-dl-rec-v2');
    const missingDoc = DOCUMENTS.find((d) => d.id === 'doc-up-rec-v1');
    const unavailableDoc = DOCUMENTS.find((d) => d.id === 'doc-od-ins-v1');
    const withdrawnDoc = DOCUMENTS.find((d) => d.id === 'doc-ka-withdrawn-01');

    expect(evaluateRecordFreshness(staleDoc, { referenceDate: MODULE_META.referenceDate }).state).toBe(DATA_STATES.STALE);
    expect(evaluateRecordFreshness(missingDoc, { referenceDate: MODULE_META.referenceDate }).state).toBe(DATA_STATES.MISSING_UPDATE);
    expect(evaluateRecordFreshness(unavailableDoc, { referenceDate: MODULE_META.referenceDate }).state).toBe(DATA_STATES.UNAVAILABLE);
    expect(evaluateRecordFreshness(withdrawnDoc, { referenceDate: MODULE_META.referenceDate }).state).toBe(DATA_STATES.WITHDRAWN);

    const conflictPreset = INGESTION_PRESETS.find((p) => p.id === 'preset-conflict').payload;
    const conflicts = detectDocumentConflicts(normalizeIngestedDocument(conflictPreset), DOCUMENTS);
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts[0].conflictingDocumentId).toBe('doc-mh-rec-v3');
  });

  it('applies a new version immutably while preserving historical orders and updating pointers', () => {
    const originalCount = DOCUMENTS.length;
    const newVersionPayload = INGESTION_PRESETS.find((p) => p.id === 'preset-new-version').payload;
    const baseState = {
      documents: [...DOCUMENTS],
      statuses: [...STATUSES],
      editorialQueue: [...EDITORIAL_REVIEW_QUEUE],
      ingestionLog: [],
    };

    const { evaluation, nextState } = applyDocumentIngestion(baseState, newVersionPayload, context);
    expect(evaluation.accepted).toBe(true);
    expect(evaluation.action).toBe('insert_new_version');
    expect(DOCUMENTS.length).toBe(originalCount);
    expect(nextState.documents.length).toBe(originalCount + 1);

    const oldV3 = nextState.documents.find((d) => d.id === 'doc-mh-rec-v3');
    const newV31 = nextState.documents.find((d) => d.id === 'doc-mh-rec-v3-1');
    expect(oldV3.isCurrent).toBe(false);
    expect(oldV3.explicitState).toBe(DATA_STATES.HISTORICAL_SUPERSEDED);
    expect(oldV3.supersededById).toBe('doc-mh-rec-v3-1');
    expect(newV31.isCurrent).toBe(true);
    expect(nextState.ingestionLog.length).toBe(1);
  });

  it('flags missing metadata and invalid dates during source ingestion', () => {
    const invalidDateEval = evaluateDocumentIngestion(
      {
        id: 'doc-invalid-date',
        lineageId: 'lin-test',
        version: '1.0',
        title: 'Invalid Date Order',
        documentType: DOCUMENT_TYPES.RECOGNITION_ORDER,
        facilityId: 'fac-mh-pun-01',
        authorityId: 'auth-mh-edu',
        jurisdictionId: 'jur-mh-pun-haveli',
        statusCode: RECOGNITION_STATUSES.RECOGNIZED,
        sourceUrl: 'https://education.maharashtra.gov.in/test',
        effectiveFrom: '2026-02-31',
      },
      context,
    );
    expect(invalidDateEval.accepted).toBe(false);
    expect(invalidDateEval.errors.some((e) => e.includes('Invalid date format'))).toBe(true);
  });
});
