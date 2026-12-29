import { afterEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactTrackerText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateSourceRecord,
} from './schema.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
  STORAGE_KEY,
} from './storage.js';

afterEach(() => {
  clearTrackerState();
});

describe('publicLegalAidTracker schema & catalog integrity', () => {
  it('validates every catalog source record against strict official HTTPS schema', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(10);
    for (const record of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(record);
      expect(result.errors, `Record ${record.id}`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('rejects non-official URLs, http URLs, javascript URLs, and invalid ISO dates', () => {
    expect(isOfficialHttpsUrl('https://nalsa.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://kslsa.kar.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);

    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });
});

describe('publicLegalAidTracker privacy & consent-gated storage', () => {
  it('redacts personal identifiers, financial data, secrets, and legal-aid references', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone +91 9876543210, email user@example.org, ' +
      'OTP 445566, A/C 123456789012, IFSC SBIN0001234, UPI user@oksbi, ' +
      'CNR MHPU010012342026, FIR No: 123/2026, LSAMS ID: LA-9988, lawyer: Priya Sharma';
    const redacted = redactTrackerText(sample);
    for (const leaked of [
      '1234 5678 9012',
      'ABCDE1234F',
      '9876543210',
      'user@example.org',
      '445566',
      '123456789012',
      'SBIN0001234',
      'user@oksbi',
      'MHPU010012342026',
      '123/2026',
      'LA-9988',
      'Priya Sharma',
    ]) {
      expect(redacted).not.toContain(leaked);
    }

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toContain('aadhaar');
    expect(detected.categories).toContain('cnr_number');
    expect(detected.categories).toContain('case_or_lsams_ref');
  });

  it('strips disallowed upload keys recursively', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      notes: 'safe note',
      file: 'binary',
      firCopy: 'scan.pdf',
      dataURL: 'data:text/plain;base64,abc',
    });
    expect(cleaned).toEqual({ notes: 'safe note' });
    expect(strippedKeys.sort()).toEqual(['dataURL', 'file', 'firCopy']);

    const nested = redactDraftObject({
      notes: 'Call 9876543210',
      nested: { idProof: 'scan', summary: 'Email a@b.com' },
    });
    expect(nested.draft.notes).toContain('[REDACTED_PHONE]');
    expect(nested.draft.nested.idProof).toBeUndefined();
    expect(nested.draft.nested.summary).toContain('[REDACTED_EMAIL]');
  });

  it('writes zero data before explicit consent, redacts on save, and purges on clear', () => {
    const refused = saveTrackerState(
      { notes: 'Keep private' },
      { consentGiven: false }
    );
    expect(refused.saved).toBe(false);
    expect(refused.reason).toBe('consent_required');
    expect(loadTrackerState()).toBeNull();

    const saved = saveTrackerState(
      {
        jurisdictionId: 'maharashtra',
        notes: 'Phone 9876543210 note',
        checkedDocIds: ['doc_written_request'],
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');

    const loaded = loadTrackerState();
    expect(loaded?.notes).not.toContain('9876543210');
    expect(loaded?.checkedDocIds).toEqual(['doc_written_request']);

    clearTrackerState();
    expect(loadTrackerState()).toBeNull();
    expect(STORAGE_KEY).toBe('chs_public_legal_aid_tracker_v1');
  });
});
