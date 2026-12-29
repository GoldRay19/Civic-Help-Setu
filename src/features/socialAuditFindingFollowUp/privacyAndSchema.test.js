// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  scanSensitiveText,
  validateMaskedFindingRef,
} from './privacy.js';
import {
  isIsoDate,
  validateRegisterEntrySchema,
  validateSourceMetadata,
} from './schema.js';
import { ILLUSTRATIVE_SAMPLE_ENTRIES, OFFICIAL_SOURCES } from './catalog.js';
import {
  STORAGE_KEY,
  clearRegisterState,
  loadRegisterState,
  resetMemoryFallbackForTests,
  saveRegisterState,
} from './storage.js';

describe('privacy safeguards (#6952)', () => {
  it('allows only allowlisted HTTPS official government URLs', () => {
    expect(safeHttpsUrl('https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng')).toBeTruthy();
    expect(safeHttpsUrl('https://pgportal.gov.in/')).toBe('https://pgportal.gov.in/');
    expect(safeHttpsUrl('http://pgportal.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@pgportal.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://localhost:3000/test')).toBeNull();
    expect(safeHttpsUrl('https://127.0.0.1/admin')).toBeNull();
    expect(safeHttpsUrl('https://bit.ly/3abc123')).toBeNull();
    expect(safeHttpsUrl('https://example.org/audit')).toBeNull();
    expect(safeHttpsUrl('https://state.gov.in/circular', { allowAnyOfficialGov: true })).toBe(
      'https://state.gov.in/circular',
    );
  });

  it('detects and redacts sensitive personal, financial, GPS, job card, and party name data', () => {
    const raw =
      'Aadhaar 1234 5678 9012 PAN ABCDE1234F phone +91 9876543210 email test@example.org UPI user@ybl OTP: 482910 IFSC: SBIN0001234 GPS 12.97159, 77.59456 job card UP-09-001-002-003/45 witness: Ramesh Kumar';
    const findings = scanSensitiveText(raw);
    expect(findings.length).toBeGreaterThanOrEqual(8);

    const { sanitized, redactedCount } = redactSensitiveText(raw);
    expect(redactedCount).toBeGreaterThanOrEqual(8);
    expect(sanitized).toContain('[REDACTED-AADHAAR]');
    expect(sanitized).toContain('[REDACTED-PAN]');
    expect(sanitized).toContain('[REDACTED-PHONE]');
    expect(sanitized).toContain('[REDACTED-EMAIL]');
    expect(sanitized).toContain('[REDACTED-UPI]');
    expect(sanitized).toContain('[REDACTED-SECRET]');
    expect(sanitized).toContain('[REDACTED-BANK]');
    expect(sanitized).toContain('[REDACTED-JOB-CARD]');
    expect(sanitized).toContain('[REDACTED-COORDS]');
    expect(sanitized).toContain('[REDACTED-NAME]');
    expect(sanitized).not.toContain('Ramesh Kumar');
    expect(sanitized).not.toContain('9876543210');
  });

  it('rejects raw phone, Aadhaar-like, PAN, and malformed finding references', () => {
    expect(validateMaskedFindingRef('SA-TN-2026-014').valid).toBe(true);
    expect(validateMaskedFindingRef('9876543210').valid).toBe(false);
    expect(validateMaskedFindingRef('123456789012').valid).toBe(false);
    expect(validateMaskedFindingRef('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedFindingRef('').valid).toBe(false);
  });

  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    expect(neutralizeCsvCell('=HYPERLINK("http://evil.com")')).toBe(
      '"\'=HYPERLINK(""http://evil.com"")"',
    );
    expect(neutralizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(neutralizeCsvCell('@cmd')).toBe('"\'@cmd"');
    expect(neutralizeCsvCell('-100')).toBe('"\'-100"');
    expect(neutralizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});

describe('schema & catalog integrity (#6952)', () => {
  it('validates ISO dates strictly', () => {
    expect(isIsoDate('2026-12-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('28-12-2026')).toBe(false);
  });

  it('validates every official source metadata entry and HTTPS URL', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      const check = validateSourceMetadata(source);
      expect(check.errors, `source ${source.id}`).toEqual([]);
      expect(safeHttpsUrl(source.sourceUrl), `url ${source.id}`).toBeTruthy();
    }
  });

  it('validates every illustrative sample entry and keeps officiallyConfirmed false', () => {
    for (const sample of ILLUSTRATIVE_SAMPLE_ENTRIES) {
      expect(validateRegisterEntrySchema(sample).valid).toBe(true);
      expect(sample.isIllustrativeSample).toBe(true);
      expect(sample.officiallyConfirmed).toBe(false);
    }
  });
});

describe('local storage persistence & recovery (#6952)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  it('saves sanitized entries locally and recovers gracefully from corrupt payloads', () => {
    const saveResult = saveRegisterState({
      entries: [
        {
          ...ILLUSTRATIVE_SAMPLE_ENTRIES[0],
          id: 'u-1',
          isIllustrativeSample: false,
          provenance: 'user_entered',
          correctiveActionNotes: 'Contact complainant: Priya Sharma on 9876543210',
        },
      ],
      checkedDocs: ['doc-audit-para'],
    });

    expect(saveResult.persisted).toBe(true);
    const loaded = loadRegisterState();
    expect(loaded.entries).toHaveLength(1);
    expect(loaded.entries[0].correctiveActionNotes).toContain('[REDACTED-NAME]');
    expect(loaded.entries[0].correctiveActionNotes).toContain('[REDACTED-PHONE]');
    expect(loaded.entries[0].officiallyConfirmed).toBe(false);
    expect(loaded.checkedDocs).toEqual(['doc-audit-para']);

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadRegisterState();
    expect(recovered.entries).toEqual([]);
    expect(recovered.checkedDocs).toEqual([]);

    clearRegisterState();
    expect(loadRegisterState().entries).toEqual([]);
  });
});
