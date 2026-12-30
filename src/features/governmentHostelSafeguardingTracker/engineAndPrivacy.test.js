import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl.js';
import {
  HOSTEL_RECORDS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildEnrichedRecords,
  buildPrintableNoteSummary,
  buildPublicInfoSubmission,
  buildSafeCsvExport,
  buildSafeJsonExport,
  buildVisualSummary,
  compareDocumentVersions,
  createLocalFollowUpNote,
  detectDuplicateSubmission,
  evaluateFreshness,
  filterAndSortRecords,
  getCascadingFilterOptions,
  paginateItems,
  reviewPublicInfoSubmission,
  transitionLocalNoteStatus,
  validateWorkflowStep,
} from './engine.js';
import {
  containsSensitiveData,
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  neutralizeCsvCell,
  redactHostelText,
  validateMaskedReferenceCode,
} from './privacy.js';
import {
  buildJurisdictionKey,
  parseStrictIsoDate,
  validateHostelRecord,
  validateOfficeRecord,
  validateSourceDocument,
} from './schema.js';
import {
  clearWorkspaceState,
  createEmptyWorkspaceState,
  hasRecoverableDraft,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

afterEach(() => {
  setCurrentActor(null);
  clearWorkspaceState();
});

describe('schema validation and fixture integrity', () => {
  it('validates all participating responsible offices', () => {
    for (const office of RESPONSIBLE_OFFICES) {
      const res = validateOfficeRecord(office);
      expect(res.errors, office.officeId).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('validates all source documents including superseded and withdrawn rules', () => {
    for (const doc of SOURCE_DOCUMENTS) {
      const res = validateSourceDocument(doc, { isOfficialUrl: isOfficialGovHttpsUrl });
      expect(res.errors, doc.documentId).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('validates all hostel records and rejects forbidden PII keys in fixtures', () => {
    for (const rec of HOSTEL_RECORDS) {
      const res = validateHostelRecord(rec);
      expect(res.errors, rec.recordId).toEqual([]);
      expect(res.valid).toBe(true);
      expect(findForbiddenKeys(rec)).toEqual([]);
    }
  });

  it('rejects calendar-invalid ISO dates and catches mismatched jurisdiction keys', () => {
    expect(parseStrictIsoDate('2026-02-31')).toBeNull();
    expect(parseStrictIsoDate('2026-12-30')).not.toBeNull();
    expect(buildJurisdictionKey('mh', 'Pune', 'PMC')).toBe('MH/Pune/PMC');

    const bad = validateHostelRecord({ ...HOSTEL_RECORDS[0], jurisdictionKey: 'KA/Pune/PMC' });
    expect(bad.valid).toBe(false);
  });
});

describe('privacy-by-design controls', () => {
  it('redacts Aadhaar, PAN, phones, emails, room/roll/FIR refs, and minor names', () => {
    const raw =
      'Resident: Test Child, Room No: 104, Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9876543210, test@example.org';
    const result = redactHostelText(raw);
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('test@example.org');
    expect(result.text).not.toContain('Test Child');
    expect(result.text).not.toContain('104');
    expect(containsSensitiveData(raw)).toBe(true);
  });

  it('validates masked facility codes and enforces official HTTPS domains', () => {
    expect(validateMaskedReferenceCode('hst-mh-pun-01', { required: true })).toEqual({
      valid: true,
      value: 'HST-MH-PUN-01',
    });
    expect(validateMaskedReferenceCode('9876543210', { required: true }).valid).toBe(false);
    expect(validateMaskedReferenceCode('bad code', { required: true }).valid).toBe(false);

    expect(isOfficialGovHttpsUrl('https://sjsa.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://antiragging.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('http://sjsa.maharashtra.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://example.com/hostel')).toBe(false);
    expect(isOfficialGovHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('neutralizes CSV formula prefixes and blocks forbidden keys in JSON export', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    const csv = buildSafeCsvExport([
      {
        ...HOSTEL_RECORDS[0],
        title: '=HYPERLINK("https://evil.example")',
        openFindingsCount: null,
        closedActionsCount: null,
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('"Unavailable"');

    const jsonRes = buildSafeJsonExport({
      recordId: 'r1',
      aadhaar: '123456789012',
      residentName: 'ShouldBeStripped',
    });
    expect(jsonRes.ok).toBe(true);
    expect(jsonRes.json).not.toContain('aadhaar');
    expect(jsonRes.json).not.toContain('residentName');
  });
});

describe('freshness, jurisdiction isolation, version diff, and summaries', () => {
  const enriched = buildEnrichedRecords({ referenceDate: '2026-12-30' });

  it('evaluates freshness thresholds and lets explicit flags override date age', () => {
    expect(evaluateFreshness('2026-12-20', '2026-12-30').status).toBe('verified_current');
    expect(evaluateFreshness('2026-10-01', '2026-12-30').status).toBe('aging');
    expect(evaluateFreshness('2026-01-01', '2026-12-30').status).toBe('stale');
    expect(evaluateFreshness(null, '2026-12-30').status).toBe('unavailable');
    expect(evaluateFreshness('2026-12-29', '2026-12-30', 'conflicting').status).toBe('conflicting');
    expect(evaluateFreshness('2026-12-29', '2026-12-30', 'withdrawn').status).toBe('withdrawn');
  });

  it('cascades jurisdiction filters strictly and flags multi-authority mixing', () => {
    const allResult = filterAndSortRecords(enriched, {});
    expect(allResult.mixing.hasMixing).toBe(true);

    const mhOptions = getCascadingFilterOptions(enriched, { stateCode: 'MH' });
    expect(mhOptions.districts).toEqual(['Pune']);
    expect(mhOptions.authorities).toEqual([
      { value: 'auth-mh-sjsa', label: 'SJSA Maharashtra' },
    ]);

    const mhResult = filterAndSortRecords(enriched, {
      stateCode: 'MH',
      authorityId: 'auth-mh-sjsa',
    });
    expect(mhResult.records).toHaveLength(1);
    expect(mhResult.mixing.hasMixing).toBe(false);

    const paged = paginateItems(enriched, 2, 3);
    expect(paged.currentPage).toBe(2);
    expect(paged.startIndex).toBe(4);
    expect(paged.endIndex).toBe(6);
  });

  it('compares circular versions and excludes null counts from visual summary totals', () => {
    const docA = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-mh-sop-v1');
    const docB = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-mh-sop-v2');
    const diff = compareDocumentVersions(docA, docB);
    expect(diff.find((r) => r.key === 'lifecycleStatus')?.changed).toBe(true);
    expect(diff.find((r) => r.key === 'version')?.changed).toBe(true);

    const summary = buildVisualSummary(enriched);
    expect(summary.totalRecords).toBe(enriched.length);
    // MH (1/2) + TN-CHE (2/1) + TN-CBE (1/1) = 4 open, 4 closed; 5 records have null counts.
    expect(summary.publishedOpenFindingsTotal).toBe(4);
    expect(summary.publishedClosedActionsTotal).toBe(4);
    expect(summary.recordsWithUnavailableCounts).toBe(5);
  });
});

describe('workflow transitions, storage recovery, duplicate detection, and admin review', () => {
  const validDraft = {
    activeStep: 4,
    stateCode: 'MH',
    district: 'Pune',
    municipalityOrBlock: 'Pune Municipal Corporation',
    authorityId: 'auth-mh-sjsa',
    hostelCategory: 'bc_obc_minority_hostel',
    maskedFacilityCode: 'HST-MH-PUN-01',
    findingCategory: 'fire_electrical_safety',
    severity: 'high_safeguarding',
    issueDate: '2026-12-20',
    factualSummary: 'Corridor exit sign light is dim near stairwell; contact 9876543210.',
    correctiveActionExpected: 'Replace exit light and post inspection note.',
    linkedDocumentIds: ['doc-mh-sop-v2'],
    officialSourceNote: 'https://sjsa.maharashtra.gov.in/',
    privacyConfirmed: true,
  };

  it('validates steps, creates redacted local note, enforces transitions, and prints summary', () => {
    expect(validateWorkflowStep({ ...validDraft, maskedFacilityCode: '' }, 1).valid).toBe(false);
    expect(validateWorkflowStep({ ...validDraft, officialSourceNote: 'https://evil.example/' }, 3).valid).toBe(false);
    expect(validateWorkflowStep({ ...validDraft, privacyConfirmed: false }, 4).valid).toBe(false);

    const created = createLocalFollowUpNote(validDraft);
    expect(created.ok).toBe(true);
    expect(created.record.officiallyConfirmed).toBe(false);
    expect(created.record.redactionApplied).toBe(true);
    expect(created.record.factualSummary).not.toContain('9876543210');

    expect(transitionLocalNoteStatus(created.record, 'closed_locally').ok).toBe(true);
    expect(transitionLocalNoteStatus(created.record, 'invalid_status').ok).toBe(false);

    const printable = buildPrintableNoteSummary(created.record);
    expect(printable).toContain('NON-OFFICIAL');
    expect(printable).toContain('HST-MH-PUN-01');
  });

  it('supports session-only memory fallback, draft recovery, and complete purge', () => {
    expect(hasRecoverableDraft(createEmptyWorkspaceState().draft)).toBe(false);
    const saved = saveWorkspaceState(
      { ...createEmptyWorkspaceState(), draft: { ...validDraft, activeStep: 2 } },
      { sessionOnly: true },
    );
    expect(saved.mode).toBe('session');
    const loaded = loadWorkspaceState({ sessionOnly: true });
    expect(hasRecoverableDraft(loaded.state.draft)).toBe(true);

    const cleared = clearWorkspaceState();
    expect(hasRecoverableDraft(cleared.draft)).toBe(false);
  });

  it('detects duplicate proposals, blocks PII, and enforces admin role on review', () => {
    const dup = detectDuplicateSubmission({
      title: 'Maharashtra Welfare Hostel Safety, Fire Referral & Corrective Action Circular (v2.0)',
      authorityId: 'auth-mh-sjsa',
      version: '2.0',
      sourceUrl: 'https://sjsa.maharashtra.gov.in/',
    });
    expect(dup.isDuplicate).toBe(true);

    const piiBlocked = buildPublicInfoSubmission({
      title: 'Updated circular notice',
      stateCode: 'MH',
      authorityId: 'auth-mh-sjsa',
      version: '3.0',
      sourceUrl: 'https://sjsa.maharashtra.gov.in/',
      summary: 'Call warden at 9876543210 for updated inspection details.',
    });
    expect(piiBlocked.ok).toBe(false);

    const queued = buildPublicInfoSubmission({
      title: 'Maharashtra Hostel Safety Addendum 2027',
      stateCode: 'MH',
      authorityId: 'auth-mh-sjsa',
      version: '2.1',
      sourceUrl: 'https://sjsa.maharashtra.gov.in/',
      summary: 'Official addendum clarifying half-yearly fire exit checklist timelines.',
    });
    expect(queued.ok).toBe(true);

    const citizenAttempt = reviewPublicInfoSubmission(queued.submission, 'approved_for_pr', {
      actor: { role: 'citizen', username: 'resident' },
      rationale: 'Looks fine to me.',
    });
    expect(citizenAttempt.ok).toBe(false);

    const adminAttempt = reviewPublicInfoSubmission(queued.submission, 'approved_for_pr', {
      actor: { role: 'admin', username: 'maintainer' },
      rationale: 'Verified directly against official department circular page.',
    });
    expect(adminAttempt.ok).toBe(true);
    expect(adminAttempt.updatedSubmission.reviewStatus).toBe('approved_for_pr');
    expect(adminAttempt.auditEvent.reviewerLabel).toBe('maintainer');
  });
});
