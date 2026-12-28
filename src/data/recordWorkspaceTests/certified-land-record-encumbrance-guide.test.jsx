// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import ws, {
  ALLOWED_RETRIEVAL_TRANSITIONS,
  EXAMPLE_FIXTURE_MARKER,
  FRESH_DAYS,
  LOAN_EC_MIN_DAYS,
  PURCHASE_EC_MIN_DAYS,
  analyseLandRegistryGuide,
  appendAuditEntry,
  areLikelyOcrConfused,
  buildPrivacySafeExport,
  canPerformRegistryAction,
  checkSearchDateCoverage,
  classifyRecordVerificationState,
  detectParcelVariantsAndMismatches,
  detectSensitiveDeedOrIdentityExposure,
  documentDistinctionAndReviewFindings,
  evaluateRetrievalUiState,
  mergeAndFindDateGaps,
  normalizeForOcrComparison,
  normalizeParcelIdentifier,
  normalizePersonName,
  parseParcelIdentifierParts,
  queryRegistryRecords,
  redactPrivacySensitiveValues,
  retrievalRequestFindings,
  routeLandRecordRetrieval,
  sanitizeTextInput,
  statePortalAndFreshnessFindings,
  upsertRegistryRecordIdempotent,
} from '../recordWorkspaces/certified-land-record-encumbrance-guide.js';
import { RecordWorkspace } from '../../pages/RecordWorkspacePage.jsx';
import {
  buildChronology,
  buildPacket,
  buildRecord,
  clearState,
  compareRecords,
  findWorkspace,
  loadExample,
  loadState,
  sanitiseRecords,
  saveState,
  storageKey,
  validateWorkspace,
  wordingProblem,
} from '../../services/recordWorkspaceService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function rec(typeId, values, id, provenance = 'igrPortal') {
  const fields = {};
  for (const [k, v] of Object.entries(values)) {
    fields[k] = typeof v === 'object' ? v : { raw: String(v) };
  }
  const { record, errors } = buildRecord(ws, typeId, { fields, provenance });
  if (!record) throw new Error(`${typeId}: ${JSON.stringify(errors)}`);
  return { ...record, id };
}

const NA = { state: 'na' };
const UNK = { state: 'unknown' };
const TODAY = '2026-12-28';
const find = (out, id) => out.find((f) => f.id === id);
const run = (records, today = TODAY) => analyseLandRegistryGuide(records, { today });

const stateRule = (id, over = {}, provenance = 'igrPortal') =>
  rec(
    'stateRegistryRule',
    {
      stateKey: 'FIXTURE-KA-SRO-EAST',
      stateUt: 'Example State (Test Fixture)',
      sroOrDistrictOffice: 'SRO East Taluk (Test Fixture)',
      officeKind: 'sro_igr',
      portalName: 'Example IGR Portal v2 (Test Fixture)',
      portalStatus: 'active',
      digitizedFromDate: '2004-04-01',
      effectiveFrom: '2024-01-01',
      publishedOn: '2023-12-15',
      expiresOn: NA,
      requiredIdentifiers: 'District, SRO, Village, Survey/Sub-div No., Document No. & Year',
      rorEquivalentName: 'Example RTC / Pahani',
      manualFormRef: 'Form 22 Manual Counter Search',
      supersededByRef: NA,
      sourceUrl: 'https://kaveri.karnataka.gov.in/',
      checkedOn: '2026-12-20',
      ...over,
    },
    id,
    provenance,
  );

const docRec = (id, over = {}, provenance = 'sroCertified') =>
  rec(
    'registryDocument',
    {
      recordGroupKey: 'FIXTURE-PARCEL-142',
      stateKey: 'FIXTURE-KA-SRO-EAST',
      documentKind: 'encumbrance_statement',
      issuingOffice: 'sro_igr',
      bookNumber: 'book_1',
      copyGrade: 'certified_signed',
      docNumberRef: 'FIXTURE-EC-2026-01',
      sroOrOfficeName: 'SRO East Taluk (Test Fixture)',
      villageOrWard: 'Example Village, East Hobli',
      parcelIdentifier: 'Survey No. 142/1',
      previousParcelIdentifier: NA,
      executantNameRef: 'A. Seller (Fixture)',
      claimantNameRef: 'B. Buyer (Fixture)',
      registrationOrIssueDate: '2026-12-18',
      searchFromDate: '1995-01-01',
      searchToDate: '2026-12-28',
      registeredEntriesCount: '1',
      extractionConfidence: 'exact',
      ocrSecondReviewed: 'yes',
      checkedOn: '2026-12-20',
      privateNote: NA,
      ...over,
    },
    id,
    provenance,
  );

const reqRec = (id, over = {}, provenance = 'sroCertified') =>
  rec(
    'retrievalRequest',
    {
      recordGroupKey: 'FIXTURE-PARCEL-142',
      stateKey: 'FIXTURE-KA-SRO-EAST',
      requestedKind: 'encumbrance_statement',
      submissionChannel: 'state_igr_portal',
      applicationRef: 'FIXTURE-APP-2026-11',
      previousStatus: 'fee_paid',
      currentStatus: 'search_in_progress',
      feeAmount: '150.00',
      appliedOn: '2026-12-20',
      expectedSlaDays: '15',
      issuedOrClosedOn: NA,
      portalChangedNote: NA,
      checkedOn: '2026-12-20',
      privateNote: NA,
      ...over,
    },
    id,
    provenance,
  );

const reviewRec = (id, over = {}, provenance = 'own') =>
  rec(
    'ocrReviewNote',
    {
      recordGroupKey: 'FIXTURE-PARCEL-142',
      reviewArea: 'survey_parcel_id',
      deedValue: 'Survey No. 142/1',
      ecOrIndexValue: 'Sy. No. 142/1',
      revenueValue: 'Survey No. 142/1',
      matchOutcome: 'matched',
      ocrConfidence: 'exact',
      reviewedBySecondPerson: 'yes',
      actionNeeded: NA,
      privateNote: NA,
      ...over,
    },
    id,
    provenance,
  );

describe('definition, routing, and document-type distinction', () => {
  it('is registered and passes validateWorkspace with neutral wording', () => {
    expect(findWorkspace('certified-land-record-encumbrance-guide')).toBe(ws);
    expect(validateWorkspace(ws, { today: TODAY })).toEqual([]);
  });

  it('loads the clearly marked invented fixture example cleanly without accusing/promising words', () => {
    const { records, errors } = loadExample(ws);
    expect(errors).toEqual([]);
    expect(records.length).toBeGreaterThanOrEqual(6);
    expect(JSON.stringify(records)).toContain(EXAMPLE_FIXTURE_MARKER);
    const findings = run(records, ws.example.today);
    expect(findings.length).toBeGreaterThan(0);
    for (const f of findings) {
      expect(wordingProblem(`${f.text} ${(f.calculation || []).join(' ')}`)).toBeNull();
    }
  });

  it('routes Certified Deed, Encumbrance Search, Registration Index, Revenue RoR, and uncertain answers', () => {
    const deed = routeLandRecordRetrieval({
      recordNeed: 'certified_deed',
      searchHorizon: 'purchase_30_plus',
      digitizationContext: 'online_digitized_only',
    });
    expect(deed.uncertain).toBe(false);
    expect(deed.text).toMatch(/Section 57/i);

    const ec = routeLandRecordRetrieval({
      recordNeed: 'encumbrance_search',
      searchHorizon: 'bank_loan_13_15',
      digitizationContext: 'pre_digitization_needed',
    });
    expect(ec.uncertain).toBe(false);
    expect(ec.text).toMatch(/does not prove clear title/i);
    expect(ec.text).toMatch(/Form 22/i);

    const idx = routeLandRecordRetrieval({
      recordNeed: 'registration_index',
      searchHorizon: 'recent_mutation_check',
      digitizationContext: 'resurvey_or_variant',
    });
    expect(idx.uncertain).toBe(false);
    expect(idx.text).toMatch(/Index I by party name or Index II/i);

    const ror = routeLandRecordRetrieval({
      recordNeed: 'revenue_ror',
      searchHorizon: 'recent_mutation_check',
      digitizationContext: 'online_digitized_only',
    });
    expect(ror.uncertain).toBe(false);
    expect(ror.text).toMatch(/Record of Rights/i);
    expect(ror.text).toMatch(/does not replace an SRO Encumbrance Certificate/i);

    const unsure = routeLandRecordRetrieval({
      recordNeed: 'unsure',
      searchHorizon: 'unsure',
      digitizationContext: 'unsure',
    });
    expect(unsure.uncertain).toBe(true);
  });

  it('distinguishes certified deed, index search, EC (with title warning), and revenue RoR', () => {
    const rorOnly = docRec('d-ror', {
      recordGroupKey: 'GRP-ROR',
      documentKind: 'revenue_record',
      issuingOffice: 'revenue_tehsil',
      bookNumber: 'revenue_ror',
      searchFromDate: NA,
      searchToDate: NA,
      registeredEntriesCount: NA,
    }, 'revenuePortal');

    const indexOnly = docRec('d-idx', {
      recordGroupKey: 'GRP-IDX',
      documentKind: 'registration_search',
      issuingOffice: 'sro_igr',
      copyGrade: 'informational_web',
      searchFromDate: '2010-01-01',
      searchToDate: TODAY,
      registeredEntriesCount: '2',
    }, 'igrPortal');

    const nilEc = docRec('d-nil', {
      recordGroupKey: 'GRP-NIL',
      documentKind: 'encumbrance_statement',
      registeredEntriesCount: '0',
      searchFromDate: '1995-01-01',
      searchToDate: TODAY,
    });

    const wrongOfficeAndBook = docRec('d-bad', {
      recordGroupKey: 'GRP-BAD',
      documentKind: 'encumbrance_statement',
      issuingOffice: 'revenue_tehsil',
      bookNumber: 'book_3',
      searchFromDate: '1995-01-01',
      searchToDate: TODAY,
    });

    const out = documentDistinctionAndReviewFindings([rorOnly, indexOnly, nilEc, wrongOfficeAndBook], []);
    expect(find(out, 'grp-ror-ror-only-warning').level).toBe('check');
    expect(find(out, 'grp-idx-index-not-deed').level).toBe('note');
    expect(find(out, 'd-idx-informational-copy-only').level).toBe('note');
    expect(find(out, 'd-nil-ec-title-limitation').text).toMatch(/Nil EC does NOT establish clear legal title/);
    expect(find(out, 'd-nil-ec-title-limitation').text).toMatch(/Book 3 Wills/);
    expect(find(out, 'd-bad-office-kind-mismatch').level).toBe('check');
    expect(find(out, 'd-bad-book-scope-note').level).toBe('check');
  });
});

describe('date-range gaps and pre-digitization coverage', () => {
  it('merges contiguous windows without false gaps and computes exact 1-day and multi-day gaps', () => {
    const continuous = mergeAndFindDateGaps([
      { id: 'a', from: '2005-01-01', to: '2015-12-31' },
      { id: 'b', from: '2016-01-01', to: '2026-12-28' },
    ]);
    expect(continuous.gaps).toEqual([]);
    expect(continuous.covered).toHaveLength(1);

    const oneDayGap = mergeAndFindDateGaps([
      { id: 'a', from: '2005-01-01', to: '2015-12-30' },
      { id: 'b', from: '2016-01-01', to: '2026-12-28' },
    ]);
    expect(oneDayGap.gaps).toEqual([
      {
        gapFrom: '2015-12-31',
        gapTo: '2015-12-31',
        missingDays: 1,
        afterIds: ['a'],
        beforeId: 'b',
      },
    ]);
    expect(oneDayGap.totalMissingDays).toBe(1);
  });

  it('detects date-range gaps, pre-digitization gaps, short (<13y / <30y) windows, inverted dates, and tail gaps', () => {
    const rule = stateRule('sr1', { digitizedFromDate: '2004-04-01' });

    const ecPart1 = docRec('ec1', {
      docNumberRef: 'EC-1',
      searchFromDate: '2000-01-01',
      searchToDate: '2014-12-31',
    });
    const ecPart2 = docRec('ec2', {
      docNumberRef: 'EC-2',
      searchFromDate: '2015-07-01',
      searchToDate: '2026-11-30',
    });

    const out = checkSearchDateCoverage([rule], [ecPart1, ecPart2], TODAY);
    expect(find(out, 'ec1-predigitization-gap').level).toBe('check');
    expect(find(out, 'ec1-predigitization-gap').text).toMatch(/Form 22/);
    expect(find(out, 'ec2-short-window').calculation[0]).toContain(`< ${LOAN_EC_MIN_DAYS} days`);
    expect(find(out, 'fixture-parcel-142-2015-01-01-date-gap').calculation[0]).toContain('2015-01-01 to 2015-06-30 (181 days)');
    expect(find(out, 'fixture-parcel-142-post-search-tail').calculation[0]).toContain('28 uncovered trailing days');

    // Manual Form 22 counter search covering pre-digitization years does NOT trigger online pre-digitization warning
    const manualPre = docRec('ec-manual', {
      recordGroupKey: 'GRP-MAN',
      copyGrade: 'manual_index_extract',
      searchFromDate: '1990-01-01',
      searchToDate: '2004-03-31',
    });
    const ecSub30 = docRec('ec-20y', {
      recordGroupKey: 'GRP-20Y',
      searchFromDate: '2006-01-01',
      searchToDate: '2026-12-28',
    });
    const ecInverted = docRec('ec-inv', {
      recordGroupKey: 'GRP-INV',
      searchFromDate: '2025-01-01',
      searchToDate: '2024-01-01',
    });
    const out2 = checkSearchDateCoverage([rule], [manualPre, ecSub30, ecInverted], TODAY);
    expect(find(out2, 'ec-manual-predigitization-gap')).toBeUndefined();
    expect(find(out2, 'ec-20y-sub30-window').calculation[0]).toContain(`< ${PURCHASE_EC_MIN_DAYS} days`);
    expect(find(out2, 'ec-inv-inverted-search-range').level).toBe('check');
  });
});

describe('parcel identifier variants, OCR mistakes, and name/ref cross-checks', () => {
  it('normalizes parcel prefix variants and leading zeros while preserving sub-divisions', () => {
    expect(normalizeParcelIdentifier('Survey No. 0142 / 01')).toBe('142/1');
    expect(normalizeParcelIdentifier('Sy. No. 142/1')).toBe('142/1');
    expect(normalizeParcelIdentifier('Khasra No. 0088-A')).toBe('88-a');
    expect(parseParcelIdentifierParts('Plot No. 45')).toEqual({ full: '45', parent: '45', subDivision: '', hasSubdivision: false });
    expect(parseParcelIdentifierParts('CTS No. 142/2B')).toEqual({ full: '142/2b', parent: '142', subDivision: '2b', hasSubdivision: true });
  });

  it('detects parent vs. sub-division ambiguity, resurvey shifts, and parcel/village/SRO mismatches', () => {
    const deed = docRec('d1', {
      documentKind: 'certified_deed_copy',
      parcelIdentifier: 'Survey No. 0142 / 1',
      previousParcelIdentifier: 'Old Sy. No. 98',
      villageOrWard: 'Rampur Village',
      sroOrOfficeName: 'SRO East',
      searchFromDate: NA,
      searchToDate: NA,
    });
    const ecParent = docRec('d2', {
      documentKind: 'encumbrance_statement',
      parcelIdentifier: 'Sy. No. 142',
      villageOrWard: 'Rampur Village',
      sroOrOfficeName: 'SRO South',
    });
    const rorOther = docRec('d3', {
      documentKind: 'revenue_record',
      issuingOffice: 'revenue_tehsil',
      bookNumber: 'revenue_ror',
      parcelIdentifier: 'Plot No. 77',
      villageOrWard: 'Shyampur Village',
      searchFromDate: NA,
      searchToDate: NA,
    }, 'revenuePortal');

    const parcelOut = detectParcelVariantsAndMismatches([deed, ecParent, rorOther]);
    expect(find(parcelOut, 'd1-resurvey-variant').level).toBe('note');
    expect(find(parcelOut, 'fixture-parcel-142-142-subdivision-ambiguity').level).toBe('check');
    expect(find(parcelOut, 'fixture-parcel-142-parcel-mismatch').level).toBe('check');

    const reviewOut = documentDistinctionAndReviewFindings([deed, ecParent, rorOther], []);
    expect(find(reviewOut, 'fixture-parcel-142-village-ward-mismatch').level).toBe('check');
    expect(find(reviewOut, 'fixture-parcel-142-sro-office-mismatch').level).toBe('note');
  });

  it('detects OCR character confusions (0/O, 1/I/l, 5/S, 8/B), name slips, and unreviewed scans', () => {
    expect(normalizeForOcrComparison('DOC-2019-I0B5')).toBe('D0C20191085');
    expect(areLikelyOcrConfused('DOC-2019-1085', 'DOC-2019-I0B5').similarByOcr).toBe(true);
    expect(areLikelyOcrConfused('DOC-2019-1085', 'DOC-2019-9999').similarByOcr).toBe(false);
    expect(normalizePersonName('Shri R. K. Sharma')).toBe('r k sharma');

    const deed = docRec('d1', {
      documentKind: 'certified_deed_copy',
      docNumberRef: 'DOC-2019-1085',
      executantNameRef: 'Smt. Meena Devi',
      claimantNameRef: 'Shri Ramesh Kumar',
      extractionConfidence: 'exact',
      searchFromDate: NA,
      searchToDate: NA,
    });
    const ocrEc = docRec('d2', {
      documentKind: 'encumbrance_statement',
      docNumberRef: 'DOC-2019-I0B5',
      executantNameRef: 'Smt. Mina Devi',
      claimantNameRef: 'Ramesha Kumar',
      extractionConfidence: 'ocr',
      ocrSecondReviewed: 'no',
      parcelIdentifier: { state: 'unreadable' },
    });
    const rev = reviewRec('rn1', {
      reviewArea: 'ocr_scan_quality',
      deedValue: '1085',
      ecOrIndexValue: 'I0B5',
      matchOutcome: 'ocr_suspected',
      ocrConfidence: 'ocr',
      reviewedBySecondPerson: 'no',
    });

    const out = documentDistinctionAndReviewFindings([deed, ocrEc], [rev]);
    expect(find(out, 'd1-d2-ocr-ref-confusion').level).toBe('check');
    expect(find(out, 'd1-d2-executant-mismatch').level).toBe('check');
    expect(find(out, 'd1-d2-name-mismatch').text).toMatch(/spelling or transliteration slip/);
    expect(find(out, 'd2-ocr-unreviewed').level).toBe('check');
    expect(find(out, 'd2-unreadable-fields').level).toBe('gap');
    expect(find(out, 'rn1-review-flagged').level).toBe('check');
    expect(find(out, 'rn1-review-ocr-pending').level).toBe('note');
  });
});

describe('State portal changes, stale rules, transitions, search/filter/pagination, RBAC, and idempotency', () => {
  it('flags portal migrations, downtime/timeouts, SRO splits, non-gov URLs, conflicting rules, and stale checks', () => {
    const migrated = stateRule('r-mig', {
      portalStatus: 'migrated',
      expiresOn: '2026-06-01',
      supersededByRef: 'Kaveri 2.0',
      checkedOn: '2026-01-01',
    });
    const degraded = stateRule('r-deg', {
      stateKey: 'STATE-2',
      portalStatus: 'degraded_timeout',
      sourceUrl: 'https://unofficial-example.com/portal',
    });
    const splitA = stateRule('r-s1', { stateKey: 'STATE-SPLIT', portalStatus: 'sro_split', portalName: 'Portal A', digitizedFromDate: '2002-01-01' });
    const splitB = stateRule('r-s2', { stateKey: 'STATE-SPLIT', portalStatus: 'active', portalName: 'Portal B', digitizedFromDate: '2006-01-01' });

    const out = statePortalAndFreshnessFindings([migrated, degraded, splitA, splitB], [migrated], TODAY);
    expect(find(out, 'r-mig-portal-migrated').level).toBe('check');
    expect(find(out, 'r-mig-rule-expired').level).toBe('check');
    expect(find(out, 'r-mig-stale-online-check').calculation[0]).toContain(`re-check after ${FRESH_DAYS}`);
    expect(find(out, 'r-deg-portal-degraded').level).toBe('check');
    expect(find(out, 'r-deg-non-official-url').level).toBe('check');
    expect(find(out, 'r-s1-sro-split').level).toBe('check');
    expect(find(out, 'r-s1-conflicting-state-rules').level).toBe('check');
  });

  it('validates retrieval request transitions, SLA elapsed days, and manual counter searches', () => {
    expect(ALLOWED_RETRIEVAL_TRANSITIONS.drafting).toContain('submitted');
    expect(ALLOWED_RETRIEVAL_TRANSITIONS.certified_issued).toEqual(['superseded_by_newer']);

    const rule = stateRule('r1');
    const badTransition = reqRec('q1', {
      previousStatus: 'drafting',
      currentStatus: 'certified_issued',
      applicationRef: UNK,
    });
    const manualDelay = reqRec('q2', {
      previousStatus: 'fee_paid',
      currentStatus: 'manual_search_required',
      appliedOn: '2026-12-01',
      expectedSlaDays: '15',
      portalChangedNote: 'SRO transitioned from Kaveri 1.0 to 2.0',
    });
    const orphan = reqRec('q3', { stateKey: 'MISSING-STATE' });

    const out = retrievalRequestFindings([badTransition, manualDelay, orphan], [rule], TODAY);
    expect(find(out, 'q1-invalid-transition').level).toBe('check');
    expect(find(out, 'q1-missing-app-ref').level).toBe('gap');
    expect(find(out, 'q2-manual-counter-needed').level).toBe('note');
    expect(find(out, 'q2-portal-change-noted').level).toBe('note');
    expect(find(out, 'q2-sla-check').level).toBe('check');
    expect(find(out, 'q3-orphan-state-rule').level).toBe('gap');
  });

  it('supports search, filtering, sorting, and pagination across realistic 25-record datasets', () => {
    const dataset = Array.from({ length: 25 }, (_, i) =>
      docRec(`rec-${i + 1}`, {
        stateKey: i % 2 === 0 ? 'FIXTURE-KA-SRO-EAST' : 'FIXTURE-MH-IGR',
        documentKind: i % 3 === 0 ? 'certified_deed_copy' : 'encumbrance_statement',
        docNumberRef: `FIXTURE-DOC-${2000 + i}`,
        parcelIdentifier: i === 7 ? 'Survey No. 0142 / 1' : `Plot No. ${100 + i}`,
        registrationOrIssueDate: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`,
      }),
    );

    const page1 = queryRegistryRecords(dataset, { page: 1, pageSize: 10, sortBy: 'parcelAsc', today: TODAY });
    expect(page1.total).toBe(25);
    expect(page1.totalPages).toBe(3);
    expect(page1.items).toHaveLength(10);
    expect(page1.hasNext).toBe(true);
    expect(page1.hasPrev).toBe(false);

    const page3 = queryRegistryRecords(dataset, { page: 3, pageSize: 10, today: TODAY });
    expect(page3.items).toHaveLength(5);
    expect(page3.hasNext).toBe(false);
    expect(page3.hasPrev).toBe(true);

    const parcelHit = queryRegistryRecords(dataset, { query: 'Sy. No. 142/1', today: TODAY });
    expect(parcelHit.items.map((r) => r.id)).toEqual(['rec-8']);

    const filteredDeeds = queryRegistryRecords(dataset, { documentKind: 'certified_deed_copy', stateKey: 'FIXTURE-MH-IGR', today: TODAY });
    expect(filteredDeeds.items.every((r) => r.values.documentKind.value === 'certified_deed_copy' && r.values.stateKey.value === 'FIXTURE-MH-IGR')).toBe(true);

    const verifiedOnly = queryRegistryRecords(dataset, { verificationState: 'verified_official', today: TODAY });
    expect(verifiedOnly.total).toBe(25);
  });

  it('enforces RBAC permissions, idempotent duplicate-safe writes, privacy-safe audit log, and UI states', () => {
    expect(canPerformRegistryAction('citizen', 'verify_source_rule').allowed).toBe(false);
    expect(canPerformRegistryAction('reviewer', 'verify_source_rule', { actorId: 'u1', targetAuthorId: 'u1' }).allowed).toBe(false);
    expect(canPerformRegistryAction('reviewer', 'verify_source_rule', { actorId: 'u2', targetAuthorId: 'u1' }).allowed).toBe(true);
    expect(canPerformRegistryAction('moderator', 'publish_portal_change').allowed).toBe(true);
    expect(canPerformRegistryAction('moderator', 'manage_registry_config').allowed).toBe(false);
    expect(canPerformRegistryAction('admin', 'manage_registry_config').allowed).toBe(true);

    const d1 = docRec('d1');
    const first = upsertRegistryRecordIdempotent(undefined, d1, { idempotencyKey: 'req-101', actorId: 'rev-1', role: 'reviewer', today: TODAY });
    expect(first.status).toBe('created');
    expect(first.state.auditLog).toHaveLength(1);
    expect(first.state.auditLog[0].actorRole).toBe('reviewer');

    // Exact retry with same idempotencyKey is ignored cleanly
    const retry = upsertRegistryRecordIdempotent(first.state, d1, { idempotencyKey: 'req-101', today: TODAY });
    expect(retry.status).toBe('duplicate_retry_ignored');
    expect(retry.state.records).toHaveLength(1);

    // Semantic duplicate with a different idempotencyKey is also caught
    const dupSemantic = upsertRegistryRecordIdempotent(first.state, docRec('d-dup'), { idempotencyKey: 'req-102', today: TODAY });
    expect(dupSemantic.status).toBe('duplicate_record_detected');

    const logWithRedaction = appendAuditEntry([], {
      action: 'correction',
      recordId: 'r1',
      note: 'Updated record; call 9876543210 or PAN ABCPE1234F removed',
      timestamp: TODAY,
    });
    expect(logWithRedaction[0].note).toContain('[REDACTED-PHONE]');
    expect(logWithRedaction[0].note).toContain('[REDACTED-PAN]');
    expect(logWithRedaction[0].note).not.toContain('9876543210');

    expect(evaluateRetrievalUiState({ loading: true }).status).toBe('loading');
    expect(evaluateRetrievalUiState({ offline: true }).status).toBe('offline');
    expect(evaluateRetrievalUiState({ timedOut: true }).status).toBe('timeout');
    expect(evaluateRetrievalUiState({ error: '<script>bad</script> failed' }).message).not.toContain('<script>');
    expect(evaluateRetrievalUiState({ records: [] }).status).toBe('empty');
    expect(evaluateRetrievalUiState({ records: [d1], findings: [{ level: 'gap' }] }).status).toBe('partial');
    expect(evaluateRetrievalUiState({ records: [d1], findings: [{ level: 'note' }] }).status).toBe('ready');
  });
});

describe('privacy-safe exports, sanitization, persistence integration, and malformed recovery', () => {
  it('sanitizes HTML/control inputs, blocks PII on buildRecord, detects full deed dumps, and keeps private notes out of packets', () => {
    expect(sanitizeTextInput('  <b>Hello</b>\u0007 World  ')).toBe('Hello World');
    expect(redactPrivacySensitiveValues('Email a@b.in PAN ABCPE1234F Voter ID XYZ123')).toContain('[REDACTED-EMAIL]');
    expect(detectSensitiveDeedOrIdentityExposure('THIS DEED OF SALE MADE ON 2026-01-01 between parties...')).toContain('full_deed_text_risk');

    const piiAttempt = buildRecord(ws, 'registryDocument', {
      provenance: 'own',
      fields: {
        recordGroupKey: { raw: 'GRP-1' },
        stateKey: { raw: 'FIXTURE-KA-SRO-EAST' },
        documentKind: { raw: 'certified_deed_copy' },
        issuingOffice: { raw: 'sro_igr' },
        bookNumber: { raw: 'book_1' },
        copyGrade: { raw: 'certified_signed' },
        docNumberRef: { raw: 'DOC-1' },
        executantNameRef: { raw: 'Seller PAN ABCPE1234F' },
        extractionConfidence: { raw: 'exact' },
      },
    });
    expect(piiAttempt.record).toBeNull();
    expect(piiAttempt.errors.executantNameRef).toMatch(/PAN/);

    const { state } = loadExample(ws);
    const packet = buildPacket(ws, state, { today: ws.example.today });
    expect(packet).toContain('FIXTURE-DOC-2016-1085');
    expect(packet).not.toContain('Keep original certified copy in safe locker');
    expect(packet).not.toContain('Ask licensed surveyor for sketch copy before closing');

    const safeExport = buildPrivacySafeExport(state.records, { today: TODAY });
    expect(JSON.stringify(safeExport)).not.toContain('safe locker');
    expect(classifyRecordVerificationState(state.records[0], { today: TODAY })).toBe('verified_official');
  });

  it('persists only on opt-in, recovers from corrupted/malformed storage, and builds chronology & comparisons', () => {
    const storeData = {};
    const store = {
      getItem: (k) => (k in storeData ? storeData[k] : null),
      setItem: (k, v) => { storeData[k] = String(v); },
      removeItem: (k) => { delete storeData[k]; },
    };

    const { state, errors } = loadExample(ws);
    expect(errors).toEqual([]);
    expect(loadState(ws, store).saved).toBe(false);
    expect(saveState(ws, state, store)).toBe(true);
    expect(loadState(ws, store).state.records).toHaveLength(state.records.length);

    // Corrupted JSON recovers cleanly to empty state
    store.setItem(storageKey(ws.slug), '{corrupt');
    expect(loadState(ws, store).notice).toMatch(/could not be read/);

    // Tampered / malformed records dropped via sanitiseRecords
    const { records: kept, dropped } = sanitiseRecords(ws, [
      ...state.records,
      { id: 'r-bad', type: 'unknownType', values: {} },
      { id: 'r-pii', type: 'registryDocument', provenance: 'own', values: { recordGroupKey: { state: 'value', value: '9876543210' } } },
    ]);
    expect(kept).toHaveLength(state.records.length);
    expect(dropped).toBe(2);

    clearState(ws, store);
    expect(store.getItem(storageKey(ws.slug))).toBeNull();

    const { dated } = buildChronology(ws, state.records);
    expect(dated[0].date).toBe('2000-01-01');
    const ecs = state.records.filter((r) => r.type === 'registryDocument' && r.values.documentKind.value === 'encumbrance_statement');
    const diff = compareRecords(ws, ecs[0], ecs[1]);
    expect(diff.some((d) => d.field === 'privateNote')).toBe(false);
    expect(diff.find((d) => d.field === 'registeredEntriesCount').delta).toBe('0 - 1 = -1');
  });
});

describe('end-to-end RecordWorkspace page UI journeys', () => {
  let root;
  let host;

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  const mountPage = () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const store = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    act(() => {
      root.render(
        <MemoryRouter>
          <RecordWorkspace workspace={ws} storage={store} today={TODAY} />
        </MemoryRouter>,
      );
    });
    return host;
  };

  it('completes success journey, empty/erase state, invalid input alert, and privacy-safe packet export', () => {
    mountPage();
    expect(host.querySelector('h1').textContent).toBe(ws.title);
    expect(host.querySelector('#rw-sec-fourRecordsCompared').textContent).toContain('Certified Deed Copy');
    expect(host.querySelector('#rw-sec-encumbranceLimitations').textContent).toContain('may NOT reveal every claim');
    expect(host.textContent).toContain('No State registry & portal rule record is entered yet.');

    // Routing with "Not sure" gives uncertain result; choosing specific need gives settled guidance
    const unsureRadio = [...host.querySelectorAll('input[type="radio"]')].find((r) => r.parentElement.textContent.trim() === 'Not sure');
    act(() => unsureRadio.click());
    expect(host.textContent).toContain('Not settled yet');

    // Load invented example (success journey)
    const tryBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Try it with an invented example');
    act(() => tryBtn.click());
    expect(host.textContent).toContain('FIXTURE-DOC-2016-1085');
    expect(host.textContent).toContain('Date-range gap');
    expect(host.textContent).toContain('Form 22');

    // Show printable packet and verify private notes stay excluded
    const packetBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Show printable packet');
    act(() => packetBtn.click());
    const packetText = host.querySelector('#rw-packet').textContent;
    expect(packetText).toContain('FIXTURE-EC-2026-9901');
    expect(packetText).not.toContain('safe locker');
    expect(packetText).not.toContain('sketch copy before closing');

    // Invalid form input moves focus and announces alert
    const addDocBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add a land or registry record extract');
    act(() => addDocBtn.click());
    const submitBtn = [...host.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.includes('Add land or registry record extract'));
    act(() => submitBtn.click());
    expect(host.querySelector('[role="alert"]').textContent).toMatch(/Nothing was saved/);

    // Interrupted / erase recovery restores clean empty state
    const eraseBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Erase everything on this page');
    act(() => eraseBtn.click());
    expect(host.textContent).toContain('Everything on this page was erased.');
    expect(host.textContent).toContain('No State registry & portal rule record is entered yet.');
  });
});
