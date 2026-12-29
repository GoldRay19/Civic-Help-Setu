// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  INITIAL_GOVERNANCE_RECORDS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  containsCredentialPrompt,
  detectSensitiveFindings,
  hasDisallowedUpload,
  neutralizeCsvCell,
  redactCalculatorDraft,
  redactTimelineText,
  safeOfficialLink,
} from './privacy.js';
import {
  isOfficialGovHttpsUrl,
  isValidIsoDate,
  validateGovernanceRecord,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  clearCalculatorState,
  loadCalculatorState,
  saveCalculatorState,
} from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearCalculatorState();
});

describe('Schema validation & catalog integrity (#7507)', () => {
  it('validates every official source record and governance record in catalog.js', () => {
    for (const src of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(src)).toEqual({ valid: true, errors: [] });
    }
    for (const rec of INITIAL_GOVERNANCE_RECORDS) {
      expect(validateGovernanceRecord(rec)).toEqual({ valid: true, errors: [] });
    }
  });

  it('validates ISO dates strictly and allows only HTTPS .gov.in / .nic.in URLs', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2004-01-01')).toBe(false);

    expect(isOfficialGovHttpsUrl('https://cic.gov.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialGovHttpsUrl('http://cic.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://user:pass@cic.gov.in/')).toBe(false);
    expect(isOfficialGovHttpsUrl('https://cic.gov.in.evil.example/')).toBe(false);
    expect(safeOfficialLink('javascript:alert(1)')).toBe('');
  });
});

describe('Privacy-by-design guards & CWE-1236 CSV neutralization (#7507)', () => {
  it('redacts Aadhaar, PAN, phone, email, OTP, IFSC, UPI, live RTI refs, and labeled names', () => {
    const sample =
      'Applicant: Test Person, phone 9876543210, mail a@b.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, OTP 456789, IFSC SBIN0001234, UPI test@okaxis, Ref RTI/TEST/2026/001';
    const clean = redactTimelineText(sample);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('a@b.com');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('456789');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('test@okaxis');
    expect(clean).not.toContain('RTI/TEST/2026/001');
    expect(clean).not.toContain('Test Person');
    expect(detectSensitiveFindings(sample).length).toBeGreaterThanOrEqual(4);
  });

  it('detects credential-request prompts and strips disallowed upload keys', () => {
    expect(containsCredentialPrompt('Please enter your password to continue')).toBe(true);
    expect(containsCredentialPrompt('Upload your Aadhaar card PDF')).toBe(true);
    expect(hasDisallowedUpload({ attachment: 'data:application/pdf;base64,AAA=' })).toBe(true);

    const { draft, strippedUploadKeys, redactedFields } = redactCalculatorDraft({
      receiptDate: '2026-11-10',
      notes: 'Reach me at 9876543210',
      rtiPdf: 'secret.pdf',
      signature: 'sig-data',
    });
    expect(strippedUploadKeys).toEqual(['rtiPdf', 'signature']);
    expect(redactedFields).toEqual(['notes']);
    expect(draft.rtiPdf).toBeUndefined();
    expect(draft.notes).not.toContain('9876543210');
  });

  it('neutralizes formula injection characters in CSV cells (CWE-1236)', () => {
    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(neutralizeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(neutralizeCsvCell('-cmd')).toBe(`"'-cmd"`);
    expect(neutralizeCsvCell('@HYPERLINK("x")')).toBe(`"'@HYPERLINK(""x"")"`);
  });
});

describe('Consent-gated storage & corrupt payload recovery (#7507)', () => {
  it('writes ZERO bytes before explicit opt-in consent', () => {
    const res = saveCalculatorState({ receiptDate: '2026-11-10', notes: 'test' }, { consentGiven: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('saves redacted data after consent, recovers cleanly from corrupt JSON, and purges on clear', () => {
    const res = saveCalculatorState(
      { receiptDate: '2026-11-10', notes: 'Phone 9876543210', attachment: 'bad' },
      { consentGiven: true },
    );
    expect(res.saved).toBe(true);
    expect(res.strippedUploadKeys).toEqual(['attachment']);
    const loaded = loadCalculatorState();
    expect(loaded.data.notes).not.toContain('9876543210');

    clearCalculatorState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadCalculatorState()).toBeNull();

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    expect(loadCalculatorState()).toBeNull();
  });
});
