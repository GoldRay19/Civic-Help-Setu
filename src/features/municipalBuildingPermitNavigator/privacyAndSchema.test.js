import { describe, expect, it } from 'vitest';
import {
  redactPermitText,
  safeOfficialUrl,
  sanitizeCsvCell,
  stripUploadKeys,
  validateMaskedReference,
} from './privacy.js';
import {
  isValidIsoDate,
  validateLocalNoteInput,
  validateOfficialUrl,
} from './schema.js';
import {
  STORAGE_KEY,
  clearLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

describe('privacy & official URL safeguards', () => {
  it('enforces strict HTTPS official-host allowlist and blocks lookalikes/queries/fragments/creds', () => {
    expect(safeOfficialUrl('https://tgbpass.telangana.gov.in/')).toBe('https://tgbpass.telangana.gov.in/');
    expect(validateOfficialUrl('http://mcdonline.nic.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@mcdonline.nic.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://mcdonline.nic.in/?token=123').valid).toBe(false);
    expect(validateOfficialUrl('https://mcdonline.nic.in/#section').valid).toBe(false);
    expect(validateOfficialUrl('https://mcdonline.nic.in.example.org/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
  });

  it('redacts personal IDs, financial strings, refs, coordinates, and HTML markup', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 1234 5678 9012, PAN ABCDE1234F, phone 9800000003, mail citizen@example.org, upi name@okaxis, IFSC SBIN0001234, BP-2026-9988, plot no. 42A, coords 12.971612, 77.594563, owner: Demo Person';
    const clean = redactPermitText(raw);
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('9800000003');
    expect(clean).not.toContain('citizen@example.org');
    expect(clean).not.toContain('name@okaxis');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('BP-2026-9988');
    expect(clean).not.toContain('12.971612');
    expect(clean).not.toContain('Demo Person');
  });

  it('validates masked references, strips upload keys, and neutralizes CSV formulas', () => {
    expect(validateMaskedReference('citizen@example.org').valid).toBe(false);
    expect(validateMaskedReference('9800000004').valid).toBe(false);
    expect(validateMaskedReference('PLAN-2026-XX').valid).toBe(true);

    const stripped = stripUploadKeys({
      title: 'ok',
      upload: 'abc',
      nested: { dataUrl: 'data:...', note: 'keep' },
    });
    expect(stripped.upload).toBeUndefined();
    expect(stripped.nested.dataUrl).toBeUndefined();
    expect(stripped.nested.note).toBe('keep');

    expect(sanitizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(sanitizeCsvCell('+SUM(A1)')).toBe(`"'+SUM(A1)"`);
    expect(sanitizeCsvCell('@cmd')).toBe(`"'@cmd"`);
  });

  it('validates strict calendar dates and local note invariants', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);

    const bad = validateLocalNoteInput({ title: 'x', stageId: 'bad', summary: 'hi' });
    expect(bad.valid).toBe(false);

    const ok = validateLocalNoteInput({
      title: 'Check plinth setback',
      jurisdictionId: 'delhi-mcd',
      stageId: 'stage-inspections',
      maskedReference: 'PL-2026-XX',
      targetDate: '2026-12-30',
      summary: 'Confirm with architect; ref BP-2026-7777',
    });
    expect(ok.valid).toBe(true);
    expect(ok.sanitized.redactionApplied).toBe(true);
    expect(ok.sanitized.applicationSubmitted).toBe(false);
    expect(ok.sanitized.officiallyApproved).toBe(false);
    expect(ok.sanitized.approvalGuaranteed).toBe(false);
  });
});

describe('consent-gated storage', () => {
  it('refuses to persist without consent and purges on demand', () => {
    const mock = createMockStorage();
    const res = saveLocalState(
      {
        consentGranted: false,
        notes: [{ title: 'Note', summary: 'Summary text here', stageId: 'submission-fee' }],
      },
      mock
    );
    expect(res.saved).toBe(false);
    expect(mock.getItem(STORAGE_KEY)).toBeNull();

    saveLocalState(
      {
        consentGranted: true,
        notes: [
          {
            title: 'Check OC wording',
            summary: 'Call 9800000005 before visiting',
            stageId: 'completion-occupancy',
            photo: 'binary',
            officiallyApproved: true,
          },
        ],
      },
      mock
    );
    const loaded = loadLocalState(mock);
    expect(loaded.state.notes[0].summary).not.toContain('9800000005');
    expect(loaded.state.notes[0].photo).toBeUndefined();
    expect(loaded.state.notes[0].officiallyApproved).toBe(false);

    clearLocalState(mock);
    expect(mock.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers cleanly from corrupted JSON and quota exceptions', () => {
    const corrupted = createMockStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const loaded = loadLocalState(corrupted);
    expect(loaded.warning).toMatch(/could not be read/i);
    expect(loaded.state.notes).toEqual([]);

    const throwing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const saved = saveLocalState({ consentGranted: true, notes: [] }, throwing);
    expect(saved.saved).toBe(false);
    expect(saved.usedMemoryFallback).toBe(true);
    expect(saved.warning).toMatch(/memory only/i);
  });
});
