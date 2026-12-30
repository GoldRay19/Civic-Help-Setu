import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFERENCE_TIME,
  INITIAL_NOTICES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  applyLocalUpdates,
  buildCleanupPlan,
  buildHistoryExportBrief,
  buildLocalAuditEntry,
  classifyNotice,
  evaluateNoticeDataset,
  filterNotices,
  formatTimestampInZone,
} from './engine.js';
import { redactMaintainerText, safeOfficialSourceUrl } from './privacy.js';
import {
  NOTICE_STATES,
  parseZonedIsoTimestamp,
  validateLocalUpdateDraft,
  validateNoticeDataset,
} from './schema.js';

describe('emergencyNoticeExpiryCleanup schema and dataset integrity', () => {
  it('validates all official sources and catalog notices with zero fatal schema errors', () => {
    const result = validateNoticeDataset({
      sources: OFFICIAL_SOURCES,
      notices: INITIAL_NOTICES,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.noticeErrors).toEqual([]);
  });

  it('requires explicit timezone offsets and parses IST/UTC/negative offsets equivalently', () => {
    const ist = parseZonedIsoTimestamp('2026-12-30T00:15:00+05:30');
    const utc = parseZonedIsoTimestamp('2026-12-29T18:45:00Z');
    const est = parseZonedIsoTimestamp('2026-12-29T13:45:00-05:00');

    expect(ist.valid).toBe(true);
    expect(utc.valid).toBe(true);
    expect(est.valid).toBe(true);
    expect(ist.ms).toBe(utc.ms);
    expect(utc.ms).toBe(est.ms);

    expect(parseZonedIsoTimestamp('2026-12-30T00:15:00')).toMatchObject({
      valid: false,
      reason: 'timezone_missing',
    });
    expect(parseZonedIsoTimestamp('2026-02-30T10:00:00Z')).toMatchObject({
      valid: false,
      reason: 'invalid_date',
    });
    expect(parseZonedIsoTimestamp('2026-12-30T10:00:00+15:00')).toMatchObject({
      valid: false,
      reason: 'invalid_offset',
    });
  });

  it('rejects unsafe URLs and strips query/fragment strings for privacy', () => {
    expect(safeOfficialSourceUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialSourceUrl('https://user:pass@sachet.ndma.gov.in/')).toBe('');
    expect(safeOfficialSourceUrl('https://sachet.ndma.gov.in/alerts?token=secret#top')).toBe(
      'https://sachet.ndma.gov.in/alerts'
    );
  });

  it('redacts personal data, credentials, and reference IDs from maintainer text', () => {
    const raw =
      'Call +91 9876543210 or mail officer@example.org ref DDMA-2026-0192 Aadhaar 1234 5678 9012 otp: 4821';
    const cleaned = redactMaintainerText(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('officer@example.org');
    expect(cleaned).not.toContain('DDMA-2026-0192');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('4821');
    expect(cleaned).toContain('[REDACTED_');
  });
});

describe('emergencyNoticeExpiryCleanup classification engine', () => {
  const sourceById = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

  it('classifies current, expired, withdrawn, superseded, and unverified states on the catalog snapshot', () => {
    const { evaluated, summary } = evaluateNoticeDataset(INITIAL_NOTICES, {
      sources: OFFICIAL_SOURCES,
      referenceTime: DEFAULT_REFERENCE_TIME,
    });
    const byId = new Map(evaluated.map((n) => [n.id, n]));

    expect(byId.get('demo-imd-coastal-2026-v1').state).toBe(NOTICE_STATES.CURRENT);
    expect(byId.get('demo-cwc-basin-open-2026-v1').state).toBe(NOTICE_STATES.CURRENT);
    expect(byId.get('demo-sachet-flood-2026-v2').state).toBe(NOTICE_STATES.CURRENT);
    expect(byId.get('demo-incois-swell-2026-v1').state).toBe(NOTICE_STATES.EXPIRED);
    expect(byId.get('demo-osdma-wind-2026-v1').state).toBe(NOTICE_STATES.WITHDRAWN);
    expect(byId.get('demo-sachet-flood-2026-v1').state).toBe(NOTICE_STATES.SUPERSEDED);
    expect(byId.get('demo-nocondition-2026-v1').state).toBe(NOTICE_STATES.UNVERIFIED);
    expect(byId.get('demo-ksdma-unavailable-2026-v1').state).toBe(NOTICE_STATES.UNVERIFIED);
    expect(byId.get('demo-naive-tz-2026-v1').state).toBe(NOTICE_STATES.UNVERIFIED);

    expect(summary.current).toBe(3);
    expect(summary.expired).toBe(1);
    expect(summary.withdrawn).toBe(1);
    expect(summary.superseded).toBe(1);
    expect(summary.unverified).toBe(3);
    expect(summary.staleCount).toBeGreaterThanOrEqual(1);
    expect(summary.sourceUnavailableCount).toBe(1);
  });

  it('never auto-expires a notice without an explicit official source condition', () => {
    const result = classifyNotice(
      {
        id: 'no-cond',
        title: 'Test notice',
        authority: 'IMD',
        jurisdiction: 'IN',
        sourceUrl: 'https://mausam.imd.gov.in/',
        publicationTime: '2026-12-20T00:00:00+05:30',
        expiryTime: '2026-12-21T00:00:00+05:30',
        sourceCondition: '   ',
        verificationStatus: 'verified',
        sourceAvailability: 'available',
        lastVerifiedDate: '2026-12-30',
      },
      { referenceTime: '2026-12-30T12:00:00+05:30', sourceById }
    );
    expect(result.state).toBe(NOTICE_STATES.UNVERIFIED);
    expect(result.autoExpiryBlocked).toBe(true);
    expect(result.eligibleForCleanup).toBe(false);
    expect(result.flags).toContain('missing_source_condition');
  });

  it('handles exact IST/UTC midnight boundaries (-1s current, 0s expired)', () => {
    const target = INITIAL_NOTICES.find((n) => n.id === 'demo-incois-swell-2026-v1');
    const before = classifyNotice(target, {
      referenceTime: '2026-12-30T00:14:59+05:30',
      sourceById,
    });
    const exactUtc = classifyNotice(target, {
      referenceTime: '2026-12-29T18:45:00Z',
      sourceById,
    });
    const afterEst = classifyNotice(target, {
      referenceTime: '2026-12-29T13:45:01-05:00',
      sourceById,
    });

    expect(before.state).toBe(NOTICE_STATES.CURRENT);
    expect(exactUtc.state).toBe(NOTICE_STATES.EXPIRED);
    expect(exactUtc.eligibleForCleanup).toBe(true);
    expect(afterEst.state).toBe(NOTICE_STATES.EXPIRED);
  });

  it('keeps missing-expiry notices active with overdue review warning instead of auto-expiring', () => {
    const openNotice = INITIAL_NOTICES.find((n) => n.id === 'demo-cwc-basin-open-2026-v1');
    const result = classifyNotice(openNotice, {
      referenceTime: '2026-12-30T15:30:00+05:30',
      sourceById,
    });
    expect(result.state).toBe(NOTICE_STATES.CURRENT);
    expect(result.flags).toContain('missing_expiry_data');
    expect(result.flags).toContain('review_overdue');
    expect(result.autoExpiryBlocked).toBe(true);
    expect(result.eligibleForCleanup).toBe(false);
  });

  it('flags circular supersession chains and missing replacement notices without retiring them', () => {
    const a = {
      id: 'cycle-a',
      title: 'A',
      authority: 'NDMA',
      jurisdiction: 'IN',
      sourceUrl: 'https://ndma.gov.in/',
      publicationTime: '2026-12-29T00:00:00Z',
      expiryTime: null,
      sourceCondition: 'Superseded by cycle-b',
      supersededById: 'cycle-b',
      verificationStatus: 'verified',
      sourceAvailability: 'available',
      lastVerifiedDate: '2026-12-30',
    };
    const b = { ...a, id: 'cycle-b', title: 'B', supersededById: 'cycle-a' };
    const dangling = { ...a, id: 'dangling', supersededById: 'does-not-exist' };

    const { evaluated } = evaluateNoticeDataset([a, b, dangling], {
      sources: OFFICIAL_SOURCES,
      referenceTime: '2026-12-30T12:00:00Z',
    });
    const byId = new Map(evaluated.map((n) => [n.id, n]));

    expect(byId.get('cycle-a').state).toBe(NOTICE_STATES.UNVERIFIED);
    expect(byId.get('cycle-a').flags).toContain('supersession_cycle');
    expect(byId.get('cycle-a').eligibleForCleanup).toBe(false);
    expect(byId.get('dangling').flags).toContain('missing_superseding_notice');
  });

  it('preserves full history when archiving cleanup-eligible notices and applies local revisions cleanly', () => {
    const entry = buildLocalAuditEntry({
      noticeId: 'demo-imd-coastal-2026-v1',
      action: 'withdraw',
      note: 'Withdrawn locally after updated official bulletin.',
      sourceCondition: 'Official cancellation bulletin issued.',
      createdAt: '2026-12-30T14:00:00+05:30',
    });
    expect(entry.submissionState).toBe('NOT_PUBLISHED_LOCAL_ONLY');

    const updated = applyLocalUpdates(INITIAL_NOTICES, [entry]);
    const { evaluated } = evaluateNoticeDataset(updated, {
      sources: OFFICIAL_SOURCES,
      referenceTime: DEFAULT_REFERENCE_TIME,
    });
    const target = evaluated.find((n) => n.id === 'demo-imd-coastal-2026-v1');
    expect(target.state).toBe(NOTICE_STATES.WITHDRAWN);
    expect(target.revisions).toHaveLength(2);

    const plan = buildCleanupPlan(evaluated, ['demo-imd-coastal-2026-v1', 'demo-incois-swell-2026-v1']);
    expect(plan.activeView.some((n) => n.id === 'demo-imd-coastal-2026-v1')).toBe(false);
    expect(plan.archivedFromActive).toHaveLength(2);
    expect(plan.historyAll).toHaveLength(INITIAL_NOTICES.length);

    const brief = buildHistoryExportBrief(evaluated, ['demo-incois-swell-2026-v1'], DEFAULT_REFERENCE_TIME);
    expect(brief).toContain('NOT an official government alert feed');
    expect(brief).toContain('Removed from active view (history preserved): 1');
    expect(brief).toContain('Sample: Heavy rainfall advisory');
  });

  it('validates local update drafts and filters cleanly', () => {
    const invalid = validateLocalUpdateDraft(
      {
        noticeId: 'demo-imd-coastal-2026-v1',
        action: 'revision',
        expiryTime: '2026-12-31T20:00:00',
        sourceCondition: '',
        sourceUrl: 'javascript:alert(1)',
        note: 'short',
      },
      INITIAL_NOTICES.map((n) => n.id)
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.expiryTime).toBeDefined();
    expect(invalid.errors.sourceCondition).toBeDefined();
    expect(invalid.errors.sourceUrl).toBeDefined();
    expect(invalid.errors.note).toBeDefined();

    const { evaluated } = evaluateNoticeDataset(INITIAL_NOTICES, {
      sources: OFFICIAL_SOURCES,
      referenceTime: DEFAULT_REFERENCE_TIME,
    });
    expect(filterNotices(evaluated, { state: NOTICE_STATES.WITHDRAWN })).toHaveLength(1);
    expect(filterNotices(evaluated, { query: 'nonexistent-xyz' })).toHaveLength(0);
    expect(formatTimestampInZone('2026-12-30T00:15:00+05:30', 'UTC')).toContain('UTC');
    expect(formatTimestampInZone('2026-12-30T14:00:00', 'Asia/Kolkata')).toContain('timezone missing/invalid');
  });
});
