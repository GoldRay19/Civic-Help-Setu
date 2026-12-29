import { describe, expect, it } from 'vitest';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactPassNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeDraftForStorage,
} from './privacy.js';
import {
  diffIsoDays,
  isValidIsoDate,
  validateCorrectionDraftInput,
  validateEligibilityInput,
  validateGapReportInput,
  validateOfficialSource,
} from './schema.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('schema validation', () => {
  it('validates strict calendar ISO dates including leap years', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(diffIsoDays('2026-12-29', '2027-01-03')).toBe(5);
    expect(diffIsoDays('bad', '2027-01-03')).toBeNull();
  });

  it('validates official sources catalog cleanly', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const res = validateOfficialSource(src);
      expect(res.valid, `${src.id}: ${res.issues.join(', ')}`).toBe(true);
    });
    expect(
      validateOfficialSource({
        id: 'bad',
        title: 'Bad',
        authority: 'X',
        jurisdiction: 'Y',
        dataStatus: 'verified',
        dataKind: 'official_reference',
        url: 'http://insecure.example.com',
      }).valid,
    ).toBe(false);
  });

  it('rejects malformed eligibility, correction, and gap-report inputs', () => {
    expect(validateEligibilityInput(null).valid).toBe(false);
    expect(
      validateCorrectionDraftInput({
        operatorId: 'delhi_dtc',
        issueCode: 'none',
        incidentDate: '2026-02-30',
        shortSummary: 'short',
      }).valid,
    ).toBe(false);
    expect(
      validateGapReportInput({
        operatorId: 'delhi_dtc',
        gapType: 'broken_link',
        details: 'too short',
        officialReferenceUrl: 'javascript:alert(1)',
      }).valid,
    ).toBe(false);
  });
});

describe('privacy and URL safety helpers', () => {
  it('redacts personal identifiers, bus pass refs, OTPs, UPI, IFSC, and markup', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123, mobile 9876543210, pass no: DTC99887766, OTP: 482190, IFSC SBIN0001234, UPI user@okaxis, mail a@b.com';
    const cleaned = redactPassNote(raw);
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('DTC99887766');
    expect(cleaned).not.toContain('482190');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('user@okaxis');
    expect(cleaned).not.toContain('a@b.com');

    const detected = detectSensitivePatterns(raw);
    expect(detected.length).toBeGreaterThanOrEqual(4);
  });

  it('enforces HTTPS-only URLs and strips query strings/fragments', () => {
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('http://dtc.delhi.gov.in')).toBe('');
    expect(safeHttpsUrl('https://user:pass@dtc.delhi.gov.in')).toBe('');
    expect(safeShareableHttpsUrl('https://pass.gsrtc.in/home?id=123#frag')).toBe(
      'https://pass.gsrtc.in/home',
    );
  });

  it('neutralizes CSV formula injection', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+SUM(A1)')).toBe(`"'+SUM(A1)"`);
    expect(escapeCsvCell('@cmd')).toBe(`"'@cmd"`);
    expect(escapeCsvCell('normal "text"')).toBe(`"normal ""text"""`);
  });

  it('sanitizes draft objects before storage', () => {
    const clean = sanitizeDraftForStorage({
      id: 'd1',
      operatorId: 'delhi_dtc',
      shortSummary: 'Card ref UDID-12345678 rejected',
    });
    expect(clean.dataKind).toBe('local_draft_unverified');
    expect(clean.shortSummary).not.toContain('UDID-12345678');
  });
});

describe('storage resilience', () => {
  it('falls back safely when localStorage throws', () => {
    const broken = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('quota');
      },
      removeItem() {
        throw new Error('blocked');
      },
    };
    const loaded = loadWorkspaceState(broken);
    expect(loaded.usedFallback).toBe(true);
    expect(loaded.storageError).toBeTruthy();

    const saved = saveWorkspaceState({ operatorId: 'delhi_dtc' }, broken);
    expect(saved.ok).toBe(false);
    expect(saved.usedFallback).toBe(true);

    const cleared = clearWorkspaceState(broken);
    expect(cleared.ok).toBe(false);
  });
});
