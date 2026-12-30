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
  hasEmbeddedUrlCredentials,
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

    const expiredByDate = evaluateSourceFreshness(
      {
        id: 'exp-date-1',
        url: 'https://powermin.gov.in/',
        publishedDate: '2025-01-01',
        expiresOn: '2026-06-30',
        lastVerifiedDate: '2026-12-28',
        status: 'active',
      },
      '2026-12-29',
    );
    expect(expiredByDate.status).toBe('expired');
    expect(expiredByDate.linkAllowed).toBe(false);

    const invalidExpires = evaluateSourceFreshness(
      {
        id: 'exp-bad-1',
        url: 'https://powermin.gov.in/',
        publishedDate: '2026-05-01',
        expiresOn: '2026-04-01',
        lastVerifiedDate: '2026-12-28',
        status: 'active',
      },
      '2026-12-29',
    );
    expect(invalidExpires.status).toBe('unverified');
    expect(invalidExpires.linkAllowed).toBe(false);
    expect(invalidExpires.dateIntegrityIssues.some((i) => i.includes('expiresOn'))).toBe(true);

    const futureEffective = evaluateSourceFreshness(
      {
        id: 'future-eff-1',
        url: 'https://powermin.gov.in/',
        publishedDate: '2026-12-20',
        effectiveDate: '2027-01-15',
        lastVerifiedDate: '2026-12-28',
        status: 'active',
      },
      '2026-12-29',
    );
    expect(futureEffective.status).toBe('unverified');
    expect(futureEffective.label).toBe('Not yet effective');
    expect(futureEffective.linkAllowed).toBe(false);

    const expiresBeforeEffective = evaluateSourceFreshness(
      {
        id: 'eff-exp-1',
        url: 'https://powermin.gov.in/',
        effectiveDate: '2026-06-01',
        expiresOn: '2026-05-01',
        lastVerifiedDate: '2026-12-28',
        reviewAfterDays: 0,
        status: 'active',
      },
      '2026-12-29',
    );
    expect(expiresBeforeEffective.status).toBe('unverified');
    expect(expiresBeforeEffective.dateIntegrityIssues).toContain('expiresOn is earlier than effectiveDate');
    expect(expiresBeforeEffective.dateIntegrityIssues).toContain('Invalid reviewAfterDays');

    const conflictingWithCorruptDate = evaluateSourceFreshness(
      {
        id: 'conflict-bad-1',
        url: 'https://powermin.gov.in/',
        lastVerifiedDate: '2026-02-30',
        status: 'conflicting',
      },
      '2026-12-29',
    );
    expect(conflictingWithCorruptDate.status).toBe('conflicting');
    expect(conflictingWithCorruptDate.reason).toContain('Metadata check flagged:');
    expect(conflictingWithCorruptDate.dateIntegrityIssues.length).toBeGreaterThan(0);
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
          effectiveDate: '2026-02-30',
          reviewAfterDays: 0,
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
          publishedDate: '2026-05-01',
          effectiveDate: '2026-06-01',
          expiresOn: '2026-04-01',
          lastVerifiedDate: '2026-12-28',
        },
      ],
      '2026-12-29',
    );
    expect(problems.some((p) => p.includes('Duplicate source id'))).toBe(true);
    expect(problems.some((p) => p.includes('rejected by allowlist'))).toBe(true);
    expect(problems.some((p) => p.includes('unsupported status'))).toBe(true);
    expect(problems.some((p) => p.includes('invalid effectiveDate'))).toBe(true);
    expect(problems.some((p) => p.includes('invalid reviewAfterDays'))).toBe(true);
    expect(problems.some((p) => p.includes('expiresOn precedes publishedDate'))).toBe(true);
    expect(problems.some((p) => p.includes('expiresOn precedes effectiveDate'))).toBe(true);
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

    const zeroUnits = analyzeBillingAnomaly({
      currentUnits: '0',
      baselineAvgUnits: '120',
    });
    expect(zeroUnits.status).toBe('flagged-low');
    expect(zeroUnits.ratio).toBe(0);
    expect(zeroUnits.headline).toContain('Zero billed units');
    expect(zeroUnits.caveats.some((c) => c.includes('stuck/non-communicating'))).toBe(true);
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
    expect(rollover.caveats.length).toBe(5);

    const loneReading = analyzeBillingAnomaly({ priorReading: '14200' });
    expect(
      loneReading.findings.some((f) => f.includes('Enter both previous and current meter readings')),
    ).toBe(true);

    const rolloverWithSpike = analyzeBillingAnomaly({
      priorReading: '9950',
      currentReading: '40',
      currentUnits: '650',
      baselineAvgUnits: '100',
    });
    expect(rolloverWithSpike.status).toBe('flagged-high');
    expect(
      rolloverWithSpike.caveats.some((c) => c.includes('Reading dropped below the previous reading')),
    ).toBe(true);
  });
});

describe('privacy safeguards and URL hygiene', () => {
  it('detects and redacts sensitive identifiers without false positives on unit readings', () => {
    expect(
      detectSensitiveData(
        'Units rose from 120 to 640 over 30 days at reading 14840; meter serial verified',
      ).hasSensitiveData,
    ).toBe(false);

    const dirty = [
      'OTP: 482913',
      'OTP 739104',
      'Bearer eyJhbGciOiJIUzI1NiJ9.payload',
      'Aadhaar 2345 6789 0123',
      'Card 4111 2222 3333 4444',
      'PAN ABCDE1234F',
      'pan: abcde1234f',
      'Phone 9876543210',
      'Alt +91 98765-43210',
      'Grouped +91 987-654-3210',
      'Grouped4 9876 543 210',
      'Landline-style 09123456789',
      'Email citizen@example.org',
      'UPI user@okicici',
      'UPI2 USER@YBL',
      'UPI3 payuser@ptsbi',
      'IFSC SBIN0001234',
      'Consumer no. 987654321012',
      'a/c no: 1234567890',
      'acct id 99887766',
      'meter serial number is AB123456',
      'IVRS No: 98765432',
      'Passport: A1234567',
    ].join(' | ');

    const detected = detectSensitiveData(dirty);
    expect(detected.hasSensitiveData).toBe(true);
    const cleaned = redactSensitiveText(dirty);
    expect(cleaned).not.toContain('482913');
    expect(cleaned).not.toContain('739104');
    expect(cleaned).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('4111');
    expect(cleaned).not.toContain('4444');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('abcde1234f');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('98765-43210');
    expect(cleaned).not.toContain('987-654-3210');
    expect(cleaned).not.toContain('9876 543 210');
    expect(cleaned).not.toContain('09123456789');
    expect(cleaned).not.toContain('citizen@example.org');
    expect(cleaned).not.toContain('user@okicici');
    expect(cleaned).not.toContain('USER@YBL');
    expect(cleaned).not.toContain('payuser@ptsbi');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('1234567890');
    expect(cleaned).not.toContain('99887766');
    expect(cleaned).not.toContain('AB123456');
    expect(cleaned).not.toContain('98765432');
    expect(cleaned).not.toContain('A1234567');
  });

  it('enforces exact allowlisted HTTPS official URLs and strips extra query params', () => {
    expect(safeOfficialHttpsUrl('http://powermin.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('https://powermin.gov.in:8443/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('https://powermin.gov.in.evil.example/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@powermin.gov.in/', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)', ALLOWED_OFFICIAL_HOSTS)).toBeNull();
    expect(hasEmbeddedUrlCredentials('https://user:pass@powermin.gov.in/')).toBe(true);
    expect(hasEmbeddedUrlCredentials('https://powermin.gov.in/')).toBe(false);
    expect(
      safeShareableOfficialUrl(
        'https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en-US&token=secret123#frag',
        ALLOWED_OFFICIAL_HOSTS,
      ),
    ).toBe('https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en-US');
    expect(
      safeShareableOfficialUrl(
        'https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx?Lang=en%20US&uiActionName=9876543210@okicici',
        ALLOWED_OFFICIAL_HOSTS,
      ),
    ).toBe('https://wss.mahadiscom.in/ICRS/RegisterComplaint.aspx');
  });

  it('strips private fields from public preview and correction drafts', () => {
    const publicSafe = sanitizePublicRecord({
      licenseeProfile: 'Maharashtra · MSEDCL',
      referenceId: 'DOC-PRIVATE-999',
      privateNotes: 'Called 9876543210',
      summaryNotes: 'Secret note',
      districtOrCircle: 'Raw field',
      upi: 'me@okicici',
      ifsc: 'SBIN0001234',
      caNumber: '123456789',
      docketNumber: 'DKT-123',
      address: '12 Main St',
      mobile: '9876543210',
      meterReadings: '14200 -> 14840',
      billAmounts: 'Rs 9000',
      generalArea: 'Nagpur · phone 9876543210',
    });
    expect(publicSafe.referenceId).toBeUndefined();
    expect(publicSafe.privateNotes).toBeUndefined();
    expect(publicSafe.summaryNotes).toBeUndefined();
    expect(publicSafe.districtOrCircle).toBeUndefined();
    expect(publicSafe.upi).toBeUndefined();
    expect(publicSafe.ifsc).toBeUndefined();
    expect(publicSafe.caNumber).toBeUndefined();
    expect(publicSafe.docketNumber).toBeUndefined();
    expect(publicSafe.address).toBeUndefined();
    expect(publicSafe.mobile).toBeUndefined();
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
    expect(packet.privatePacketText).toContain('PRIVACY REDACTION NOTICE');
    expect(packet.privatePacketText).toContain('Authority:');
    expect(packet.privatePacketText).toContain('Geo:');
    expect(packet.privatePacketText).toContain('Published:');
    expect(packet.privatePacketText).not.toContain('556677');
    expect(packet.publicPreviewText).not.toContain('PRIVATE-DOCKET-123');
    expect(packet.publicPreviewText).not.toContain('556677');
    expect(packet.completedCount).toBe(1);

    const invalidAnomalyPacket = buildDisputePacket({
      values: {
        profileId: 'mh-msedcl',
        stage: 'Evidence preparation',
      },
      anomalyResult: analyzeBillingAnomaly({ currentUnits: '-5' }),
    });
    expect(invalidAnomalyPacket.privatePacketText).toContain('Input error:');

    const draft = buildCorrectionReportDraft({
      sourceId: 'tangedco-legacy-ccms',
      sourceTitle: 'Legacy CCMS',
      sourceUrl: 'https://evil.example/?x=1',
      sourceVersion: 'Pre-migration complaint URL',
      lastVerifiedDate: '2026-04-15',
      sourceStatus: 'stale',
      issueType: 'Outdated link OTP: 112233',
      geography: 'Chennai',
      description: 'My phone is 9876543210 and email is me@example.com',
    });
    expect(draft.redacted).toBe(true);
    expect(draft.safeUrl).toBeNull();
    expect(draft.urlWithheldReason).toContain('allowlisted');
    expect(draft.draftText).toContain('Rule / notice version: Pre-migration complaint URL');
    expect(draft.draftText).toContain('Last verified date: 2026-04-15');
    expect(draft.draftText).toContain('Current source status: stale');
    expect(draft.draftText).not.toContain('112233');
    expect(draft.draftText).not.toContain('9876543210');
    expect(draft.draftText).not.toContain('me@example.com');

    const credentialUrlDraft = buildCorrectionReportDraft({
      sourceTitle: 'PowerMin',
      sourceUrl: 'https://user:pass@powermin.gov.in/?phone=9876543210',
      description: 'Checking link',
    });
    expect(credentialUrlDraft.redacted).toBe(true);
    expect(credentialUrlDraft.safeUrl).toBeNull();
    expect(credentialUrlDraft.redactedLabels).toContain('Embedded URL credentials');
    expect(credentialUrlDraft.draftText).not.toContain('user:pass');
    expect(credentialUrlDraft.draftText).not.toContain('9876543210');
  });

  it('provides offline fallback guidance', () => {
    expect(getOfflineFallbackSummary(null)).toContain('Offline mode');
    const routing = resolveJurisdictionRouting({ profileId: 'dl-ndmc' });
    expect(getOfflineFallbackSummary(routing)).toContain('1533');
  });
});
