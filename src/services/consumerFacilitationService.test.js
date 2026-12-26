import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  FACILITATION_CENTRES,
  OFFICIAL_SOURCES,
  buildPrintableSummaryText,
  classifyRecordFlags,
  createChronologyEntry,
  createConsumerFacilitationGovernanceEngine,
  detectDuplicateRecords,
  evaluateJourneyProgress,
  evaluateSourceFreshness,
  getJurisdictionSeparatedRules,
  getJurisdictionTierReference,
  hasForbiddenConsumerPII,
  isAuthoritativeUrl,
  migrateConsumerFacilitationState,
  redactSensitiveText,
  rollbackConsumerFacilitationState,
  sanitizeForLog,
  searchAndFilterCentres,
  sortChronologyEntries,
  validateCentreRecord,
  validateSourceRecord,
} from './consumerFacilitationService';
import { setCurrentActor } from './accessControl';
import {
  SYNTHETIC_ACTORS,
  SYNTHETIC_CONFLICTING_SOURCE,
  SYNTHETIC_DUPLICATE_RECORDS,
  SYNTHETIC_INCOMPLETE_SOURCE,
  SYNTHETIC_INVALID_SOURCE,
  SYNTHETIC_PII_SENTINELS,
  SYNTHETIC_STALE_SOURCE,
  SYNTHETIC_VALID_SOURCE,
} from '../data/__fixtures__/consumerFacilitationFixtures';

describe('consumerFacilitationService', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  afterEach(() => {
    setCurrentActor(null);
  });

  it('validates all built-in directory centre records cleanly', () => {
    for (const centre of FACILITATION_CENTRES) {
      const res = validateCentreRecord(centre);
      expect(res.valid, `${centre.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('accepts a valid authoritative source and rejects unsafe/invalid URLs', () => {
    expect(validateSourceRecord(SYNTHETIC_VALID_SOURCE, DEFAULT_REFERENCE_DATE).valid).toBe(true);

    expect(isAuthoritativeUrl('https://e-jagriti.gov.in/').ok).toBe(true);
    expect(isAuthoritativeUrl('https://ncdrc.nic.in/').ok).toBe(true);
    expect(isAuthoritativeUrl('http://e-jagriti.gov.in/').ok).toBe(false);
    expect(isAuthoritativeUrl('javascript:alert(1)').ok).toBe(false);
    expect(isAuthoritativeUrl('https://bit.ly/consumer-test').ok).toBe(false);
    expect(isAuthoritativeUrl('https://example.com/consumer').ok).toBe(false);
    expect(isAuthoritativeUrl('https://127.0.0.1/').ok).toBe(false);
  });

  it('rejects invalid dates, negative intervals, and fabricated claims', () => {
    const res = validateSourceRecord(SYNTHETIC_INVALID_SOURCE, DEFAULT_REFERENCE_DATE);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);

    const fabricated = validateSourceRecord(
      {
        ...SYNTHETIC_VALID_SOURCE,
        title: 'Guaranteed refund and official approval confirmed',
      },
      DEFAULT_REFERENCE_DATE
    );
    expect(fabricated.valid).toBe(false);
    expect(fabricated.errors.join(' ')).toMatch(/Fabricated approval/i);
  });

  it('flags stale, future-dated, unknown, superseded, conflicting, incomplete, and unavailable sources', () => {
    expect(evaluateSourceFreshness(SYNTHETIC_VALID_SOURCE, DEFAULT_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness(SYNTHETIC_STALE_SOURCE, DEFAULT_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness({ lastVerifiedAt: '2027-02-01' }, DEFAULT_REFERENCE_DATE).status).toBe(
      'future_dated'
    );
    expect(evaluateSourceFreshness(SYNTHETIC_INCOMPLETE_SOURCE, DEFAULT_REFERENCE_DATE).status).toBe('unknown');

    const conflictFlags = classifyRecordFlags(
      SYNTHETIC_CONFLICTING_SOURCE,
      SYNTHETIC_CONFLICTING_SOURCE,
      DEFAULT_REFERENCE_DATE
    );
    expect(conflictFlags.flags).toContain('conflicting');
    expect(conflictFlags.flags).toContain('superseded');

    const municipal = OFFICIAL_SOURCES.find((s) => s.id === 'src-municipal-desk-placeholder');
    const munFlags = classifyRecordFlags(municipal, municipal, DEFAULT_REFERENCE_DATE);
    expect(munFlags.flags).toContain('unavailable');
    expect(munFlags.flags).toContain('incomplete');
    expect(munFlags.flags).toContain('unverified');
  });

  it('detects duplicate records across normalized URLs and similar titles', () => {
    const groups = detectDuplicateRecords([...SYNTHETIC_DUPLICATE_RECORDS]);
    expect(groups.length).toBeGreaterThanOrEqual(1);
    expect(groups[0].primaryId).toBe('dup-1');
    expect(groups[0].duplicateId).toBe('dup-2');
    expect(groups[0].reasons).toContain('SAME_URL_AND_JURISDICTION');
  });

  it('keeps national, state, district, municipal, and agency rules strictly separate', () => {
    const separated = getJurisdictionSeparatedRules();
    expect(separated.national.length).toBeGreaterThan(0);
    expect(separated.state.length).toBeGreaterThan(0);
    expect(separated.district.length).toBeGreaterThan(0);
    expect(separated.municipal.length).toBeGreaterThan(0);
    expect(separated.agency.length).toBeGreaterThan(0);
    expect(separated.national.every((r) => r.authorityLevel === 'national')).toBe(true);
    expect(separated.state.every((r) => r.authorityLevel === 'state')).toBe(true);
    expect(separated.district.every((r) => r.authorityLevel === 'district')).toBe(true);
    expect(separated.municipal.every((r) => r.authorityLevel === 'municipal')).toBe(true);
    expect(separated.agency.every((r) => r.authorityLevel === 'agency')).toBe(true);
  });

  it('computes non-binding pecuniary jurisdiction reference across Act 2019 and Rules 2021', () => {
    const districtRef = getJurisdictionTierReference(4800000, '2026-12-26');
    expect(districtRef.ok).toBe(true);
    expect(districtRef.suggestedTier).toBe('district');
    expect(districtRef.nearBoundary).toBe(true);
    expect(districtRef.isDefinitiveDetermination).toBe(false);

    const stateRef = getJurisdictionTierReference(7500000, '2026-12-26');
    expect(stateRef.suggestedTier).toBe('state');

    const nationalRef = getJurisdictionTierReference(25000000, '2026-12-26');
    expect(nationalRef.suggestedTier).toBe('national');

    // Historical enacted Act 2019 limit (up to ₹1 Cr was District before 2021-12-30)
    const historicalRef = getJurisdictionTierReference(7500000, '2021-06-01');
    expect(historicalRef.suggestedTier).toBe('district');
    expect(historicalRef.versionUsed.superseded).toBe(true);

    expect(getJurisdictionTierReference(-10).ok).toBe(false);
  });

  it('filters directory records accurately by authority level, channel, accessibility, flag, and query', () => {
    const nationalOnly = searchAndFilterCentres({ authorityLevel: 'national' });
    expect(nationalOnly.length).toBeGreaterThan(0);
    expect(nationalOnly.every((c) => c.authorityLevel === 'national')).toBe(true);

    const unavailable = searchAndFilterCentres({ flagFilter: 'unavailable' });
    expect(unavailable.some((c) => c.id === 'fc-municipal-citizen-desk')).toBe(true);

    const conflicts = searchAndFilterCentres({ flagFilter: 'conflicting' });
    expect(conflicts.some((c) => c.id === 'fc-nat-edaakhil-legacy')).toBe(true);

    const none = searchAndFilterCentres({ query: 'nonexistent-xyz-desk-999' });
    expect(none).toHaveLength(0);
  });

  it('blocks and redacts PII and secrets across notes, logs, and printable summaries', () => {
    for (const sample of Object.values(SYNTHETIC_PII_SENTINELS)) {
      expect(hasForbiddenConsumerPII(sample), sample).toBe(true);
    }

    const logClean = sanitizeForLog({
      otp: '999999',
      note: SYNTHETIC_PII_SENTINELS.phoneText,
    });
    expect(logClean.otp).toBe('[REDACTED_FIELD]');
    expect(logClean.note).not.toContain('9876543210');

    const redacted = redactSensitiveText(
      `${SYNTHETIC_PII_SENTINELS.aadhaarText} ${SYNTHETIC_PII_SENTINELS.emailText} ${SYNTHETIC_PII_SENTINELS.bankText}`
    );
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('synthetic.user@example.invalid');
    expect(redacted).not.toContain('1234567890123456');

    const blockedEntry = createChronologyEntry({
      eventType: 'purchase',
      date: '2026-12-01',
      summary: SYNTHETIC_PII_SENTINELS.otpText,
    });
    expect(blockedEntry.ok).toBe(false);
  });

  it('tracks guided journey progress, marks chronology entries as user-entered, and builds summary', () => {
    const entryA = createChronologyEntry({
      eventType: 'issue_noticed',
      date: '2026-12-10',
      summary: 'Device stopped working after two days.',
      referenceLabel: 'Order note A',
    });
    const entryB = createChronologyEntry({
      eventType: 'purchase',
      date: '2026-12-05',
      summary: 'Purchased household kettle from retail store.',
    });
    expect(entryA.ok && entryB.ok).toBe(true);
    expect(entryA.entry.origin).toBe('user_entered');
    expect(entryA.entry.isOfficialConfirmation).toBe(false);

    const sorted = sortChronologyEntries([entryA.entry, entryB.entry]);
    expect(sorted[0].date).toBe('2026-12-05');

    const progress = evaluateJourneyProgress({
      completedStepIds: ['step-identify-category', 'step-separate-level'],
      checkedEvidenceIds: ['ev-invoice', 'ev-defect-photos'],
      chronology: sorted,
    });
    expect(progress.completedSteps).toBe(2);
    expect(progress.requiredChecked).toBe(1);
    expect(progress.optionalChecked).toBe(1);

    const summary = buildPrintableSummaryText({
      selectedCategoryId: 'defective_goods',
      selectedState: 'Maharashtra',
      completedStepIds: ['step-identify-category'],
      checkedEvidenceIds: ['ev-invoice'],
      chronology: sorted,
    });
    expect(summary.text).toContain('NOT OFFICIAL CASE STATUS');
    expect(summary.text).toContain('USER-ENTERED ONLY');
    expect(summary.text).toContain('https://e-jagriti.gov.in/');
  });

  it('enforces RBAC, incomplete/conflict verification guards, version history, and hash-chained audit logs', () => {
    const engine = createConsumerFacilitationGovernanceEngine({
      enforceClientPermission: true,
      referenceDate: DEFAULT_REFERENCE_DATE,
    });

    // Public duplicate flag submission succeeds and enters awaiting_verification
    const flagRes = engine.submitCorrectionFlag(
      {
        title: 'e-Jagriti Online Consumer Commission Portal',
        authorityLevel: 'national',
        jurisdiction: 'All India',
        sourceUrl: 'https://e-jagriti.gov.in/',
        flagType: 'stale',
        reason: 'Confirming latest review date for unified filing portal.',
      },
      SYNTHETIC_ACTORS.citizen
    );
    expect(flagRes.ok).toBe(true);
    expect(flagRes.possibleDuplicate).toBe(true);

    // Citizen cannot moderate or read audit log
    setCurrentActor(SYNTHETIC_ACTORS.citizen);
    expect(() => engine.getReviewQueue(SYNTHETIC_ACTORS.citizen)).toThrow();
    expect(() => engine.getAuditLog(SYNTHETIC_ACTORS.citizen)).toThrow();
    expect(() =>
      engine.moderateItem(SYNTHETIC_ACTORS.citizen, {
        targetKind: 'source',
        targetId: 'src-ejagriti-portal',
        decision: 'verified',
        reason: 'Attempting unauthorized verification',
      })
    ).toThrow();

    // Admin cannot verify conflicting or incomplete sources
    setCurrentActor(SYNTHETIC_ACTORS.reviewer);
    const conflictAttempt = engine.moderateItem(SYNTHETIC_ACTORS.reviewer, {
      targetKind: 'source',
      targetId: 'src-edaakhil-legacy',
      decision: 'verified',
      reason: 'Trying to approve conflicting record',
    });
    expect(conflictAttempt.ok).toBe(false);
    expect(conflictAttempt.code).toBe('UNRESOLVED_CONFLICT');

    const incompleteAttempt = engine.moderateItem(SYNTHETIC_ACTORS.reviewer, {
      targetKind: 'source',
      targetId: 'src-municipal-desk-placeholder',
      decision: 'verified',
      reason: 'Trying to approve incomplete record',
    });
    expect(incompleteAttempt.ok).toBe(false);

    // Valid source moderation records version history + hash-chained audit entry
    const verifiedAttempt = engine.moderateItem(SYNTHETIC_ACTORS.reviewer, {
      targetKind: 'source',
      targetId: 'src-ejagriti-portal',
      decision: 'verified',
      reason: 'Checked official portal availability and link target.',
      nextVersion: 'v1.2',
    });
    expect(verifiedAttempt.ok).toBe(true);
    expect(verifiedAttempt.target.version).toBe('v1.2');
    expect(verifiedAttempt.target.versionHistory.length).toBeGreaterThanOrEqual(1);
    expect(verifiedAttempt.target.amendmentHistory.some((h) => h.version === 'v1.2')).toBe(true);

    expect(engine.verifyAuditChain().ok).toBe(true);
    expect(engine.getAuditLog(SYNTHETIC_ACTORS.reviewer).length).toBeGreaterThanOrEqual(2);
  });

  it('migrates v0 state to v1 and rolls back safely without losing user notes', () => {
    const migrated = migrateConsumerFacilitationState({
      schemaVersion: 'chs-consumer-facilitation/v0',
      consentGranted: true,
      completedStepIds: ['step-identify-category', 'unknown-step'],
      checkedEvidenceIds: ['ev-invoice'],
      chronology: [{ id: 'e1', eventType: 'purchase', date: '2026-12-01', summary: 'Bought item' }],
    });
    expect(migrated.schemaVersion).toBe('chs-consumer-facilitation/v1');
    expect(migrated.completedStepIds).toEqual(['step-identify-category']);
    expect(migrated.chronology).toHaveLength(1);

    const rolledBack = rollbackConsumerFacilitationState(migrated);
    expect(rolledBack.schemaVersion).toBe('chs-consumer-facilitation/v0');
    expect(rolledBack.chronology).toHaveLength(1);
  });
});
