import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  SOURCE_CATALOG,
  STATE_PROFILES,
  TRANSPORT_MODES,
} from './catalog.js';
import {
  buildIncorrectInfoReportDraft,
  buildPreparationPacketJson,
  buildPreparationPacketText,
  evaluateSourceFreshness,
  filterSources,
  resolveJurisdictionRoute,
  validatePreparationForm,
} from './engine.js';
import {
  detectSensitivePatterns,
  redactSensitiveText,
  sanitizeFilenamePart,
  sanitizeOfficialUrl,
  stripToPublicSummary,
} from './privacy.js';

describe('catalog integrity', () => {
  it('contains only valid https:// URLs or explicit null for unavailable records', () => {
    SOURCE_CATALOG.forEach((source) => {
      if (source.url === null) {
        expect(source.explicitStatus).toBe('unavailable');
      } else {
        expect(sanitizeOfficialUrl(source.url)).toBe(source.url);
      }
      expect(source.issuingAuthority).toBeTruthy();
      expect(source.applicableGeography).toBeTruthy();
      expect(source.ruleVersion).toBeTruthy();
      expect(source.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it('includes an explicit fallback profile and unique state/mode IDs', () => {
    const stateIds = STATE_PROFILES.map((s) => s.id);
    const modeIds = TRANSPORT_MODES.map((m) => m.id);
    expect(new Set(stateIds).size).toBe(stateIds.length);
    expect(new Set(modeIds).size).toBe(modeIds.length);
    expect(STATE_PROFILES.some((s) => s.id === 'other_state' && s.isFallback)).toBe(true);
  });
});

describe('evaluateSourceFreshness edge cases', () => {
  it('classifies active, due_soon, stale, outdated, conflicting, unverified, and unavailable states', () => {
    expect(
      evaluateSourceFreshness(
        {
          url: 'https://accessibleindia.gov.in/',
          lastVerified: '2026-12-20',
          maxAgeDays: 180,
          explicitStatus: 'active',
        },
        '2026-12-29',
      ).status,
    ).toBe('active');

    expect(
      evaluateSourceFreshness(
        {
          url: 'https://accessibleindia.gov.in/',
          lastVerified: '2026-07-20',
          maxAgeDays: 180,
          explicitStatus: 'active',
        },
        '2026-12-29',
      ).status,
    ).toBe('due_soon');

    expect(
      evaluateSourceFreshness(
        {
          url: 'https://accessibleindia.gov.in/',
          lastVerified: '2026-01-01',
          maxAgeDays: 180,
          explicitStatus: 'active',
        },
        '2026-12-29',
      ).status,
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        {
          url: 'https://mohua.gov.in/',
          lastVerified: '2024-06-15',
          explicitStatus: 'outdated',
        },
        '2026-12-29',
      ).status,
    ).toBe('outdated');

    expect(
      evaluateSourceFreshness(
        {
          url: 'https://mohua.gov.in/',
          lastVerified: '2026-12-20',
          explicitStatus: 'conflicting',
        },
        '2026-12-29',
      ).status,
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        {
          url: null,
          lastVerified: '2026-12-29',
          explicitStatus: 'unavailable',
        },
        '2026-12-29',
      ).status,
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        {
          url: 'http://insecure.gov.in/',
          lastVerified: '2026-12-29',
          explicitStatus: 'active',
        },
        '2026-12-29',
      ).status,
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        {
          url: 'https://depwd.gov.in/',
          lastVerified: '2027-02-01',
          explicitStatus: 'active',
        },
        '2026-12-29',
      ).status,
    ).toBe('unverified');

    expect(
      evaluateSourceFreshness(
        {
          url: 'https://depwd.gov.in/',
          lastVerified: 'invalid-date',
          explicitStatus: 'active',
        },
        '2026-12-29',
      ).status,
    ).toBe('unverified');

    expect(evaluateSourceFreshness(null).status).toBe('unavailable');
  });
});

describe('resolveJurisdictionRoute variations', () => {
  it('isolates state-specific city bus sources between Delhi and Maharashtra', () => {
    const delhi = resolveJurisdictionRoute({ stateId: 'delhi', modeId: 'city_bus' });
    const mh = resolveJurisdictionRoute({ stateId: 'maharashtra', modeId: 'city_bus' });

    const delhiIds = delhi.sources.map((s) => s.id);
    const mhIds = mh.sources.map((s) => s.id);

    expect(delhiIds).toContain('delhi-dtc');
    expect(delhiIds).not.toContain('mh-bmc-best');
    expect(mhIds).toContain('mh-bmc-best');
    expect(mhIds).not.toContain('delhi-dtc');
    expect(delhi.isCentralMode).toBe(false);
  });

  it('routes Indian Railways and Aviation onto the Central track regardless of state', () => {
    const rail = resolveJurisdictionRoute({ stateId: 'karnataka', modeId: 'railways' });
    expect(rail.isCentralMode).toBe(true);
    expect(rail.primaryAuthority.title).toContain('RailMadad');
    expect(rail.sources.some((s) => s.id === 'railmadad-portal')).toBe(true);
    expect(rail.sources.some((s) => s.id === 'ka-bmtc')).toBe(false);
    expect(rail.escalationPath.some((step) => step.authority.includes('CCPD'))).toBe(true);

    const air = resolveJurisdictionRoute({ stateId: 'tamil_nadu', modeId: 'aviation' });
    expect(air.isCentralMode).toBe(true);
    expect(air.primaryAuthority.title).toContain('AirSewa');
    expect(air.sources.some((s) => s.id === 'dgca-car-portal')).toBe(true);
    expect(air.sources.some((s) => s.id === 'tn-mtc')).toBe(false);
  });

  it('handles the Kolkata Metro central Indian Railways zone exception', () => {
    const wbMetro = resolveJurisdictionRoute({ stateId: 'west_bengal', modeId: 'metro_rail' });
    expect(wbMetro.isCentralMode).toBe(true);
    expect(wbMetro.primaryAuthority.title).toContain('Kolkata Metro');
    expect(wbMetro.warnings.some((w) => w.id === 'kolkata-metro-exception')).toBe(true);

    const kaMetro = resolveJurisdictionRoute({ stateId: 'karnataka', modeId: 'metro_rail' });
    expect(kaMetro.isCentralMode).toBe(false);
    expect(kaMetro.primaryAuthority.title).toContain('BMRCL');
  });

  it('warns explicitly for fallback states, rural blocks, and cantonments', () => {
    const fallback = resolveJurisdictionRoute({
      stateId: 'other_state',
      modeId: 'city_bus',
      localBodyType: 'rural_block',
    });
    expect(fallback.isFallbackState).toBe(true);
    expect(fallback.warnings.some((w) => w.id === 'fallback-state')).toBe(true);
    expect(fallback.warnings.some((w) => w.id === 'rural-split')).toBe(true);

    const cant = resolveJurisdictionRoute({
      stateId: 'delhi',
      modeId: 'last_mile',
      localBodyType: 'cantonment_special',
    });
    expect(cant.warnings.some((w) => w.id === 'cantonment-split')).toBe(true);
  });

  it('filters sources accurately and returns empty array for unmatched queries', () => {
    const railOnly = filterSources(SOURCE_CATALOG, { modeFilter: 'aviation' }, DEFAULT_REFERENCE_DATE);
    expect(railOnly.length).toBeGreaterThanOrEqual(2);
    expect(railOnly.every((s) => s.modes.includes('aviation'))).toBe(true);

    const none = filterSources(SOURCE_CATALOG, { query: 'zzz-no-such-transport-agency-zzz' });
    expect(none).toEqual([]);
  });
});

describe('privacy safeguards & URL sanitization', () => {
  it('accepts only clean https:// URLs and rejects unsafe schemes or credentials', () => {
    expect(sanitizeOfficialUrl('https://accessibleindia.gov.in/')).toBe('https://accessibleindia.gov.in/');
    expect(sanitizeOfficialUrl('http://accessibleindia.gov.in/')).toBeNull();
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeOfficialUrl('https://user:pass@accessibleindia.gov.in/')).toBeNull();
    expect(sanitizeOfficialUrl('/relative/path')).toBeNull();
    expect(sanitizeOfficialUrl('')).toBeNull();
  });

  it('detects and redacts sensitive transport and identity identifiers', () => {
    const sample = [
      'Passenger name: Meera Test',
      'Aadhaar 2345 6789 0123',
      'PAN ABCDE1234F',
      'UDID: KA123456789012',
      'PNR: 4512345678',
      'Bus MH12AB1234',
      'Badge no: COND-445',
      'Phone +91 9876543210',
      'Email rider@example.com',
      'DOB: 14/05/1992',
      'Account no: 12345678901234',
      'IFSC SBIN0001234',
      'OTP: 482910',
    ].join(', ');

    const findings = detectSensitivePatterns(sample);
    expect(findings.length).toBeGreaterThanOrEqual(10);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('Meera Test');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('KA123456789012');
    expect(redacted).not.toContain('4512345678');
    expect(redacted).not.toContain('MH12AB1234');
    expect(redacted).not.toContain('COND-445');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('rider@example.com');
    expect(redacted).not.toContain('14/05/1992');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('482910');
  });

  it('strips non-allowlisted keys from public summaries and sanitizes filenames', () => {
    const clean = stripToPublicSummary({
      stateId: 'delhi',
      modeId: 'city_bus',
      summaryNotes: 'secret private note',
      referenceId: 'PRIVATE-123',
      email: 'a@b.com',
      reportedStatus: 'stale',
    });
    expect(clean).toEqual({
      stateId: 'delhi',
      modeId: 'city_bus',
      reportedStatus: 'stale',
    });
    expect(sanitizeFilenamePart('NCT of Delhi / Bus #1')).toBe('nct-of-delhi-bus-1');
  });
});

describe('validation, packets & public-safe report builder', () => {
  it('flags missing required fields, excessive length, and privacy warnings', () => {
    const empty = validatePreparationForm({});
    expect(empty.isValid).toBe(false);
    expect(Object.keys(empty.errors).length).toBeGreaterThanOrEqual(3);

    const withPii = validatePreparationForm({
      jurisdiction: 'Delhi',
      transportMode: 'City / Municipal Bus & Bus Stop',
      stage: 'Initial check & owner identification',
      summaryNotes: 'My phone is 9876543210 and Aadhaar 2345 6789 0123',
    });
    expect(withPii.isValid).toBe(true);
    expect(withPii.privacyWarnings.length).toBeGreaterThanOrEqual(2);

    const tooLong = validatePreparationForm({
      jurisdiction: 'Delhi',
      transportMode: 'City / Municipal Bus & Bus Stop',
      stage: 'Initial check & owner identification',
      summaryNotes: 'a'.repeat(1600),
    });
    expect(tooLong.isValid).toBe(false);
    expect(tooLong.errors.summaryNotes).toContain('1,500');
  });

  it('builds redacted TXT/JSON packets and public-safe correction drafts', () => {
    const route = resolveJurisdictionRoute({ stateId: 'delhi', modeId: 'city_bus' });
    const values = {
      jurisdiction: 'Delhi — Central Ward',
      transportMode: 'City / Municipal Bus & Bus Stop',
      stage: 'Initial check & owner identification',
      summaryNotes: 'Broken ramp; UDID: DL99887766, phone 9876543210',
    };
    const txt = buildPreparationPacketText({ route, values, checkedIds: { 'jur-owner': true } });
    expect(txt).toContain('PUBLIC TRANSPORT ACCESSIBILITY AUDIT AND BARRIER RESOLUTION PORTAL');
    expect(txt).toContain('- [x] Confirm the exact asset owner');
    expect(txt).not.toContain('DL99887766');
    expect(txt).not.toContain('9876543210');

    const json = buildPreparationPacketJson({ route, values, checkedIds: { 'jur-owner': true } });
    expect(json.submittedToGovernment).toBe(false);
    expect(json.storagePolicy.persistedToServer).toBe(false);
    expect(json.redactedNotes.summaryNotes).not.toContain('DL99887766');
    expect(json.completedChecklistIds).toEqual(['jur-owner']);

    const report = buildIncorrectInfoReportDraft({
      route,
      sourceId: 'oud-2016-superseded',
      issueCategory: 'outdated_rule',
      observedDetail: 'Saw old PDF; email contact@example.com',
      suggestedUrl: 'http://insecure.gov.in/old',
    });
    expect(report.draft.publicViewSafe).toBe(true);
    expect(report.rejectedSuggestedUrl).toBe(true);
    expect(report.draft.suggestedOfficialHttpsUrl).toBeNull();
    expect(report.redactedCount).toBeGreaterThanOrEqual(1);
    expect(report.draft.observedChangeSummary).not.toContain('contact@example.com');
  });
});
