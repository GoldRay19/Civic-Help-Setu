import { beforeEach, describe, expect, it } from 'vitest';
import {
  detectSensitiveData,
  redactDraftObject,
  redactGuideText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateAssetRef,
  validateCorrectionReport,
  validateReportDraft,
  validateSourceRecord,
} from './schema.js';
import {
  clearGuideState,
  loadGuideState,
  saveGuideState,
  STORAGE_KEY,
} from './storage.js';

describe('schema validators', () => {
  it('validates ISO dates strictly and rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('accepts only HTTPS official domains (.gov.in, .nic.in, and kmcgov.in)', () => {
    expect(isOfficialHttpsUrl('https://mohua.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://www.kmcgov.in')).toBe(true);
    expect(isOfficialHttpsUrl('http://mohua.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('http://www.kmcgov.in')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/')).toBe(false);
    expect(isOfficialHttpsUrl('https://fakekmcgov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@mohua.gov.in/')).toBe(false);
  });

  it('rejects malformed source records', () => {
    expect(validateSourceRecord(null).valid).toBe(false);
    const bad = validateSourceRecord({
      id: 'x',
      title: 'Test',
      authority: 'Dept',
      geography: 'India',
      ruleVersion: 'v1',
      tier: 'central',
      sourceUrl: 'http://bad.example.com',
      lastVerifiedAt: 'invalid',
      freshnessState: 'guessing',
      dataKind: 'rumor',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('validates public asset references and rejects sensitive or malformed inputs', () => {
    expect(validateAssetRef('').valid).toBe(true);
    expect(validateAssetRef('w12 p04').normalized).toBe('W12-P04');
    expect(validateAssetRef('DEMO-POLE-12-04').valid).toBe(true);
    expect(validateAssetRef('x').valid).toBe(false);
    expect(validateAssetRef('9876543210').valid).toBe(false);
    expect(validateAssetRef('bad!@#$id').valid).toBe(false);
  });

  it('validates local report drafts and correction reports safely', () => {
    const missingLoc = validateReportDraft({
      issueCategoryId: 'dark_street',
      ownershipId: 'municipal_ulb',
      corridor: '',
      assetRef: '',
    });
    expect(missingLoc.valid).toBe(false);

    const sensitiveNotes = validateReportDraft({
      issueCategoryId: 'dark_street',
      ownershipId: 'municipal_ulb',
      corridor: 'Market link road',
      notes: 'resident: Ravi Kumar phone 9876543210',
    });
    expect(sensitiveNotes.valid).toBe(false);
    expect(sensitiveNotes.errors.join(' ')).not.toContain('9876543210');

    const badCorr = validateCorrectionReport({
      issueType: 'outdated_url',
      geography: 'Mumbai',
      sourceUrl: 'https://unofficial.org/',
      summary: 'My phone is 9876543210 and the link changed recently.',
    });
    expect(badCorr.valid).toBe(false);
    expect(badCorr.errors.join(' ')).not.toContain('9876543210');
  });
});

describe('privacy redaction & disallowed uploads', () => {
  it('strips disallowed upload keys cleanly', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      assetRef: 'W12-P04',
      photo: 'binary',
      files: ['a.jpg'],
      exif: { gps: '1,2' },
    });
    expect(cleaned).toEqual({ assetRef: 'W12-P04' });
    expect(strippedKeys.sort()).toEqual(['exif', 'files', 'photo']);
  });

  it('detects and redacts Aadhaar, phone, email, OTP, IFSC, UPI, coordinates, and HTML', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123 phone 9876543210 mail a@b.co OTP 4567 IFSC HDFC0001234 raj@upi 12.9716, 77.5946';
    const redacted = redactGuideText(raw);
    expect(redacted).not.toContain('<script>');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('4567');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('raj@upi');
    expect(redacted).not.toContain('12.9716');

    const check = detectSensitiveData(raw);
    expect(check.hasSensitive).toBe(true);
    expect(check.categories).toContain('phone');
    expect(check.categories).toContain('aadhaar');
  });

  it('redacts nested tracker objects inside draft payloads', () => {
    const { draft, redactedFields } = redactDraftObject({
      notes: 'Email me test@example.com',
      upload: 'should-strip',
      trackerEntries: [{ notes: 'Call 9876543210', assetRef: 'W12-P04' }],
    });
    expect(draft.upload).toBeUndefined();
    expect(redactedFields).toContain('upload');
    expect(redactedFields).toContain('notes');
    expect(draft.trackerEntries[0].notes).not.toContain('9876543210');
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearGuideState();
  });

  it('writes zero data without consent and purges cleanly when cleared', () => {
    const denied = saveGuideState({ assetRef: 'W12-P04' }, { consentGiven: false });
    expect(denied.saved).toBe(false);
    expect(denied.reason).toBe('consent_required');
    expect(loadGuideState()).toBeNull();

    const ok = saveGuideState(
      {
        jurisdictionId: 'tn_chennai',
        assetRef: 'W12-P04',
        notes: 'Call 9876543210',
      },
      { consentGiven: true }
    );
    expect(ok.saved).toBe(true);
    const loaded = loadGuideState();
    expect(loaded.jurisdictionId).toBe('tn_chennai');
    expect(loaded.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
    expect(STORAGE_KEY).toBe('chs_streetlight_hazard_escalation_v1');
  });
});
