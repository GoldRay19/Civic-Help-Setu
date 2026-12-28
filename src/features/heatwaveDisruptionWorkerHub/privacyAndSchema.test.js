import { describe, it, expect } from 'vitest';
import { RULE_CATALOG } from './catalog.js';
import {
  buildRedactedCorrectionDraft,
  buildRedactedLocalNote,
  maskReferenceCode,
  redactHubText,
  safeOfficialHttpsUrl,
  validateReferenceCode,
} from './privacy.js';
import { isValidIsoDate, validateRuleCatalog } from './schema.js';

describe('schema validation', () => {
  it('validates the bundled RULE_CATALOG with zero errors', () => {
    expect(() => validateRuleCatalog(RULE_CATALOG)).not.toThrow();
  });

  it('rejects impossible ISO calendar dates', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);
  });

  it('rejects duplicate IDs, non-HTTPS URLs, and demo rows with live sourceUrl', () => {
    const base = RULE_CATALOG[0];
    expect(() => validateRuleCatalog([base, base])).toThrow(/duplicate/i);
    expect(() =>
      validateRuleCatalog([{ ...base, id: 'http-bad', sourceUrl: 'http://ndma.gov.in/' }]),
    ).toThrow(/HTTPS/i);
    expect(() =>
      validateRuleCatalog([
        { ...base, id: 'demo-bad', dataOrigin: 'illustrative_demo', sourceUrl: 'https://ndma.gov.in/' },
      ]),
    ).toThrow(/sourceUrl to null/i);
  });

  it('rejects out-of-order version history', () => {
    const base = RULE_CATALOG[0];
    expect(() =>
      validateRuleCatalog([
        {
          ...base,
          id: 'bad-history',
          history: [
            { version: 'v1', status: 'superseded', lastVerified: '2026-12-26', note: 'newer first' },
            { version: 'v2', status: 'current', lastVerified: '2026-12-10', note: 'older second' },
          ],
        },
      ]),
    ).toThrow(/oldest-first/i);
  });
});

describe('privacy & data minimization', () => {
  it('redacts phone, Aadhaar, email, OTP, IFSC, UPI, card, account, health info, and home address', () => {
    const raw =
      'Call 9876543210, Aadhaar 1234 5678 9012, email a@b.co, otp: 482910, HDFC0001234, raj@upi, a/c no 123456789012, House No 12A, diagnosed with diabetes';
    const { text, redactions } = redactHubText(raw);
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('a@b.co');
    expect(text).not.toContain('482910');
    expect(text).not.toContain('HDFC0001234');
    expect(text).not.toContain('raj@upi');
    expect(text).not.toContain('123456789012');
    expect(text).not.toContain('House No 12A');
    expect(text).not.toContain('diabetes');
    expect(redactions.length).toBeGreaterThanOrEqual(6);
  });

  it('validates and masks official reference codes', () => {
    expect(validateReferenceCode('SAMADHAN-2026-8472').valid).toBe(true);
    expect(validateReferenceCode('bad ref <>!').valid).toBe(false);
    expect(maskReferenceCode('SAMADHAN-2026-8472')).toBe('**************8472');
    expect(maskReferenceCode('1234')).toBe('***4');
  });

  it('allows only HTTPS URLs without embedded credentials', () => {
    expect(safeOfficialHttpsUrl('https://ndma.gov.in/Natural-Hazards/Heat-Wave')).toBe(
      'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    );
    expect(safeOfficialHttpsUrl('http://ndma.gov.in/')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('https://user:pass@ndma.gov.in/')).toBe('');
  });

  it('rejects empty/invalid notes and builds redacted correction drafts', () => {
    expect(buildRedactedLocalNote({ referenceCode: '', note: '' }).ok).toBe(false);
    expect(buildRedactedLocalNote({ referenceCode: 'bad code!' }).ok).toBe(false);

    const saved = buildRedactedLocalNote({
      referenceCode: 'DJB-2026-9912',
      note: 'Dry kiosk near bus stand, contact 9876543210',
      stateCode: 'DL',
      category: 'water_supply',
      tier: 'local_body',
    });
    expect(saved.ok).toBe(true);
    expect(saved.entry.maskedReference).toBe('*********9912');
    expect(saved.entry.note).toContain('[REDACTED_PHONE]');

    expect(
      buildRedactedCorrectionDraft({
        recordId: 'dl-hap-conflict',
        issueType: 'conflict',
        detail: 'Wrong link',
        suggestedUrl: 'http://insecure.example.com',
      }).ok,
    ).toBe(false);

    const draft = buildRedactedCorrectionDraft({
      recordId: 'dl-hap-conflict',
      issueType: 'conflict',
      detail: 'Dates mismatch on p. 53 vs p. 75; email me@example.com',
      suggestedUrl: 'https://ddma.delhi.gov.in/',
    });
    expect(draft.ok).toBe(true);
    expect(draft.draft.status).toBe('local_draft_only');
    expect(draft.draft.detail).not.toContain('me@example.com');
  });
});
