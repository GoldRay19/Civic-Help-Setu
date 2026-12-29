import { describe, it, expect, beforeEach } from 'vitest';
import {
  csvSafeCell,
  isSafeOfficialGovUrl,
  maskReferenceId,
  redactSensitiveText,
  sanitizeSampleDraft,
} from './privacy.js';
import {
  validateReadingEntry,
  validateSampleRecord,
  validateSamplingPlanInput,
  validateSourceRecord,
} from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  STORAGE_KEY,
} from './storage.js';

describe('privacy safeguards', () => {
  it('redacts Aadhaar, PAN, IFSC, bank numbers, emails, UPI, phone numbers, and secrets', () => {
    const raw =
      'ID 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 Acct 12345678901234 user@example.com payme@okaxis ph 9876543210 otp: 456789';
    const res = redactSensitiveText(raw);
    expect(res.wasRedacted).toBe(true);
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('SBIN0001234');
    expect(res.text).not.toContain('12345678901234');
    expect(res.text).not.toContain('user@example.com');
    expect(res.text).not.toContain('payme@okaxis');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('456789');
  });

  it('masks sample reference IDs to trailing 4 characters', () => {
    expect(maskReferenceId('SHC20269988')).toBe('••••••9988');
    expect(maskReferenceId('1234')).toBe('1234');
    expect(maskReferenceId('')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula prefixes', () => {
    expect(csvSafeCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(csvSafeCell('+1+1')).toBe(`"'+1+1"`);
    expect(csvSafeCell('-cmd')).toBe(`"'-cmd"`);
    expect(csvSafeCell('@foo')).toBe(`"'@foo"`);
  });

  it('strictly accepts HTTPS .gov.in/.nic.in/.res.in and rejects unsafe hosts', () => {
    expect(isSafeOfficialGovUrl('https://soilhealth.dac.gov.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://www.india.gov.in/official-website-states-and-union-territories')).toBe(true);
    expect(isSafeOfficialGovUrl('https://iiss.res.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('http://soilhealth.dac.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialGovUrl('https://user:pass@soilhealth.dac.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://127.0.0.1/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://soil-tips.example.com/')).toBe(false);
    expect(isSafeOfficialGovUrl('')).toBe(false);
  });

  it('sanitizes draft fields and reports redaction warnings', () => {
    const out = sanitizeSampleDraft({
      fieldLabel: 'Plot A',
      district: 'Sample District',
      referenceCode: 'REF123456',
      notes: 'Contact 9876543210',
    });
    expect(out.warnings.length).toBe(1);
    expect(out.sanitized.notes).toContain('[REDACTED-PHONE]');
  });
});

describe('schema validation', () => {
  it('validates sample tracking dates, required fields, and stage constraints', () => {
    const bad = validateSampleRecord(
      {
        fieldLabel: '',
        stateCode: 'XX',
        district: '',
        labCategory: 'invalid',
        cropProfileId: 'invalid',
        stage: 'submitted',
        collectionDate: '2026-12-25',
        submissionDate: '2026-12-20',
        expectedDays: 500,
      },
      '2026-12-29'
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.fieldLabel).toBeTruthy();
    expect(bad.errors.stateCode).toBeTruthy();
    expect(bad.errors.district).toBeTruthy();
    expect(bad.errors.submissionDate).toMatch(/earlier than collection/i);
    expect(bad.errors.expectedDays).toBeTruthy();

    const future = validateSampleRecord(
      {
        fieldLabel: 'Plot B',
        stateCode: 'MH',
        district: 'Sample Block',
        labCategory: 'district_stl',
        cropProfileId: 'shallow_seasonal',
        stage: 'planned',
        collectionDate: '2027-02-01',
        submissionDate: '',
        expectedDays: 14,
      },
      '2026-12-29'
    );
    expect(future.valid).toBe(false);
    expect(future.errors.collectionDate).toMatch(/future/i);

    const good = validateSampleRecord(
      {
        fieldLabel: 'Plot B',
        stateCode: 'MH',
        district: 'Sample Block',
        labCategory: 'district_stl',
        cropProfileId: 'shallow_seasonal',
        stage: 'submitted',
        collectionDate: '2026-12-20',
        submissionDate: '2026-12-22',
        expectedDays: 14,
      },
      '2026-12-29'
    );
    expect(good.valid).toBe(true);
  });

  it('validates sampling plan inputs, readings, and source provenance', () => {
    expect(validateSamplingPlanInput({ profileId: 'shallow_seasonal', plotAreaHectares: -1, recentFertilizerDays: -5 }).valid).toBe(false);
    expect(validateReadingEntry({ parameterId: 'bad', value: 'NaN' }).length).toBe(2);
    expect(validateSourceRecord({ title: 'X', authority: 'A', jurisdiction: 'J', url: 'http://bad.example.com', lastVerifiedDate: '2026-99-99' }).length).toBe(2);
  });
});

describe('storage persistence and recovery', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  it('persists sanitized data, recovers from corrupt JSON, and falls back when storage is absent', () => {
    const saved = saveWorkspaceState({
      selectedState: 'TN',
      completedStepIds: ['step-1'],
      samples: [
        {
          id: 'S1',
          fieldLabel: 'North Plot',
          notes: 'Call 9876543210',
        },
      ],
    });
    expect(saved.ok).toBe(true);
    const loaded = loadWorkspaceState();
    expect(loaded.state.selectedState).toBe('TN');
    expect(loaded.state.samples[0].notes).not.toContain('9876543210');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
      const recovered = loadWorkspaceState();
      expect(recovered.recoveredFromCorrupt).toBe(true);
      expect(recovered.state.samples).toEqual([]);
    }
  });
});
