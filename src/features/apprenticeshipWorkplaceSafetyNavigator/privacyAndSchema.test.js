// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import {
  auditExportSafety,
  detectSensitivePatterns,
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  stripDisallowedKeys,
} from './privacy.js';
import {
  createDefaultCaseState,
  createVersionHistoryEntry,
  daysBetweenIso,
  isValidIsoDate,
  validateAmbiguityDecision,
  validateCaseInput,
  validateJurisdictionConfig,
} from './schema.js';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

describe('privacy utilities', () => {
  it('recursively strips disallowed credential, PII, and upload keys', () => {
    const cleaned = stripDisallowedKeys({
      jurisdictionId: 'MH',
      password: 'secret',
      otp: '123456',
      aadhaar: '1234 5678 9012',
      upload: { filename: 'id.pdf' },
      nested: {
        bankAccount: '12345678901234',
        safeFlag: true,
        attachments: ['a.png'],
      },
    });
    expect(cleaned).toEqual({
      jurisdictionId: 'MH',
      nested: { safeFlag: true },
    });
  });

  it('detects and redacts sensitive identifiers, credentials, HTML, and names', () => {
    const raw =
      '<script>alert(1)</script> My name is: Rohan Patil, phone 9876543210, email test@example.com, Aadhaar 2345 6789 0123, OTP: 882194, IFSC SBIN0001234, ID NAPS-99887766';
    const check = detectSensitivePatterns(raw);
    expect(check.hasSensitive).toBe(true);
    expect(check.findings).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar_or_long_id', 'ifsc', 'credential_or_otp'])
    );

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('882194');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('NAPS-99887766');
    expect(redacted).not.toContain('<script>');
  });

  it('allows only HTTPS URLs and strips query strings and fragments', () => {
    expect(safeOfficialHttpsUrl('https://www.apprenticeshipindia.gov.in/path?token=abc#top')).toBe(
      'https://www.apprenticeshipindia.gov.in/path'
    );
    expect(safeOfficialHttpsUrl('http://example.com')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('data:text/html,hi')).toBe('');
    expect(safeOfficialHttpsUrl('https://user:pass@example.com/a')).toBe('');
  });

  it('neutralizes CSV formula injection and audits export payloads', () => {
    expect(escapeCsvCell('=CMD|calc')).toMatch(/^"'=CMD/);
    const unsafe = auditExportSafety({ note: '9876543210', otp: '1234' });
    expect(unsafe.safe).toBe(false);
    expect(unsafe.removedDisallowedKeys).toBe(true);
    const safe = auditExportSafety({ jurisdiction: 'MH', urgency: 'high', domain: 'apprenticeship' });
    expect(safe.safe).toBe(true);
    const idFlagged = auditExportSafety({ text: 'ref NAPS-99887766' });
    expect(idFlagged.safe).toBe(false);
    expect(idFlagged.findings).toContain('apprenticeship_id');
  });
});

describe('schema validation', () => {
  it('validates ISO dates strictly and computes day offsets', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIso('2026-12-01', '2026-12-11')).toBe(10);
    expect(daysBetweenIso('bad', '2026-12-11')).toBeNull();
  });

  it('rejects future incident dates, invalid enums, and out-of-range day counts', () => {
    const res = validateCaseInput(
      {
        ...createDefaultCaseState(),
        establishmentType: 'invalid_est',
        incidentDate: '2027-02-01',
        daysSinceInternalReport: -5,
        immediateDanger: true,
        minorApprentice: true,
      },
      '2026-12-29'
    );
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('validates jurisdiction config semver, bounds, and citations', () => {
    const bad = validateJurisdictionConfig({
      id: 'bad',
      name: 'X',
      configVersion: 'v1',
      effectiveFrom: '2026-99-99',
      internalResponseIndicativeDays: 0,
      externalFollowupIndicativeDays: 20,
      escalationThresholdDays: 10,
      safetyInspectorateName: '',
      stateAdviserBody: '',
      sourceIds: [],
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(6);
  });

  it('enforces reviewer role and rationale length for ambiguity decisions', () => {
    const denied = validateAmbiguityDecision({
      roleId: 'apprentice_reporter',
      action: 'resolve',
      rationale: 'Checked official portal directly.',
    });
    expect(denied.valid).toBe(false);

    const shortRationale = validateAmbiguityDecision({
      roleId: 'case_reviewer',
      action: 'resolve',
      rationale: 'ok',
    });
    expect(shortRationale.valid).toBe(false);

    const ok = validateAmbiguityDecision({
      roleId: 'case_reviewer',
      action: 'resolve',
      rationale: 'Confirmed DGMS jurisdiction applies under Mines Act.',
    });
    expect(ok.valid).toBe(true);
  });

  it('produces frozen immutable version history entries', () => {
    const entry = createVersionHistoryEntry({
      versionId: 'v-test',
      actorRole: 'source_steward',
      summary: 'Test update',
      jurisdictionId: 'MH',
      sourceIds: ['src_naps_portal'],
    });
    expect(Object.isFrozen(entry)).toBe(true);
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearWorkspaceState();
    window.localStorage.clear();
  });

  it('refuses to save or load without explicit consent', () => {
    const saveRes = saveWorkspaceState({ roleId: 'apprentice_reporter' }, { consent: false });
    expect(saveRes.saved).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const loadRes = loadWorkspaceState({ consent: false });
    expect(loadRes.loaded).toBe(false);
  });

  it('redacts notes, strips disallowed keys, saves with consent, and clears completely', () => {
    const saved = saveWorkspaceState(
      {
        roleId: 'case_reviewer',
        password: 'do-not-store',
        caseInput: {
          ...createDefaultCaseState(),
          notes: 'Call 9876543210 or mail foo@bar.com',
        },
      },
      { consent: true }
    );
    expect(saved.saved).toBe(true);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('do-not-store');
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('foo@bar.com');

    const loaded = loadWorkspaceState({ consent: true });
    expect(loaded.loaded).toBe(true);
    expect(loaded.state.roleId).toBe('case_reviewer');

    clearWorkspaceState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupted localStorage JSON', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const loaded = loadWorkspaceState({ consent: true });
    expect(loaded.loaded).toBe(false);
    expect(loaded.reason).toBe('corrupted_storage_recovered');
  });
});
