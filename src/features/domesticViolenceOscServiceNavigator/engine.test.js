import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  auditSources,
  buildSafeExportPayload,
  calculateChecklistProgress,
  evaluateSourceFreshness,
  filterSources,
  getSourceWithAudit,
  routeSupportPathways,
  validateAdminSourceDraft,
} from './engine.js';

describe('evaluateSourceFreshness & auditSources', () => {
  it('promotes a verified source older than 180 days to stale automatically', () => {
    const kerala = OFFICIAL_SOURCES.find((s) => s.id === 'src-kl-wcd');
    const result = evaluateSourceFreshness(kerala, '2026-12-29');
    expect(result.effectiveStatus).toBe('stale');
    expect(result.isStale).toBe(true);
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('flags future lastVerifiedDate as conflicting', () => {
    const result = evaluateSourceFreshness(
      {
        id: 'src-future',
        title: 'Future Source',
        url: 'https://wcd.gov.in/',
        lastVerifiedDate: '2027-02-01',
        dataStatus: 'verified',
      },
      '2026-12-29',
    );
    expect(result.effectiveStatus).toBe('conflicting');
  });

  it('downgrades verified source with non-official or http URL to unavailable', () => {
    const httpRes = evaluateSourceFreshness(
      { id: 'x', url: 'http://wcd.gov.in/', lastVerifiedDate: '2026-12-20', dataStatus: 'verified' },
      '2026-12-29',
    );
    expect(httpRes.effectiveStatus).toBe('unavailable');
    const nonGovRes = evaluateSourceFreshness(
      { id: 'y', url: 'https://example.com/', lastVerifiedDate: '2026-12-20', dataStatus: 'verified' },
      '2026-12-29',
    );
    expect(nonGovRes.effectiveStatus).toBe('unavailable');
  });

  it('handles missing/null source record safely', () => {
    expect(evaluateSourceFreshness(null).effectiveStatus).toBe('missing');
    expect(getSourceWithAudit('does-not-exist').audit.effectiveStatus).toBe('missing');
  });

  it('counts verified, stale, conflicting, expired, unavailable, and missing transparently', () => {
    const audit = auditSources(OFFICIAL_SOURCES, '2026-12-29');
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.verified).toBeGreaterThan(0);
    expect(audit.counts.stale).toBeGreaterThanOrEqual(1);
    expect(audit.counts.conflicting).toBeGreaterThanOrEqual(1);
    expect(audit.counts.expired).toBeGreaterThanOrEqual(1);
    expect(audit.counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(audit.counts.missing).toBeGreaterThanOrEqual(1);
  });

  it('filters audited sources by query, status, and jurisdiction', () => {
    const audit = auditSources(OFFICIAL_SOURCES, '2026-12-29');
    expect(filterSources(audit.evaluated, { status: 'expired' }).map((s) => s.id)).toContain('src-swadhar-legacy');
    expect(filterSources(audit.evaluated, { jurisdiction: 'Maharashtra' }).map((s) => s.id)).toContain('src-mh-wcd');
    expect(filterSources(audit.evaluated, { query: 'nalsa' }).map((s) => s.id)).toContain('src-nalsa');
    expect(filterSources(audit.evaluated, { query: 'zzzz-no-match' })).toHaveLength(0);
    expect(filterSources(null)).toEqual([]);
  });
});

describe('routeSupportPathways', () => {
  it('routes immediate danger with minor and rural context to all appropriate helplines and warnings', () => {
    const res = routeSupportPathways({
      stateId: 'rajasthan',
      urgency: 'immediate_danger',
      callerContext: 'minor_or_with_children',
      areaType: 'rural_or_block',
      evidenceRisk: 'shared_device_risk',
      supportNeeds: ['one_stop_centre', 'emergency_shelter', 'legal_aid', 'cyber_harassment', 'medical_aid', 'protection_order'],
    });
    expect(res.ok).toBe(true);
    const warningCodes = res.warnings.map((w) => w.code);
    expect(warningCodes).toContain('IMMEDIATE_DANGER');
    expect(warningCodes).toContain('MINOR_SAFEGUARD');
    expect(warningCodes).toContain('RURAL_TRANSIT_LIMIT');
    expect(warningCodes).toContain('SHARED_DEVICE');

    const numbers = res.helplines.map((h) => h.number);
    expect(numbers).toEqual(expect.arrayContaining(['112', '181', '1098', '15100', '1930']));
    expect(res.followUpSteps.length).toBeGreaterThanOrEqual(6);
  });

  it('surfaces state-specific caveats for Delhi (conflicting), Kerala (stale), UP (unavailable), and central fallback (missing)', () => {
    const base = {
      urgency: 'planning_or_info',
      callerContext: 'self_adult_woman',
      areaType: 'urban_district_hq',
      supportNeeds: ['one_stop_centre'],
    };

    const delhi = routeSupportPathways({ ...base, stateId: 'delhi' });
    expect(delhi.profile.dataStatus).toBe('conflicting');
    expect(delhi.warnings.some((w) => w.code === 'SOURCE_CONFLICTING')).toBe(true);

    const kerala = routeSupportPathways({ ...base, stateId: 'kerala' });
    expect(kerala.warnings.some((w) => w.code === 'SOURCE_STALE')).toBe(true);

    const up = routeSupportPathways({ ...base, stateId: 'uttar_pradesh' });
    expect(up.profile.dataStatus).toBe('unavailable');
    expect(up.warnings.some((w) => w.code === 'SOURCE_UNAVAILABLE')).toBe(true);

    const fallback = routeSupportPathways({ ...base, stateId: 'other_state_ut' });
    expect(fallback.profile.dataStatus).toBe('missing');
    expect(fallback.warnings.some((w) => w.code === 'SOURCE_MISSING')).toBe(true);
  });

  it('rejects invalid state, missing support needs, invalid urgency, and non-object intake', () => {
    expect(routeSupportPathways(null).ok).toBe(false);
    expect(
      routeSupportPathways({
        stateId: 'nonexistent',
        urgency: 'bad',
        callerContext: 'bad',
        areaType: 'bad',
        supportNeeds: [],
      }),
    ).toMatchObject({
      ok: false,
      errors: expect.objectContaining({
        stateId: expect.any(String),
        urgency: expect.any(String),
        callerContext: expect.any(String),
        areaType: expect.any(String),
        supportNeeds: expect.any(String),
      }),
    });

    expect(
      routeSupportPathways({
        stateId: STATE_PROFILES[0].id,
        urgency: 'planning_or_info',
        callerContext: 'self_adult_woman',
        supportNeeds: ['unknown_need'],
      }).ok,
    ).toBe(false);
  });
});

describe('checklist progress & safe export', () => {
  it('calculates progress accurately and strips disallowed keys from export', () => {
    const progress = calculateChecklistProgress({ 'doc-safety-note': true, 'doc-dir-copy': true });
    expect(progress.completed).toBe(2);
    expect(progress.total).toBeGreaterThan(2);
    expect(progress.percent).toBe(Math.round((2 / progress.total) * 100));

    const payload = buildSafeExportPayload({
      intake: {
        stateId: 'maharashtra',
        urgency: 'planning_or_info',
        callerContext: 'self_adult_woman',
        areaType: 'urban_district_hq',
        supportNeeds: ['one_stop_centre', 'legal_aid'],
        incidentNarrative: 'MUST NOT APPEAR',
        survivorName: 'Jane Doe',
      },
      checkedChecklist: { 'doc-safety-note': true },
    });
    expect(JSON.stringify(payload)).not.toContain('MUST NOT APPEAR');
    expect(JSON.stringify(payload)).not.toContain('Jane Doe');
    expect(payload.checklistProgress.completed).toBe(1);
  });
});

describe('validateAdminSourceDraft', () => {
  it('accepts a valid official HTTPS .gov.in source draft', () => {
    const res = validateAdminSourceDraft(
      JSON.stringify({
        id: 'src-test-state',
        title: 'Test State WCD Portal',
        authority: 'State WCD',
        jurisdiction: 'Test State',
        tier: 'state',
        url: 'https://wcd.gov.in/?utm=123',
        ruleVersion: 'TEST-2026',
        lastVerifiedDate: '2026-12-20',
        dataStatus: 'verified',
        dataKind: 'official_reference',
        coverageNote: 'Covers OSC notifications.',
      }),
      '2026-12-29',
    );
    expect(res.valid).toBe(true);
    expect(res.sanitizedDraft.url).toBe('https://wcd.gov.in/');
    expect(res.freshness.effectiveStatus).toBe('verified');
  });

  it('rejects empty text, malformed JSON, non-gov URLs, and invalid dates', () => {
    expect(validateAdminSourceDraft('').valid).toBe(false);
    expect(validateAdminSourceDraft('{bad json').valid).toBe(false);
    const bad = validateAdminSourceDraft(
      JSON.stringify({
        id: 'BAD ID',
        title: '',
        authority: 'Test',
        jurisdiction: 'Test',
        url: 'https://untrusted.example.com/',
        ruleVersion: 'V1',
        lastVerifiedDate: '2026-02-30',
        dataStatus: 'verified',
      }),
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('warns and redacts accidental PII inside admin drafts', () => {
    const res = validateAdminSourceDraft(
      JSON.stringify({
        id: 'src-pii-draft',
        title: 'Desk contact 9876543210 test@example.com',
        authority: 'State WCD',
        jurisdiction: 'Maharashtra',
        tier: 'state',
        url: 'https://womenchild.maharashtra.gov.in/',
        ruleVersion: 'MH-2026',
        lastVerifiedDate: '2026-03-01',
        dataStatus: 'verified',
        coverageNote: 'Aadhaar 1234 5678 9012',
        incidentNarrative: 'Should be stripped',
      }),
      '2026-12-29',
    );
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(res.sanitizedDraft)).not.toContain('9876543210');
    expect(JSON.stringify(res.sanitizedDraft)).not.toContain('test@example.com');
    expect(JSON.stringify(res.sanitizedDraft)).not.toContain('1234 5678 9012');
    expect(JSON.stringify(res.sanitizedDraft)).not.toContain('Should be stripped');
  });
});
