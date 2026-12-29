// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import * as catalog from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactHubText,
  safeHttpUrl,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isHttpsOfficialUrl,
  isValidIsoDate,
  validateCatalogIntegrity,
  validateWorkflowInput,
} from './schema.js';
import { clearHubState, loadHubState, saveHubState, STORAGE_KEY } from './storage.js';

afterEach(() => {
  clearHubState();
  window.localStorage.clear();
});

describe('beneficiaryDataCorrectionHub schema & catalog integrity', () => {
  it('passes full referential integrity across sources, agencies, schemes, jurisdictions, and mismatch types', () => {
    const result = validateCatalogIntegrity({
      officialSources: catalog.OFFICIAL_SOURCES,
      agencies: catalog.AGENCIES,
      schemes: catalog.SCHEMES,
      jurisdictions: catalog.JURISDICTIONS,
      mismatchTypes: catalog.MISMATCH_TYPES,
    });
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('validates ISO dates and HTTPS URLs strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    expect(isHttpsOfficialUrl('https://uidai.gov.in/')).toBe(true);
    expect(isHttpsOfficialUrl('http://uidai.gov.in/')).toBe(false);
    expect(isHttpsOfficialUrl('javascript:alert(1)')).toBe(false);

    expect(safeHttpUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpUrl('https://pfms.nic.in/')).toBe('https://pfms.nic.in/');
  });

  it('validates workflow input edge cases', () => {
    expect(
      validateWorkflowInput({
        jurisdictionId: 'central_all_india',
        schemeId: 'pm_kisan',
        mismatchType: 'name',
        submissionDate: '',
        priorUpdatesCount: '',
      }).valid
    ).toBe(true);

    expect(
      validateWorkflowInput({
        jurisdictionId: 'central_all_india',
        schemeId: 'pm_kisan',
        mismatchType: 'dob',
        submissionDate: 'not-a-date',
        priorUpdatesCount: '-1',
      }).valid
    ).toBe(false);
  });
});

describe('beneficiaryDataCorrectionHub privacy & consent-gated storage', () => {
  it('strips disallowed upload and credential keys', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      schemeId: 'pm_kisan',
      aadhaarPdf: 'base64...',
      otp: '123456',
      password: 'secret',
      cancelledCheque: 'scan.png',
    });
    expect(cleaned).toEqual({ schemeId: 'pm_kisan' });
    expect(strippedKeys.sort()).toEqual(['aadhaarPdf', 'cancelledCheque', 'otp', 'password']);
  });

  it('redacts Aadhaar, PAN, phone, email, OTP, bank account, IFSC, UPI, DOB, and HTML tags', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123, PAN ABCDE1234F, +91 9876543210, test@example.com, OTP: 998877, A/C No 12345678901234, SBIN0001234, user@oksbi, DOB: 1990-05-12';
    const clean = redactHubText(raw);
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('2345 6789 0123');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('test@example.com');
    expect(clean).not.toContain('998877');
    expect(clean).not.toContain('12345678901234');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('user@oksbi');
    expect(clean).not.toContain('1990-05-12');

    const detected = detectSensitiveData(raw);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories.length).toBeGreaterThanOrEqual(6);
  });

  it('blocks saving without explicit consent and redacts before saving with consent', () => {
    const denied = saveHubState({ notes: 'hello' }, { consentGiven: false });
    expect(denied.saved).toBe(false);
    expect(denied.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveHubState(
      {
        jurisdictionId: 'karnataka',
        schemeId: 'eshram',
        mismatchType: 'address',
        notes: 'Call +91 9876543210 with OTP: 554433',
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');

    const loaded = loadHubState();
    expect(loaded.jurisdictionId).toBe('karnataka');
    expect(loaded.notes).not.toContain('9876543210');
    expect(loaded.notes).not.toContain('554433');

    const { draft } = redactDraftObject({ notes: 'safe note', otp: '1111' });
    expect(draft).toEqual({ notes: 'safe note' });
  });

  it('returns null safely when stored JSON is corrupted', () => {
    window.localStorage.setItem(STORAGE_KEY, '{invalid-json');
    expect(loadHubState()).toBeNull();
  });
});
