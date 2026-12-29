import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GUIDANCE_VERSION_HISTORY,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  USER_ROLES,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactOrganiserText,
  stripDisallowedKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateJurisdictionProfile,
  validateRoleDefinition,
  validateSourceRecord,
  validateVersionEntry,
  validateWorkflowStage,
} from './schema.js';
import {
  STORAGE_KEY,
  clearOrganiserState,
  loadOrganiserState,
  saveOrganiserState,
} from './storage.js';

afterEach(() => {
  clearOrganiserState();
  vi.unstubAllGlobals();
});

describe('legalAidApplicationOrganiser privacy, schema & storage', () => {
  it('validates every catalog source, jurisdiction, workflow stage, role, and version entry', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source), `source ${source.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }

    for (const profile of JURISDICTION_PROFILES) {
      expect(validateJurisdictionProfile(profile, sourceIds), `profile ${profile.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }

    const roleIds = new Set(USER_ROLES.map((r) => r.id));
    for (const role of USER_ROLES) {
      expect(validateRoleDefinition(role), `role ${role.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }

    for (const stage of WORKFLOW_STAGES) {
      expect(validateWorkflowStage(stage, roleIds), `stage ${stage.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }

    for (const entry of GUIDANCE_VERSION_HISTORY) {
      expect(validateVersionEntry(entry), `version ${entry.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }
  });

  it('rejects any non-authority role claiming official decision or submission power', () => {
    const badRole = {
      id: 'reviewer',
      title: 'Reviewer',
      scope: 'Advisory',
      description: 'Should not decide.',
      canIssueOfficialDecision: true,
      canAcceptOfficialSubmission: true,
    };
    const res = validateRoleDefinition(badRole);
    expect(res.valid).toBe(false);
    expect(res.errors).toHaveLength(2);
  });

  it('accepts only official HTTPS .gov.in/.nic.in URLs and valid ISO dates', () => {
    expect(isOfficialHttpsUrl('https://nalsa.gov.in/legal-aid/')).toBe(true);
    expect(isOfficialHttpsUrl('https://kslsa.kar.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://nalsa.gov.in.evil.example/')).toBe(false);

    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('redacts credentials, uploads, identifiers, and case refs without echoing secrets', () => {
    const sample = [
      'Aadhaar 2345 6789 0123',
      'PAN ABCDE1234F',
      'Phone +91 9876543210',
      'Email applicant@example.org',
      'OTP: 778899',
      'LSAMS Password: MySecretPassword!',
      'Account No: 123456789012',
      'IFSC SBIN0001234',
      'UPI user@okaxis',
      'CNR MHPU010012342026',
      'FIR No: 445/2026',
      'Applicant: Ramesh Kulkarni',
    ].join('; ');

    const redacted = redactOrganiserText(sample);
    for (const secret of [
      '2345 6789 0123',
      'ABCDE1234F',
      '9876543210',
      'applicant@example.org',
      '778899',
      'MySecretPassword!',
      '123456789012',
      'SBIN0001234',
      'user@okaxis',
      'MHPU010012342026',
      '445/2026',
      'Ramesh Kulkarni',
    ]) {
      expect(redacted).not.toContain(secret);
    }

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toEqual(
      expect.arrayContaining([
        'aadhaar',
        'pan',
        'phone',
        'email',
        'otp_or_pin',
        'credential',
        'bank_account',
        'ifsc',
        'upi',
        'cnr_number',
        'case_or_application_ref',
        'personal_name',
      ])
    );

    const stripped = stripDisallowedKeys({
      title: 'ok',
      file: 'id.pdf',
      password: 'secret',
      token: 'tok',
      affidavitPdf: 'blob',
    });
    expect(stripped.strippedKeys).toEqual(['file', 'password', 'token', 'affidavitPdf']);
    expect(stripped.cleaned).toEqual({ title: 'ok' });

    const { draft, strippedKeys, redactedFields } = redactDraftObject({
      notes: 'Call +91 9876543210',
      credential: 'abc',
      nested: { otp: '1234', note: 'PAN ABCDE1234F' },
    });
    expect(strippedKeys).toContain('credential');
    expect(draft.notes).not.toContain('9876543210');
    expect(draft.nested.otp).toBeUndefined();
    expect(draft.nested.note).not.toContain('ABCDE1234F');
    expect(redactedFields.length).toBeGreaterThanOrEqual(3);
  });

  it('blocks sensitive text in correction reports without echoing values', () => {
    const res = validateCorrectionReport({
      issueType: 'privacy_concern',
      geography: 'Pune',
      sourceUrl: 'https://legalservices.maharashtra.gov.in/',
      summary: 'Please remove phone 9876543210 from example text.',
    });
    expect(res.valid).toBe(false);
    expect(res.errors[0]).not.toContain('9876543210');
  });

  it('enforces consent-gated storage, redaction on save, purge, and memory fallback', () => {
    const mem = new Map();
    const fakeStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k),
    };
    vi.stubGlobal('window', { localStorage: fakeStorage });

    const denied = saveOrganiserState({ generalNotes: 'draft' }, { consentGiven: false });
    expect(denied.saved).toBe(false);
    expect(mem.has(STORAGE_KEY)).toBe(false);

    const saved = saveOrganiserState(
      {
        jurisdictionId: 'maharashtra',
        generalNotes: 'OTP: 123456; ready for Front Office',
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.storageMode).toBe('localStorage');
    const raw = mem.get(STORAGE_KEY);
    expect(raw).not.toContain('123456');

    const loaded = loadOrganiserState();
    expect(loaded.jurisdictionId).toBe('maharashtra');
    expect(loaded.consentGiven).toBe(true);

    // Corrupt JSON recovery
    mem.set(STORAGE_KEY, '{not-valid-json');
    expect(loadOrganiserState()).toBeNull();

    // Purge
    clearOrganiserState();
    expect(mem.has(STORAGE_KEY)).toBe(false);

    // Throwing localStorage falls back safely to memory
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
    const fallbackSave = saveOrganiserState({ jurisdictionId: 'kerala' }, { consentGiven: true });
    expect(fallbackSave.saved).toBe(true);
    expect(fallbackSave.storageMode).toBe('memory');
    expect(loadOrganiserState().jurisdictionId).toBe('kerala');
  });
});
