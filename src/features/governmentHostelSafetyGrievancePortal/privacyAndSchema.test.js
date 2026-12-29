import { describe, it, expect } from 'vitest';
import {
  isValidIsoDate,
  isOfficialHttpsUrl,
  stripForbiddenKeys,
  validateSourceRecord,
  validateDisclosureItem,
} from './schema.js';
import {
  redactHostelText,
  detectSensitiveCategories,
  sanitizeStateForPersistence,
  csvEscapeCell,
} from './privacy.js';
import {
  savePortalState,
  loadPortalState,
  clearPortalState,
  STORAGE_KEY,
} from './storage.js';
import { OFFICIAL_SOURCES, DISCLOSURE_ITEMS } from './catalog.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe('schema validation & catalog provenance integrity', () => {
  it('validates real ISO calendar dates only', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('accepts only credential-free HTTPS official domains', () => {
    expect(isOfficialHttpsUrl('https://samadhaan.ugc.ac.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://antiragging.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://hmas.mahait.org/')).toBe(true);
    expect(isOfficialHttpsUrl('http://pgportal.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://random-blog.com/hostel')).toBe(false);
  });

  it('strips forbidden sensitive personal data and live-status keys recursively', () => {
    const cleaned = stripForbiddenKeys({
      stateId: 'maharashtra',
      aadhaar: '123456789012',
      liveSeats: 42,
      nested: {
        rollNumber: 'CS101',
        roomNumber: 'B-204',
        keep: 'safe',
      },
    });
    expect(cleaned.stateId).toBe('maharashtra');
    expect(cleaned.nested.keep).toBe('safe');
    expect('aadhaar' in cleaned).toBe(false);
    expect('liveSeats' in cleaned).toBe(false);
    expect('rollNumber' in cleaned.nested).toBe(false);
    expect('roomNumber' in cleaned.nested).toBe(false);
  });

  it('every catalog official source passes strict schema validation', () => {
    const ids = new Set();
    for (const src of OFFICIAL_SOURCES) {
      expect(ids.has(src.id)).toBe(false);
      ids.add(src.id);
      const res = validateSourceRecord(src);
      expect(res.valid, `${src.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('every catalog disclosure item references a valid official source, jurisdiction, and date or null', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const item of DISCLOSURE_ITEMS) {
      const res = validateDisclosureItem(item, sourceIds);
      expect(res.valid, `${item.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });
});

describe('privacy redaction & safe CSV', () => {
  it('redacts personal identifiers, hostel references, banking details, and secrets', () => {
    const raw =
      'Name: Rahul Sharma, email test@example.org, phone +91 9876543210, Aadhaar 1234 5678 9012, Roll No: 2026CS01, Room No 304, IFSC SBIN0001234, UPI user@oksbi, OTP: 458912, FIR No: 123/2026.';
    const redacted = redactHostelText(raw);
    expect(redacted).not.toContain('Rahul Sharma');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('2026CS01');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@oksbi');
    expect(redacted).not.toContain('458912');

    const detected = detectSensitiveCategories(raw);
    expect(detected).toContain('email address');
    expect(detected).toContain('phone number');
    expect(detected).toContain('IFSC code');
    expect(detected).toContain('UPI handle');
    expect(detected).toContain('student, roll, or admission ID');
  });

  it('neutralizes formula injection characters in CSV cells', () => {
    expect(csvEscapeCell('=1+1')).toBe('"\'=1+1"');
    expect(csvEscapeCell('@cmd')).toBe('"\'@cmd"');
    expect(csvEscapeCell('safe "quoted"')).toBe('"safe ""quoted"""');
  });

  it('sanitizes persisted state by stripping forbidden keys and redacting notes', () => {
    const safe = sanitizeStateForPersistence({
      stateId: 'karnataka',
      aadhaar: '111122223333',
      notes: 'Reach me at me@example.com',
    });
    expect('aadhaar' in safe).toBe(false);
    expect(safe.notes).not.toContain('me@example.com');
  });
});

describe('consent-gated storage adapter', () => {
  it('refuses writes without explicit consent', () => {
    const storage = createMemoryStorage();
    const res = savePortalState({ stateId: 'odisha' }, { consent: false, storage });
    expect(res.saved).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists redacted state with consent and clears cleanly', () => {
    const storage = createMemoryStorage();
    const res = savePortalState(
      { stateId: 'odisha', notes: 'Email user@example.org', aadhaar: '123456789012' },
      { consent: true, storage },
    );
    expect(res.saved).toBe(true);
    expect(res.mode).toBe('localStorage');
    const raw = storage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('user@example.org');
    expect(raw).not.toContain('123456789012');

    const loaded = loadPortalState({ storage });
    expect(loaded.found).toBe(true);
    expect(loaded.data.stateId).toBe('odisha');

    clearPortalState({ storage });
    expect(loadPortalState({ storage }).found).toBe(false);
  });

  it('recovers gracefully from malformed JSON and storage write errors', () => {
    const corrupt = createMemoryStorage();
    corrupt.setItem(STORAGE_KEY, '{broken json');
    const loaded = loadPortalState({ storage: corrupt });
    expect(loaded.found).toBe(false);
    expect(loaded.corrupted).toBe(true);

    const failing = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    const saved = savePortalState({ stateId: 'rajasthan' }, { consent: true, storage: failing });
    expect(saved.saved).toBe(true);
    expect(saved.mode).toBe('memory');
    clearPortalState({ storage: failing });
  });
});
