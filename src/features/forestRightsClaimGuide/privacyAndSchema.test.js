import { describe, expect, it } from 'vitest';
import { AUTHORITATIVE_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  detectSensitiveData,
  maskReferenceCode,
  redactSensitiveText,
  safeCsvCell,
  sanitizeDraftNote,
} from './privacy.js';
import {
  isAllowedOfficialHost,
  parseIsoDate,
  validateAppealInput,
  validateCorrectionDraft,
  validateOfficialUrl,
  validateSelection,
  validateSourceRecord,
} from './schema.js';

describe('schema validation & official URL allowlist (#7319)', () => {
  it('validates every authoritative source record in catalog.js', () => {
    expect(AUTHORITATIVE_SOURCES.length).toBeGreaterThanOrEqual(15);
    for (const source of AUTHORITATIVE_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `Source ${source.id} failed: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects non-HTTPS, credentialed, javascript:, and non-official hosts', () => {
    expect(validateOfficialUrl('https://tribal.nic.in')).toBe('https://tribal.nic.in/');
    expect(validateOfficialUrl('https://sub.forestrights.tribal.gov.in/docs')).toBe(
      'https://sub.forestrights.tribal.gov.in/docs'
    );
    expect(validateOfficialUrl('http://tribal.nic.in')).toBeNull();
    expect(validateOfficialUrl('https://example.com/fra')).toBeNull();
    expect(validateOfficialUrl('https://user:pass@tribal.nic.in')).toBeNull();
    expect(validateOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(isAllowedOfficialHost('evil-tribal.nic.in')).toBe(false);
    expect(isAllowedOfficialHost('forestrights.tribal.gov.in')).toBe(true);
  });

  it('parses strict ISO calendar dates and rejects invalid ones', () => {
    expect(parseIsoDate('2026-12-28')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('28-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('validates jurisdiction selection and reports invalid fields', () => {
    const validStates = new Set(STATE_PROFILES.map((s) => s.id));
    expect(
      validateSelection(
        {
          stateId: 'odisha',
          claimType: 'cfrr',
          claimantCategory: 'fdst',
          stage: 'preparing',
          rejectionReason: 'not_stated',
        },
        validStates
      ).valid
    ).toBe(true);

    const bad = validateSelection(
      {
        stateId: 'atlantis',
        claimType: 'unknown_form',
        claimantCategory: 'invalid',
        stage: 'bogus',
        rejectionReason: 'nope',
      },
      validStates
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBe(5);
  });

  it('rejects invalid appeal inputs and future receipt dates', () => {
    expect(
      validateAppealInput({ stage: 'preparing', receiptDate: '2026-12-01' }, '2026-12-29').valid
    ).toBe(false);
    expect(
      validateAppealInput({ stage: 'rejected_sdlc', receiptDate: '2027-01-15' }, '2026-12-29').valid
    ).toBe(false);
    expect(
      validateAppealInput({ stage: 'rejected_sdlc', receiptDate: '2026-12-32' }, '2026-12-29').valid
    ).toBe(false);
    expect(
      validateAppealInput({ stage: 'rejected_sdlc', receiptDate: '2026-12-01' }, '2026-12-29').valid
    ).toBe(true);
  });

  it('validates source-correction drafts strictly', () => {
    const invalid = validateCorrectionDraft({
      sourceId: '',
      category: 'bad_cat',
      suggestedUrl: 'https://unofficial.example.org/pdf',
      description: 'too short',
    });
    expect(invalid.valid).toBe(false);
    expect(Object.keys(invalid.errors)).toEqual(
      expect.arrayContaining(['sourceId', 'category', 'suggestedUrl', 'description'])
    );

    const valid = validateCorrectionDraft({
      sourceId: 'src-state-mh-tribal',
      category: 'conflicting_state_note',
      suggestedUrl: 'https://tribal.maharashtra.gov.in',
      description: 'Official circular link updated on the Maharashtra Tribal Development page.',
    });
    expect(valid.valid).toBe(true);
    expect(valid.cleaned.suggestedUrl).toBe('https://tribal.maharashtra.gov.in/');
  });
});

describe('privacy redaction, masking & CSV neutralization (#7319)', () => {
  it('detects and redacts Aadhaar, phone, email, GPS, parcel refs, names, and sacred sites', () => {
    const sample =
      'Claimant: Ramesh Kumar, phone 9876543210, Aadhaar 1234 5678 9012, email test@example.org, ' +
      'IFSC SBIN0001234, GPS 20.1234, 85.4321, Compartment C-45, sacred grove near East Hill';
    const findings = detectSensitiveData(sample);
    const keys = findings.map((f) => f.key);
    expect(keys).toEqual(
      expect.arrayContaining(['aadhaar', 'phone', 'email', 'bank', 'gps', 'parcel', 'name_cue', 'sacred_site'])
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('20.1234');
    expect(redacted).not.toContain('C-45');
    expect(redacted).toContain('[REDACTED_');

    const noteResult = sanitizeDraftNote(sample);
    expect(noteResult.hasRedactions).toBe(true);
  });

  it('masks reference codes to keep only trailing characters visible', () => {
    expect(maskReferenceCode('GS-2026-0419')).toBe('********0419');
    expect(maskReferenceCode('1234')).toBe('****');
    expect(maskReferenceCode('')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula prefixes', () => {
    expect(safeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(safeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(safeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(safeCsvCell('-5')).toBe('"\'-5"');
  });
});
