import { describe, expect, it, beforeEach } from 'vitest';
import { WORKFLOW_CATALOG } from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactDraftObject,
  redactWorkflowText,
  safeHttpUrl,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAdminOverride,
  validateCatalogIntegrity,
  validateGapReport,
  validateWorkflowInput,
} from './schema.js';
import {
  clearAdminState,
  clearCitizenDraft,
  loadAdminState,
  loadCitizenDraft,
  saveAdminState,
  saveCitizenDraft,
} from './storage.js';

describe('schema integrity and validation', () => {
  it('validates complete catalog referential integrity and https URLs', () => {
    const result = validateCatalogIntegrity(WORKFLOW_CATALOG);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects malformed source records and unknown sourceIds', () => {
    const bad = validateCatalogIntegrity({
      officialSources: [
        {
          id: 's1',
          title: 'Bad HTTP Source',
          authority: 'Test',
          jurisdiction: 'Central',
          url: 'http://example.com',
          lastVerified: '2026-02-30',
          tag: 'UNKNOWN_TAG',
        },
      ],
      schemes: [{ id: 'ignoaps_old_age', sourceIds: ['missing'] }],
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates ISO dates and workflow inputs strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    const invalid = validateWorkflowInput({
      jurisdictionId: 'unknown_state',
      schemeId: 'fake_scheme',
      issueTrack: 'bad_track',
      submissionDate: '2026-13-45',
      monthsOnHold: 999,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.jurisdictionId).toBeTruthy();
    expect(invalid.fieldErrors.schemeId).toBeTruthy();
    expect(invalid.fieldErrors.issueTrack).toBeTruthy();
    expect(invalid.fieldErrors.submissionDate).toBeTruthy();
    expect(invalid.fieldErrors.monthsOnHold).toBeTruthy();
  });

  it('validates admin overrides and citizen gap reports', () => {
    const known = WORKFLOW_CATALOG.officialSources.map((s) => s.id);
    expect(
      validateAdminOverride(
        {
          sourceId: 'src_nsap_portal',
          tag: 'VERIFIED',
          lastVerified: '2026-12-29',
          url: 'https://nsap.nic.in/',
          reviewerNote: 'Checked live portal notice',
        },
        known
      ).valid
    ).toBe(true);

    expect(
      validateAdminOverride(
        {
          sourceId: 'nope',
          tag: 'VERIFIED',
          lastVerified: 'bad',
          url: 'javascript:alert(1)',
          reviewerNote: 'hi',
        },
        known
      ).valid
    ).toBe(false);

    expect(
      validateGapReport(
        {
          sourceId: 'src_nsap_portal',
          issueKind: 'outdated_fee_or_rule',
          summary: 'State portal fee table was revised recently.',
        },
        known
      ).valid
    ).toBe(true);
    expect(
      validateGapReport(
        { sourceId: 'src_nsap_portal', issueKind: 'bad', summary: 'short' },
        known
      ).valid
    ).toBe(false);
  });
});

describe('privacy redaction, upload blocking, and CWE-1236 safety', () => {
  it('redacts OTP, Aadhaar, PPO, bank account, IFSC, UPI, phone, email, DOB, and names', () => {
    const raw =
      'Name: Ramesh Kumar, OTP 482910, Aadhaar 1234 5678 9012, PPO MH123456789, A/C 12345678901234, IFSC SBIN0001234, test@okaxis, 9876543210, user@example.com, DOB: 1955-04-12';
    const redacted = redactWorkflowText(raw);
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('MH123456789');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).not.toContain('Ramesh Kumar');
    expect(redacted).not.toContain('1955-04-12');

    const detected = detectSensitiveData(raw);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toContain('otp_or_credential');
    expect(detected.categories).toContain('bank_account');
    expect(detected.categories).toContain('ifsc');
    expect(detected.categories).toContain('pension_reference_id');
  });

  it('strips disallowed upload and credential keys from drafts', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      jurisdictionId: 'maharashtra',
      aadhaarPdf: 'data:application/pdf;base64,AAA',
      ppoCopy: 'file.pdf',
      otp: '123456',
      password: 'secret',
    });
    expect(cleaned).toEqual({ jurisdictionId: 'maharashtra' });
    expect(strippedKeys).toEqual(expect.arrayContaining(['aadhaarPdf', 'ppoCopy', 'otp', 'password']));

    const { draft, redactedFields } = redactDraftObject({
      notes: 'Call 9876543210 with OTP 999888',
      passbookScan: 'img',
    });
    expect(draft.passbookScan).toBeUndefined();
    expect(draft.notes).not.toContain('999888');
    expect(redactedFields).toContain('passbookScan');
    expect(redactedFields).toContain('notes');
  });

  it('neutralizes CSV formula injection and rejects unsafe URLs', () => {
    expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toMatch(/^"'=/);
    expect(escapeCsvCell('+1+1')).toMatch(/^"'\+/);
    expect(safeHttpUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpUrl('https://nsap.nic.in/')).toBe('https://nsap.nic.in/');
  });
});

describe('consent-gated storage and admin persistence', () => {
  beforeEach(() => {
    clearCitizenDraft();
    clearAdminState();
  });

  it('refuses to persist citizen draft without explicit consent', () => {
    const res = saveCitizenDraft({ notes: 'test note' }, { consentGiven: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(loadCitizenDraft()).toBeNull();
  });

  it('redacts and persists citizen draft with consent, then clears cleanly', () => {
    const res = saveCitizenDraft(
      {
        jurisdictionId: 'uttar_pradesh',
        notes: 'My OTP is 777111 and phone 9876543210',
      },
      { consentGiven: true }
    );
    expect(res.saved).toBe(true);
    const loaded = loadCitizenDraft();
    expect(loaded.jurisdictionId).toBe('uttar_pradesh');
    expect(loaded.notes).not.toContain('777111');
    expect(loaded.notes).not.toContain('9876543210');

    clearCitizenDraft();
    expect(loadCitizenDraft()).toBeNull();
  });

  it('redacts admin gap reports and audit logs on save', () => {
    saveAdminState({
      overrides: {},
      gapReports: [
        { id: 'GAP-001', sourceId: 'src_nsap_portal', issueKind: 'broken_link', summary: 'Contact 9876543210 OTP 123456', status: 'open' },
      ],
      auditLog: [
        { timestamp: '2026-12-29', action: 'test', target: 'src_nsap_portal', detail: 'PPO MH123456789' },
      ],
    });
    const loaded = loadAdminState();
    expect(loaded.gapReports[0].summary).not.toContain('123456');
    expect(loaded.auditLog[0].detail).not.toContain('MH123456789');
  });
});
