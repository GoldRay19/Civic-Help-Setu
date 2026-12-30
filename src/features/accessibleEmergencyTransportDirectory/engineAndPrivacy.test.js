import { describe, it, expect } from 'vitest';
import {
  DIRECTORY_META,
  OFFICIAL_SOURCES,
  PROVIDERS,
} from './catalog.js';
import {
  buildChecklistSummary,
  buildDatasetAudit,
  buildPublicBarrierReportPacket,
  buildTextFirstBrief,
  evaluateFreshness,
  filterProviders,
  getProviderDataGaps,
  getProviderFreshness,
  sortProviders,
} from './engine.js';
import {
  detectPrivacyFlags,
  maskReferenceId,
  redactPublicReportText,
  safeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateDirectoryDataset,
  validatePublicReportDraft,
} from './schema.js';

describe('AccessibleEmergencyTransportDirectory schema & dataset integrity', () => {
  it('validates all official sources and illustrative provider records cleanly', () => {
    const result = validateDirectoryDataset({
      sources: OFFICIAL_SOURCES,
      providers: PROVIDERS,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.providerErrors).toEqual([]);
  });

  it('rejects malformed calendar dates and unsafe URLs', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://ndma.gov.in/?ref=abc#top')).toBe(
      'https://ndma.gov.in/',
    );
  });

  it('flags incomplete accessibility data, stale linked sources, and unavailable providers', () => {
    const incomplete = PROVIDERS.find((p) => p.status === 'incomplete');
    const gaps = getProviderDataGaps(incomplete);
    expect(gaps).toContain('Ramp / low-floor entry');
    expect(gaps).toContain('SMS / relay confirmation');

    const stale = PROVIDERS.find((p) => p.status === 'stale');
    const staleFreshness = getProviderFreshness(stale, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(staleFreshness.state).toBe('stale');
    expect(staleFreshness.staleSourceCount).toBe(1);
    expect(staleFreshness.needsConfirmation).toBe(true);

    const unavailable = PROVIDERS.find((p) => p.status === 'unavailable');
    const unavailFreshness = getProviderFreshness(unavailable, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(unavailFreshness.state).toBe('unknown');
    expect(unavailFreshness.needsConfirmation).toBe(true);

    const audit = buildDatasetAudit(
      PROVIDERS,
      OFFICIAL_SOURCES,
      DIRECTORY_META.referenceDate,
    );
    expect(audit.incomplete).toBeGreaterThanOrEqual(1);
    expect(audit.stale).toBeGreaterThanOrEqual(1);
    expect(audit.unavailable).toBeGreaterThanOrEqual(1);
    expect(audit.staleSources).toBe(1);
  });

  it('filters by wheelchair ramp, text-first option, language, and hides unavailable providers', () => {
    const rampAndText = filterProviders(
      PROVIDERS,
      { requireWheelchairRamp: true, requireTextFirst: true },
      { sources: OFFICIAL_SOURCES, referenceDate: DIRECTORY_META.referenceDate },
    );
    expect(rampAndText.length).toBeGreaterThanOrEqual(1);
    expect(rampAndText.every((p) => p.wheelchairAccess.lowFloorOrRamp === 'yes')).toBe(true);

    const withoutUnavailable = filterProviders(PROVIDERS, { hideUnavailable: true });
    expect(withoutUnavailable.some((p) => p.status === 'unavailable')).toBe(false);

    const odiaOnly = filterProviders(PROVIDERS, { language: 'or' });
    expect(odiaOnly.every((p) => p.languages.includes('or'))).toBe(true);

    const sorted = sortProviders(PROVIDERS, 'status_priority');
    expect(sorted[0].status).toBe('verified');
    expect(sorted[sorted.length - 1].status).toBe('unavailable');
  });

  it('evaluates freshness boundaries accurately', () => {
    expect(evaluateFreshness('2026-12-30', { referenceDate: '2026-12-30' }).label).toBe(
      'Verified today',
    );
    expect(evaluateFreshness('2026-12-25', { referenceDate: '2026-12-30' }).state).toBe(
      'aging',
    );
    expect(evaluateFreshness('2026-12-10', { referenceDate: '2026-12-30' }).state).toBe(
      'stale',
    );
    expect(evaluateFreshness('', { referenceDate: '2026-12-30' }).state).toBe(
      'unknown',
    );
  });

  it('builds plain-text brief and checklist template without implying dispatch', () => {
    const brief = buildTextFirstBrief(PROVIDERS[0], OFFICIAL_SOURCES);
    expect(brief).toContain('cannot dispatch vehicles');
    expect(brief).toContain('https://www.osdma.org/emergency-contacts/');

    const summary = buildChecklistSummary(['area-landmark', 'comm-preference'], 'or');
    expect(summary.completedCount).toBe(2);
    expect(summary.template).toContain('Preferred language: or');
    expect(summary.template).toContain('no diagnosis needed');
  });
});

describe('Privacy redaction & public barrier report validation', () => {
  it('redacts personal disability status, precise locations, contacts, and IDs while preserving infrastructure text', () => {
    const input =
      'Wheelchair ramp blocked near Flat 302, lat 21.4942, lng 86.9317, pin 756001. I am deaf and have cerebral palsy. Call 9876543210 or UDID AB123456.';
    const flags = detectPrivacyFlags(input);
    expect(flags.changed).toBe(true);
    expect(flags.hasDisabilityStatus).toBe(true);
    expect(flags.hasPreciseLocation).toBe(true);

    const out = redactPublicReportText(input);
    expect(out).toContain('Wheelchair ramp blocked');
    expect(out).not.toContain('Flat 302');
    expect(out).not.toContain('21.4942');
    expect(out).not.toContain('756001');
    expect(out).not.toContain('I am deaf');
    expect(out).not.toContain('cerebral palsy');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('AB123456');
    expect(maskReferenceId('DDMA-2026-4455')).toBe('••••4455');
  });

  it('rejects precise locations in generalArea and builds local-only redacted packets', () => {
    const invalid = validatePublicReportDraft({
      providerId: PROVIDERS[0].id,
      barrierCategory: 'ramp_access',
      generalArea: 'House no 14, pin 756001',
      barrierNote: 'Temporary ramp missing at junction.',
      evidenceUrl: 'javascript:alert(1)',
      privacyConfirmed: false,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.generalArea).toMatch(/Remove coordinates/i);
    expect(invalid.fieldErrors.evidenceUrl).toMatch(/valid http/i);
    expect(invalid.fieldErrors.privacyConfirmed).toBeTruthy();

    const packet = buildPublicBarrierReportPacket(
      {
        providerId: PROVIDERS[0].id,
        barrierCategory: 'communication_access',
        generalArea: 'Ward 4 transit hub',
        barrierNote: 'Text-first sign missing. My disability status: paraplegic, call 9876543210.',
        referenceCode: 'EVAC-2026-9988',
        evidenceUrl: 'https://ndma.gov.in/?token=abc',
      },
      PROVIDERS,
    );
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.barrierNote).not.toContain('paraplegic');
    expect(packet.barrierNote).not.toContain('9876543210');
    expect(packet.referenceMasked).toBe('••••9988');
    expect(packet.evidenceUrl).toBe('https://ndma.gov.in/');
    expect(packet.checksum).toMatch(/^[0-9a-f]{8}$/);
  });
});
