// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ALLOCATION_RECORDS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
  STATE_AUTHORITIES,
} from './catalog.js';
import {
  buildUnifiedIndexRecords,
  canTransitionExceptionStatus,
  compareDocumentVersions,
  computeSummaryMetrics,
  createExceptionRecordFromDraft,
  createPublicInfoSubmission,
  detectSubmissionDuplicates,
  evaluateRecordFreshness,
  evaluateStockReconciliation,
  exportExceptionsAsCsv,
  exportExceptionsAsJson,
  exportExceptionsAsText,
  filterByJurisdiction,
  paginateItems,
  reviewPublicInfoSubmission,
  searchAndSortRecords,
  transitionExceptionStatus,
  validateExceptionDraft,
  validateNoCrossJurisdictionMix,
} from './engine.js';
import {
  containsSensitiveIdentifier,
  escapeCsvCell,
  getSafeHttpsUrl,
  redactSensitiveText,
} from './privacy.js';
import {
  ADMIN_SUBMISSION_STATUSES,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_LIFECYCLE,
  EXCEPTION_STATUSES,
  FRESHNESS_STATES,
  validateAllocationRecord,
  validateLocation,
  validateResponsibleOffice,
  validateSourceDocument,
} from './schema.js';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  createEmptyDraft,
  hasRecoverableDraft,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

describe('schema & fixture integrity (#5801)', () => {
  it('validates all catalog locations, offices, documents, and allocation records', () => {
    STATE_AUTHORITIES.forEach((auth) => {
      auth.locations.forEach((loc) => {
        expect(validateLocation(loc).valid).toBe(true);
      });
    });
    RESPONSIBLE_OFFICES.forEach((office) => {
      expect(validateResponsibleOffice(office).valid).toBe(true);
    });
    SOURCE_DOCUMENTS.forEach((doc) => {
      expect(validateSourceDocument(doc).valid).toBe(true);
    });
    ALLOCATION_RECORDS.forEach((rec) => {
      expect(validateAllocationRecord(rec).valid).toBe(true);
    });
  });

  it('rejects malformed document, location, and allocation fixtures', () => {
    expect(
      validateSourceDocument({
        documentId: 'x',
        familyId: 'f',
        title: 't',
        publisher: 'p',
        stateCode: 'DL',
        authorityId: 'a',
        version: 'v1',
        lifecycleState: DOCUMENT_LIFECYCLE.SUPERSEDED,
        url: 'http://insecure.example',
      }).valid,
    ).toBe(false);

    expect(
      validateSourceDocument({
        documentId: 'x',
        familyId: 'f',
        title: 't',
        publisher: 'p',
        stateCode: 'DL',
        authorityId: 'a',
        version: 'v1',
        lifecycleState: DOCUMENT_LIFECYCLE.WITHDRAWN,
      }).valid,
    ).toBe(false);

    expect(
      validateAllocationRecord({
        recordId: 'r1',
        authorityId: 'a1',
        stateCode: 'UP',
        district: 'Lucknow',
        municipalityOrBlock: 'Sarojini Nagar',
        jurisdictionKey: 'DL/Lucknow/Sarojini Nagar',
        title: 'Mixed key',
        recordOrigin: 'illustrative_allocation_fixture',
        sourceDocumentIds: ['doc-1'],
        allocatedQuintals: -5,
      }).valid,
    ).toBe(false);
  });

  it('contains zero real or synthetic personal identifiers in committed fixtures', () => {
    const corpus = JSON.stringify({
      STATE_AUTHORITIES,
      RESPONSIBLE_OFFICES,
      SOURCE_DOCUMENTS,
      ALLOCATION_RECORDS,
    });
    expect(/\b\d{4}\s\d{4}\s\d{4}\b/.test(corpus)).toBe(false);
    expect(/\b[A-Z]{5}\d{4}[A-Z]\b/.test(corpus)).toBe(false);
    expect(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(corpus)).toBe(false);
    expect(/\b[6-9]\d{9}\b/.test(corpus)).toBe(false);
  });
});

describe('privacy & export safety (#5801)', () => {
  it('detects sensitive identifiers and redacts free text', () => {
    expect(containsSensitiveIdentifier('1234 5678 9012')).toBe(true);
    expect(containsSensitiveIdentifier('9876543210')).toBe(true);
    expect(containsSensitiveIdentifier('ABCDE1234F')).toBe(true);
    expect(containsSensitiveIdentifier('citizen@example.org')).toBe(true);
    expect(containsSensitiveIdentifier('UP-FPS-401-LKO')).toBe(false);

    const res = redactSensitiveText(
      'Call 9876543210 or email test@example.org with Aadhaar 1234 5678 9012 and OTP 4321 name: Rahul Sharma',
    );
    expect(res.sanitized).toContain('[REDACTED-PHONE]');
    expect(res.sanitized).toContain('[REDACTED-EMAIL]');
    expect(res.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(res.sanitized).toContain('[REDACTED-OTP]');
    expect(res.sanitized).toContain('[REDACTED-NAME]');
    expect(res.redactions.length).toBeGreaterThanOrEqual(4);
  });

  it('allows only safe https:// external URLs', () => {
    expect(getSafeHttpsUrl('https://nfsa.gov.in/')).toBe('https://nfsa.gov.in/');
    expect(getSafeHttpsUrl('http://nfsa.gov.in/')).toBe('');
    expect(getSafeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(getSafeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(getSafeHttpsUrl('https://user:pass@nfsa.gov.in/')).toBe('');
  });

  it('neutralizes CSV spreadsheet formulas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(escapeCsvCell('-cmd')).toBe(`"'-cmd"`);
    expect(escapeCsvCell('@evil')).toBe(`"'@evil"`);
    expect(escapeCsvCell('Safe text')).toBe('"Safe text"');
  });
});

describe('jurisdiction boundaries, search, freshness & versioning (#5801)', () => {
  const index = buildUnifiedIndexRecords({ referenceDate: DEFAULT_REFERENCE_DATE });

  it('isolates records strictly by state authority and blocks cross-authority mixing', () => {
    const upOnly = filterByJurisdiction(index, { stateCode: 'UP' });
    expect(upOnly.length).toBeGreaterThan(0);
    expect(upOnly.every((r) => r.stateCode === 'UP')).toBe(true);
    expect(validateNoCrossJurisdictionMix(upOnly).valid).toBe(true);

    const mixed = filterByJurisdiction(index, {});
    expect(validateNoCrossJurisdictionMix(mixed).valid).toBe(false);
    expect(validateNoCrossJurisdictionMix(mixed).message).toContain('Cross-authority mixing blocked');
  });

  it('evaluates verified, aging, stale, conflicting, incomplete, and unavailable states honestly', () => {
    const ka = index.find((r) => r.recordId === 'alloc-ka-blr-conflict-01');
    const od = index.find((r) => r.recordId === 'alloc-od-khd-unavailable');
    const wb = index.find((r) => r.recordId === 'alloc-wb-kol-incomplete');
    const dlOld = index.find((r) => r.recordId === 'alloc-dl-2022-relink-sample');
    const upRecent = index.find((r) => r.recordId === 'alloc-up-lko-fixture-01');

    expect(ka.freshness.status).toBe(FRESHNESS_STATES.CONFLICTING);
    expect(od.freshness.status).toBe(FRESHNESS_STATES.UNAVAILABLE);
    expect(od.completeness.isComplete).toBe(false);
    expect(wb.freshness.status).toBe(FRESHNESS_STATES.INCOMPLETE);
    expect(dlOld.freshness.status).toBe(FRESHNESS_STATES.STALE);
    expect(upRecent.freshness.status).toBe(FRESHNESS_STATES.VERIFIED);

    expect(
      evaluateRecordFreshness({ lastVerifiedAt: '2026-10-01' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.AGING);
  });

  it('supports faceted search, archived toggle, sorting, pagination, and visual summary counts', () => {
    const noArchived = searchAndSortRecords(index, { includeArchived: false });
    expect(noArchived.every((r) => r.lifecycleState === DOCUMENT_LIFECYCLE.ACTIVE)).toBe(true);

    const searched = searchAndSortRecords(index, { stateCode: 'UP', query: 'Sarojini' });
    expect(searched.length).toBeGreaterThan(0);

    const paged = paginateItems(index, 2, 4);
    expect(paged.currentPage).toBe(2);
    expect(paged.items.length).toBeLessThanOrEqual(4);
    expect(paged.hasPrev).toBe(true);

    const summary = computeSummaryMetrics(index, SOURCE_DOCUMENTS);
    expect(summary.totalRecords).toBe(index.length);
    expect(summary.incompleteCount).toBeGreaterThan(0);
    expect(summary.byLifecycle.find((x) => x.key === 'withdrawn').count).toBeGreaterThan(0);
  });

  it('compares document versions and warns on cross-authority comparisons', () => {
    const oldDl = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-dl-appeal-2022');
    const newDl = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-dl-epos-2026-12');
    const sameAuthDiff = compareDocumentVersions(oldDl, newDl);
    expect(sameAuthDiff.valid).toBe(true);
    expect(sameAuthDiff.crossAuthorityWarning).toBeNull();
    expect(sameAuthDiff.changedCount).toBeGreaterThan(3);

    const upDoc = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-up-fcs-active');
    const crossDiff = compareDocumentVersions(oldDl, upDoc);
    expect(crossDiff.crossAuthorityWarning).toContain('different authorities');
  });
});

describe('workflow reconciliation, transitions & admin review (#5801)', () => {
  const index = buildUnifiedIndexRecords({ referenceDate: DEFAULT_REFERENCE_DATE });

  it('never coerces missing stock values to zero and flags mismatches accurately', () => {
    expect(evaluateStockReconciliation({ openingStockKg: '100', receivedStockKg: '', distributedStockKg: '40' }).status).toBe('indeterminate');
    expect(
      evaluateStockReconciliation({
        openingStockKg: '100',
        receivedStockKg: '50',
        distributedStockKg: '40',
        displayedClosingStockKg: '110',
      }).status,
    ).toBe('balanced');
    expect(
      evaluateStockReconciliation({
        openingStockKg: '100',
        receivedStockKg: '50',
        distributedStockKg: '40',
        displayedClosingStockKg: '130',
      }).status,
    ).toBe('mismatch_signal');
    expect(
      evaluateStockReconciliation({
        openingStockKg: '10',
        receivedStockKg: '10',
        distributedStockKg: '40',
        displayedClosingStockKg: '0',
      }).status,
    ).toBe('negative_balance_signal');
    expect(evaluateStockReconciliation({ openingStockKg: '-5' }).status).toBe('invalid');
  });

  it('validates drafts, rejects PII in code field, warns on withdrawn notices, and enforces transitions', () => {
    const badDraft = {
      ...createEmptyDraft(),
      stateCode: 'UP',
      district: 'Lucknow',
      municipalityOrBlock: 'Sarojini Nagar',
      maskedFpsCode: '9876543210',
      allocationMonth: '2029-01',
    };
    const badRes = validateExceptionDraft(badDraft, [], SOURCE_DOCUMENTS, DEFAULT_REFERENCE_DATE);
    expect(badRes.valid).toBe(false);
    expect(badRes.errors.maskedFpsCode).toBeTruthy();
    expect(badRes.errors.allocationMonth).toBeTruthy();

    const goodDraft = {
      ...createEmptyDraft(),
      stateCode: 'UP',
      district: 'Lucknow',
      municipalityOrBlock: 'Sarojini Nagar',
      maskedFpsCode: 'UP-FPS-401-LKO',
      allocationMonth: '2026-12',
      linkedDocumentIds: ['doc-up-old-notice-withdrawn'],
      notes: 'Board shows surplus; contact 9876543210',
    };
    const created = createExceptionRecordFromDraft(goodDraft, {
      documents: SOURCE_DOCUMENTS,
      referenceDate: DEFAULT_REFERENCE_DATE,
      nowIso: '2026-12-30T10:00:00.000Z',
    });
    expect(created.ok).toBe(true);
    expect(created.record.notes).toContain('[REDACTED-PHONE]');
    expect(created.validation.warnings.some((w) => w.includes('Withdrawn notice linked'))).toBe(true);

    expect(canTransitionExceptionStatus(EXCEPTION_STATUSES.LOCAL_VALIDATED, EXCEPTION_STATUSES.CLOSED_BY_CITIZEN)).toBe(false);
    const badStep = transitionExceptionStatus(created.record, EXCEPTION_STATUSES.CLOSED_BY_CITIZEN);
    expect(badStep.ok).toBe(false);

    const next = transitionExceptionStatus(created.record, EXCEPTION_STATUSES.READY_FOR_OFFICIAL_CHANNEL, {
      note: 'Packet ready for helpline 1800-1800-150',
      nowIso: '2026-12-30T10:05:00.000Z',
    });
    expect(next.ok).toBe(true);
    expect(next.record.events).toHaveLength(2);

    expect(exportExceptionsAsJson([next.record])).toContain('Local citizen preparation records only');
    expect(exportExceptionsAsCsv([next.record])).toContain('UP-FPS-401-LKO');
    expect(exportExceptionsAsText([next.record])).toContain('LOCAL ONLY');
  });

  it('detects duplicate public info submissions and enforces admin-only review roles', () => {
    const first = createPublicInfoSubmission(
      {
        stateCode: 'UP',
        district: 'Lucknow',
        category: 'stale_record',
        targetCode: 'UP-FPS-401-LKO',
        title: 'Lucknow Sarojini Nagar notice needs refresh',
        summary: 'Official UP portal updated the Lucknow monthly distribution window details.',
        officialUrl: 'https://fcs.up.gov.in/',
        publicationDate: '2026-12-20',
      },
      [],
      index,
      DEFAULT_REFERENCE_DATE,
    );
    expect(first.ok).toBe(true);

    const dupes = detectSubmissionDuplicates(
      {
        stateCode: 'UP',
        targetCode: 'UP-FPS-401-LKO',
        category: 'stale_record',
        officialUrl: 'https://fcs.up.gov.in/',
        title: 'Lucknow Sarojini Nagar notice needs refresh',
        summary: 'Official UP portal updated the Lucknow monthly distribution window details.',
      },
      [first.submission],
      index,
    );
    expect(dupes.some((d) => d.reasons.includes('exact_key_match'))).toBe(true);

    const guestAttempt = reviewPublicInfoSubmission(first.submission, ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR, {
      actor: null,
    });
    expect(guestAttempt.ok).toBe(false);
    expect(guestAttempt.status).toBe(401);

    const citizenAttempt = reviewPublicInfoSubmission(first.submission, ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR, {
      actor: { id: 'cit-1', role: 'citizen' },
    });
    expect(citizenAttempt.ok).toBe(false);
    expect(citizenAttempt.status).toBe(403);

    const adminAttempt = reviewPublicInfoSubmission(first.submission, ADMIN_SUBMISSION_STATUSES.DUPLICATE, {
      actor: { id: 'adm-1', role: 'admin' },
      note: 'Matches existing UP catalog record.',
    });
    expect(adminAttempt.ok).toBe(true);
    expect(adminAttempt.submission.status).toBe(ADMIN_SUBMISSION_STATUSES.DUPLICATE);
    expect(adminAttempt.auditEvent.actorRole).toBe('admin');
  });
});

describe('storage persistence & corrupt-payload recovery (#5801)', () => {
  beforeEach(() => clearWorkspaceState());
  afterEach(() => clearWorkspaceState());

  it('recovers cleanly from corrupt localStorage JSON and supports session-only mode & purge', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt-json!!!');
    const recovered = loadWorkspaceState();
    expect(recovered.recovered).toBe(true);
    expect(recovered.state.lastRecoveredFromCorrupt).toBe(true);

    const saved = saveWorkspaceState(
      {
        ...recovered.state,
        draft: { ...createEmptyDraft(), activeStep: 3, stateCode: 'UP', maskedFpsCode: 'UP-FPS-401-LKO' },
      },
      { sessionOnly: false },
    );
    expect(saved.mode).toBe('localStorage');
    expect(hasRecoverableDraft(loadWorkspaceState().state.draft)).toBe(true);

    clearWorkspaceState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(hasRecoverableDraft(loadWorkspaceState().state.draft)).toBe(false);
  });
});
