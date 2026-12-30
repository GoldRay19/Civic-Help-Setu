/**
 * @file engine.test.js
 * @description Unit tests covering reusable schemas, version comparisons,
 * jurisdiction matching, source ingestion (validation, deduplication,
 * stale-record & conflict detection), segregated user observations,
 * role-aware human editorial review, privacy-by-design, storage, and
 * evidence bundle exports (#5621).
 */

import { afterEach, describe, expect, it } from 'vitest';
import {
  AUTHORITIES,
  CONCESSION_RULES,
  JURISDICTIONS,
  OFFICIAL_DOCUMENTS,
  PROGRAMMES,
  SAMPLE_INGESTION_BATCH,
} from './catalog.js';
import {
  applyEditorialDecision,
  buildEnrichedDocuments,
  buildEnrichedRules,
  buildEvidenceBundle,
  buildSearchableTimeline,
  compareCircularVersions,
  filterRecordsByJurisdictionAndQuery,
  flagForEditorialReview,
  submitUserObservation,
} from './engine.js';
import {
  computeSourceFingerprint,
  detectDuplicates,
  detectRuleConflicts,
  detectStaleRecords,
  ingestSourceBatch,
  validateIncomingSource,
} from './ingestion.js';
import {
  assertNoPersonalEligibilityFields,
  csvCell,
  findForbiddenKeys,
  getSafeOfficialHref,
  isOfficialTransportUrl,
  redactTransportText,
  stripForbiddenKeys,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  RECORD_LANES,
  createAuthorityRecord,
  createDocumentRecord,
  createJurisdictionRecord,
  createProgrammeRecord,
  createStatusRecord,
  deriveRecordStatus,
  formatNullableValue,
  matchJurisdiction,
  parseStrictIsoDate,
  validateAuthority,
  validateDocument,
  validateJurisdiction,
  validateProgramme,
  validateStatus,
} from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

afterEach(() => {
  clearWorkspaceState();
});

describe('reusable schemas & strict validation (#5621)', () => {
  it('validates authority, programme, jurisdiction, document, and status records', () => {
    const jur = createJurisdictionRecord({
      stateCode: 'MH',
      stateName: 'Maharashtra',
      district: 'Pune',
      authorityCode: 'PMPML-REF',
      serviceArea: 'Pune metro bus',
    });
    expect(validateJurisdiction(jur).valid).toBe(true);
    expect(jur.jurisdictionKey).toBe('MH/Pune/PMPML-REF');

    const auth = createAuthorityRecord({
      authorityId: 'auth-test',
      code: 'TEST',
      name: 'Test Transport Authority',
      level: 'district',
      modes: ['bus'],
      stateCode: 'MH',
      district: 'Pune',
      jurisdictionKey: jur.jurisdictionKey,
    });
    expect(validateAuthority(auth).valid).toBe(true);

    const prog = createProgrammeRecord({
      programmeId: 'prog-test',
      name: 'Student Pass',
      kind: 'programme',
      concessionCategory: 'student',
    });
    expect(validateProgramme(prog).valid).toBe(true);

    const doc = createDocumentRecord({
      documentId: 'doc-test',
      circularNumber: 'CIR-2026-01',
      title: 'Test Circular',
      documentType: 'circular',
      version: '1.0',
      authorityId: auth.authorityId,
      jurisdictionKey: jur.jurisdictionKey,
      publishedDate: '2026-12-01',
      effectiveFrom: '2026-12-10',
      effectiveUntil: '2027-03-31',
      retrievedAt: '2026-12-11T09:00:00Z',
      reviewedAt: '2026-12-12',
    });
    expect(validateDocument(doc).valid).toBe(true);

    const st = createStatusRecord({ code: 'conflicting', reason: 'Overlap detected' });
    expect(validateStatus(st).valid).toBe(true);
    expect(st.isExplicitOverride).toBe(true);
    expect(st.requiresReview).toBe(true);
  });

  it('rejects calendar rollovers and reversed effective date periods', () => {
    expect(parseStrictIsoDate('2026-02-31')).toBeNull();
    expect(parseStrictIsoDate('2026-12-30')).not.toBeNull();

    const invalid = createDocumentRecord({
      documentId: 'doc-bad-range',
      circularNumber: 'BAD-01',
      title: 'Bad range',
      version: '1.0',
      authorityId: 'auth-mh-pune-transport',
      jurisdictionKey: 'MH/Pune/PMPML-REF',
      effectiveFrom: '2026-12-20',
      effectiveUntil: '2026-12-01',
    });
    const res = validateDocument(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('effectiveUntil'))).toBe(true);
  });

  it('ensures explicit states override freshness age and null never becomes zero', () => {
    expect(
      deriveRecordStatus(
        { lifecycleStatus: 'withdrawn', reviewedAt: '2026-12-29' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('withdrawn');
    expect(
      deriveRecordStatus(
        { explicitStatus: 'conflicting', reviewedAt: '2026-12-29' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('conflicting');
    expect(
      deriveRecordStatus(
        { explicitStatus: 'unavailable', reviewedAt: '2026-12-29' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('unavailable');
    expect(
      deriveRecordStatus(
        { lifecycleStatus: 'active', reviewedAt: '2025-06-05' },
        DEFAULT_REFERENCE_DATE,
      ).code,
    ).toBe('stale');
    expect(formatNullableValue(null)).toBe('Unavailable');
    expect(formatNullableValue(0)).toBe('0');
  });
});

describe('jurisdiction matching & filtering (#5621)', () => {
  it('matches exact jurisdiction, district, state, and rejects mismatches', () => {
    const pune = JURISDICTIONS.find((j) => j.stateCode === 'MH');
    expect(matchJurisdiction(pune, { jurisdictionKey: 'MH/Pune/PMPML-REF' })).toMatchObject({
      matches: true,
      scope: 'exact_jurisdiction',
    });
    expect(matchJurisdiction(pune, { stateCode: 'MH', district: 'Pune' })).toMatchObject({
      matches: true,
      scope: 'district',
    });
    expect(matchJurisdiction(pune, { stateCode: 'KA' }).matches).toBe(false);
    expect(matchJurisdiction(pune, { stateCode: 'MH', district: 'Mumbai' }).matches).toBe(false);
  });

  it('warns when results span multiple authorities and isolates single-authority queries', () => {
    const docs = buildEnrichedDocuments({ referenceDate: DEFAULT_REFERENCE_DATE });
    const rules = buildEnrichedRules({ referenceDate: DEFAULT_REFERENCE_DATE });

    const all = filterRecordsByJurisdictionAndQuery({ rules, documents: docs, filters: {} });
    expect(all.spansMultipleAuthorities).toBe(true);
    expect(all.warnings[0]).toContain('distinct authorities');

    const mhOnly = filterRecordsByJurisdictionAndQuery({
      rules,
      documents: docs,
      filters: { stateCode: 'MH', district: 'Pune' },
    });
    expect(mhOnly.spansMultipleAuthorities).toBe(false);
    expect(mhOnly.rules.length).toBeGreaterThanOrEqual(2);
    expect(mhOnly.rules.every((r) => r.jurisdictionKey === 'MH/Pune/PMPML-REF')).toBe(true);
  });
});

describe('version comparisons (#5621)', () => {
  it('cites both old and new circulars, shows transition dates, grace delta, and service changes', () => {
    const cmp = compareCircularVersions('doc-mh-pune-std-v1', 'doc-mh-pune-std-v2', {
      documents: OFFICIAL_DOCUMENTS,
      rules: CONCESSION_RULES,
      programmeId: 'prog-student-pass',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(cmp.ok).toBe(true);
    expect(cmp.oldCitation.circularNumber).toBe('SAMPLE-MH-PUNE-2026-04');
    expect(cmp.newCitation.circularNumber).toBe('SAMPLE-MH-PUNE-2026-19');
    expect(cmp.oldCitation.safeOfficialHref).toMatch(/^https:\/\//);
    expect(cmp.newCitation.reviewedAt).toBe('2026-12-22');
    expect(cmp.crossJurisdictionWarning).toBe(false);
    expect(cmp.transitionSummary.transitionEffectiveFrom).toBe('2026-12-15');
    expect(cmp.transitionSummary.graceDeltaDays).toBe(15);
    expect(cmp.transitionSummary.addedServiceCategories).toContain('express_bus');
    expect(cmp.eligibilityNotice).toContain('NOT inferred from personal data');
  });

  it('flags conflicting overlapping circulars and cross-jurisdiction comparisons', () => {
    const conflictCmp = compareCircularVersions('doc-ka-bmtc-ac-v1a', 'doc-ka-bmtc-ac-v1b', {
      documents: OFFICIAL_DOCUMENTS,
      rules: CONCESSION_RULES,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(conflictCmp.ok).toBe(true);
    expect(conflictCmp.hasConflict).toBe(true);
    expect(conflictCmp.warnings.some((w) => w.includes('CONFLICTING'))).toBe(true);

    const crossCmp = compareCircularVersions('doc-mh-pune-std-v2', 'doc-ka-bmtc-ac-v1a', {
      documents: OFFICIAL_DOCUMENTS,
      rules: CONCESSION_RULES,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(crossCmp.crossJurisdictionWarning).toBe(true);
  });

  it('refuses personal-data eligibility inputs explicitly', () => {
    expect(assertNoPersonalEligibilityFields({ age: 65 }).ok).toBe(false);
    const refused = compareCircularVersions('doc-mh-pune-std-v1', 'doc-mh-pune-std-v2', {
      documents: OFFICIAL_DOCUMENTS,
      rules: CONCESSION_RULES,
      age: 62,
      annualIncome: 150000,
    });
    expect(refused.ok).toBe(false);
    expect(refused.blockedFields).toEqual(expect.arrayContaining(['age', 'annualIncome']));
  });

  it('builds a searchable timeline with source traceability', () => {
    const docs = buildEnrichedDocuments({ referenceDate: DEFAULT_REFERENCE_DATE });
    const events = buildSearchableTimeline({
      documents: docs,
      filters: { stateCode: 'MH', eventType: 'effective_from' },
    });
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events[0].date).toBe('2026-12-15');
    expect(events[0].safeOfficialHref).toMatch(/^https:\/\//);
  });
});

describe('source ingestion, deduplication, staleness, and conflict detection (#5621)', () => {
  it('validates official HTTPS URLs and rejects invalid or PII-leaking payloads', () => {
    expect(isOfficialTransportUrl('https://mybmtc.karnataka.gov.in/')).toBe(true);
    expect(isOfficialTransportUrl('https://delhimetrorail.com/fares')).toBe(true);
    expect(isOfficialTransportUrl('http://mybmtc.karnataka.gov.in/')).toBe(false);
    expect(isOfficialTransportUrl('https://example.com/fake')).toBe(false);
    expect(getSafeOfficialHref('https://mybmtc.karnataka.gov.in/page?token=secret#hash')).toBe(
      'https://mybmtc.karnataka.gov.in/page',
    );

    const bad = validateIncomingSource(
      {
        documentId: 'doc-bad',
        circularNumber: 'BAD-1',
        title: 'Bad Source',
        version: '1.0',
        authorityId: 'auth-mh-pune-transport',
        jurisdictionKey: 'MH/Pune/PMPML-REF',
        sourceUrl: 'http://evil.example/c',
        retrievedAt: '2026-12-29T10:00:00Z',
        plainSummary: 'Call 9876543210 or Aadhaar 1234 5678 9012',
      },
      { authorities: AUTHORITIES, programmes: PROGRAMMES, jurisdictions: JURISDICTIONS },
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('detects exact duplicates, update candidates, stale records, and overlapping conflicts', () => {
    const base = OFFICIAL_DOCUMENTS.find((d) => d.documentId === 'doc-mh-pune-std-v2');
    expect(computeSourceFingerprint(base)).toMatch(/^[0-9a-f]{8}$/);
    expect(detectDuplicates(base, OFFICIAL_DOCUMENTS).classification).toBe('exact_duplicate');

    const update = SAMPLE_INGESTION_BATCH[0];
    expect(detectDuplicates(update, OFFICIAL_DOCUMENTS)).toMatchObject({
      classification: 'update_candidate',
      matchedDocumentId: 'doc-mh-pune-std-v2',
    });

    const stale = detectStaleRecords(OFFICIAL_DOCUMENTS, DEFAULT_REFERENCE_DATE);
    expect(stale.some((s) => s.documentId === 'doc-dl-dmrc-stale-v1' && s.status === 'stale')).toBe(true);

    const conflicts = detectRuleConflicts(CONCESSION_RULES, OFFICIAL_DOCUMENTS);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].documentIds).toEqual(
      expect.arrayContaining(['doc-ka-bmtc-ac-v1a', 'doc-ka-bmtc-ac-v1b']),
    );
  });

  it('runs a full non-destructive source ingestion batch and routes review items', () => {
    const report = ingestSourceBatch(SAMPLE_INGESTION_BATCH, {
      existingDocuments: OFFICIAL_DOCUMENTS,
      existingRules: CONCESSION_RULES,
      authorities: AUTHORITIES,
      programmes: PROGRAMMES,
      jurisdictions: JURISDICTIONS,
      existingQueue: [],
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(report.summary.totalInput).toBe(4);
    expect(report.summary.updateCandidateCount).toBe(1);
    expect(report.summary.duplicateCount).toBe(1);
    expect(report.summary.rejectedCount).toBe(1);
    expect(report.summary.acceptedCount).toBe(1);
    expect(report.reviewQueueAdditions.some((r) => r.reason === 'source_update')).toBe(true);
    expect(report.reviewQueueAdditions.some((r) => r.reason === 'stale_record')).toBe(true);
    expect(report.reviewQueueAdditions.some((r) => r.reason === 'conflict')).toBe(true);
  });
});

describe('lane separation, editorial review, privacy, storage, and bundles (#5621)', () => {
  it('keeps user-submitted observations segregated and redacts personal identifiers', () => {
    const res = submitUserObservation(
      {
        jurisdictionKey: 'MH/Pune/PMPML-REF',
        programmeId: 'prog-student-pass',
        category: 'signage_mismatch',
        observedDate: '2026-12-29',
        summary: 'Depot board differed; contact 9876543210 Aadhaar 1234 5678 9012 Pass no: MH123456',
      },
      [],
    );
    expect(res.ok).toBe(true);
    expect(res.redacted).toBe(true);
    expect(res.observation.recordLane).toBe(RECORD_LANES.USER_OBSERVATION);
    expect(res.observation.isAuthorityPublished).toBe(false);
    expect(res.observation.summary).not.toContain('9876543210');
    expect(res.observation.summary).not.toContain('1234 5678 9012');
    expect(OFFICIAL_DOCUMENTS.some((d) => d.documentId === res.observation.observationId)).toBe(false);
  });

  it('enforces admin-only role gating and rationale for human editorial review', () => {
    const flagged = flagForEditorialReview(
      {
        targetIds: ['doc-ts-hyd-escort-v1'],
        jurisdictionKey: 'TS/Hyderabad/TGSRTC',
        reason: 'sensitive_content',
        summary: 'Companion concession text needs editorial confirmation.',
      },
      [],
    );
    expect(flagged.ok).toBe(true);

    const denied = applyEditorialDecision(flagged.item, 'approved_for_pr', {
      actor: { id: 'u1', role: 'citizen', username: 'citizen' },
      rationale: 'Looks fine to me',
    });
    expect(denied.ok).toBe(false);

    const missingRationale = applyEditorialDecision(flagged.item, 'approved_for_pr', {
      actor: { id: 'a1', role: 'admin', username: 'editor' },
      rationale: 'ok',
    });
    expect(missingRationale.ok).toBe(false);

    const approved = applyEditorialDecision(flagged.item, 'escalated_legal_review', {
      actor: { id: 'a1', role: 'admin', username: 'editor' },
      rationale: 'Escalated to legal team for inter-district escort wording clarity.',
    });
    expect(approved.ok).toBe(true);
    expect(approved.updatedItem.decision).toBe('escalated_legal_review');
    expect(approved.auditEvent.reviewedBy).toBe('editor');
  });

  it('neutralizes CSV formulas, strips forbidden keys, and exports segregated bundles', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(redactTransportText('Email test@example.org PAN ABCDE1234F').text).not.toContain('ABCDE1234F');
    expect(
      redactTransportText('Two terminal notices appeared to show different statements on AC express pass upgrades.').text,
    ).toContain('pass upgrades');
    expect(redactTransportText('Pass no: MH123456').text).toBe('[REDACTED_REF]');
    const stripped = stripForbiddenKeys({ ok: true, aadhaarNumber: '1234', nested: { dob: '1990-01-01', note: 'hi' } });
    expect(findForbiddenKeys(stripped)).toEqual([]);

    const docs = buildEnrichedDocuments({ referenceDate: DEFAULT_REFERENCE_DATE });
    const rules = buildEnrichedRules({ referenceDate: DEFAULT_REFERENCE_DATE });
    const cmp = compareCircularVersions('doc-mh-pune-std-v1', 'doc-mh-pune-std-v2', {
      documents: OFFICIAL_DOCUMENTS,
      rules: CONCESSION_RULES,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    const exportObj = buildEvidenceBundle({
      comparison: cmp,
      rules,
      documents: docs,
      observations: [
        {
          observationId: 'obs-1',
          jurisdictionKey: 'MH/Pune/PMPML-REF',
          programmeId: 'prog-student-pass',
          category: 'signage_mismatch',
          observedDate: '2026-12-29',
          summary: '=malicious() observation with 9876543210',
          sourceNote: 'Public board',
        },
      ],
      auditLog: [],
    });

    expect(exportObj.checksum).toMatch(/^[0-9a-f]{8}$/);
    expect(exportObj.bundle.manifest.laneSeparationEnforced).toBe(true);
    expect(exportObj.bundle.manifest.eligibilityInferredFromPersonalData).toBe(false);
    expect(exportObj.bundle.authorityPublishedRecords.documents.length).toBe(OFFICIAL_DOCUMENTS.length);
    expect(exportObj.bundle.userSubmittedObservations.length).toBe(1);
    expect(findForbiddenKeys(exportObj.bundle)).toEqual([]);
    expect(exportObj.csvString).toContain('"authority_published"');
    expect(exportObj.csvString).toContain('"user_observation"');
    expect(exportObj.csvString).toContain('"\'=malicious()');
    expect(exportObj.csvString).not.toContain('9876543210');
  });

  it('supports session-only memory mode and clean storage purge', () => {
    const saved = saveWorkspaceState(
      {
        ingestedCandidates: [],
        userObservations: [
          {
            observationId: 'obs-mem',
            summary: 'Test observation 9876543210',
            sourceNote: 'Public board',
          },
        ],
        editorialQueue: [],
        auditLog: [],
      },
      { sessionOnly: true },
    );
    expect(saved.mode).toBe('session_memory');
    expect(saved.state.userObservations[0].summary).not.toContain('9876543210');

    const loaded = loadWorkspaceState({ sessionOnly: true });
    expect(loaded.state.userObservations[0].isAuthorityPublished).toBe(false);
    clearWorkspaceState();
  });
});
