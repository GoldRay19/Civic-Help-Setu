import { describe, expect, it } from 'vitest';
import {
  CONFIDENTIALITY_RULES,
  GUIDANCE_VERSION_HISTORY,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  USER_ROLES,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  safeHttpsUrl,
  safeShareableOfficialUrl,
  sanitizeAndRedactText,
  sanitizeExportPayload,
  scanForSensitiveContent,
  stripForbiddenKeys,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAmbiguityInput,
  validateConfidentialityRule,
  validateCorrectionDraftInput,
  validateJurisdictionProfile,
  validateRoleGovernance,
  validateSourceRecord,
  validateVersionHistoryEntry,
  validateWorkflowStages,
} from './schema.js';

const sourceIdSet = new Set(OFFICIAL_SOURCES.map((s) => s.id));

describe('catalog schema invariants', () => {
  it('validates every official source record', () => {
    OFFICIAL_SOURCES.forEach((source) => {
      const res = validateSourceRecord(source);
      expect(res.valid, `${source.id}: ${res.errors.join('; ')}`).toBe(true);
    });
  });

  it('validates every jurisdiction profile and its source references', () => {
    JURISDICTION_PROFILES.forEach((profile) => {
      const res = validateJurisdictionProfile(profile, sourceIdSet);
      expect(res.valid, `${profile.id}: ${res.errors.join('; ')}`).toBe(true);
    });
  });

  it('validates every confidentiality rule and its source references', () => {
    CONFIDENTIALITY_RULES.forEach((rule) => {
      const res = validateConfidentialityRule(rule, sourceIdSet);
      expect(res.valid, `${rule.id}: ${res.errors.join('; ')}`).toBe(true);
    });
  });

  it('enforces role governance and separation of duties invariants', () => {
    expect(validateRoleGovernance(USER_ROLES).valid).toBe(true);
    const tampered = USER_ROLES.map((r) =>
      r.id === 'reviewer_triage'
        ? { ...r, permissions: { ...r.permissions, canIssueOfficialDecision: true } }
        : r,
    );
    expect(validateRoleGovernance(tampered).valid).toBe(false);
    const overrideTampered = USER_ROLES.map((r) =>
      r.id === 'statutory_authority'
        ? { ...r, permissions: { ...r.permissions, canOverrideConfidentiality: true } }
        : r,
    );
    expect(validateRoleGovernance(overrideTampered).valid).toBe(false);
  });

  it('validates workflow stages and version history entries', () => {
    expect(validateWorkflowStages(WORKFLOW_STAGES).valid).toBe(true);
    GUIDANCE_VERSION_HISTORY.forEach((entry) => {
      expect(validateVersionHistoryEntry(entry, sourceIdSet).valid).toBe(true);
    });
  });

  it('rejects invalid ISO dates and malformed URLs', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://wcd.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('http://wcd.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://user:pass@wcd.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://example.com/fake')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://127.0.0.1/')).toBe(false);
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableOfficialUrl('https://wcd.gov.in/schemes?token=abc#frag')).toBe(
      'https://wcd.gov.in/schemes',
    );
  });
});

describe('privacy-by-design guards', () => {
  it('detects and strips forbidden credential, upload, and case-detail keys', () => {
    const dirty = {
      jurisdictionId: 'maharashtra',
      password: 'secret-value',
      nested: { survivorName: 'Private Name', file: 'blob://x', okField: 'safe' },
      arr: [{ otp: '123456', note: 'public rule' }],
    };
    expect(findForbiddenKeys(dirty)).toEqual(
      expect.arrayContaining(['password', 'nested.survivorName', 'nested.file', 'arr[0].otp']),
    );
    const cleaned = stripForbiddenKeys(dirty);
    expect(findForbiddenKeys(cleaned)).toEqual([]);
    expect(cleaned.nested.okField).toBe('safe');
    expect(cleaned.arr[0].note).toBe('public rule');
  });

  it('scans sensitive content without echoing raw secret values', () => {
    const raw = 'Call 9876543210 aadhaar 1234 5678 9012 password=MySuperSecret1 email test@example.com FIR/2026/0012 coords 19.0760, 72.8777';
    const scan = scanForSensitiveContent(raw);
    expect(scan.hasSensitiveData).toBe(true);
    const codes = scan.issues.map((i) => i.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'credential_or_otp',
        'aadhaar_number',
        'phone_number',
        'email_address',
        'case_reference',
        'gps_coordinates',
      ]),
    );
    const serialized = JSON.stringify(scan);
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('MySuperSecret1');
    expect(serialized).not.toContain('test@example.com');
  });

  it('redacts identifiers and strips HTML tags in sanitized text and payloads', () => {
    const dirty = '<script>alert(1)</script>Contact 9876543210 or test@example.com IFSC HDFC0001234';
    const clean = sanitizeAndRedactText(dirty);
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('test@example.com');
    expect(clean).not.toContain('HDFC0001234');
    const payload = sanitizeExportPayload({
      note: 'otp=998877',
      password: 'hidden',
      homeAddress: 'secret street',
    });
    expect(payload).toEqual({ note: '[REDACTED_SECRET]' });
  });

  it('blocks ambiguity inputs and correction drafts containing sensitive details or non-gov URLs', () => {
    const badAmb = validateAmbiguityInput({
      category: 'jurisdiction_overlap',
      severity: 'high',
      summary: 'My phone 9876543210 and password=abc123',
    });
    expect(badAmb.valid).toBe(false);
    expect(badAmb.errors.join(' ')).not.toContain('9876543210');

    const badDraft = validateCorrectionDraftInput({
      issueType: 'broken_official_link',
      suggestedUrl: 'https://unofficial-site.example/form',
      details: 'Public directory link needs an update after circular change.',
    });
    expect(badDraft.valid).toBe(false);

    const goodDraft = validateCorrectionDraftInput({
      issueType: 'broken_official_link',
      suggestedUrl: 'https://wcd.gov.in/',
      details: 'Public directory link needs an update after circular change.',
    });
    expect(goodDraft.valid).toBe(true);
  });
});
