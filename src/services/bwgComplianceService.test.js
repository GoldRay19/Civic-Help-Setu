import { describe, it, expect, beforeEach } from 'vitest';
import {
  INITIAL_BWG_RECORDS,
  JURISDICTION_LEVELS,
  RECORD_TYPES,
  VERIFICATION_STATUSES,
} from '../data/bwgComplianceData.js';
import {
  BWG_COMPLIANCE_STORAGE_KEY,
  BWG_REVIEW_PERMISSION,
  addCitizenChronologyUpdate,
  amendPublicRecord,
  annotateComplianceRecords,
  canReviewPublicRecords,
  clearBwgState,
  computeJourneyProgress,
  createCitizenNoticeEntry,
  createPublicRecordDraft,
  detectConflictingRecords,
  detectDuplicateRecords,
  evaluateSourceFreshness,
  filterComplianceRecords,
  formatPrintableBwgSummary,
  groupRecordsByJurisdiction,
  hasForbiddenBwgPII,
  loadBwgCatalog,
  loadBwgState,
  redactBwgPII,
  reviewPublicRecord,
  saveBwgState,
  validateComplianceRecord,
} from './bwgComplianceService.js';
import { PERMISSIONS, PermissionDeniedError, setCurrentActor } from './accessControl.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';

const TODAY = '2026-12-27';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

describe('bwgComplianceService — governance, schema & provenance', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  it('registers storage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[BWG_COMPLIANCE_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('registers reviewer permission restricted to admin role', () => {
    expect(PERMISSIONS[BWG_REVIEW_PERMISSION]).toBeTruthy();
    expect(PERMISSIONS[BWG_REVIEW_PERMISSION].roles).toEqual(['admin']);
  });

  it('keeps national, state, district, municipal, and agency records strictly separate', () => {
    const grouped = groupRecordsByJurisdiction(INITIAL_BWG_RECORDS);
    expect(Object.keys(grouped).sort()).toEqual(
      Object.values(JURISDICTION_LEVELS).sort()
    );
    expect(grouped.national.every((r) => r.jurisdictionLevel === 'national')).toBe(true);
    expect(grouped.state.every((r) => r.jurisdictionLevel === 'state')).toBe(true);
    expect(grouped.district.every((r) => r.jurisdictionLevel === 'district')).toBe(true);
    expect(grouped.municipal.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);
    expect(grouped.agency.every((r) => r.jurisdictionLevel === 'agency')).toBe(true);
  });

  it('validates official verified records and rejects unofficial or malformed records', () => {
    const valid = validateComplianceRecord(
      {
        title: 'SWM Bye-Law Circular',
        issuingAuthority: 'Sample Municipal Corporation',
        jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
        jurisdictionLabel: 'Sample City ULB',
        recordType: RECORD_TYPES.OBLIGATION,
        plainSummary: 'Published segregation requirements for bulk generators.',
        sourceUrl: 'https://pmc.gov.in/swm-circular',
        publicationDate: '2026-11-01',
        effectiveDate: '2026-11-15',
        lastVerifiedAt: '2026-12-20',
        verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      },
      TODAY
    );
    expect(valid.ok).toBe(true);
    expect(valid.incomplete).toBe(false);

    const unofficial = validateComplianceRecord(
      {
        title: 'Unofficial Blog Summary',
        issuingAuthority: 'Blog Author',
        jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
        jurisdictionLabel: 'City ULB',
        plainSummary: 'Claims a fine applies.',
        sourceUrl: 'https://unofficial-blog.example.com/rules',
        lastVerifiedAt: '2026-12-20',
        verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      },
      TODAY
    );
    expect(unofficial.ok).toBe(false);
    expect(unofficial.errors.some((e) => e.includes('.gov.in or .nic.in'))).toBe(true);

    const reversedDates = validateComplianceRecord(
      {
        title: 'Bad Dates',
        issuingAuthority: 'Municipal Body',
        jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
        jurisdictionLabel: 'City ULB',
        plainSummary: 'Summary.',
        publicationDate: '2026-12-10',
        effectiveDate: '2026-11-01',
        lastVerifiedAt: '2026-12-29',
        verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
      },
      TODAY
    );
    expect(reversedDates.ok).toBe(false);
    expect(reversedDates.errors.some((e) => e.includes('earlier than publication'))).toBe(true);
    expect(reversedDates.errors.some((e) => e.includes('future'))).toBe(true);
  });

  it('classifies source freshness, expiry, stale, future-dated, and not-yet-effective states', () => {
    expect(evaluateSourceFreshness('2026-12-20', TODAY).state).toBe('fresh');
    expect(evaluateSourceFreshness('2026-11-10', TODAY).state).toBe('aging');
    expect(evaluateSourceFreshness('2026-08-15', TODAY).state).toBe('stale');
    expect(evaluateSourceFreshness('2026-08-15', TODAY).needsReview).toBe(true);
    expect(evaluateSourceFreshness('2027-01-05', TODAY).state).toBe('future-dated');
    expect(evaluateSourceFreshness('', TODAY).state).toBe('unknown');

    const upcoming = evaluateSourceFreshness(
      { lastVerifiedAt: '2026-12-20', effectiveDate: '2027-02-01' },
      TODAY
    );
    expect(upcoming.notYetEffective).toBe(true);
  });

  it('detects duplicates while excluding explicit superseded version links', () => {
    const seedDupes = detectDuplicateRecords(INITIAL_BWG_RECORDS);
    expect(seedDupes).toEqual([]);

    const dupes = detectDuplicateRecords([
      {
        id: 'r1',
        issuingAuthority: 'City ULB',
        jurisdictionLevel: 'municipal',
        recordType: 'obligation',
        title: 'BWG Rule',
        sourceUrl: 'https://city.gov.in/bwg',
        effectiveDate: '2026-04-01',
      },
      {
        id: 'r2',
        issuingAuthority: 'City ULB',
        jurisdictionLevel: 'municipal',
        recordType: 'obligation',
        title: 'BWG Rule',
        sourceUrl: 'https://city.gov.in/bwg',
        effectiveDate: '2026-04-01',
      },
    ]);
    expect(dupes).toHaveLength(1);
    expect(dupes[0].ids).toEqual(['r1', 'r2']);
  });

  it('flags stale, superseded, incomplete, unavailable, and conflicting records in seed data', () => {
    const annotated = annotateComplianceRecords(INITIAL_BWG_RECORDS, TODAY);
    expect(annotated.conflicts.length).toBeGreaterThanOrEqual(1);

    const byId = Object.fromEntries(annotated.records.map((r) => [r.id, r]));
    expect(byId['nat-swm-2016-v1-superseded'].flags).toContain('superseded');
    expect(byId['agency-cpcb-bwg-guidance'].flags).toContain('stale');
    expect(byId['state-spcb-framework-incomplete'].flags).toContain('incomplete');
    expect(byId['muni-collection-schedule-unavailable'].flags).toContain('unavailable');
    expect(byId['muni-objection-route-conflict-a'].flags).toContain('conflicting');
    expect(byId['muni-objection-route-conflict-b'].flags).toContain('conflicting');

    const conflictFiltered = filterComplianceRecords(annotated.records, {
      jurisdiction: 'municipal',
      flaggedOnly: true,
    });
    expect(conflictFiltered.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);
    expect(conflictFiltered.some((r) => r.id === 'muni-objection-route-conflict-a')).toBe(true);
  });

  it('detects conflicts between disagreeing active records', () => {
    const conflicts = detectConflictingRecords([
      {
        id: 'a',
        topicKey: 'fee-schedule',
        jurisdictionLevel: 'municipal',
        jurisdictionLabel: 'Sample ULB',
        recordType: 'collection_arrangement',
        verificationStatus: 'unverified',
        plainSummary: 'Monthly charge collected at ward office.',
      },
      {
        id: 'b',
        topicKey: 'fee-schedule',
        jurisdictionLevel: 'municipal',
        jurisdictionLabel: 'Sample ULB',
        recordType: 'collection_arrangement',
        verificationStatus: 'unverified',
        plainSummary: 'No charge is collected at ward office.',
      },
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].ids).toEqual(['a', 'b']);
  });
});

describe('bwgComplianceService — permissions, versioning & audit history', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  it('denies anonymous and citizen actors from amending, creating, or reviewing public records', () => {
    expect(canReviewPublicRecords()).toBe(false);
    expect(() =>
      reviewPublicRecord(INITIAL_BWG_RECORDS, 'nat-swm-2016-bwg-core', {
        status: VERIFICATION_STATUSES.VERIFIED,
        reviewerNote: 'Attempting unauthorized edit',
      })
    ).toThrow(PermissionDeniedError);

    setCurrentActor({ id: 'citizen-1', role: 'citizen' });
    expect(canReviewPublicRecords()).toBe(false);
    expect(() =>
      amendPublicRecord(INITIAL_BWG_RECORDS, 'nat-swm-2016-bwg-core', {
        plainSummary: 'Unauthorized amendment',
      })
    ).toThrow(PermissionDeniedError);
    expect(() =>
      createPublicRecordDraft(INITIAL_BWG_RECORDS, { title: 'Test' })
    ).toThrow(PermissionDeniedError);
  });

  it('allows admin reviewer to create drafts, block duplicates, preserve version history, and log audit trail', () => {
    const admin = { id: 'admin-rev-1', role: 'admin' };
    setCurrentActor(admin);
    expect(canReviewPublicRecords()).toBe(true);

    const created = createPublicRecordDraft(
      INITIAL_BWG_RECORDS,
      {
        id: 'state-mh-test-v1',
        title: 'Sample State Urban Waste Notification',
        issuingAuthority: 'Sample State Urban Development Dept',
        jurisdictionLevel: JURISDICTION_LEVELS.STATE,
        jurisdictionLabel: 'Sample State',
        recordType: RECORD_TYPES.OBLIGATION,
        sourceUrl: 'https://urban.sample.gov.in/bwg',
        sourceName: 'State Portal',
        publicationDate: '2026-10-01',
        effectiveDate: '2026-10-15',
        lastVerifiedAt: '2026-12-20',
        verificationStatus: VERIFICATION_STATUSES.VERIFIED,
        plainSummary: 'Requires annual waste summary filing with local body.',
        reviewerNote: 'Checked portal link.',
      },
      { now: `${TODAY}T00:00:00Z` }
    );
    expect(created.ok).toBe(true);

    const duplicate = createPublicRecordDraft(
      created.records,
      {
        id: 'state-mh-test-dup',
        title: 'Sample State Urban Waste Notification',
        issuingAuthority: 'Sample State Urban Development Dept',
        jurisdictionLevel: JURISDICTION_LEVELS.STATE,
        jurisdictionLabel: 'Sample State',
        recordType: RECORD_TYPES.OBLIGATION,
        sourceUrl: 'https://urban.sample.gov.in/bwg',
        publicationDate: '2026-10-01',
        effectiveDate: '2026-10-15',
        lastVerifiedAt: '2026-12-20',
        verificationStatus: VERIFICATION_STATUSES.VERIFIED,
        plainSummary: 'Duplicate entry.',
      },
      { now: `${TODAY}T00:00:00Z` }
    );
    expect(duplicate.ok).toBe(false);
    expect(duplicate.errors[0]).toContain('duplicate');

    const amended = amendPublicRecord(
      created.records,
      'state-mh-test-v1',
      {
        plainSummary: 'Updated summary reflecting amended reporting interval.',
        amendmentSummary: 'Updated interval wording.',
        reviewerNote: 'Preserved v1.',
      },
      { now: `${TODAY}T00:00:00Z` }
    );
    expect(amended.ok).toBe(true);
    expect(amended.previous.verificationStatus).toBe(VERIFICATION_STATUSES.SUPERSEDED);
    expect(amended.previous.supersededBy).toBe(amended.record.id);
    expect(amended.record.version).toBe(2);
    expect(amended.record.amendmentHistory).toHaveLength(2);
    expect(amended.record.changeHistory.some((h) => h.action === 'amended')).toBe(true);

    const reviewed = reviewPublicRecord(
      amended.records,
      amended.record.id,
      {
        status: VERIFICATION_STATUSES.VERIFIED,
        lastVerifiedAt: TODAY,
        reviewerNote: 'Confirmed updated wording against official PDF.',
      },
      { now: `${TODAY}T00:00:00Z` }
    );
    expect(reviewed.ok).toBe(true);
    expect(reviewed.record.reviewerNotes.length).toBeGreaterThanOrEqual(2);
    expect(reviewed.record.changeHistory.at(-1).action).toBe('reviewed:verified');
  });
});

describe('bwgComplianceService — privacy, citizen notices, storage & printable summary', () => {
  it('detects and redacts forbidden PII and secret keywords', () => {
    expect(hasForbiddenBwgPII('Call 9876543210 or share OTP')).toBe(true);
    expect(hasForbiddenBwgPII('Aadhaar 1234 5678 9012')).toBe(true);
    expect(hasForbiddenBwgPII('PAN ABCDE1234F')).toBe(true);
    expect(hasForbiddenBwgPII('Email user@example.org')).toBe(true);
    expect(hasForbiddenBwgPII('Segregated dry waste handed over on Monday.')).toBe(false);

    const cleaned = redactBwgPII('Contact 9876543210, test@example.com, password <b>now</b>');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).not.toContain('<b>');
    expect(cleaned).toContain('[REDACTED-PHONE]');
    expect(cleaned).toContain('[REDACTED-EMAIL]');
    expect(cleaned).toContain('[REDACTED-SECRET]');
  });

  it('tags user-entered notice entries as non-official and prevents duplicates and PII', () => {
    const first = createCitizenNoticeEntry(
      {
        noticeRef: 'SWM-W12-001',
        issuingOffice: 'Ward Sanitation Office',
        jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
        issuedDate: '2026-12-10',
        responseDueNote: 'Printed letter states 7 days',
        summaryNote: 'Requests dry-waste handover proof.',
      },
      [],
      { todayIso: TODAY }
    );
    expect(first.ok).toBe(true);
    expect(first.entry.origin).toBe('user_entered');
    expect(first.entry.isOfficialStatus).toBe(false);

    const dup = createCitizenNoticeEntry(
      {
        noticeRef: 'swm-w12-001',
        issuingOffice: 'Ward Sanitation Office',
        summaryNote: 'Duplicate attempt.',
      },
      [first.entry],
      { todayIso: TODAY }
    );
    expect(dup.ok).toBe(false);
    expect(dup.errors.some((e) => e.includes('Duplicate'))).toBe(true);

    const withPii = createCitizenNoticeEntry(
      {
        noticeRef: 'SWM-W12-002',
        issuingOffice: 'Ward Office',
        summaryNote: 'Send OTP to 9876543210',
      },
      [],
      { todayIso: TODAY }
    );
    expect(withPii.ok).toBe(false);
    expect(withPii.errors.some((e) => e.includes('Personal data'))).toBe(true);

    const updated = addCitizenChronologyUpdate(
      first.entry,
      { text: 'Prepared redacted composting log.' },
      { todayIso: TODAY }
    );
    expect(updated.ok).toBe(true);
    expect(updated.notice.chronology).toHaveLength(2);
    expect(updated.notice.isOfficialStatus).toBe(false);
  });

  it('computes progress separately for required and optional evidence', () => {
    const empty = computeJourneyProgress({});
    expect(empty.requiredDone).toBe(0);
    expect(empty.requiredPercent).toBe(0);

    const partial = computeJourneyProgress({
      'ev-ulb-name': true,
      'ev-byelaw-ref': true,
    });
    expect(partial.requiredDone).toBe(1);
    expect(partial.optionalDone).toBe(1);
    expect(partial.requiredPercent).toBeGreaterThan(0);
  });

  it('saves, loads, recovers, clears local drafts and rejects PII writes or corrupt storage', () => {
    const storage = createMemoryStorage();
    const state = {
      checkedEvidence: { 'ev-ulb-name': true },
      trackedNotices: [
        {
          id: 'u1',
          noticeRef: 'SWM-101',
          issuingOffice: 'Ward Office',
          jurisdictionLevel: 'municipal',
          issuedDate: '2026-12-10',
          responseDueNote: 'Confirm locally',
          summaryNote: 'Check segregation bins.',
          chronology: [],
        },
      ],
      draftForm: { noticeRef: 'DRAFT-1', issuingOffice: '', jurisdictionLevel: 'municipal', issuedDate: '', responseDueNote: '', summaryNote: '' },
    };

    const saved = saveBwgState(state, storage, `${TODAY}T00:00:00Z`);
    expect(saved.ok).toBe(true);

    const loaded = loadBwgState(storage);
    expect(loaded.ok).toBe(true);
    expect(loaded.state.checkedEvidence['ev-ulb-name']).toBe(true);
    expect(loaded.state.draftForm.noticeRef).toBe('DRAFT-1');
    expect(loaded.state.trackedNotices[0].origin).toBe('user_entered');
    expect(loaded.state.trackedNotices[0].isOfficialStatus).toBe(false);

    const blocked = saveBwgState({ ...state, draftForm: { summaryNote: '1234 5678 9012' } }, storage);
    expect(blocked.ok).toBe(false);

    expect(clearBwgState(storage).ok).toBe(true);
    expect(loadBwgState(storage).state.savedAt).toBeNull();

    storage.setItem(BWG_COMPLIANCE_STORAGE_KEY, '{not-json');
    const corrupt = loadBwgState(storage);
    expect(corrupt.ok).toBe(false);
    expect(corrupt.error).toContain('could not be read');
  });

  it('handles offline and error catalog loading states and formats printable summary cleanly', async () => {
    const offline = await loadBwgCatalog({ isOnline: false });
    expect(offline.ok).toBe(true);
    expect(offline.offline).toBe(true);

    const failed = await loadBwgCatalog({
      isOnline: true,
      fetcher: async () => {
        throw new Error('Network down');
      },
    });
    expect(failed.ok).toBe(false);
    expect(failed.error).toContain('Unable to load');

    const annotated = annotateComplianceRecords(INITIAL_BWG_RECORDS, TODAY);
    const summary = formatPrintableBwgSummary({
      annotatedRecords: annotated.records,
      checkedEvidence: { 'ev-ulb-name': true },
      trackedNotices: [
        {
          noticeRef: 'SWM-55',
          issuingOffice: 'Ward Office',
          issuedDate: '2026-12-10',
          responseDueNote: 'Confirm locally',
          chronology: [{ at: '2026-12-10T00:00:00Z', kind: 'note_logged', text: 'Logged notice.' }],
        },
      ],
      generatedOn: TODAY,
    });
    expect(summary).toContain('independent civic-information platform');
    expect(summary).toContain('VERIFIED OFFICIAL SOURCES');
    expect(summary).toContain('USER-ENTERED NOTE — NOT OFFICIAL CASE STATUS');
    expect(summary).toContain('SWM-55');
  });
});
