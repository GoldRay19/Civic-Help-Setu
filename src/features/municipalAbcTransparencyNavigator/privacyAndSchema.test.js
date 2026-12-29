import { afterEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactNavigatorText,
  safeExportCell,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
  STORAGE_KEY,
} from './storage.js';

afterEach(() => {
  clearNavigatorState();
});

describe('catalog schema integrity', () => {
  it('validates every record in OFFICIAL_SOURCES against strict schema rules', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    for (const record of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(record);
      expect(result.valid, `${record.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects non-HTTPS, non-.gov.in/.nic.in URLs and malformed dates', () => {
    expect(isOfficialHttpsUrl('https://awbi.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://dahd.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://awbi.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://evil.example/awbi.gov.in')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);

    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('blocks sensitive values in correction reports without echoing them', () => {
    const res = validateCorrectionReport({
      issueType: 'privacy_concern',
      geography: 'Karnataka',
      sourceUrl: 'https://bbmp.gov.in/',
      summary: 'Please call 9876543210 regarding feeder: John Doe at 12.9716, 77.5946',
    });
    expect(res.valid).toBe(false);
    const joined = res.errors.join(' ');
    expect(joined).not.toContain('9876543210');
    expect(joined).not.toContain('John Doe');
    expect(joined).not.toContain('12.9716');
  });
});

describe('privacy redaction and disallowed uploads', () => {
  it('redacts personal data, OTPs, coordinates, and grievance references', () => {
    const raw =
      'Name: Jane Doe, phone 9876543210, otp: 4821, grievance no: ABC-991, email test@example.com, coords 19.0760, 72.8777';
    const redacted = redactNavigatorText(raw);
    expect(redacted).not.toContain('Jane Doe');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('4821');
    expect(redacted).not.toContain('ABC-991');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('19.0760');

    const detected = detectSensitiveData(raw);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories.length).toBeGreaterThanOrEqual(4);
  });

  it('strips disallowed upload and location keys from drafts', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      notes: 'safe note',
      file: 'binary',
      gps: '12.9,77.6',
      photo: 'data:image/png;base64,...',
    });
    expect(cleaned).toEqual({ notes: 'safe note' });
    expect(strippedKeys.sort()).toEqual(['file', 'gps', 'photo']);

    const { draft, redactedFields } = redactDraftObject({
      notes: 'Call 9876543210',
      attachment: 'secret.pdf',
    });
    expect(draft.attachment).toBeUndefined();
    expect(draft.notes).not.toContain('9876543210');
    expect(redactedFields).toEqual(expect.arrayContaining(['attachment', 'notes']));
  });

  it('escapes formula prefixes for safe spreadsheet copying', () => {
    expect(safeExportCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(safeExportCell('Normal text')).toBe('Normal text');
  });
});

describe('consent-gated storage', () => {
  it('writes zero data without explicit consent', () => {
    const res = saveNavigatorState({ notes: 'test' }, { consentGiven: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadNavigatorState()).toBeNull();
  });

  it('saves redacted state with consent and purges fully on clear', () => {
    const saved = saveNavigatorState(
      {
        jurisdictionId: 'karnataka',
        notes: 'Contact 9876543210 about Ward 9',
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');

    const loaded = loadNavigatorState();
    expect(loaded.jurisdictionId).toBe('karnataka');
    expect(loaded.notes).not.toContain('9876543210');

    clearNavigatorState();
    expect(loadNavigatorState()).toBeNull();
    if (typeof window !== 'undefined' && window.localStorage) {
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    }
  });
});
