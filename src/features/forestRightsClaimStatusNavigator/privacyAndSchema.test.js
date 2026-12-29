import { describe, it, expect, beforeEach } from 'vitest';
import { AUTHORITATIVE_SOURCES, ILLUSTRATIVE_DEMO_SCENARIOS } from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeForStorage,
} from './privacy.js';
import {
  DATA_KINDS,
  isAllowedOfficialUrl,
  parseIsoDate,
  validateCorrectionReport,
  validateNavigatorSelection,
  validateSourceRecord,
} from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

describe('forestRightsClaimStatusNavigator schema & privacy', () => {
  beforeEach(() => {
    clearNavigatorState();
  });

  it('accepts only strict HTTPS official allowlisted hosts', () => {
    expect(isAllowedOfficialUrl('https://forestrights.tribal.gov.in')).toBe(true);
    expect(isAllowedOfficialUrl('https://tribal.maharashtra.gov.in/path')).toBe(true);
    expect(isAllowedOfficialUrl('https://pgportal.gov.in')).toBe(true);
    expect(isAllowedOfficialUrl('http://tribal.nic.in')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('https://tribal.nic.in.evil.com')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@tribal.nic.in')).toBe(false);
    expect(isAllowedOfficialUrl('https://tribal.nic.in:8443')).toBe(false);
    expect(isAllowedOfficialUrl('https://example.org')).toBe(false);
  });

  it('validates every authoritative source record and separates illustrative demos', () => {
    expect(AUTHORITATIVE_SOURCES.length).toBeGreaterThan(10);
    for (const src of AUTHORITATIVE_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.errors, `source ${src.id}`).toEqual([]);
      expect(check.valid).toBe(true);
      expect(src.dataKind).toBe(DATA_KINDS.OFFICIAL_REFERENCE);
    }
    for (const demo of ILLUSTRATIVE_DEMO_SCENARIOS) {
      expect(demo.dataKind).toBe(DATA_KINDS.ILLUSTRATIVE_DEMO);
    }
  });

  it('rejects non-existent calendar dates', () => {
    expect(parseIsoDate('2026-12-28')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('28-12-2026')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('validates navigator selections and correction reports', () => {
    const badSel = validateNavigatorSelection({ jurisdiction: '' });
    expect(badSel.valid).toBe(false);
    expect(badSel.fieldErrors.jurisdiction).toBeTruthy();

    const badCorr = validateCorrectionReport({
      sourceId: '',
      category: 'invalid',
      officialRefUrl: 'https://evil.example.com',
      summary: 'short',
    });
    expect(badCorr.valid).toBe(false);
    expect(badCorr.fieldErrors.sourceId).toBeTruthy();
    expect(badCorr.fieldErrors.category).toBeTruthy();
    expect(badCorr.fieldErrors.officialRefUrl).toBeTruthy();
    expect(badCorr.fieldErrors.summary).toBeTruthy();

    const okCorr = validateCorrectionReport({
      sourceId: 'src-state-od-outdated-note',
      category: 'outdated_rule',
      officialRefUrl: 'https://stsc.odisha.gov.in',
      summary: 'Circular link updated to the latest state notification.',
    });
    expect(okCorr.valid).toBe(true);
  });

  it('detects and redacts PII and community-sensitive location cues', () => {
    const raw =
      'Claimant: Ramesh Kumar, Aadhaar 1234-5678-9012, PAN ABCDE1234F, email test@example.com, phone +91 98765 43210, IFSC SBIN0001234, GPS 19.1234, 73.4567, Compartment C-18, sacred grove';
    const findings = detectSensitiveData(raw);
    const ids = findings.map((f) => f.id);
    expect(ids).toContain('aadhaar');
    expect(ids).toContain('pan');
    expect(ids).toContain('email');
    expect(ids).toContain('phone');
    expect(ids).toContain('ifsc');
    expect(ids).toContain('gps');
    expect(ids).toContain('forest_location_ref');
    expect(ids).toContain('sacred_site');
    expect(ids).toContain('name_cue');

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('1234-5678-9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('19.1234');
    expect(redacted).not.toContain('C-18');
    expect(redacted).not.toContain('sacred grove');
    expect(redacted).toContain('[REDACTED-ID]');
    expect(redacted).toContain('[REDACTED-COORDINATES]');
  });

  it('masks reference codes and neutralizes CSV formula injection', () => {
    expect(maskReferenceCode('FRA-2026-00491')).toBe('***********491');
    expect(maskReferenceCode('123')).toBe('**3');
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('a, "b"')).toBe('"a, ""b"""');
  });

  it('sanitizes notes before saving and supports safe clearing', () => {
    const sanitized = sanitizeForStorage('Phone 9876543210 and Beat B-12');
    expect(sanitized.redactedCount).toBe(2);
    expect(sanitized.value).not.toContain('9876543210');

    const saved = saveNavigatorState({
      jurisdiction: 'odisha',
      maskedRef: 'FRA-2026-99881',
      redactedNote: 'Contact 9876543210',
      checkedDocs: ['doc-dated-receipt'],
    });
    expect(saved.ok).toBe(true);

    const loaded = loadNavigatorState();
    expect(loaded.state.jurisdiction).toBe('odisha');
    expect(loaded.state.maskedRef).toBe('***********881');
    expect(loaded.state.redactedNote).not.toContain('9876543210');

    clearNavigatorState();
    const afterClear = loadNavigatorState();
    expect(afterClear.state.jurisdiction).toBe('national');
    expect(afterClear.state.checkedDocs).toEqual([]);
  });
});
