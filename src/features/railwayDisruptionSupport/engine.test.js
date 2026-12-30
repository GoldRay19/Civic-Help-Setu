import { describe, expect, it } from 'vitest';
import {
  NAVIGATOR_META,
  OFFLINE_CARDS,
  OFFICIAL_SOURCES,
  STATION_ADVISORIES,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildOfflineReferenceText,
  deduplicateNotices,
  evaluateRecordFreshness,
  evaluateSourceFreshness,
  filterAdvisories,
  parseIsoDateUtc,
  resolveStationSupport,
  validateLocalNote,
  validateSourceCatalog,
} from './engine.js';
import {
  hasSensitivePassengerData,
  redactPassengerText,
  safeHelplineHref,
  safeOfficialUrl,
} from './privacy.js';

const sourceMap = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

describe('catalog provenance & privacy helpers', () => {
  it('validates all official sources have HTTPS URLs, owners, jurisdictions, and ISO dates', () => {
    const result = validateSourceCatalog(OFFICIAL_SOURCES);
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('rejects non-HTTPS, localhost, private IP, and unsafe URLs', () => {
    expect(safeOfficialUrl('http://indianrailways.gov.in/')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://localhost/advisory')).toBe('');
    expect(safeOfficialUrl('https://127.0.0.1/status')).toBe('');
    expect(safeOfficialUrl('https://192.168.1.5/feed')).toBe('');
    expect(safeOfficialUrl('https://enquiry.indianrail.gov.in/mntes/?token=secret#top')).toBe(
      'https://enquiry.indianrail.gov.in/mntes/',
    );
  });

  it('builds safe tel: hrefs only for numeric helplines', () => {
    expect(safeHelplineHref('139')).toBe('tel:139');
    expect(safeHelplineHref('112')).toBe('tel:112');
    expect(safeHelplineHref('not-a-phone')).toBe('');
  });

  it('redacts PNR, rail references, OTPs, emails, phones, and Aadhaar/PAN', () => {
    const sample =
      'PNR: 4521897630 phone 9876543210 email test@example.org TDR1234567 OTP 458912 user@upi';
    const redacted = redactPassengerText(sample);
    expect(hasSensitivePassengerData(sample)).toBe(true);
    expect(redacted).not.toContain('4521897630');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('TDR1234567');
    expect(redacted).not.toContain('458912');
    expect(redacted).not.toContain('user@upi');
  });

  it('strictly parses real calendar ISO dates and rejects invalid ones', () => {
    expect(parseIsoDateUtc('2026-12-30')).not.toBeNull();
    expect(parseIsoDateUtc('2026-02-30')).toBeNull();
    expect(parseIsoDateUtc('30-12-2026')).toBeNull();
  });
});

describe('freshness, cancelled services, duplicates & unavailable contacts', () => {
  it('evaluates current, stale, unavailable, and unverified source states', () => {
    expect(
      evaluateSourceFreshness(sourceMap.get('src-ntes'), NAVIGATOR_META.referenceDate).status,
    ).toBe('current');
    expect(
      evaluateSourceFreshness(sourceMap.get('src-archive-bulletin'), NAVIGATOR_META.referenceDate)
        .status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        sourceMap.get('src-regional-feed-unavailable'),
        NAVIGATOR_META.referenceDate,
      ).status,
    ).toBe('unavailable');
    expect(evaluateSourceFreshness(null, NAVIGATOR_META.referenceDate).status).toBe('unavailable');
    expect(
      evaluateSourceFreshness(
        { id: 'future', lastVerified: '2027-01-10', staleAfterDays: 7, retrievalStatus: 'available' },
        NAVIGATOR_META.referenceDate,
      ).status,
    ).toBe('unverified');
  });

  it('propagates stale and unavailable source status to station advisories', () => {
    const staleAdv = STATION_ADVISORIES.find((a) => a.id === 'adv-sbc-stale-01');
    const unavailableAdv = STATION_ADVISORIES.find((a) => a.id === 'adv-mas-source-unavailable-01');
    expect(evaluateRecordFreshness(staleAdv, sourceMap, '2026-12-30').status).toBe('stale');
    expect(evaluateRecordFreshness(unavailableAdv, sourceMap, '2026-12-30').status).toBe(
      'unavailable',
    );
  });

  it('detects and groups duplicate notices while preserving newest record and audit IDs', () => {
    const result = deduplicateNotices(STATION_ADVISORIES);
    expect(result.duplicateClustersCount).toBe(1);
    expect(result.duplicateRecordsCount).toBe(1);
    expect(result.records.length).toBe(STATION_ADVISORIES.length - 1);

    const primaryCsmt = result.records.find((r) => r.stationCode === 'CSMT');
    expect(primaryCsmt.id).toBe('adv-csmt-cancelled-01');
    expect(primaryCsmt.duplicateCount).toBe(1);
    expect(primaryCsmt.duplicateNoticeIds).toEqual(['adv-csmt-cancelled-dup-02']);
  });

  it('filters cancelled services accurately and combines station/district filters', () => {
    const deduped = deduplicateNotices(STATION_ADVISORIES).records;
    const cancelled = filterAdvisories(
      deduped,
      { serviceStatus: 'cancelled' },
      { sourceMap, referenceDate: NAVIGATOR_META.referenceDate },
    );
    expect(cancelled.map((r) => r.stationCode).sort()).toEqual(['CSMT', 'NDLS']);

    const maharashtraNagpur = filterAdvisories(
      deduped,
      { state: 'Maharashtra', district: 'Nagpur', stationCode: 'NGP' },
      { sourceMap, referenceDate: NAVIGATOR_META.referenceDate },
    );
    expect(maharashtraNagpur).toHaveLength(1);
    expect(maharashtraNagpur[0].id).toBe('adv-ngp-unavailable-contact-01');
  });

  it('routes unavailable station contacts to verified national fallback channels without fabricating phones', () => {
    const ngp = STATION_ADVISORIES.find((a) => a.id === 'adv-ngp-unavailable-contact-01');
    const support = resolveStationSupport(ngp, sourceMap);
    expect(support.contactAvailable).toBe(false);
    expect(support.deskLabel).toBeNull();
    expect(support.fallbackChannels.map((c) => c.value)).toContain('139');
    expect(support.fallbackChannels.map((c) => c.value)).toContain('112');
    expect(support.fallbackChannels.map((c) => c.value)).toContain(
      'https://enquiry.indianrail.gov.in/',
    );
    expect(support.fallbackChannels.map((c) => c.value)).toContain(
      'https://railmadad.indianrailways.gov.in/',
    );
  });

  it('builds accurate audit summary counts', () => {
    const audit = buildDatasetAudit(
      STATION_ADVISORIES,
      OFFICIAL_SOURCES,
      NAVIGATOR_META.referenceDate,
    );
    expect(audit.totalRawRecords).toBe(STATION_ADVISORIES.length);
    expect(audit.uniqueRecords).toBe(STATION_ADVISORIES.length - 1);
    expect(audit.cancelledCount).toBe(2);
    expect(audit.duplicateRecordsCount).toBe(1);
    expect(audit.unavailableContactsCount).toBe(2);
    expect(audit.staleSourcesCount).toBe(1);
    expect(audit.unavailableSourcesCount).toBe(1);
  });

  it('validates local note length/content and auto-redacts sensitive values', () => {
    expect(validateLocalNote('   ').ok).toBe(false);
    expect(validateLocalNote('a'.repeat(801)).ok).toBe(false);
    const clean = validateLocalNote('Check NTES at 07:00; carry water.');
    expect(clean.ok).toBe(true);
    expect(clean.redacted).toBe(false);
    const sensitive = validateLocalNote('PNR 4521897630 call 9876543210');
    expect(sensitive.ok).toBe(true);
    expect(sensitive.redacted).toBe(true);
    expect(sensitive.sanitized).not.toContain('4521897630');
    expect(sensitive.sanitized).not.toContain('9876543210');
  });

  it('exports offline cards with no-live-feed warning, provenance, and redacted note', () => {
    const text = buildOfflineReferenceText(OFFLINE_CARDS, OFFICIAL_SOURCES, {
      referenceDate: '2026-12-30',
      localNote: 'PNR 4521897630 carry warm clothes',
    });
    expect(text).toContain('NO live train status feed connected');
    expect(text).toContain('https://enquiry.indianrail.gov.in/');
    expect(text).toContain('Jurisdiction:');
    expect(text).toContain('Last verified:');
    expect(text).not.toContain('4521897630');
    expect(text).toContain('carry warm clothes');
  });
});
