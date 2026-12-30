import { describe, expect, it, beforeEach } from 'vitest';
import {
  DEFAULT_REFERENCE_TIME,
  INITIAL_OFFICIAL_ALERTS,
  INITIAL_SUSPICIOUS_REPORTS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  ALERT_LIFECYCLE_STATES,
  AUTHORITY_TIERS,
  SOURCE_AVAILABILITY,
  VERIFICATION_VERDICTS,
  analyzeNoticeUrl,
  isValidCalendarDate,
  parseZonedIsoTimestamp,
  validateDatasetIntegrity,
  validateVerifySubmission,
} from './schema.js';
import {
  buildVerificationBriefText,
  createSuspiciousReport,
  detectAuthorityConflicts,
  evaluateAlertDataset,
  verifyCirculatingNotice,
} from './verificationEngine.js';
import {
  defangUrlForDisplay,
  detectSensitiveRedactions,
  extractUrlsFromText,
  safeOfficialSourceUrl,
} from './privacy.js';
import {
  clearLocalReportsState,
  loadLocalReportsState,
  saveLocalReportsState,
} from './storage.js';

describe('schema, URL security, and privacy helpers (#8031)', () => {
  it('validates the default catalog with zero integrity errors', () => {
    const result = validateDatasetIntegrity(OFFICIAL_SOURCES, INITIAL_OFFICIAL_ALERTS);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('detects supersession cycles and missing replacement references', () => {
    const broken = [
      {
        ...INITIAL_OFFICIAL_ALERTS[0],
        id: 'cyc-a',
        supersedesId: 'cyc-b',
        supersededById: 'cyc-b',
      },
      {
        ...INITIAL_OFFICIAL_ALERTS[0],
        id: 'cyc-b',
        supersedesId: 'cyc-a',
        supersededById: 'cyc-a',
      },
      {
        ...INITIAL_OFFICIAL_ALERTS[0],
        id: 'missing-ref',
        supersedesId: null,
        supersededById: 'non-existent-id',
      },
    ];
    const result = validateDatasetIntegrity(OFFICIAL_SOURCES, broken);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes('cycle'))).toBe(true);
    expect(result.issues.some((i) => i.includes('non-existent-id'))).toBe(true);
  });

  it('validates calendar dates and rejects naive timestamps lacking timezone offsets', () => {
    expect(isValidCalendarDate('2026-12-30')).toBe(true);
    expect(isValidCalendarDate('2026-02-30')).toBe(false);

    const naive = parseZonedIsoTimestamp('2026-12-30T14:00:00');
    expect(naive.valid).toBe(false);
    expect(naive.reason).toBe('timezone_missing');

    const ist = parseZonedIsoTimestamp('2026-12-30T00:15:00+05:30');
    const utc = parseZonedIsoTimestamp('2026-12-29T18:45:00Z');
    expect(ist.valid).toBe(true);
    expect(utc.valid).toBe(true);
    expect(ist.ms).toBe(utc.ms);
  });

  it('detects forged, spoofed, shortened, insecure, and mismatched URLs', () => {
    expect(
      analyzeNoticeUrl('https://sachet.ndma.gov.in/alerts', OFFICIAL_SOURCES, 'SACHET / NDMA').status
    ).toBe('official');

    expect(
      analyzeNoticeUrl('https://sachet.ndma.gov.in.alert-check.xyz/evac', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('javascript:alert(1)', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('data:text/html,<script>alert(1)</script>', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('https://sachet.ndma.gov.in@evil.example/alert', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('http://203.0.113.10/alert', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('https://xn--ndm-8qa.gov.in/', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('https://ndma.gov.in\t/spoof', OFFICIAL_SOURCES).status
    ).toBe('forged');

    expect(
      analyzeNoticeUrl('https://bit.ly/fake-flood-alert', OFFICIAL_SOURCES).status
    ).toBe('suspicious');

    expect(
      analyzeNoticeUrl('http://mausam.imd.gov.in/', OFFICIAL_SOURCES, 'IMD').status
    ).toBe('suspicious');

    const mismatch = analyzeNoticeUrl('https://mausam.imd.gov.in/', OFFICIAL_SOURCES, 'OSDMA');
    expect(mismatch.status).toBe('suspicious');
    expect(mismatch.reasonCodes).toContain('authority_host_mismatch');

    expect(
      analyzeNoticeUrl('https://other-agency.gov.in/notice', OFFICIAL_SOURCES).status
    ).toBe('unverified_gov');

    expect(
      analyzeNoticeUrl('https://community-alert-portal.example.org/', OFFICIAL_SOURCES).status
    ).toBe('suspicious');
  });

  it('redacts sensitive data, strips query/fragments, extracts and defangs URLs', () => {
    const sample =
      'Call +91 9876543210 or mail user@example.org Aadhaar 1234 5678 9012 PAN ABCDE1234F OTP: 482910 Ref SRV-123456 26.1445, 91.7362 <script>alert(1)</script>';
    const check = detectSensitiveRedactions(sample);
    expect(check.changed).toBe(true);
    expect(check.redacted).not.toContain('9876543210');
    expect(check.redacted).not.toContain('user@example.org');
    expect(check.redacted).not.toContain('1234 5678 9012');
    expect(check.redacted).not.toContain('ABCDE1234F');
    expect(check.redacted).not.toContain('482910');
    expect(check.redacted).not.toContain('SRV-123456');
    expect(check.redacted).not.toContain('26.1445');
    expect(check.redacted).not.toContain('<script>');

    expect(safeOfficialSourceUrl('https://sachet.ndma.gov.in/alert?token=secret#top')).toBe(
      'https://sachet.ndma.gov.in/alert'
    );
    expect(safeOfficialSourceUrl('javascript:alert(1)')).toBe('');
    expect(defangUrlForDisplay('https://sachet.ndma.gov.in.evil.xyz/a')).toBe(
      'hxxps[://]sachet[.]ndma[.]gov[.]in[.]evil[.]xyz/a'
    );
    expect(
      extractUrlsFromText('Check bit.ly/xyz123 or https://example.xyz/a?b=1!')
    ).toEqual(['bit.ly/xyz123', 'https://example.xyz/a?b=1']);
  });

  it('validates verify submission inputs', () => {
    expect(validateVerifySubmission({}).valid).toBe(false);
    expect(validateVerifySubmission({ noticeText: 'hi' }).valid).toBe(false);
    expect(
      validateVerifySubmission({ noticeText: 'Flood warning', claimedIssueTime: 'yesterday' }).valid
    ).toBe(false);
    expect(
      validateVerifySubmission({
        noticeText: 'Flood warning',
        claimedIssueTime: '2026-12-30T09:00:00+05:30',
      }).valid
    ).toBe(true);
  });
});

describe('verificationEngine lifecycle, duplicates, conflicts, and verdicts (#8031)', () => {
  const dataset = evaluateAlertDataset(OFFICIAL_SOURCES, INITIAL_OFFICIAL_ALERTS, {
    referenceTime: DEFAULT_REFERENCE_TIME,
  });

  it('handles UTC/IST expiry boundaries and blocks auto-expiry without sourceCondition or timezone', () => {
    const beforeExpiry = evaluateAlertDataset(OFFICIAL_SOURCES, INITIAL_OFFICIAL_ALERTS, {
      referenceTime: '2026-12-30T00:14:59+05:30',
    });
    const atExactUtc = evaluateAlertDataset(OFFICIAL_SOURCES, INITIAL_OFFICIAL_ALERTS, {
      referenceTime: '2026-12-29T18:45:00Z',
    });

    const marineBefore = beforeExpiry.alerts.find((a) => a.id === 'demo-alert-incois-wave-expired-v1');
    const marineExact = atExactUtc.alerts.find((a) => a.id === 'demo-alert-incois-wave-expired-v1');
    expect(marineBefore.lifecycleState).toBe(ALERT_LIFECYCLE_STATES.ACTIVE);
    expect(marineExact.lifecycleState).toBe(ALERT_LIFECYCLE_STATES.EXPIRED);

    const noCondition = dataset.alerts.find((a) => a.id === 'demo-alert-ndma-nocondition-v1');
    expect(noCondition.lifecycleState).toBe(ALERT_LIFECYCLE_STATES.UNVERIFIED);
    expect(noCondition.autoExpiryBlocked).toBe(true);

    const naiveTz = dataset.alerts.find((a) => a.id === 'demo-alert-mha-naive-tz-v1');
    expect(naiveTz.lifecycleState).toBe(ALERT_LIFECYCLE_STATES.UNVERIFIED);
    expect(naiveTz.autoExpiryBlocked).toBe(true);
    expect(naiveTz.flags).toContain('timezone_ambiguous');

    const staleUnavail = dataset.alerts.find((a) => a.id === 'demo-alert-ksdma-stale-unavail-v1');
    expect(staleUnavail.lifecycleState).toBe(ALERT_LIFECYCLE_STATES.UNVERIFIED);
    expect(staleUnavail.isStale).toBe(true);
    expect(staleUnavail.sourceUnavailable).toBe(true);
  });

  it('detects duplicate mirrored alerts without flagging linked revisions', () => {
    expect(dataset.duplicateGroups.length).toBeGreaterThanOrEqual(1);
    const dupGroup = dataset.duplicateGroups.find((g) =>
      g.memberIds.includes('demo-alert-imd-rain-v1')
    );
    expect(dupGroup).toBeTruthy();
    expect(dupGroup.memberIds).toContain('demo-alert-imd-rain-dup-copy');

    const rev1 = dataset.alerts.find((a) => a.id === 'demo-alert-sachet-flood-v1');
    const rev2 = dataset.alerts.find((a) => a.id === 'demo-alert-sachet-flood-v2');
    expect(rev1.duplicateOfIds).not.toContain(rev2.id);
    expect(rev2.duplicateOfIds).not.toContain(rev1.id);
  });

  it('detects conflicting authority statements and reports tier/recency tension', () => {
    expect(dataset.conflicts.length).toBe(1);
    const conflict = dataset.conflicts[0];
    expect(conflict.tierRecencyTension).toBe(true);
    expect(conflict.highestTierAlertId).toBe('demo-alert-cwc-basin-conflict-v1');
    expect(conflict.newestAlertId).toBe('demo-alert-asdma-basin-conflict-v1');

    // Equal-tier disagreement check
    const equalTier = detectAuthorityConflicts([
      {
        id: 'eq-1',
        lifecycleState: ALERT_LIFECYCLE_STATES.ACTIVE,
        jurisdictionCode: 'IN-OD',
        jurisdiction: 'Odisha',
        hazardType: 'Cyclone',
        sourceId: 'src-a',
        sourceShortName: 'Auth A',
        authorityTier: AUTHORITY_TIERS.STATE,
        severity: 'high',
        actionCode: 'evacuate',
        issueTime: '2026-12-30T10:00:00+05:30',
      },
      {
        id: 'eq-2',
        lifecycleState: ALERT_LIFECYCLE_STATES.ACTIVE,
        jurisdictionCode: 'IN-OD',
        jurisdiction: 'Odisha',
        hazardType: 'Cyclone',
        sourceId: 'src-b',
        sourceShortName: 'Auth B',
        authorityTier: AUTHORITY_TIERS.STATE,
        severity: 'moderate',
        actionCode: 'monitor',
        issueTime: '2026-12-30T10:30:00+05:30',
      },
    ]);
    expect(equalTier[0].equalTierConflict).toBe(true);
  });

  it('never authenticates a forwarded screenshot even with matching text and official URL', () => {
    const result = verifyCirculatingNotice(
      {
        noticeText: 'Heavy rainfall advisory for Odisha coastal belt',
        claimedAuthority: 'IMD',
        sourceUrl: 'https://mausam.imd.gov.in/',
        jurisdiction: 'IN-OD',
        channel: 'screenshot_only',
        screenshotOnly: true,
      },
      dataset,
      INITIAL_SUSPICIOUS_REPORTS
    );
    expect(result.ok).toBe(true);
    expect(result.verdict).toBe(VERIFICATION_VERDICTS.CANNOT_AUTHENTICATE_SCREENSHOT);
    expect(result.authenticated).toBe(false);
    expect(result.uncertaintyLevel).toBe('high');
  });

  it('prioritizes forged embedded links over text similarity', () => {
    const result = verifyCirculatingNotice(
      {
        noticeText:
          'Heavy rainfall advisory for Odisha coastal belt check https://sachet.ndma.gov.in.fake.xyz/login',
        claimedAuthority: 'IMD',
        channel: 'whatsapp_forward',
      },
      dataset,
      INITIAL_SUSPICIOUS_REPORTS
    );
    expect(result.ok).toBe(true);
    expect(result.verdict).toBe(VERIFICATION_VERDICTS.FORGED_OR_UNTRUSTED_LINK);
    expect(result.authenticated).toBe(false);
    expect(result.urlAnalysis.defangedUrl).toContain('hxxps[://]');
  });

  it('distinguishes active match, expired warning, revised notice, withdrawn notice, conflict, stale source, and no match', () => {
    const active = verifyCirculatingNotice(
      {
        noticeText:
          'Heavy rainfall advisory for Odisha coastal belt monitor official IMD bulletins',
        claimedAuthority: 'IMD',
        sourceUrl: 'https://mausam.imd.gov.in/',
        jurisdiction: 'IN-OD',
        channel: 'official_portal',
      },
      dataset
    );
    expect(active.verdict).toBe(VERIFICATION_VERDICTS.MATCHES_OFFICIAL);
    expect(active.authenticated).toBe(false); // illustrative_demo is never falsely certified as live

    const expired = verifyCirculatingNotice(
      {
        noticeText: 'High-wave caution along east coast marine zone',
        claimedAuthority: 'INCOIS',
        sourceUrl: 'https://incois.gov.in/',
      },
      dataset
    );
    expect(expired.verdict).toBe(VERIFICATION_VERDICTS.EXPIRED_WARNING);

    const revised = verifyCirculatingNotice(
      {
        noticeText:
          'Urban waterlogging advisory Kamrup Metropolitan Revision 1 moderate urban waterlogging',
        claimedAuthority: 'SACHET',
        sourceUrl: 'https://sachet.ndma.gov.in/',
      },
      dataset
    );
    expect(revised.verdict).toBe(VERIFICATION_VERDICTS.REVISED_OR_SUPERSEDED);
    expect(revised.latestRevision?.id).toBe('demo-alert-sachet-flood-v2');

    const withdrawn = verifyCirculatingNotice(
      {
        noticeText: 'Temporary strong-wind advisory across Odisha',
        claimedAuthority: 'OSDMA',
        sourceUrl: 'https://www.osdma.org/emergency-contacts/',
      },
      dataset
    );
    expect(withdrawn.verdict).toBe(VERIFICATION_VERDICTS.WITHDRAWN_NOTICE);

    const conflict = verifyCirculatingNotice(
      {
        noticeText: 'Lower basin river-flood warning move from embankments',
        claimedAuthority: 'CWC',
        sourceUrl: 'https://cwc.gov.in/',
      },
      dataset
    );
    expect(conflict.verdict).toBe(VERIFICATION_VERDICTS.CONFLICTING_AUTHORITY);
    expect(conflict.conflicts.length).toBe(1);

    const stale = verifyCirculatingNotice(
      {
        noticeText: 'Hill-slope safety watch stale source unavailable',
        claimedAuthority: 'KSDMA',
        sourceUrl: 'https://sdma.kerala.gov.in/',
      },
      dataset
    );
    expect(stale.verdict).toBe(VERIFICATION_VERDICTS.STALE_OR_UNAVAILABLE_SOURCE);

    const noMatch = verifyCirculatingNotice(
      {
        noticeText: 'Unrelated local festival traffic notice for tomorrow morning',
        channel: 'sms_text',
      },
      dataset
    );
    expect(noMatch.verdict).toBe(VERIFICATION_VERDICTS.UNVERIFIED_NO_MATCH);
    expect(noMatch.explanation).toContain('does NOT prove a real emergency is false');

    const brief = buildVerificationBriefText(revised, DEFAULT_REFERENCE_TIME);
    expect(brief).toContain('NOT AN OFFICIAL GOVERNMENT ALERT FEED');
    expect(brief).toContain('demo-alert-sachet-flood-v2');
  });

  it('keeps official_reference alerts authenticated when active, verified, and unconflicted', () => {
    const liveEval = evaluateAlertDataset(
      OFFICIAL_SOURCES,
      [
        {
          ...INITIAL_OFFICIAL_ALERTS[0],
          id: 'ref-live-1',
          dataKind: 'official_reference',
          sourceAvailability: SOURCE_AVAILABILITY.AVAILABLE,
        },
      ],
      { referenceTime: DEFAULT_REFERENCE_TIME }
    );
    const res = verifyCirculatingNotice(
      {
        noticeText: 'Heavy rainfall advisory for Odisha coastal belt',
        claimedAuthority: 'IMD',
        sourceUrl: 'https://mausam.imd.gov.in/',
        jurisdiction: 'IN-OD',
        channel: 'official_portal',
      },
      liveEval
    );
    expect(res.verdict).toBe(VERIFICATION_VERDICTS.MATCHES_OFFICIAL);
    expect(res.authenticated).toBe(true);
  });
});

describe('suspicious reporting, duplicate detection, and storage (#8031)', () => {
  beforeEach(() => {
    clearLocalReportsState();
  });

  it('validates, redacts PII, defangs links, and detects duplicate reports', () => {
    const invalid = createSuspiciousReport(
      { summary: 'short', jurisdiction: '', observedDate: 'bad', reasons: [] },
      [],
      OFFICIAL_SOURCES
    );
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.summary).toBeTruthy();
    expect(invalid.errors.jurisdiction).toBeTruthy();
    expect(invalid.errors.observedDate).toBeTruthy();
    expect(invalid.errors.reasons).toBeTruthy();

    const first = createSuspiciousReport(
      {
        summary:
          'Fake evacuation forward sent from 9876543210 claiming NDMA closed all bridges tonight.',
        claimedAuthority: 'NDMA',
        jurisdiction: 'Odisha',
        suspiciousUrl: 'https://ndma-gov-in.xyz/evac',
        channel: 'whatsapp_forward',
        observedDate: '2026-12-30',
        reasons: ['forged_link', 'impersonated_authority'],
      },
      INITIAL_SUSPICIOUS_REPORTS,
      OFFICIAL_SOURCES
    );
    expect(first.ok).toBe(true);
    expect(first.redactionApplied).toBe(true);
    expect(first.report.summary).not.toContain('9876543210');
    expect(first.report.defangedUrl).toBe('hxxps[://]ndma-gov-in[.]xyz/evac');
    expect(first.report.urlRiskStatus).toBe('forged');
    expect(first.report.storageScope).toBe('NOT_PUBLISHED_LOCAL_ONLY');

    const dup = createSuspiciousReport(
      {
        summary:
          'URGENT: Fake evacuation forward sent from 9123456789 claiming NDMA closed all bridges tonight.',
        claimedAuthority: 'NDMA',
        jurisdiction: 'Odisha',
        suspiciousUrl: 'https://ndma-gov-in.xyz/evac',
        channel: 'social_media',
        observedDate: '2026-12-30',
        reasons: ['forged_link'],
      },
      first.reports,
      OFFICIAL_SOURCES
    );
    expect(dup.ok).toBe(true);
    expect(dup.duplicateDetected).toBe(true);
    expect(dup.duplicateOfId).toBe(first.report.id);
    const rootAfter = dup.reports.find((r) => r.id === first.report.id);
    expect(rootAfter.duplicateCount).toBe(2);
  });

  it('persists and resets reports safely in memory fallback environment', () => {
    const sample = [
      {
        ...INITIAL_SUSPICIOUS_REPORTS[0],
        id: 'rpt-save-1',
        summary: 'Saved report contact 9876543210 redacted',
      },
    ];
    const saved = saveLocalReportsState(sample);
    expect(saved.saved).toBe(true);
    const loaded = loadLocalReportsState();
    expect(loaded.reports).toHaveLength(1);
    expect(loaded.reports[0].summary).not.toContain('9876543210');

    clearLocalReportsState();
    const afterClear = loadLocalReportsState();
    expect(afterClear.reports.length).toBe(INITIAL_SUSPICIOUS_REPORTS.length);
  });
});
