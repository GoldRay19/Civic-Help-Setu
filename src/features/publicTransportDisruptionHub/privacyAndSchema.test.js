import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  isAllowedOfficialUrl,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizeOfficialUrl,
  validateMaskedReference,
} from './privacy.js';
import {
  validateDisruptionAdvisory,
  validatePassengerReport,
  validateSourceReference,
} from './schema.js';
import {
  STORAGE_KEY,
  clearHubState,
  loadHubState,
  saveHubState,
} from './storage.js';

describe('official URL allowlist', () => {
  it('permits verified HTTPS official catalog URLs and rejects unsafe schemes/hosts', () => {
    for (const src of OFFICIAL_SOURCES) {
      if (src.url) {
        expect(isAllowedOfficialUrl(src.url)).toBe(true);
        expect(sanitizeOfficialUrl(src.url)).toMatch(/^https:\/\//);
      }
    }
    expect(isAllowedOfficialUrl('http://indianrailways.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://127.0.0.1/status')).toBe(false);
    expect(isAllowedOfficialUrl('https://localhost/api')).toBe(false);
    expect(isAllowedOfficialUrl('https://bit.ly/3xyz')).toBe(false);
    expect(isAllowedOfficialUrl('https://unknown-civic-portal.example/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('PII redaction and masked reference validation', () => {
  it('redacts email, Aadhaar-like, PAN, IFSC, phone, long digits, GPS, and labeled names', () => {
    const sample =
      'Passenger: Rajesh Kumar, email test@example.org, id 1234 5678 9012, pan ABCDE1234F, ifsc SBIN0001234, phone +91 9876543210, pnr 456789123456, gps 18.52043, 73.85674';
    const res = redactSensitiveText(sample);
    expect(res.text).toContain('[REDACTED_NAME]');
    expect(res.text).toContain('[REDACTED_EMAIL]');
    expect(res.text).toContain('[REDACTED_ID]');
    expect(res.text).toContain('[REDACTED_PAN]');
    expect(res.text).toContain('[REDACTED_IFSC]');
    expect(res.text).toContain('[REDACTED_PHONE]');
    expect(res.text).toContain('[REDACTED_NUMBER]');
    expect(res.text).toContain('[REDACTED_COORDS]');
    expect(res.redactedCount).toBeGreaterThanOrEqual(8);
  });

  it('blocks raw long references and accepts masked references', () => {
    expect(validateMaskedReference('1234567890').valid).toBe(false);
    expect(validateMaskedReference('PNR12345678').valid).toBe(false);
    expect(validateMaskedReference('456789').valid).toBe(false);
    expect(validateMaskedReference('TR-42-XX09').valid).toBe(true);
    expect(validateMaskedReference('BUS-W4-**12').valid).toBe(true);
    expect(validateMaskedReference('').valid).toBe(true);
  });

  it('neutralizes leading formula triggers for CSV exports', () => {
    expect(neutralizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(neutralizeCsvCell('-cmd')).toBe(`"'-cmd"`);
    expect(neutralizeCsvCell('+2+3')).toBe(`"'+2+3"`);
    expect(neutralizeCsvCell('@SUM')).toBe(`"'@SUM"`);
    expect(neutralizeCsvCell('normal text')).toBe('"normal text"');
  });
});

describe('schema validation', () => {
  it('validates all catalog sources and rejects invalid dates', () => {
    for (const src of OFFICIAL_SOURCES) {
      expect(validateSourceReference(src).valid).toBe(true);
    }
    expect(
      validateSourceReference({
        id: 'bad',
        title: 'Bad',
        authorityId: 'mohua',
        coverage: 'verified',
        freshnessPolicy: 'service_helpline',
        publicationDate: '2026-02-30',
        lastVerifiedDate: '2026-12-28',
      }).valid,
    ).toBe(false);
  });

  it('rejects forbidden sensitive keys and prevents origin/verification spoofing', () => {
    const spoofedAdvisory = {
      id: 'A1',
      mode: 'city_bus',
      disruptionType: 'route_diversion',
      dataOrigin: 'illustrative_demo',
      verificationStatus: 'official_source_linked',
      disruptionStartDate: '2026-12-10',
    };
    expect(validateDisruptionAdvisory(spoofedAdvisory).valid).toBe(false);

    const badReport = {
      id: 'R1',
      mode: 'city_bus',
      disruptionType: 'route_diversion',
      dataOrigin: 'user_submitted_unverified',
      verificationStatus: 'official_source_linked',
      observedDate: '2026-12-28',
      summary: 'Valid summary text here.',
      pnrNumber: '1234567890',
    };
    const result = validatePassengerReport(badReport);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('pnrNumber'))).toBe(true);
    expect(result.errors.some((e) => e.includes('unverified'))).toBe(true);
  });
});

describe('storage persistence and recovery', () => {
  beforeEach(() => {
    clearHubState();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('saves sanitized records, forces unverified status, and recovers from corrupt JSON', () => {
    saveHubState({
      jurisdictionId: 'delhi',
      mode: 'metro_rail',
      passengerReports: [
        {
          id: 'RPT-1',
          jurisdictionId: 'delhi',
          mode: 'metro_rail',
          disruptionType: 'accessibility_failure',
          corridorLabel: 'Station X',
          observedDate: '2026-12-28',
          summary: 'Call me at 9876543210 regarding lift outage',
          dataOrigin: 'official_reference',
          verificationStatus: 'official_source_linked',
        },
      ],
    });
    const loaded = loadHubState();
    expect(loaded.passengerReports).toHaveLength(1);
    expect(loaded.passengerReports[0].dataOrigin).toBe('user_submitted_unverified');
    expect(loaded.passengerReports[0].verificationStatus).toBe('unverified');
    expect(loaded.passengerReports[0].summary).toContain('[REDACTED_PHONE]');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
      const recovered = loadHubState();
      expect(recovered.jurisdictionId).toBe('maharashtra');
      expect(recovered.passengerReports).toHaveLength(0);
    }
  });
});
