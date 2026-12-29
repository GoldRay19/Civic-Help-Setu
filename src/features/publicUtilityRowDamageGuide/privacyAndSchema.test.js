// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactCivicNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  isValidIsoDate,
  validateCorrectionDraft,
  validateFollowUpEntry,
  validateOfficialSource,
} from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';

describe('schema validation', () => {
  it('validates real ISO dates and rejects impossible ones', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-03-10', '2026-12-29')).toBe(294);
    expect(daysBetweenIsoDates('bad', '2026-12-29')).toBeNull();
  });

  it('validates every official source in catalog.js', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateOfficialSource(source);
      expect(result.valid, `Source ${source.id} invalid: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects invalid follow-up entries and correction drafts', () => {
    const badEntry = validateFollowUpEntry(
      {
        shortLabel: 'Hi',
        stateId: '',
        utilityType: 'wrong',
        damageType: 'wrong',
        stage: 'wrong',
        incidentDate: '2027-01-01',
        nextReviewDate: '2026-01-01',
        summaryNotes: 'x'.repeat(650),
      },
      '2026-12-29'
    );
    expect(badEntry.valid).toBe(false);
    expect(badEntry.errors.shortLabel).toBeTruthy();
    expect(badEntry.errors.incidentDate).toBeTruthy();
    expect(badEntry.errors.nextReviewDate).toBeTruthy();
    expect(badEntry.errors.summaryNotes).toBeTruthy();

    const badDraft = validateCorrectionDraft({
      sourceId: 'src-indiacode',
      issueType: 'broken_link',
      details: 'Too short',
      officialUrlHint: 'http://insecure.example.com',
    });
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.details).toBeTruthy();
    expect(badDraft.errors.officialUrlHint).toBeTruthy();
  });
});

describe('privacy & URL safety', () => {
  it('redacts personal identifiers, parcel numbers, vehicles, IFSC, UPI, and work-order IDs', () => {
    const input =
      'Call 9876543210, email a@b.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, MH 12 AB 1234, IFSC SBIN0001234, name@oksbi, Survey 42/B, WO-2026-12345, OTP 456789, a/c 123456789012';
    const redacted = redactCivicNote(input);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.com');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('MH 12 AB 1234');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('name@oksbi');
    expect(redacted).not.toContain('42/B');
    expect(redacted).not.toContain('WO-2026-12345');
    expect(redacted).not.toContain('456789');
    expect(redacted).not.toContain('123456789012');

    const detected = detectSensitivePatterns(input);
    expect(detected.length).toBeGreaterThanOrEqual(5);
  });

  it('rejects non-HTTPS or dangerous URLs and strips query strings', () => {
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('http://dot.gov.in')).toBe('');
    expect(safeHttpsUrl('https://user:pass@dot.gov.in')).toBe('');
    expect(safeShareableHttpsUrl('https://dot.gov.in/row?id=123#frag')).toBe('https://dot.gov.in/row');
  });

  it('escapes spreadsheet formulas in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+SUM(A1)')).toBe(`"'+SUM(A1)"`);
    expect(escapeCsvCell('safe "quoted"')).toBe(`"safe ""quoted"""`);
  });
});

describe('storage redaction & fallback', () => {
  beforeEach(() => {
    clearGuideState();
  });

  it('persists sanitized entries and strips sensitive patterns on save', () => {
    const res = saveGuideState({
      stateId: 'karnataka',
      utilityType: 'electricity_transmission_hv',
      damageType: 'crops_trees_land',
      landTenure: 'agricultural_farmland',
      checkedChecklistIds: ['ev-wide-before-after'],
      followUpEntries: [
        {
          id: 'n1',
          shortLabel: 'Tower crack 9876543210',
          summaryNotes: 'Email test@example.org',
          stateId: 'karnataka',
          utilityType: 'electricity_transmission_hv',
          damageType: 'crops_trees_land',
          stage: 'evidence_collected',
          incidentDate: '2026-12-20',
        },
      ],
    });
    expect(res.persisted).toBe(true);
    const loaded = loadGuideState();
    expect(loaded.stateId).toBe('karnataka');
    expect(loaded.followUpEntries[0].shortLabel).not.toContain('9876543210');
    expect(loaded.followUpEntries[0].summaryNotes).not.toContain('test@example.org');
  });
});
