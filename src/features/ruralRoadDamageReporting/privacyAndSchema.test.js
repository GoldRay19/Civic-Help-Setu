import { afterEach, describe, expect, it, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  isAllowedOfficialUrl,
  isValidIsoDate,
  maskReferenceId,
  redactSensitiveText,
  sanitizeReportRecord,
  stripForbiddenKeys,
} from './privacy.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { ALLOWED_OFFICIAL_HOSTS, STORAGE_KEY } from './schema.js';

afterEach(() => {
  vi.unstubAllGlobals();
  clearWorkspaceState();
});

describe('privacy, schema, and allowlist invariants (#7863)', () => {
  it('ensures every official source uses an allowlisted HTTPS .gov.in/.nic.in URL and valid dates', () => {
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      expect(isAllowedOfficialUrl(source.sourceUrl)).toBe(true);
      const hostname = new URL(source.sourceUrl).hostname.toLowerCase();
      expect(ALLOWED_OFFICIAL_HOSTS).toContain(hostname);
      expect(hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in')).toBe(true);
      expect(isValidIsoDate(source.lastVerifiedDate)).toBe(true);
      expect(source.publishedDate === null || isValidIsoDate(source.publishedDate)).toBe(true);
      expect(source.authority.length).toBeGreaterThan(3);
      expect(source.jurisdictionLabel.length).toBeGreaterThan(3);
      expect(source.fallbackChannel.length).toBeGreaterThan(5);
    }
  });

  it('rejects unsafe or unverified URLs', () => {
    expect(isAllowedOfficialUrl('http://pmgsy.nic.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@pmgsy.nic.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://pmgsy.nic.in:8443/')).toBe(false);
    expect(isAllowedOfficialUrl('https://phishing.example.com/pmgsy.nic.in')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates real calendar ISO dates including leap years', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('detects and redacts sensitive personal data without corrupting PMGSY work codes', () => {
    const sample =
      'Reach me at citizen@example.com or 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, car MH12AB1234, GPS 18.5204, 73.8567, House No 42.';
    const found = detectSensitiveData(sample).map((f) => f.id);
    expect(found).toContain('email');
    expect(found).toContain('phone');
    expect(found).toContain('aadhaar');
    expect(found).toContain('pan');
    expect(found).toContain('vehicle');
    expect(found).toContain('precise_gps');
    expect(found).toContain('home_address');

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('MH12AB1234');
    expect(redacted).not.toContain('18.5204');

    const cleanBoardCode = 'PMGSY-III Package MH0102 DLP active';
    expect(detectSensitiveData(cleanBoardCode)).toEqual([]);
  });

  it('masks complaint reference IDs and strips forbidden keys', () => {
    expect(maskReferenceId('GRV-2026-987654')).toBe('****-7654');
    expect(maskReferenceId('1234')).toBe('****');
    expect(maskReferenceId('')).toBe('');

    const stripped = stripForbiddenKeys({
      district: 'Satara',
      name: 'Should Strip',
      phone: '9876543210',
      photoData: 'data:image/png;base64,abc',
      latitude: 18.52,
      EXIF: { camera: 'test' },
    });
    expect(stripped).toEqual({ district: 'Satara' });
  });

  it('sanitizes full report records and rejects invalid entries', () => {
    expect(sanitizeReportRecord(null)).toBeNull();
    expect(sanitizeReportRecord({ id: 'x', district: 'Satara' })).toBeNull();

    const sanitized = sanitizeReportRecord({
      id: 'rep-1',
      stateCode: 'INVALID',
      district: 'Satara',
      village: 'Wai GP',
      stretchLabel: 'School road near 9876543210',
      observedDate: '2026-12-29',
      maskedReferenceId: 'MS20260099',
      name: 'Hidden Name',
      email: 'a@b.com',
      photoData: 'base64',
    });
    expect(sanitized.name).toBeUndefined();
    expect(sanitized.email).toBeUndefined();
    expect(sanitized.photoData).toBeUndefined();
    expect(sanitized.stretchLabel).not.toContain('9876543210');
    expect(sanitized.maskedReferenceId).toBe('****-0099');
  });

  it('recovers gracefully from corrupt or blocked localStorage', () => {
    const store = new Map([[STORAGE_KEY, '{not-valid-json']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, val) => store.set(key, val),
        removeItem: (key) => store.delete(key),
      },
    });

    const loaded = loadWorkspaceState();
    expect(loaded.recovered).toBe(true);
    expect(loaded.mode).toBe('memory');

    // Throwing storage falls back cleanly to memory
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {
          throw new Error('SecurityError');
        },
      },
    });

    const saved = saveWorkspaceState({ checkedIds: ['chk_safety_first'], reports: [] });
    expect(saved.mode).toBe('memory');
    expect(saved.state.checkedIds).toEqual(['chk_safety_first']);
    expect(loadWorkspaceState().state.checkedIds).toEqual(['chk_safety_first']);
  });
});
