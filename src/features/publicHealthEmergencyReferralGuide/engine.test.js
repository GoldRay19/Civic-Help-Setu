import { describe, it, expect } from 'vitest';
import {
  GUIDANCE_RECORDS,
  OFFICIAL_SOURCES,
  VERIFIED_OFFLINE_HELPLINES,
} from './catalog.js';
import {
  buildAdvisoryChangeLog,
  buildLocalNoticeCheckPacket,
  buildOfflineContactSheetText,
  buildSummaryMetrics,
  daysBetween,
  evaluateJurisdictionMatch,
  evaluateRecordFreshness,
  evaluateSourceFreshness,
  filterGuidanceRecords,
  isValidIsoDate,
  validateLocalNoticeCheck,
} from './engine.js';
import {
  detectHealthDataEntry,
  redactUserText,
  safeHelplineHref,
  safeOfficialUrl,
} from './privacy.js';

describe('publicHealthEmergencyReferralGuide engine & privacy', () => {
  const sourceMap = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

  it('validates ISO calendar dates and calculates day differences safely', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);
    expect(daysBetween('2026-12-20', '2026-12-30')).toBe(10);
    expect(daysBetween('bad', '2026-12-30')).toBe(null);
  });

  it('distinguishes fresh, stale, archived, and unavailable source states', () => {
    expect(evaluateSourceFreshness(sourceMap.get('mohfw'), '2026-12-30').status).toBe('fresh');
    expect(
      evaluateSourceFreshness(sourceMap.get('archived-bulletin-ref'), '2026-12-30').status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(sourceMap.get('district-supply-feed-unavailable'), '2026-12-30')
        .status,
    ).toBe('unavailable');

    const currentRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-mohfw-info-v2');
    const archivedRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-mohfw-info-v1');
    const staleRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-odisha-facility-stale');
    const unavailableRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-odisha-supply-unavailable');

    expect(evaluateRecordFreshness(currentRec, sourceMap, '2026-12-30').status).toBe('fresh');
    expect(evaluateRecordFreshness(archivedRec, sourceMap, '2026-12-30').status).toBe('archived');
    expect(evaluateRecordFreshness(staleRec, sourceMap, '2026-12-30').status).toBe('stale');
    expect(evaluateRecordFreshness(unavailableRec, sourceMap, '2026-12-30').status).toBe(
      'unavailable',
    );
  });

  it('propagates stale linked-source status onto otherwise recent records', () => {
    const staleSources = new Map([
      [
        'stale-linked',
        {
          id: 'stale-linked',
          sourceType: 'active_advisory',
          availability: 'available',
          lastVerifiedDate: '2026-11-01',
        },
      ],
    ]);
    const rec = {
      id: 'recent-rec',
      sourceId: 'stale-linked',
      noticeStatus: 'current',
      lastVerifiedDate: '2026-12-29',
    };
    const result = evaluateRecordFreshness(rec, staleSources, '2026-12-30');
    expect(result.status).toBe('stale');
    expect(result.label).toBe('Stale linked source');
  });

  it('detects state and district jurisdiction mismatches accurately', () => {
    const keralaRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-kerala-facility-referral');
    const balasoreRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-odisha-supply-unavailable');
    const nationalRec = GUIDANCE_RECORDS.find((r) => r.id === 'rec-mohfw-info-v2');

    expect(evaluateJurisdictionMatch(nationalRec, 'kerala', 'wayanad').status).toBe(
      'national_applies',
    );
    expect(evaluateJurisdictionMatch(keralaRec, 'kerala', 'wayanad').status).toBe('state_only');
    expect(evaluateJurisdictionMatch(keralaRec, 'tamil-nadu', 'madurai').isMismatch).toBe(true);
    expect(evaluateJurisdictionMatch(balasoreRec, 'odisha', 'khordha').isMismatch).toBe(true);
    expect(evaluateJurisdictionMatch(balasoreRec, 'odisha', 'balasore').status).toBe('exact');
  });

  it('tracks changing advisories and hides archived notices by default', () => {
    const log = buildAdvisoryChangeLog(GUIDANCE_RECORDS);
    expect(log).toHaveLength(1);
    expect(log[0].previousVersion).toBe('v1');
    expect(log[0].currentVersion).toBe('v2');

    const defaultList = filterGuidanceRecords(
      GUIDANCE_RECORDS,
      { includeArchived: false },
      { sources: OFFICIAL_SOURCES, referenceDate: '2026-12-30' },
    );
    expect(defaultList.some((r) => r.id === 'rec-mohfw-info-v1')).toBe(false);

    const withArchived = filterGuidanceRecords(
      GUIDANCE_RECORDS,
      { includeArchived: true },
      { sources: OFFICIAL_SOURCES, referenceDate: '2026-12-30' },
    );
    expect(withArchived.some((r) => r.id === 'rec-mohfw-info-v1')).toBe(true);

    const metrics = buildSummaryMetrics(
      GUIDANCE_RECORDS,
      OFFICIAL_SOURCES,
      'kerala',
      'wayanad',
      '2026-12-30',
    );
    expect(metrics.archived).toBe(1);
    expect(metrics.stale).toBe(1);
    expect(metrics.unavailable).toBe(1);
    expect(metrics.mismatches).toBeGreaterThanOrEqual(2);
  });

  it('generates printable offline contact sheets without inventing district numbers', () => {
    const text = buildOfflineContactSheetText({
      selectedStateName: 'Kerala',
      selectedDistrictName: 'Wayanad',
      helplines: VERIFIED_OFFLINE_HELPLINES,
      officialPortalUrl: 'https://dhs.kerala.gov.in/?ref=tracking#top',
      referenceDate: '2026-12-30',
    });
    expect(text).toContain('Scope: Wayanad, Kerala');
    expect(text).toContain('112');
    expect(text).toContain('1075');
    expect(text).toContain('14416');
    expect(text).toContain('Not hardcoded in this tool');
    expect(text).toContain('https://dhs.kerala.gov.in/');
    expect(text).not.toContain('tracking');
  });

  it('blocks unsafe URLs, flags health data, and redacts personal identifiers', () => {
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://mohfw.gov.in/?token=abc#sec')).toBe('https://mohfw.gov.in/');
    expect(safeHelplineHref('14416')).toBe('tel:14416');
    expect(safeHelplineHref('javascript:112')).toBe('');

    expect(detectHealthDataEntry('I have fever and tested positive')).toBe(true);
    expect(detectHealthDataEntry('State portal updated circular date')).toBe(false);

    const redacted = redactUserText(
      'Call 9876543210 or mail user@example.org with ABHA-123456 and OTP 4455',
    );
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('ABHA-123456');
    expect(redacted).not.toContain('4455');

    const badHealthDraft = validateLocalNoticeCheck({
      recordId: 'rec-mohfw-info-v2',
      issueType: 'outdated_date',
      note: 'My cough and RT-PCR test result came positive today.',
      confirmedNoSensitiveHealthData: true,
    });
    expect(badHealthDraft.valid).toBe(false);
    expect(badHealthDraft.errors.note).toMatch(/Do not enter symptoms/i);

    const packet = buildLocalNoticeCheckPacket(
      {
        recordId: 'rec-mohfw-info-v2',
        issueType: 'outdated_date',
        note: 'Circular replaced; old contact 9876543210 removed from notice.',
      },
      GUIDANCE_RECORDS,
      OFFICIAL_SOURCES,
    );
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.redactedNote).not.toContain('9876543210');
    expect(packet.verifyAtOfficialUrl).toBe('https://mohfw.gov.in/');
  });
});
