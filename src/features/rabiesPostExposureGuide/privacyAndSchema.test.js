// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactGuideText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';
import {
  clearGuideState,
  loadGuideState,
  saveGuideState,
  STORAGE_KEY,
} from './storage.js';

describe('rabiesPostExposureGuide catalog schema & privacy', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  afterEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  it('validates every catalog source record against HTTPS .gov.in / .nic.in schema', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    for (const source of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(source);
      expect(res.valid, `${source.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates ISO dates and official HTTPS domains strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    expect(isOfficialHttpsUrl('https://ncdc.mohfw.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://ncdc.mohfw.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://evil.gov.in.example.com/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('redacts personal identifiers, medical IDs, secrets, and strips disallowed upload keys', () => {
    const sample =
      'Patient: Alice Rao, phone 9876543210, email alice@example.com, ABHA: 12-3456-7890-1234, OPD No: OPD-4455, OTP 123456, IFSC SBIN0001234';
    const cleaned = redactGuideText(sample);
    expect(cleaned).not.toContain('Alice Rao');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('alice@example.com');
    expect(cleaned).not.toContain('12-3456-7890-1234');
    expect(cleaned).not.toContain('OPD-4455');
    expect(cleaned).not.toContain('123456');
    expect(cleaned).not.toContain('SBIN0001234');

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories.length).toBeGreaterThanOrEqual(4);

    const { clean, strippedKeys } = stripDisallowedUploadKeys({
      notes: 'safe note',
      woundPhoto: 'data:image/png;base64,abc',
      prescriptionScan: 'secret',
      attachments: [],
    });
    expect(clean.notes).toBe('safe note');
    expect(clean.woundPhoto).toBeUndefined();
    expect(strippedKeys).toEqual(['woundPhoto', 'prescriptionScan', 'attachments']);

    const redactedDraft = redactDraftObject({
      notes: 'Call 9876543210',
      arvCardScan: 'base64data',
    });
    expect(redactedDraft.draft.arvCardScan).toBeUndefined();
    expect(redactedDraft.draft.notes).not.toContain('9876543210');
  });

  it('enforces consent-gated storage, pre-save redaction, and full purge on withdrawal', () => {
    const denied = saveGuideState({ notes: 'test' }, { consentGiven: false });
    expect(denied.saved).toBe(false);
    expect(denied.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveGuideState(
      {
        jurisdictionId: 'karnataka',
        notes: 'Check clinic hours; phone 9876543210',
        checkedDocIds: ['doc-wound-wash'],
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');

    const loaded = loadGuideState();
    expect(loaded.jurisdictionId).toBe('karnataka');
    expect(loaded.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('rejects invalid correction reports cleanly', () => {
    const invalid = validateCorrectionReport({
      issueType: 'not_real',
      geography: '',
      sourceUrl: 'https://example.org',
      summary: 'short',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBe(4);
  });
});
