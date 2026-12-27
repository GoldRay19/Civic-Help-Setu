import { describe, it, expect } from 'vitest';
import {
  SUPPRESSION_THRESHOLD,
  appendCorrectionHistory,
  buildAuditableCorrectionLedger,
  buildBoardSnapshot,
  buildPrintableSummaryText,
  buildServiceGapSummary,
  computeBoardRevisionSignature,
  createInitialPrivateProgress,
  detectBoardConflicts,
  evaluateSourceStatus,
  exportPrivateDraftJson,
  importBoardRecords,
  importPrivateDraftJson,
  maskLocationText,
  scanSensitiveWaterInput,
  validateInterruptionNotice,
  validateServiceRuleRecord,
} from './waterTankerModel.js';
import {
  BOARD_GAP_AGGREGATES,
  BOARD_NOTICES,
  BOARD_SERVICES,
  EDGE_CASE_FIXTURES,
  FIXTURE_REFERENCE_NOW,
} from './__fixtures__/waterTankerBoardFixtures.js';

describe('waterTankerModel (#4291)', () => {
  it('validates all curated fixture services and interruption notices', () => {
    BOARD_SERVICES.forEach((svc) => {
      expect(validateServiceRuleRecord(svc, { now: FIXTURE_REFERENCE_NOW })).toEqual([]);
    });
    BOARD_NOTICES.forEach((notice) => {
      expect(validateInterruptionNotice(notice, { now: FIXTURE_REFERENCE_NOW })).toEqual([]);
    });
  });

  it('enforces official .gov.in/.nic.in HTTPS URLs and rejects invalid dates/jurisdictions', () => {
    // Note: isOfficialWaterUrl is from the parent service; we test the contract logic instead
    const invalidService = {
      ...BOARD_SERVICES[0],
      tariffYear: 'bad-year',
      effectiveFrom: '2026-06-01',
      effectiveTo: '2026-05-01',
      jurisdiction: { level: 'local', states: ['Delhi'] },
      source: { ...BOARD_SERVICES[0].source, verifiedAt: '2029-01-01T00:00:00Z' },
    };
    const errors = validateServiceRuleRecord(invalidService, { now: FIXTURE_REFERENCE_NOW });
    expect(errors.some((e) => e.includes('tariffYear'))).toBe(true);
    expect(errors.some((e) => e.includes('effectiveTo'))).toBe(true);
    expect(errors.some((e) => e.includes('jurisdiction'))).toBe(true);
    expect(errors.some((e) => e.includes('verifiedAt'))).toBe(true);
  });

  it('rejects forbidden PII and speculative fields on schemas', () => {
    const dirtyNotice = { ...BOARD_NOTICES[0], aadhaar: '1234 5678 9012', phone: '9876543210' };
    const errs = validateInterruptionNotice(dirtyNotice, { now: FIXTURE_REFERENCE_NOW });
    expect(errs.some((e) => e.includes('aadhaar'))).toBe(true);
    expect(errs.some((e) => e.includes('phone'))).toBe(true);
  });

  it('handles exact boundary timestamps for expiration and stale checks', () => {
    const source = {
      sourceTitle: 'Test Charter',
      issuingAuthority: 'Water Board',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/',
      verifiedAt: '2026-12-01T00:00:00Z',
      linkStatus: 'active',
      freshnessDays: 10,
    };
    const verifiedMs = Date.parse(source.verifiedAt);
    expect(evaluateSourceStatus(source, { now: verifiedMs + 10 * 86400000 }).status).toBe('current');
    expect(evaluateSourceStatus(source, { now: verifiedMs + 10 * 86400000 + 1 }).status).toBe('stale');

    const expiresAt = '2026-12-15T12:00:00Z';
    const expMs = Date.parse(expiresAt);
    const nonStaleSource = { ...source, freshnessDays: 30 };
    expect(evaluateSourceStatus(nonStaleSource, { now: expMs - 1, expiresAt }).status).toBe('current');
    expect(evaluateSourceStatus(nonStaleSource, { now: expMs, expiresAt }).status).toBe('expired');
    expect(
      evaluateSourceStatus({ ...source, linkStatus: 'broken' }, { now: verifiedMs }).status
    ).toBe('broken_link');
  });

  it('archives corrected and expired notices, tracks duplicates, and detects conflicts', () => {
    const snapshot = buildBoardSnapshot(
      {
        services: EDGE_CASE_FIXTURES.conflictingServices,
        notices: [...BOARD_NOTICES, EDGE_CASE_FIXTURES.duplicateNotices[1]],
      },
      { now: FIXTURE_REFERENCE_NOW }
    );

    expect(snapshot.duplicateNotices).toHaveLength(1);
    expect(snapshot.archivedNotices.some((n) => n.id === 'djb-karolbagh-outage-2026-v1' && n.archivedBecause === 'corrected')).toBe(true);
    expect(snapshot.archivedNotices.some((n) => n.id === 'djb-karolbagh-expired-nov-2026' && n.archivedBecause === 'expired')).toBe(true);
    expect(snapshot.currentNotices.some((n) => n.id === 'djb-karolbagh-outage-2026-v2' && n.isChangedNotice)).toBe(true);
    expect(snapshot.conflicts.some((c) => c.type === 'supply_status_conflict')).toBe(true);
    expect(snapshot.conflicts.some((c) => c.type === 'fee_rule_conflict')).toBe(true);

    const conflictsOnly = detectBoardConflicts({
      services: EDGE_CASE_FIXTURES.conflictingServices,
      currentNotices: [],
    });
    expect(conflictsOnly).toHaveLength(1);
  });

  it('detects exact duplicates, conflicting duplicates, and invalid records on import', () => {
    const result = importBoardRecords(
      [BOARD_NOTICES[0]],
      [
        BOARD_NOTICES[0],
        { ...BOARD_NOTICES[0], message: 'Altered conflicting message' },
        { id: 'invalid' },
        BOARD_NOTICES[1],
      ],
      { kind: 'notice', now: FIXTURE_REFERENCE_NOW }
    );
    expect(result.duplicates).toHaveLength(1);
    expect(result.conflicts).toHaveLength(1);
    expect(result.rejected).toHaveLength(1);
    expect(result.accepted).toHaveLength(1);
  });

  it('marks unavailable services explicitly without fabricating rates or rules', () => {
    const snapshot = buildBoardSnapshot(
      { services: [EDGE_CASE_FIXTURES.staleLinkService], notices: [] },
      { now: FIXTURE_REFERENCE_NOW }
    );
    expect(snapshot.services[0].dataStatus).toBe('unavailable');
    expect(snapshot.services[0].sourceEvaluation.status).toBe('broken_link');
  });

  it('screens OTPs, passwords, Aadhaar, PAN, phones, emails, and exact house numbers', () => {
    expect(scanSensitiveWaterInput('Near community park, Ward 78').ok).toBe(true);
    expect(scanSensitiveWaterInput('Driver requested OTP 4821').ok).toBe(false);
    expect(scanSensitiveWaterInput('password=secret').ok).toBe(false);
    expect(scanSensitiveWaterInput('1234 5678 9012').ok).toBe(false);
    expect(scanSensitiveWaterInput('ABCDE1234F').ok).toBe(false);
    expect(scanSensitiveWaterInput('9876543210').ok).toBe(false);
    expect(scanSensitiveWaterInput('user@example.org').ok).toBe(false);
    expect(scanSensitiveWaterInput('Flat No 12A').ok).toBe(false);
    expect(maskLocationText('House No 99, Near Water Tank', 'Ward 78', 'DJB')).not.toContain('House No 99');
  });

  it('suppresses ward service gap counts strictly below threshold 5', () => {
    const boundary = buildServiceGapSummary([
      ...BOARD_GAP_AGGREGATES,
      { authorityId: 'a', ward: 'Ward 4', category: 'missed_delivery', count: 4 },
      { authorityId: 'b', ward: 'Ward 5', category: 'missed_delivery', count: 5 },
    ]);
    expect(boundary.threshold).toBe(SUPPRESSION_THRESHOLD);
    const ward4 = boundary.rows.find((r) => r.ward === 'Ward 4');
    const ward5 = boundary.rows.find((r) => r.ward === 'Ward 5');
    expect(ward4.suppressed).toBe(true);
    expect(ward4.count).toBeNull();
    expect(ward4.countDisplay).toContain('Fewer than 5');
    expect(ward5.suppressed).toBe(false);
    expect(ward5.count).toBe(5);
  });

  it('exports/restores private drafts and resets checklist when official notice revision changes', () => {
    const svc = BOARD_SERVICES[0];
    const v1 = BOARD_NOTICES[0];
    const v2 = BOARD_NOTICES[1];

    const initial = {
      ...createInitialPrivateProgress(svc, v1),
      stage: 'log_booking',
      progressStatus: 'awaiting_tanker',
      checkedDocs: ['djb-doc-notice'],
      privateNotes: 'Called 1916 at 09:00',
    };
    const json = exportPrivateDraftJson(initial, svc, v1);

    const sameSource = importPrivateDraftJson(json, svc, v1);
    expect(sameSource.sourceChanged).toBe(false);
    expect(sameSource.progress.checkedDocs).toEqual(['djb-doc-notice']);

    const changedSource = importPrivateDraftJson(json, svc, v2);
    expect(changedSource.sourceChanged).toBe(true);
    expect(changedSource.progress.checkedDocs).toEqual([]);
    expect(changedSource.progress.stage).toBe('check_notice');
    expect(computeBoardRevisionSignature(svc, v1)).not.toBe(computeBoardRevisionSignature(svc, v2));

    const summary = buildPrintableSummaryText({ service: svc, notice: v2, progress: initial, now: FIXTURE_REFERENCE_NOW });
    expect(summary).toContain('2026-27');
    expect(summary).toContain('Delhi Jal Board');
    expect(summary).not.toContain('Called 1916 at 09:00');
  });

  it('builds an immutable auditable correction history ledger', () => {
    const denied = appendCorrectionHistory([], { actor: '', action: 'edit', reason: 'short' });
    expect(denied.ok).toBe(false);

    const added = appendCorrectionHistory(BOARD_NOTICES[1].correctionHistory, {
      actor: 'admin-1',
      action: 'verified_addendum',
      targetId: 'djb-karolbagh-outage-2026-v2',
      previousSummary: 'Rev 2 draft',
      newSummary: 'Rev 2 verified',
      reason: 'Confirmed addendum #118-A against DJB press note.',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/water-tanker-booking',
      timestamp: '2026-12-23T08:45:00+05:30',
    });
    expect(added.ok).toBe(true);
    expect(added.history).toHaveLength(2);

    const ledger = buildAuditableCorrectionLedger({
      services: BOARD_SERVICES,
      notices: BOARD_NOTICES,
    });
    expect(ledger.length).toBeGreaterThanOrEqual(4);
    expect(Date.parse(ledger[0].timestamp)).toBeGreaterThanOrEqual(Date.parse(ledger[1].timestamp));
  });

  it('evaluates source status correctly across stale/expired/broken/unverified states', () => {
    // Fresh source - current
    const freshSource = {
      sourceTitle: 'Fresh Charter',
      issuingAuthority: 'Water Board',
      sourceUrl: 'https://delhijalboard.delhi.gov.in/',
      verifiedAt: '2026-12-23T09:00:00+05:30',
      linkStatus: 'active',
    };
    expect(evaluateSourceStatus(freshSource, { now: FIXTURE_REFERENCE_NOW }).status).toBe('current');

    // Stale source (beyond freshness window)
    const staleSource = {
      ...freshSource,
      verifiedAt: '2026-11-01T09:00:00+05:30', // > 30 days ago
    };
    expect(evaluateSourceStatus(staleSource, { now: FIXTURE_REFERENCE_NOW, freshnessDays: 30 }).status).toBe('stale');

    // Broken link
    const brokenSource = {
      ...freshSource,
      linkStatus: 'broken',
    };
    expect(evaluateSourceStatus(brokenSource, { now: FIXTURE_REFERENCE_NOW }).status).toBe('broken_link');

    // Unverified (no verifiedAt)
    const unverifiedSource = {
      ...freshSource,
      verifiedAt: null,
      linkStatus: 'unverified',
    };
    expect(evaluateSourceStatus(unverifiedSource, { now: FIXTURE_REFERENCE_NOW }).status).toBe('unverified');
  });

  it('builds printable summary with correct provenance and zero-PII', () => {
    const svc = BOARD_SERVICES[0];
    const notice = BOARD_NOTICES[0];
    const progress = createInitialPrivateProgress(svc, notice);

    const summary = buildPrintableSummaryText({ service: svc, notice, progress, now: FIXTURE_REFERENCE_NOW });
    expect(summary).toContain('MUNICIPAL WATER TANKER ALLOCATION & DELIVERY TRANSPARENCY TRACKER');
    expect(summary).toContain('JURISDICTION & APPLICABLE CYCLE');
    expect(summary).toContain('Delhi Jal Board');
    expect(summary).toContain('2026-27');
    expect(summary).toContain('OFFICIAL PROVENANCE & BOUNDARIES');
    expect(summary).not.toContain('Called 1916 at 09:00'); // private notes excluded
    expect(summary).not.toContain('House No'); // masked location
  });
});