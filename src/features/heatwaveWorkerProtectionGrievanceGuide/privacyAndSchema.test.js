import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  JURISDICTION_PROFILES,
  RULE_PROVENANCE_RECORDS,
  VERIFIED_NATIONAL_RESOURCES,
} from './catalog.js';
import {
  detectSensitiveContent,
  maskTicketCode,
  redactSensitiveText,
  validateEmergencyTelHref,
  validateOfficialHttpsUrl,
} from './privacy.js';
import { isRealIsoDate, validateCatalog, validateCatalogRecord } from './schema.js';
import {
  loadChecklistState,
  loadDrafts,
  resetAllLocalData,
  saveChecklistState,
  saveDraft,
  STORAGE_KEYS,
} from './storage.js';

describe('privacy, schema, and storage safety (#7323)', () => {
  beforeEach(() => {
    resetAllLocalData();
  });

  it('validates the full static catalog cleanly', () => {
    const result = validateCatalog(RULE_PROVENANCE_RECORDS);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('ensures every official URL in resources and jurisdiction profiles is HTTPS', () => {
    for (const res of VERIFIED_NATIONAL_RESOURCES) {
      expect(validateOfficialHttpsUrl(res.url)).not.toBe('');
    }
    for (const profile of JURISDICTION_PROFILES) {
      for (const link of profile.links) {
        expect(validateOfficialHttpsUrl(link.url)).not.toBe('');
      }
    }
  });

  it('rejects malformed catalog records (demo with URL, bad dates, non-HTTPS, reversed history)', () => {
    expect(isRealIsoDate('2026-02-29')).toBe(false);
    expect(isRealIsoDate('2024-02-29')).toBe(true);

    const badDemo = {
      ...RULE_PROVENANCE_RECORDS[0],
      id: 'bad-demo',
      origin: 'illustrative_demo',
      sourceUrl: 'https://ndma.gov.in/',
    };
    expect(validateCatalogRecord(badDemo).valid).toBe(false);

    const badHttp = {
      ...RULE_PROVENANCE_RECORDS[0],
      id: 'bad-http',
      sourceUrl: 'http://ndma.gov.in/',
    };
    expect(validateCatalogRecord(badHttp).valid).toBe(false);

    const badHistory = {
      ...RULE_PROVENANCE_RECORDS[0],
      id: 'bad-hist',
      history: [
        { version: 'v2', date: '2026-12-20', status: 'current', summary: 'newer' },
        { version: 'v1', date: '2026-01-10', status: 'superseded', summary: 'older' },
      ],
    };
    expect(validateCatalogRecord(badHistory).valid).toBe(false);

    const badConflict = {
      ...RULE_PROVENANCE_RECORDS[0],
      id: 'bad-conflict',
      status: 'conflicting',
      conflictNote: null,
    };
    expect(validateCatalogRecord(badConflict).valid).toBe(false);
  });

  it('redacts PII, bank/UPI, OTP, health notes, and addresses while sanitizing HTML', () => {
    const sample =
      'Call 9876543210, Aadhaar 2345 6789 0123, PAN ABCDE1234F, email a@b.co, UPI worker@okaxis, IFSC SBIN0001234, OTP 9988, BP high today, House No 44/A <script>alert(1)</script>';
    const redacted = redactSensitiveText(sample);
    expect(detectSensitiveContent(sample)).toBe(true);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('worker@okaxis');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('9988');
    expect(redacted).not.toContain('<script>');
    expect(redacted).not.toContain('BP high');
    expect(redacted).not.toContain('House No 44/A');
  });

  it('masks ticket codes and rejects unsafe URL schemes', () => {
    expect(maskTicketCode('GRV-2026-9876')).toMatch(/^\*+9876$/);
    expect(maskTicketCode('123')).toBe('****');
    expect(validateOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(validateOfficialHttpsUrl('http://example.gov.in')).toBe('');
    expect(validateOfficialHttpsUrl('https://user:pass@ndma.gov.in')).toBe('');
    expect(validateEmergencyTelHref('112')).toBe('tel:112');
    expect(validateEmergencyTelHref('javascript:112')).toBe('');
  });

  it('recovers from corrupted localStorage and falls back to memory when storage throws', () => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEYS.CHECKLIST, '{broken-json');
      const loaded = loadChecklistState();
      expect(loaded.corrupted).toBe(true);
      expect(loaded.ids).toEqual([]);
    }

    const origDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    });
    const saved = saveChecklistState(['mdw-1']);
    expect(saved.backend).toBe('memory');
    expect(loadChecklistState().ids).toEqual(['mdw-1']);

    const savedDraft = saveDraft({
      category: 'missing_drinking_water',
      workerSetting: 'construction_site',
      stateCode: 'DL',
      wardOrLandmark: 'Ward 2',
      summaryText: 'Water point dry with phone 9876543210.',
      ticketRef: 'TKN-12345',
    });
    expect(savedDraft.backend).toBe('memory');
    expect(loadDrafts().drafts[0].summaryText).not.toContain('9876543210');

    if (origDescriptor) Object.defineProperty(globalThis, 'window', origDescriptor);
    else vi.unstubAllGlobals();
  });
});
