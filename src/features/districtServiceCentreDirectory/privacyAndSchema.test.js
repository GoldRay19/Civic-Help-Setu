import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALLOWED_OFFICIAL_HOSTS,
  neutralizeCsvCell,
  redactSensitiveText,
  validateMaskedReference,
  validateOfficialUrl,
} from './privacy.js';
import {
  validateCentreRecord,
  validateSourceMetadata,
} from './schema.js';
import { OFFICIAL_SOURCES, SERVICE_CENTRES } from './catalog.js';
import {
  STORAGE_KEY,
  clearDirectoryState,
  loadDirectoryState,
  resetMemoryFallbackForTests,
  saveDirectoryState,
} from './storage.js';

describe('validateOfficialUrl security allowlist', () => {
  it('accepts allowlisted HTTPS official government URLs', () => {
    expect(ALLOWED_OFFICIAL_HOSTS.length).toBeGreaterThan(10);
    expect(validateOfficialUrl('https://csc.gov.in/').valid).toBe(true);
    expect(validateOfficialUrl('https://pgportal.gov.in/').valid).toBe(true);
  });

  it('blocks http, credentials, custom ports, localhost, IP literals, shorteners, and unlisted domains', () => {
    expect(validateOfficialUrl('http://csc.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@csc.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://csc.gov.in:8443/').valid).toBe(false);
    expect(validateOfficialUrl('https://localhost/').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/3abc').valid).toBe(false);
    expect(validateOfficialUrl('https://evil-csc.example.com/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
  });
});

describe('PII redaction and masked references', () => {
  it('redacts Aadhaar, PAN, email, phone, UPI, OTP, bank/IFSC, high-precision GPS, and labeled names', () => {
    const sample =
      'Citizen: Priya Nair aadhaar 1234 5678 9012 pan ABCDE1234F mail a@b.co upi foo@ybl tel +91 9876543210 otp=654321 ifsc SBIN0001234 gps 19.07609, 72.87742';
    const result = redactSensitiveText(sample);
    expect(result.hasSensitiveData).toBe(true);
    expect(result.sanitized).not.toContain('Priya Nair');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('a@b.co');
    expect(result.sanitized).not.toContain('foo@ybl');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('654321');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).not.toContain('19.07609');
  });

  it('validates masked references and rejects sensitive patterns', () => {
    expect(validateMaskedReference('DSC-KA-2026-X1').valid).toBe(true);
    expect(validateMaskedReference('1234 5678 9012').valid).toBe(false);
    expect(validateMaskedReference('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedReference('me@example.com').valid).toBe(false);
    expect(validateMaskedReference('9876543210').valid).toBe(false);
  });

  it('neutralizes CSV cells starting with spreadsheet formula characters', () => {
    expect(neutralizeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(neutralizeCsvCell('-1+1')).toBe('"\'-1+1"');
    expect(neutralizeCsvCell('safe "quoted"')).toBe('"safe ""quoted"""');
  });
});

describe('catalog schema & provenance invariants', () => {
  it('ensures every OFFICIAL_SOURCES record has valid metadata and an allowlisted HTTPS URL', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(10);
    const seenIds = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(seenIds.has(source.id)).toBe(false);
      seenIds.add(source.id);
      const check = validateSourceMetadata(source);
      expect(check.errors, `Source ${source.id}`).toEqual([]);
      const urlCheck = validateOfficialUrl(source.url);
      expect(urlCheck.valid, `Source URL ${source.url}`).toBe(true);
    }
  });

  it('ensures every SERVICE_CENTRES record cites valid official sources and never claims live integration', () => {
    const validSourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const centre of SERVICE_CENTRES) {
      const check = validateCentreRecord(centre, validSourceIds);
      expect(check.errors, `Centre ${centre.id}`).toEqual([]);
      expect(centre.isLiveStatusIntegrated).toBe(false);
    }
  });
});

describe('storage recovery and fallback', () => {
  beforeEach(() => {
    resetMemoryFallbackForTests();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('saves, loads, scrubs, and clears cleanly in memory fallback (Node environment)', () => {
    const saved = saveDirectoryState({
      entries: [
        {
          id: 'e1',
          maskedReference: 'DSC-PB-01',
          stateCode: 'PB',
          centreId: 'dsc-pb-sewa-kendra',
          categoryId: 'positive_service',
          outcomeTag: 'resolved_same_visit',
          visitDate: '2026-12-01',
          summary: 'Checked fee board, no issue; phone 9876543210 removed.',
          officiallyConfirmed: true, // must be forced false
        },
      ],
      checkedDocs: ['revenue_certificates-doc-1'],
    });
    expect(saved.state.entries).toHaveLength(1);
    expect(saved.state.entries[0].officiallyConfirmed).toBe(false);
    expect(saved.state.entries[0].summary).not.toContain('9876543210');

    const loaded = loadDirectoryState();
    expect(loaded.checkedDocs).toEqual(['revenue_certificates-doc-1']);

    const cleared = clearDirectoryState();
    expect(cleared.entries).toHaveLength(0);
    expect(cleared.checkedDocs).toHaveLength(0);
  });

  it('recovers gracefully from corrupt JSON in localStorage', () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt json!!!');
      const loaded = loadDirectoryState();
      expect(loaded.entries).toEqual([]);
      expect(loaded.checkedDocs).toEqual([]);
    }
  });
});
