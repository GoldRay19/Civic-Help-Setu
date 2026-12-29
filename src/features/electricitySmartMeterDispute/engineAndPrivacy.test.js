import { describe, expect, it } from 'vitest';
import {
  ALLOWED_OFFICIAL_HOSTS,
  DEFAULT_REFERENCE_DATE,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  analyzeBillingAnomaly,
  buildCorrectionReportDraft,
  buildDisputePacket,
  evaluateSourceFreshness,
  getOfflineFallbackSummary,
  isValidIsoDate,
  resolveJurisdictionRouting,
  validateDisputeInputs,
  validateSourceCatalog,
} from './engine.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizePublicRecord,
} from './privacy.js';

describe('catalog integrity and source freshness', () => {
  it('validates every SOURCE_CATALOG entry against allowlist and date rules', () => {
    expect(validateSourceCatalog(SOURCE_CATALOG, DEFAULT_REFERENCE_DATE)).toEqual([]);
  });

  it('rejects malformed calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('evaluates active, stale, conflicting, expired, unavailable, and unverified states accurately', () => {
    const active = evaluateSourceFreshness(
      {
        id: 'ok-1',
        url: 'https://powermin.gov.in/',
        publishedDate: '2026-01-10',
        lastVerifiedDate: '2026-12-28',
        reviewAfterDays: 180,
        status: 'active',
      },
      '2026-12-29',
    );
    expect(active.status).toBe('active');
    expect(active.linkAllowed).toBe(true);

    const aged = evaluateSourceFreshness(
      {
        id: 'aged-1',
        url: 'https://www.tnpdcl.org/',
        publishedDate: null,
        lastVerifiedDate: '2026-01-01',
        reviewAfterDays: 180,
        status: 'active',
      },
      '2026-12-29',
    );
    expect(aged.status).toBe('stale');
    expect(aged.linkAllowed).toBe(true);

    const conflicting = evaluateSourceFreshness(
      SOURCE_CATALOG.find((s) => s.id === 'mop-draft-anomaly-rule'),
      '2026-12-29',
    );
    expect(conflicting.status).toBe('conflicting');
    expect(conflicting.linkAllowed).toBe(false);

    const expired = evaluateSourceFreshness(
      SOURCE_CATALOG.find((s) => s.id === 'merc-pune-prior-letters'),
      '2026-12-29',
    );
    expect(expired.status).toBe('expired');
    expect(expired.linkAllowed).toBe(false);

    const unavailable = evaluateSourceFreshness(
      SOURCE_CATALOG.find((s) => s.id === 'regional-cgrf-downtime-notice'),
      '2026-12-29',
    );
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.linkAllowed).toBe(false);

    const badDates = evaluateSourceFreshness(
      {
        id: 'bad-date',
        url: 'https://powermin.gov.in/',
        publishedDate: '2026-12-30',
        lastVerifiedDate: '2026-12-28',
        status: 'active',
      },
      '2026-12-29',
    );
    expect(badDates.status).toBe('unverified');
    expect(badDates.linkAllowed).toBe(false);
    expect(badDates.dateIntegrityIssues.length).toBeGreaterThan(0);

    const futureCheck = evaluateSourceFreshness(
      {
        id: 'future-1',
        url: 'https://powermin.gov.in/',
        lastVerifiedDate: '2027-01-05',
        status: 'active',
      },
      '2026-12-29',
    );
    expect(futureCheck.status).toBe('unverified');
    expect(futureCheck.linkAllowed).toBe(false);
  });

  it('catches duplicate IDs, non-allowlisted URLs, and invalid metadata in validateSourceCatalog', () => {
    const problems = validateSourceCatalog(
      [
        {
          id: 'dup',
          title: 'A',
          authority: 'X',
          tier: 'National',
          geography: 'IN',
          ruleVersion: 'v1',
          status: 'active',
          url: 'https://evil.example/guide',
          lastVerifiedDate: '2026-02-30',
        },
        {
          id: 'dup',
          title: 'B',
          authority: 'Y',
          tier: 'State',
          geography: 'MH',
          ruleVersion: 'v1',
          status: 'bogus',
          url: null,
          lastVerifiedDate: '2026-12-28',
        },
      ],
      '2026-12-29',
    );
    expect(problems.some((p) => p.includes('Duplicate source id'))).toBe(true);
    expect(problems.some((p) => p.includes('rejected by allowlist'))).toBe(true);
    expect(problems.some((p) => p.includes('unsupported status'))).toBe(true);
  });
});

describe('jurisdiction routing variations', () => {
  it('routes Maharashtra MSEDCL with district reminder and 2026 Ombudsman notice', () => {
    const routing = resolveJurisdictionRouting({
      profileId: 'mh-msedcl',
      districtOrCircle: '',
      anomalyId: 'spike',
    });
    expect(routing.profile.licensee).toContain('MSEDCL');
    expect(routing.sources.some((s) => s.id === 'merc-ombudsman-2026')).toBe(true);
    expect(routing.warnings.some((w) => w.includes('MERC/EO/2026/0225'))).toBe(true);
    expect(routing.warnings.some((w) => w.includes('No district or circle'))).toBe(true);
  });

  it('keeps municipal local bodies (BEST Mumbai, NDMC Delhi) distinct from state DISCOMs', () => {
    const best = resolveJurisdictionRouting({ profileId: 'mh-best' });
    const ndmc = resolveJurisdictionRouting({ profileId: 'dl-ndmc' });
    expect(best.profile.localBodyType).toContain('Municipal');
    expect(best.sources.some((s) => s.id === 'best-cgrf-portal')).toBe(true);
    expect(best.sources.some((s) => s.id === 'msedcl-icrs')).toBe(false);
    expect(ndmc.profile.helpline).toContain('1533');
    expect(ndmc.sources.some((s) => s.id === 'ndmc-official-portal')).toBe(true);
  });

  it('handles Tamil Nadu TNPDCL restructuring and stale legacy portal warning', () => {
    const tn = resolveJurisdictionRouting({ profileId: 'tn-tnpdcl' });
    const legacy = tn.sources.find((s) => s.id === 'tangedco-legacy-ccms');
    expect(legacy).toBeTruthy();
    expect(legacy.evaluation.status).toBe('stale');
    expect(tn.sources.some((s) => s.id === 'tnerc-approved-labs')).toBe(true);
  });

  it('falls back safely without assuming state rules for unconfirmed licensees', () => {
    const unknown = resolveJurisdictionRouting({ profileId: 'does-not-exist' });
    expect(unknown.profile.id).toBe('other-unconfirmed');
    expect(unknown.hasActiveFallbackOnly).toBe(true);
    expect(unknown.warnings.some((w) => w.includes('not confirmed'))).toBe(true);
  });

  it('flags Section 126/135 penal notices as excluded from ordinary CGRF jurisdiction', () => {
    const routing = resolveJurisdictionRouting({
      profileId: 'ka-bescom',
      anomalyId: 'penal-notice',
    });
    expect(routing.scenario.isExcludedFromCgrf).toBe(true);
    expect(routing.warnings.some((w) => w.includes('Section 126/135'))).toBe(true);
    const cgrfStage = routing.stages.find((s) => s.id === 'cgrf');
    expect(cgrfStage.statusMeaning).toContain('generally exclude Section 126');
  });
});

describe('billing anomaly arithmetic cross-check', () => {
  it('handles empty, invalid, and zero-baseline edge cases cleanly', () => {
    expect(analyzeBillingAnomaly({}).status).toBe('empty');
    const invalid = analyzeBillingAnomaly({
      currentUnits: '-10',
      billingDays: '400',
      multiplier: '0',
    });
    expect(invalid.status).toBe('invalid');
    expect(invalid.errors.length).toBe(3);

    const zeroAvg = analyzeBillingAnomaly({ currentUnits: '100', baselineAvgUnits: '0' });
    expect(zeroAvg.status).toBe('insufficient-baseline');
  });

  it('flags >5x spikes with draft-rule caveat and <0.2x drops', () => {
    const spike = analyzeBillingAnomaly({
      currentUnits: '640',
      baselineAvgUnits: '100',
      billingDays: '30',
    });
    expect(spike.status).toBe('flagged-high');
    expect(spike.ratio).toBe(6.4);
    expect(spike.caveats.some((c) => c.includes('draft amendments'))).toBe(true);

    const drop = analyzeBillingAnomaly({
      currentUnits: '15',
      baselineAvgUnits: '120',
    });
    expect(drop.status).toBe('flagged-low');
  });

  it('detects reading-delta mismatches and meter rollovers/replacements', () => {
    const mismatch = analyzeBillingAnomaly({
      currentUnits: '250',
      priorReading: '1000',
      currentReading: '1100',
      multiplier: '2',
    });
    expect(mismatch.status).toBe('reading-mismatch');
    expect(mismatch.expectedUnitsFromReadings).toBe(200);
    expect(mismatch.readingDifference).toBe(50);

    const rollover = analyzeBillingAnomaly({
      priorReading: '9950',
      currentReading: '40',
      hasReplacement: true,
      isEstimated: true,
      hasSolarNetMeter: true,
      isPrepaid: true,
    });
    expect(rollover.status).toBe('rollover-or-replacement');
    expect(rollover.caveats.length).toBe(4);
  });
});

describe('privacy safeguards and URL hygiene', () => {
  it('detects and redacts sensitive identifiers without false positives on unit readings', () => {
    expect(detectSensitiveData('Units rose from 120 to 640 over 30 days at reading 14840').hasSensitiveData).toBe(false);

    const dirty = [
      'OTP: 482913',
      'Aadhaar 2345 6789 0123',
      'PAN ABCDE1234F',
      'Phone 9876543210',
      'Email citizen@example.org',
      'UPI user@okicici',
      'IFSC SBIN0001234',
      'Consumer No: 987654321012',
      'Passport: A1234567',
    ].join(' | ');

    const detected = detectSensitiveData(dirty);
    expect(detected.hasSensitiveData).toBe(true);
    const cleaned = redactSensitiveText(dirty);
    expect(cleaned).not.toContain('482913');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('citizen@example.org');
    expect(cleaned).not.toContain('user@okicici');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('A1234567');
  });

  it('enforces exact allowlisted HTTPS official URLs and strips extra query params', () => {
    expect(safeOfficialHttpsUrl('http://powermin.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('https://powermin.gov.in.evil.example/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@powermin.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(
      safeShareableOfficialUrl(
        'https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en-US&token=secret123#frag',
        ALLOWED_OFFICIAL_HOSTS,
      ),
    ).toBe('https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en-US');
  });

  it('strips private fields from public preview and correction drafts', () => {
    const publicSafe = sanitizePublicRecord({
      licenseeProfile: 'Maharashtra · MSEDCL',
      referenceId: 'DOC-PRIVATE-999',
      privateNotes: 'Called 9876543210',
      meterReadings: '14200 -> 14840',
      billAmounts: 'Rs 9000',
      generalArea: 'Nagpur · phone 9876543210',
    });
    expect(publicSafe.referenceId).toBeUndefined();
    expect(publicSafe.privateNotes).toBeUndefined();
    expect(publicSafe.meterReadings).toBeUndefined();
    expect(publicSafe.billAmounts).toBeUndefined();
    expect(publicSafe.generalArea).not.toContain('9876543210');

    const validation = validateDisputeInputs({ profileId: 'mh-msedcl', stage: '' });
    expect(validation.isValid).toBe(false);

    const packet = buildDisputePacket({
      values: {
        profileId: 'mh-msedcl',
        districtOrCircle: 'Nagpur',
        anomalyId: 'spike',
        stage: 'Evidence preparation',
        referenceId: 'PRIVATE-DOCKET-123',
        summaryNotes: 'Secret note OTP: 556677',
      },
      checkedItems: { 'Official rule & jurisdiction verification:0': true },
      anomalyResult: analyzeBillingAnomaly({ currentUnits: '640', baselineAvgUnits: '100' }),
    });
    expect(packet.privatePacketText).not.toContain('556677');
    expect(packet.publicPreviewText).not.toContain('PRIVATE-DOCKET-123');
    expect(packet.publicPreviewText).not.toContain('556677');
    expect(packet.completedCount).toBe(1);

    const draft = buildCorrectionReportDraft({
      sourceId: 'tangedco-legacy-ccms',
      sourceTitle: 'Legacy CCMS',
      sourceUrl: 'https://evil.example/?x=1',
      geography: 'Chennai',
      description: 'My phone is 9876543210 and email is me@example.com',
    });
    expect(draft.redacted).toBe(true);
    expect(draft.safeUrl).toBeNull();
    expect(draft.draftText).not.toContain('9876543210');
    expect(draft.draftText).not.toContain('me@example.com');
  });

  it('provides offline fallback guidance', () => {
    expect(getOfflineFallbackSummary(null)).toContain('Offline mode');
    const routing = resolveJurisdictionRouting({ profileId: 'dl-ndmc' });
    expect(getOfflineFallbackSummary(routing)).toContain('1533');
  });
});
