import { describe, it, expect, beforeEach } from 'vitest';
import {
  detectSensitiveData,
  redactSensitiveText,
  sanitizeCaseRecord,
  sanitizeUrl,
  sanitizeUrlForExport,
  stripDisallowedFields,
  validateNoSensitiveFieldsForExport,
} from './privacy.js';
import {
  DECISION_BOUNDARIES,
  USER_ROLES,
  createDefaultCaseInput,
  createVersionEntry,
  validateCaseInput,
  validateDateIso,
  validateJurisdictionConfig,
  validateVersionEntry,
} from './schema.js';
import { JURISDICTION_CONFIGS } from './catalog.js';
import {
  MAX_HISTORY_ENTRIES,
  STORAGE_KEY,
  clearEngineState,
  loadEngineState,
  saveEngineState,
} from './storage.js';

describe('privacy.js, schema.js & storage.js (#7501)', () => {
  beforeEach(() => {
    clearEngineState();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('detects and redacts Aadhaar, phone, email, PAN, bank, IFSC, UPI, card IDs, and credentials', () => {
    const sample =
      'Aadhaar 2345 6789 0123 phone 9876543210 email test@example.org PAN ABCDE1234F IFSC SBIN0001234 UPI worker@okaxis OTP 482910 BOCW: MH12345678';
    const check = detectSensitiveData(sample);
    expect(check.hasSensitiveData).toBe(true);
    expect(check.categories).toContain('AADHAAR');
    expect(check.categories).toContain('PHONE');
    expect(check.categories).toContain('EMAIL');
    expect(check.categories).toContain('PAN');
    expect(check.categories).toContain('IFSC');
    expect(check.categories).toContain('UPI');

    const redacted = redactSensitiveText(sample).text;
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('MH12345678');

    expect(validateNoSensitiveFieldsForExport(redacted).safe).toBe(true);
    expect(validateNoSensitiveFieldsForExport(sample).safe).toBe(false);
  });

  it('strips disallowed credential and file upload keys and blocks unsafe URLs', () => {
    const { clean, strippedKeys } = stripDisallowedFields({
      caseLabel: 'ok',
      password: 'secret',
      otp: '123456',
      aadhaarCopy: 'scan.png',
      attachments: ['file.pdf'],
    });
    expect(clean.caseLabel).toBe('ok');
    expect(strippedKeys).toEqual(
      expect.arrayContaining(['password', 'otp', 'aadhaarCopy', 'attachments']),
    );
    expect(clean.password).toBeUndefined();
    expect(clean.attachments).toBeUndefined();

    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeUrl('https://mahabocw.in/renewal?token=abc#top')).toBe(
      'https://mahabocw.in/renewal?token=abc#top',
    );
    expect(sanitizeUrlForExport('https://mahabocw.in/renewal?token=abc#top')).toBe(
      'https://mahabocw.in/renewal',
    );
  });

  it('validates case inputs, dates, jurisdiction configs, and version history entries', () => {
    expect(validateDateIso('2026-12-29').valid).toBe(true);
    expect(validateDateIso('2026-02-29').valid).toBe(false);
    expect(validateDateIso('29-12-2026').valid).toBe(false);

    const validCase = validateCaseInput(createDefaultCaseInput());
    expect(validCase.valid).toBe(true);

    const invalidCase = validateCaseInput({
      ...createDefaultCaseInput(),
      workerAge: 10,
      workedDaysLast12Months: 500,
      lastRenewalDate: '2026-12-10',
      expiryDate: '2026-11-01',
      actorRole: 'super_admin',
    });
    expect(invalidCase.valid).toBe(false);
    expect(invalidCase.errors.workerAge).toBeTruthy();
    expect(invalidCase.errors.workedDaysLast12Months).toBeTruthy();
    expect(invalidCase.errors.expiryDate).toBeTruthy();
    expect(invalidCase.errors.actorRole).toBeTruthy();

    for (const cfg of Object.values(JURISDICTION_CONFIGS)) {
      expect(validateJurisdictionConfig(cfg).valid).toBe(true);
    }
    expect(validateJurisdictionConfig({ id: 'x', ageMin: 50, ageMax: 30 }).valid).toBe(false);

    const entry = createVersionEntry({
      entityType: 'case',
      action: 'created',
      actorRole: USER_ROLES.WORKER_APPLICANT,
      boundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
      summary: 'Initialized case',
    });
    expect(validateVersionEntry(entry)).toBe(true);
    expect(validateVersionEntry({ bad: true })).toBe(false);
  });

  it('enforces consent-gated storage, redacts on save, caps history, and recovers from corruption', () => {
    const blocked = saveEngineState({ caseInput: createDefaultCaseInput() }, { consentGiven: false });
    expect(blocked.saved).toBe(false);
    expect(blocked.reason).toBe('consent_required');

    const manyEntries = Array.from({ length: MAX_HISTORY_ENTRIES + 15 }, (_, idx) =>
      createVersionEntry({
        entityType: 'case',
        action: 'update',
        actorRole: USER_ROLES.CASE_REVIEWER,
        summary: `Entry ${idx}`,
      }),
    );

    const saved = saveEngineState(
      {
        password: 'should-be-stripped',
        caseInput: {
          ...createDefaultCaseInput(),
          notes: 'Contact 9876543210 for follow up',
        },
        versionHistory: manyEntries,
      },
      { consentGiven: true },
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toEqual(expect.arrayContaining(['password', 'notes']));

    const loaded = loadEngineState();
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.state.caseInput.notes).not.toContain('9876543210');
    expect(loaded.state.versionHistory.length).toBe(MAX_HISTORY_ENTRIES);

    const sanitized = sanitizeCaseRecord({
      ...createDefaultCaseInput(),
      otp: '999999',
      notes: 'worker: Ramesh Kumar',
    });
    expect(sanitized.strippedKeys).toContain('otp');
    expect(sanitized.record.notes).not.toContain('Ramesh Kumar');

    // Simulate corrupted localStorage if available
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
      const recovered = loadEngineState();
      expect(recovered.recoveredFromCorruption).toBe(true);
      expect(recovered.state).toBeNull();
    }
  });
});
