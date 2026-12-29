import { describe, expect, it } from 'vitest';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  isAllowedOfficialHost,
  redactCivicNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeDraftForStorage,
} from './privacy.js';
import { isValidIsoDate, validateAnchorDate, validateNoteInput } from './schema.js';
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from './storage.js';

describe('URL and host allowlist security', () => {
  it('accepts only allowlisted HTTPS government domains and strips queries/fragments', () => {
    expect(isAllowedOfficialHost('upbhulekh.gov.in')).toBe(true);
    expect(isAllowedOfficialHost('sub.mahabhumi.gov.in')).toBe(true);
    expect(isAllowedOfficialHost('evil-upbhulekh.gov.in')).toBe(false);
    expect(isAllowedOfficialHost('example.com')).toBe(false);

    expect(safeShareableHttpsUrl('https://upbhulekh.gov.in/view?token=secret#frag')).toBe(
      'https://upbhulekh.gov.in/view',
    );
    expect(safeShareableHttpsUrl('http://upbhulekh.gov.in/')).toBe('');
    expect(safeShareableHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableHttpsUrl('https://example.com/fake-portal')).toBe('');
    expect(safeHttpsUrl('https://user:pass@upbhulekh.gov.in/')).toBe('');
  });
});

describe('redaction and CSV safety', () => {
  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, OTP, bank account, parcel refs, and GPS', () => {
    const raw =
      'Aadhaar 2345 6789 0123 PAN ABCDE1234F phone 9876543210 email a@b.co UPI rahul@oksbi IFSC SBIN0001234 OTP: 482910 Account 123456789012 Khata No 445/2 coords 19.0760, 72.8777';
    const clean = redactCivicNote(raw);

    expect(clean).not.toContain('2345 6789 0123');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('a@b.co');
    expect(clean).not.toContain('rahul@oksbi');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('482910');
    expect(clean).not.toContain('123456789012');
    expect(clean).not.toContain('445/2');
    expect(clean).not.toContain('19.0760');

    const detected = detectSensitivePatterns(raw);
    expect(detected.length).toBeGreaterThanOrEqual(5);
  });

  it('neutralizes formula injection characters in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('+CMD')).toBe(`"'+CMD"`);
    expect(escapeCsvCell('-2+3')).toBe(`"'-2+3"`);
    expect(escapeCsvCell('@SUM')).toBe(`"'@SUM"`);
    expect(escapeCsvCell('plain "text"')).toBe('"plain ""text"""');
  });
});

describe('schema validation', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);

    expect(validateAnchorDate('').valid).toBe(true);
    expect(validateAnchorDate('2026-02-30').valid).toBe(false);
  });

  it('validates note fields cleanly', () => {
    expect(validateNoteInput({ title: '', body: '', stageId: 'records' }).valid).toBe(false);
    expect(
      validateNoteInput({
        title: 'Ask about notice',
        body: 'Request certified order copy date',
        stageId: 'hearing',
        noteDate: '2026-12-20',
      }).valid,
    ).toBe(true);
    expect(
      validateNoteInput({
        title: 'Valid title',
        body: 'Valid body',
        stageId: 'hearing',
        noteDate: 'invalid',
      }).valid,
    ).toBe(false);
  });
});

describe('storage sanitization and fallback', () => {
  it('sanitizes malformed draft data safely', () => {
    const clean = sanitizeDraftForStorage({
      stateId: 'UNKNOWN',
      triggerId: 'bad',
      postureId: 'bad',
      anchorDate: '2026-02-30',
      notes: [{ title: '<script>x</script>Note', body: 'Call 9876543210', stageId: 'bad' }],
    });
    expect(clean.stateId).toBe('UP');
    expect(clean.triggerId).toBe('inheritance');
    expect(clean.anchorDate).toBe('');
    expect(clean.notes[0].body).not.toContain('9876543210');
    expect(clean.notes[0].title).not.toContain('<script>');
  });

  it('saves and clears cleanly in memory fallback (Node environment)', () => {
    clearLocalDraft();
    const loadedEmpty = loadLocalDraft();
    expect(loadedEmpty.storageMode).toBe('memory');
    expect(loadedEmpty.draft.notes).toEqual([]);

    const saved = saveLocalDraft({
      stateId: 'MH',
      triggerId: 'sale',
      notes: [{ title: 'Check Ferfar', body: 'Verify Sec 150 notice date', stageId: 'objection' }],
    });
    expect(saved.ok).toBe(true);
    expect(loadLocalDraft().draft.stateId).toBe('MH');
    expect(clearLocalDraft().notes).toEqual([]);
  });
});
