// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  detectSensitiveDataHints,
  redactSensitiveText,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateIncidentNoteDraft,
  validateOfficialSource,
} from './schema.js';
import {
  STORAGE_KEY,
  clearGuideState,
  loadGuideState,
  resetMemoryFallbackForTests,
  saveGuideState,
} from './storage.js';

afterEach(() => {
  localStorage.clear();
  resetMemoryFallbackForTests();
  vi.restoreAllMocks();
});

describe('privacy & URL safety', () => {
  it('redacts HTML tags, Aadhaar, PAN, phone, email, OTP, IFSC, UPI, DMS GPS, vehicle & diagnosis', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123 PAN ABCDE1234F +91 9876543210 a@b.in OTP: 482910 IFSC HDFC0001234 raj@ybl 19°04\'33"N 72°52\'39"E MH12AB1234 diagnosis: fracture';
    const out = redactSensitiveText(raw);
    expect(out).not.toContain('<script>');
    expect(out).not.toContain('2345 6789 0123');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('a@b.in');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('HDFC0001234');
    expect(out).not.toContain('raj@ybl');
    expect(out).not.toContain('MH12AB1234');
    expect(out).not.toContain('fracture');
  });

  it('detects sensitive data hints prior to saving', () => {
    const hints = detectSensitiveDataHints('Call 9876543210 near 18.5204, 73.8567');
    expect(hints.length).toBeGreaterThanOrEqual(2);
  });

  it('blocks javascript:, data:, embedded creds, and non-gov URLs when requireGovDomain is true', () => {
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialUrl('data:text/html,hi')).toBe('');
    expect(sanitizeOfficialUrl('https://user:pass@moef.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('https://example.org/', { requireGovDomain: true })).toBe('');
    expect(sanitizeOfficialUrl('https://forest.odisha.gov.in/', { requireGovDomain: true })).toBe(
      'https://forest.odisha.gov.in/'
    );
  });
});

describe('schema validation', () => {
  it('validates real calendar ISO dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('rejects future dates, short summaries, invalid branches, and missing privacy consent', () => {
    const res = validateIncidentNoteDraft(
      {
        jurisdictionId: 'invalid_state',
        incidentType: 'unknown',
        zoneContext: 'nowhere',
        urgencyId: 'bad',
        incidentDate: '2027-01-15',
        summary: 'short',
        privacyConfirmed: false,
      },
      { referenceDate: '2026-12-29' }
    );
    expect(res.valid).toBe(false);
    expect(res.errors.jurisdictionId).toBeTruthy();
    expect(res.errors.incidentDate).toMatch(/future/i);
    expect(res.errors.summary).toBeTruthy();
    expect(res.errors.privacyConfirmed).toBeTruthy();
  });

  it('builds a redacted local_draft_unverified note for valid input', () => {
    const res = validateIncidentNoteDraft(
      {
        jurisdictionId: 'maharashtra',
        incidentType: 'crop_damage',
        zoneContext: 'buffer_esz',
        urgencyId: 'post_incident_damage',
        incidentDate: '2026-12-20',
        summary: 'Wild boar entered field overnight; contact 9876543210 removed automatically.',
        nextStep: 'Visit Range Forest Office tomorrow morning.',
        privacyConfirmed: true,
      },
      { referenceDate: '2026-12-29' }
    );
    expect(res.valid).toBe(true);
    expect(res.draft.recordType).toBe('local_draft_unverified');
    expect(res.draft.summary).not.toContain('9876543210');
    expect(res.draft.redactedCount).toBeGreaterThan(0);
  });

  it('validates source-correction drafts and rejects non-government URLs', () => {
    const bad = validateCorrectionDraft({
      category: 'outdated',
      jurisdictionId: 'maharashtra',
      notes: 'Updated GR issued on official site.',
      officialUrl: 'https://unofficial-blog.example.com/news',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.officialUrl).toBeTruthy();

    const good = validateCorrectionDraft({
      category: 'missing',
      jurisdictionId: 'karnataka',
      notes: 'Adding verified Karnataka official forest portal reference.',
      officialUrl: 'https://rtionline.karnataka.gov.in/',
    });
    expect(good.valid).toBe(true);
    expect(good.draft.recordType).toBe('local_correction_draft_unsubmitted');
  });

  it('rejects non-gov URLs in validateOfficialSource', () => {
    const check = validateOfficialSource({
      id: 'bad-src',
      title: 'Unofficial',
      authority: 'Blog',
      jurisdiction: 'All India',
      url: 'https://example.com/guide',
      lastVerifiedAt: '2026-12-29',
      status: 'verified',
    });
    expect(check.valid).toBe(false);
  });
});

describe('storage resilience', () => {
  it('recovers safely from corrupt JSON in localStorage', () => {
    localStorage.setItem(STORAGE_KEY, '{corrupt json!!!');
    const loaded = loadGuideState();
    expect(loaded.parseError).toBe(true);
    expect(loaded.state.notes).toEqual([]);
    expect(loaded.state.checkedEvidence).toEqual([]);
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const saved = saveGuideState({
      checkedEvidence: ['ev-written-intimation'],
      notes: [
        {
          id: 'n1',
          summary: 'Call 9876543210 for follow up',
          incidentDate: '2026-12-20',
        },
      ],
      correctionDrafts: [],
    });
    expect(saved.fallback).toBe(true);
    expect(saved.state.notes[0].summary).not.toContain('9876543210');
    clearGuideState();
  });
});
