import { describe, expect, it } from 'vitest';
import {
  DIRECTORY_META,
  DISRUPTION_NOTICES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildAvailabilityGuardrail,
  buildDirectoryAudit,
  buildLocalFlagPacket,
  buildPrintableNoticeBrief,
  evaluateNoticeFreshness,
  evaluateSourceFreshness,
  filterNotices,
  inspectOfficialLink,
  sortNotices,
} from './engine.js';
import {
  detectSensitiveRedactions,
  redactUserText,
  safeEmergencyTelHref,
  safeOfficialUrl,
} from './privacy.js';
import {
  FORBIDDEN_AVAILABILITY_FIELDS,
  isValidIsoDate,
  isValidIsoTimestamp,
  validateDirectoryDataset,
  validateDisruptionNotice,
  validateFlagDraft,
} from './schema.js';

describe('publicHospitalEmergencyDisruptionDirectory dataset & schema', () => {
  it('validates all bundled official sources and disruption notices cleanly', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      notices: DISRUPTION_NOTICES,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.noticeErrors).toEqual([]);
  });

  it('rejects notices that include inferred bed, doctor, medicine, or ambulance availability', () => {
    const base = { ...DISRUPTION_NOTICES[0] };
    for (const field of FORBIDDEN_AVAILABILITY_FIELDS) {
      const candidate = { ...base, [field]: 5 };
      const res = validateDisruptionNotice(candidate);
      expect(res.valid).toBe(false);
      expect(res.errors.some((e) => e.includes(field))).toBe(true);
    }
  });

  it('rejects conflicting notices without at least two referralConflicts', () => {
    const bad = {
      ...DISRUPTION_NOTICES[2],
      referralConflicts: [DISRUPTION_NOTICES[2].referralConflicts[0]],
    };
    const res = validateDisruptionNotice(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('referralConflicts'))).toBe(true);
  });

  it('rejects broken-link notices missing a fallbackSourceId', () => {
    const bad = {
      ...DISRUPTION_NOTICES[3],
      fallbackSourceId: '',
    };
    const res = validateDisruptionNotice(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('fallbackSourceId'))).toBe(true);
  });

  it('validates ISO dates and ISO timestamps strictly', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-30T11:30:00+05:30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30')).toBe(false);
    expect(isValidIsoTimestamp('not-a-timestamp')).toBe(false);
  });
});

describe('stale closure notices, conflicting referrals, and broken official links', () => {
  it('flags stale closure notices older than 48h and propagates stale linked sources', () => {
    const staleClosure = DISRUPTION_NOTICES.find((n) => n.id === 'ed-kerala-wayanad-02');
    const freshness = evaluateNoticeFreshness(staleClosure, {
      sources: OFFICIAL_SOURCES,
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(freshness.state).toBe('stale');
    expect(freshness.isStaleNotice).toBe(true);
    expect(freshness.isStaleClosure).toBe(true);
    expect(freshness.needsAttention).toBe(true);

    const incompleteWithStaleSource = DISRUPTION_NOTICES.find(
      (n) => n.id === 'ed-kerala-kozhikode-07',
    );
    const linked = evaluateNoticeFreshness(incompleteWithStaleSource, {
      sources: OFFICIAL_SOURCES,
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(linked.staleSourceCount).toBeGreaterThan(0);
    expect(linked.needsAttention).toBe(true);
  });

  it('detects conflicting referral directives', () => {
    const conflicting = DISRUPTION_NOTICES.find((n) => n.id === 'ed-odisha-balasore-03');
    const res = evaluateNoticeFreshness(conflicting, {
      sources: OFFICIAL_SOURCES,
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(res.hasConflictingReferrals).toBe(true);
    expect(res.needsAttention).toBe(true);
  });

  it('suppresses broken, unavailable, missing, and unsafe official links and returns verified fallback', () => {
    const fallback = OFFICIAL_SOURCES.find((s) => s.id === 'delhi-health');

    const broken = inspectOfficialLink(
      'https://health.delhi.gov.in/unavailable-sample-notice-404',
      'broken',
      fallback,
    );
    expect(broken.usable).toBe(false);
    expect(broken.state).toBe('broken');
    expect(broken.href).toBe('');
    expect(broken.fallback?.href).toBe('https://health.delhi.gov.in/');

    const unavailable = inspectOfficialLink('', 'unavailable', fallback);
    expect(unavailable.usable).toBe(false);
    expect(unavailable.state).toBe('unavailable');
    expect(unavailable.href).toBe('');

    const unsafe = inspectOfficialLink('javascript:alert(1)', 'ok', fallback);
    expect(unsafe.usable).toBe(false);
    expect(unsafe.state).toBe('unsafe');
    expect(unsafe.href).toBe('');

    const missing = inspectOfficialLink('   ', 'ok', fallback);
    expect(missing.usable).toBe(false);
    expect(missing.state).toBe('missing');

    const ok = inspectOfficialLink('https://mohfw.gov.in/?ref=123#top', 'ok', fallback);
    expect(ok.usable).toBe(true);
    expect(ok.href).toBe('https://mohfw.gov.in/');
  });

  it('marks archived official source older than SLA as stale', () => {
    const archived = OFFICIAL_SOURCES.find((s) => s.id === 'archived-mohfw-ref');
    const res = evaluateSourceFreshness(archived.lastVerifiedAt, {
      referenceDate: DIRECTORY_META.referenceDate,
      staleAfterDays: archived.freshnessSlaDays,
    });
    expect(res.state).toBe('stale');
    expect(res.ageDays).toBeGreaterThan(200);
  });
});

describe('filtering, sorting, audit, guardrail, and privacy helpers', () => {
  it('filters by district, facility type, attention state, and hides superseded', () => {
    expect(filterNotices(DISRUPTION_NOTICES, { districtId: 'pune' }).map((n) => n.id)).toEqual([
      'ed-maha-pune-01',
    ]);
    expect(
      filterNotices(DISRUPTION_NOTICES, { facilityType: 'community_health_centre' }).map(
        (n) => n.id,
      ),
    ).toEqual(['ed-odisha-balasore-03']);
    expect(filterNotices(DISRUPTION_NOTICES, { attention: 'stale' }).map((n) => n.id)).toContain(
      'ed-kerala-wayanad-02',
    );
    expect(
      filterNotices(DISRUPTION_NOTICES, { attention: 'conflicting' }).map((n) => n.id),
    ).toEqual(['ed-odisha-balasore-03']);
    expect(
      filterNotices(DISRUPTION_NOTICES, { attention: 'broken_link' }).map((n) => n.id),
    ).toEqual(expect.arrayContaining(['ed-delhi-central-04', 'ed-odisha-cuttack-06']));
    expect(
      filterNotices(DISRUPTION_NOTICES, { hideSuperseded: true }).some(
        (n) => n.status === 'superseded',
      ),
    ).toBe(false);
  });

  it('sorts high-risk notices first in severity_priority mode', () => {
    const sorted = sortNotices(DISRUPTION_NOTICES, 'severity_priority');
    expect(sorted[0].status).toBe('conflicting');
    expect(sorted[1].status).toBe('broken_link');
    expect(sorted[sorted.length - 1].status).toBe('superseded');
  });

  it('reports non-inference guardrail and accurate dataset audit counts', () => {
    const guardrail = buildAvailabilityGuardrail();
    expect(guardrail.policy).toBe('NEVER_INFER_LIVE_AVAILABILITY');
    expect(guardrail.items.map((i) => i.key)).toEqual([
      'beds',
      'doctors',
      'medicines',
      'ambulances',
    ]);

    const audit = buildDirectoryAudit(DISRUPTION_NOTICES, OFFICIAL_SOURCES);
    expect(audit.staleClosures).toBe(1);
    expect(audit.statusCounts.conflicting).toBe(1);
    expect(audit.brokenOrUnavailableLinks).toBe(2);
    expect(audit.staleSources).toBe(1);
  });

  it('omits broken URLs from printable brief and includes non-inference warning', () => {
    const brokenNotice = DISRUPTION_NOTICES.find((n) => n.id === 'ed-delhi-central-04');
    const brief = buildPrintableNoticeBrief(brokenNotice, OFFICIAL_SOURCES);
    expect(brief).not.toContain('unavailable-sample-notice-404');
    expect(brief).toContain('Verified Parent Portal: https://health.delhi.gov.in/');
    expect(brief).toContain('NOT tracked here');
    expect(brief).toContain('112');
  });

  it('redacts personal and health identifiers and enforces local-only flag packets', () => {
    const raw =
      'Patient phone 9876543210 email test@example.org Aadhaar 1234 5678 9012 ABHA-12345678 OTP 4567';
    const check = detectSensitiveRedactions(raw);
    expect(check.changed).toBe(true);
    expect(check.redacted).not.toContain('9876543210');
    expect(check.redacted).not.toContain('test@example.org');
    expect(check.redacted).not.toContain('1234 5678 9012');
    expect(check.redacted).not.toContain('ABHA-12345678');
    expect(check.redacted).not.toContain('4567');
    expect(redactUserText('<script>alert(1)</script>Notice outdated')).toBe('Notice outdated');

    const packet = buildLocalFlagPacket(
      {
        noticeId: 'ed-delhi-central-04',
        issueType: 'broken_link',
        description: 'Official PDF link is broken for MRN-99887766 and phone 9876543210.',
        officialUrl: 'https://health.delhi.gov.in/notices?token=secret',
      },
      DISRUPTION_NOTICES[3],
      OFFICIAL_SOURCES,
    );
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.description).not.toContain('MRN-99887766');
    expect(packet.description).not.toContain('9876543210');
    expect(packet.officialUrl).toBe('https://health.delhi.gov.in/notices');
    expect(packet.checksum).toMatch(/^[0-9a-f]{8}$/);

    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeEmergencyTelHref('112')).toBe('tel:112');
    expect(safeEmergencyTelHref('108')).toBe('tel:108');
    expect(safeEmergencyTelHref('javascript:112')).toBe('');

    const invalid = validateFlagDraft({ description: 'short', officialUrl: 'ftp://bad', privacyConfirmed: false });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.description).toBeTruthy();
    expect(invalid.fieldErrors.officialUrl).toBeTruthy();
    expect(invalid.fieldErrors.privacyConfirmed).toBeTruthy();
  });
});
