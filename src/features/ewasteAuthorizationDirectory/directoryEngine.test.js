import { describe, it, expect, beforeEach } from 'vitest';
import { setCurrentActor, PermissionDeniedError } from '../../services/accessControl.js';
import { AUTHORIZATION_CATALOG } from './catalog.js';
import {
  appendRecordVersion,
  buildAuthorizationDirectory,
  buildEvidenceEntry,
  buildPrintableSummary,
  checkDirectoryPermission,
  detectDuplicates,
  evaluateRecordFreshness,
  filterDirectoryRecords,
  flagRecordForReview,
  getPlainNextStep,
  reviewAuthorizationRecord,
  validateAuthorizationRecord,
  validateHandoverEvidence,
} from './directoryEngine.js';
import { clearDraft, createEmptyDraft, loadDraft, saveDraft } from './storage.js';

const REF_DATE = new Date('2026-12-27T12:00:00Z');

const validOfficialRecord = {
  id: 'rec-test-1',
  name: 'Test Authorised Centre',
  handlerType: 'recycler',
  contentKind: 'official_source',
  issuingAuthority: 'Maharashtra Pollution Control Board (MPCB)',
  jurisdictionLevel: 'district',
  jurisdictionCode: 'IN-MH-TEST',
  jurisdictionLabel: 'Test District, Maharashtra',
  sourceName: 'MPCB Official Portal',
  sourceUrl: 'https://mpcb.gov.in/',
  publicationDate: '2026-01-01',
  effectiveDate: '2026-02-01',
  validUntil: '2028-01-31',
  lastVerified: '2026-12-15',
  verificationStatus: 'verified',
  evidenceReference: 'MPCB-TEST-001',
  evidenceType: 'State PCB List',
  evidenceVerified: true,
  acceptedCategories: ['phones_tablets', 'laptops_pcs'],
  availabilityState: 'available',
  version: 1,
  versionHistory: [],
  reviewerNotes: [],
  changeHistory: [],
};

describe('ewasteAuthorizationDirectory engine (#7823)', () => {
  beforeEach(() => {
    setCurrentActor(null);
    clearDraft(null);
  });

  it('builds the curated catalog separating all five jurisdiction levels', () => {
    const dir = buildAuthorizationDirectory(AUTHORIZATION_CATALOG, REF_DATE);
    expect(dir.rejected).toHaveLength(0);
    expect(dir.byJurisdiction.national.length).toBeGreaterThan(0);
    expect(dir.byJurisdiction.state.length).toBeGreaterThan(0);
    expect(dir.byJurisdiction.district.length).toBeGreaterThan(0);
    expect(dir.byJurisdiction.municipal.length).toBeGreaterThan(0);
    expect(dir.byJurisdiction.agency.length).toBeGreaterThan(0);
    expect(dir.counts.verifiedOfficial).toBeGreaterThan(0);
    expect(dir.counts.expired).toBeGreaterThan(0);
    expect(dir.counts.stale).toBeGreaterThan(0);
    expect(dir.counts.conflicting).toBeGreaterThan(0);
    expect(dir.counts.incomplete).toBeGreaterThan(0);
    expect(dir.counts.unavailable).toBeGreaterThan(0);
  });

  it('validates record provenance, date order, expiry, staleness, and uploads', () => {
    const ok = validateAuthorizationRecord(validOfficialRecord, REF_DATE);
    expect(ok.ok).toBe(true);
    expect(ok.isVerifiedOfficial).toBe(true);
    expect(ok.effectiveStatus).toBe('verified');

    const missingSource = validateAuthorizationRecord(
      { ...validOfficialRecord, sourceUrl: '', sourceName: '' },
      REF_DATE,
    );
    expect(missingSource.ok).toBe(true);
    expect(missingSource.isVerifiedOfficial).toBe(false);

    const historicalSnapshot = validateAuthorizationRecord(
      { ...validOfficialRecord, publicationDate: '2024-03-01', effectiveDate: '2021-12-28', validUntil: '2027-09-30' },
      REF_DATE,
    );
    expect(historicalSnapshot.ok).toBe(true);

    const endBeforeEff = validateAuthorizationRecord(
      { ...validOfficialRecord, effectiveDate: '2026-06-01', validUntil: '2026-01-01' },
      REF_DATE,
    );
    expect(endBeforeEff.ok).toBe(false);

    const expired = evaluateRecordFreshness(
      { lastVerified: '2026-12-01', validUntil: '2026-02-28' },
      REF_DATE,
    );
    expect(expired.expiryStatus).toBe('expired');
    expect(expired.needsRecheck).toBe(true);

    const lastValidDay = evaluateRecordFreshness(
      { lastVerified: '2026-12-27', validUntil: '2026-12-27' },
      REF_DATE,
    );
    expect(lastValidDay.expiryStatus).toBe('within-listed-period');
    expect(evaluateRecordFreshness(
      { lastVerified: '2026-12-27', validUntil: '2026-12-26' },
      REF_DATE,
    ).expiryStatus).toBe('expired');

    const catalogExpiredAuth = buildAuthorizationDirectory(AUTHORIZATION_CATALOG, REF_DATE)
      .records.find((record) => record.id === 'dist-mh-nagpur-suritex');
    expect(catalogExpiredAuth.effectiveStatus).toBe('expired');
    expect(catalogExpiredAuth.validUntil).toBe('2026-02-28');

    const catalogLegacySource = buildAuthorizationDirectory(
      AUTHORIZATION_CATALOG,
      new Date('2026-12-31T12:00:00Z'),
    )
      .records.find((record) => record.id === 'state-dpcc-delhi');
    expect(catalogLegacySource.effectiveStatus).toBe('stale');
    expect(catalogLegacySource.isVerifiedOfficial).toBe(false);

    const stale = evaluateRecordFreshness(
      { lastVerified: '2026-01-01', validUntil: null },
      REF_DATE,
    );
    expect(stale.freshness).toBe('stale');
    expect(stale.needsRecheck).toBe(true);

    const future = evaluateRecordFreshness(
      { lastVerified: '2027-02-01', validUntil: null },
      REF_DATE,
    );
    expect(future.invalidLastVerified).toBe(true);

    const nonOfficial = validateAuthorizationRecord(
      { ...validOfficialRecord, sourceUrl: 'https://random-blog.example.com/' },
      REF_DATE,
    );
    expect(nonOfficial.isVerifiedOfficial).toBe(false);
    expect(nonOfficial.effectiveStatus).toBe('unverified');

    const uploadBlocked = validateAuthorizationRecord(
      { ...validOfficialRecord, files: ['id.pdf'] },
      REF_DATE,
    );
    expect(uploadBlocked.ok).toBe(false);

    const sensitiveBlocked = validateAuthorizationRecord(
      { ...validOfficialRecord, accessNote: 'Call 9876543210 for pickup' },
      REF_DATE,
    );
    expect(sensitiveBlocked.ok).toBe(false);
  });

  it('detects duplicate records by authority+name+jurisdiction and by evidenceReference', () => {
    const dupA = { ...validOfficialRecord, id: 'dup-a' };
    const dupB = { ...validOfficialRecord, id: 'dup-b' };
    const dupEv = { ...validOfficialRecord, id: 'dup-ev', name: 'Renamed Listing' };
    const detection = detectDuplicates([dupA, dupB, dupEv]);
    expect(detection.groups.length).toBeGreaterThanOrEqual(2);
    expect(detection.flaggedIds.has('dup-a')).toBe(true);
    expect(detection.flaggedIds.has('dup-b')).toBe(true);
    expect(detection.flaggedIds.has('dup-ev')).toBe(true);
  });

  it('flags the same physical collection point when separate listings use different operator names', () => {
    const first = {
      ...validOfficialRecord,
      id: 'point-a',
      name: 'Recycler One',
      evidenceReference: 'MPCB-POINT-001',
      collectionPoint: { address: 'Plot 14, MIDC Industrial Area, Butibori, Nagpur' },
    };
    const second = {
      ...validOfficialRecord,
      id: 'point-b',
      name: 'Recycler Two',
      evidenceReference: 'MPCB-POINT-002',
      collectionPoint: { address: 'PLOT 14 MIDC INDUSTRIAL AREA BUTIBORI NAGPUR' },
    };

    const directory = buildAuthorizationDirectory([first, second], REF_DATE);
    expect(directory.duplicates.groups).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reason: 'collection_point_address',
          recordIds: ['point-a', 'point-b'],
        }),
      ]),
    );
    expect(directory.records.every((record) => record.isDuplicate)).toBe(true);
    expect(directory.records[0].duplicateReasons).toContain('collection_point_address');
  });

  it('filters records cleanly by jurisdiction, handlerType, category, status, and verifiedOnly', () => {
    const dir = buildAuthorizationDirectory(AUTHORIZATION_CATALOG, REF_DATE);
    expect(filterDirectoryRecords(dir.records, { jurisdiction: 'national' })).toHaveLength(1);
    expect(
      filterDirectoryRecords(dir.records, { category: 'phones_tablets' }).every((record) =>
        record.acceptedCategories.includes('phones_tablets')),
    ).toBe(true);
    expect(filterDirectoryRecords(dir.records, { status: 'expired' }).length).toBeGreaterThan(0);
    expect(
      filterDirectoryRecords(dir.records, { verifiedOnly: true }).every((r) => r.isVerifiedOfficial),
    ).toBe(true);
    expect(filterDirectoryRecords(dir.records, { query: 'nagpur' })[0].id).toBe('dist-mh-nagpur-suritex');
  });

  it('enforces deny-by-default RBAC and jurisdiction boundaries on review & amendments', () => {
    const unauth = checkDirectoryPermission('ewasteDirectory.review', null);
    expect(unauth).toBe('unauthenticated');

    const citizen = { id: 'cit-1', role: 'citizen' };
    expect(checkDirectoryPermission('ewasteDirectory.review', citizen)).toBe('forbidden');
    expect(checkDirectoryPermission('ewasteDirectory.flag', citizen)).toBe('ok');

    const scopedAdmin = { id: 'adm-dl', role: 'admin', jurisdictions: ['IN-DL'] };
    expect(checkDirectoryPermission('ewasteDirectory.review', scopedAdmin, 'IN-MH-TEST')).toBe('forbidden');
    expect(checkDirectoryPermission('ewasteDirectory.review', scopedAdmin, 'IN-DL')).toBe('ok');

    expect(() =>
      reviewAuthorizationRecord(validOfficialRecord, { verificationStatus: 'verified', note: 'Tried by citizen' }, { actor: citizen }),
    ).toThrow(PermissionDeniedError);

    expect(() =>
      appendRecordVersion(validOfficialRecord, { summary: 'Scoped out admin amendment' }, { actor: scopedAdmin }),
    ).toThrow(PermissionDeniedError);
  });

  it('preserves superseded version history and auditable change log on admin amendments', () => {
    const admin = { id: 'adm-all', role: 'admin', username: 'ReviewerDesk', jurisdictions: ['*'] };
    const amended = appendRecordVersion(
      validOfficialRecord,
      {
        summary: 'Updated validity window after MPCB addendum check.',
        validUntil: '2029-03-31',
        verificationStatus: 'verified',
      },
      { actor: admin, referenceDate: REF_DATE },
    );
    expect(amended.version).toBe(2);
    expect(amended.versionHistory).toHaveLength(1);
    expect(amended.versionHistory[0].version).toBe(1);
    expect(amended.versionHistory[0].status).toBe('superseded');
    expect(amended.changeHistory[0].action).toBe('amended');
    expect(amended.changeHistory[0].by).toBe('ReviewerDesk');

    const reviewed = reviewAuthorizationRecord(
      amended,
      { verificationStatus: 'stale', note: 'Source PDF needs re-check next quarter.' },
      { actor: admin, referenceDate: REF_DATE },
    );
    expect(reviewed.effectiveStatus).toBe('stale');
    expect(reviewed.reviewerNotes).toHaveLength(1);
    expect(reviewed.changeHistory[0].action).toBe('status_stale');
  });

  it('allows citizen review flags without changing official status and blocks PII', () => {
    const citizen = { id: 'cit-2', role: 'citizen' };
    const flag = flagRecordForReview(
      validOfficialRecord,
      { reason: 'stale_source', note: 'The listed PDF link redirects to an older page.' },
      { actor: citizen, referenceDate: REF_DATE },
    );
    expect(flag.origin).toBe('user_entered');
    expect(flag.status).toBe('pending_review');
    expect(validOfficialRecord.verificationStatus).toBe('verified');

    expect(() =>
      flagRecordForReview(
        validOfficialRecord,
        { reason: 'stale_source', note: 'Call me at 9876543210 about this listing.' },
        { actor: citizen, referenceDate: REF_DATE },
      ),
    ).toThrow();
  });

  it('keeps user-entered handover evidence strictly separate from official confirmation and builds printable summary', () => {
    const bad = validateHandoverEvidence(
      {
        channelName: 'Local Centre',
        jurisdictionLevel: 'district',
        eventDate: '2027-01-01',
        deviceCategory: 'phones_tablets',
        itemCount: 0,
        summary: 'OTP 123456 shared',
      },
      REF_DATE,
    );
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const built = buildEvidenceEntry(
      {
        channelName: 'Sayma E-Waste Solutions',
        jurisdictionLevel: 'district',
        eventDate: '2026-12-20',
        deviceCategory: 'laptops_pcs',
        itemCount: 1,
        referenceNote: 'SLIP-19',
        wipeConfirmed: true,
        summary: 'Wiped drive locally and retained paper counter slip.',
      },
      REF_DATE,
    );
    expect(built.ok).toBe(true);
    expect(built.entry.origin).toBe('user_entered');
    expect(built.entry.officialStatus).toBe('not_officially_confirmed');

    const printable = buildPrintableSummary({
      selectedRecord: { ...validOfficialRecord, effectiveStatus: 'verified' },
      evidenceChronology: [built.entry],
      completedSteps: ['step-jurisdiction', 'step-prepare-device'],
      generatedOn: REF_DATE,
    });
    expect(printable).toContain('NOT a government certificate');
    expect(printable).toContain('OFFICIAL SOURCE REFERENCE');
    expect(printable).toContain('USER-ENTERED (not officially confirmed)');
    expect(printable).toContain('SLIP-19');
  });

  it('provides plain-language next steps for every caution state', () => {
    expect(getPlainNextStep({ effectiveStatus: 'expired' })).toContain('has passed');
    expect(getPlainNextStep({ effectiveStatus: 'conflicting' })).toContain('conflicts');
    expect(getPlainNextStep({ effectiveStatus: 'stale' })).toContain('180 days');
    expect(getPlainNextStep({ effectiveStatus: 'unverified' })).toContain('Do not hand over');
    expect(getPlainNextStep({ effectiveStatus: 'unavailable' })).toContain('not published');
    expect(getPlainNextStep({ effectiveStatus: 'superseded' })).toContain('replaced');
  });

  it('persists, redacts, recovers, and clears local drafts safely via memory fallback', () => {
    const draft = createEmptyDraft();
    draft.completedSteps = ['step-jurisdiction'];
    draft.form.summary = 'Note with private@example.com scrubbed';
    const saved = saveDraft(draft, null);
    expect(saved.ok).toBe(true);
    expect(saved.draft.form.summary).not.toContain('private@example.com');

    const loaded = loadDraft(null);
    expect(loaded.ok).toBe(true);
    expect(loaded.recovered).toBe(true);
    expect(loaded.draft.completedSteps).toEqual(['step-jurisdiction']);

    clearDraft(null);
    const afterClear = loadDraft(null);
    expect(afterClear.recovered).toBe(false);
    expect(afterClear.draft.completedSteps).toEqual([]);
  });
});
