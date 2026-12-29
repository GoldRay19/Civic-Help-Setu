import { describe, expect, it } from 'vitest';
import {
  containsReadingHistoryReference,
  detectPrivacyWarnings,
  escapeCsvCell,
  redactLibraryNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  findForbiddenFields,
  isValidHttpsUrl,
  isValidIsoDate,
  validateAdminOverride,
  validateCorrectionSubmission,
  validateFollowUpEntry,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  clearDirectoryState,
  loadDirectoryState,
  saveDirectoryState,
} from './storage.js';

function createMemoryStorage(shouldThrow = false) {
  const map = new Map();
  return {
    getItem: (k) => {
      if (shouldThrow) throw new Error('blocked');
      return map.has(k) ? map.get(k) : null;
    },
    setItem: (k, v) => {
      if (shouldThrow) throw new Error('quota');
      map.set(k, v);
    },
    removeItem: (k) => {
      if (shouldThrow) throw new Error('blocked');
      map.delete(k);
    },
  };
}

describe('schema validation', () => {
  it('validates real ISO calendar dates and rejects invalid dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('allows only credential-free HTTPS URLs', () => {
    expect(isValidHttpsUrl('https://dpl.gov.in/rules')).toBe(true);
    expect(isValidHttpsUrl('http://dpl.gov.in/rules')).toBe(false);
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpsUrl('https://user:pass@dpl.gov.in')).toBe(false);
    expect(isValidHttpsUrl('not-a-url')).toBe(false);
  });

  it('detects forbidden privacy and live-seat fields recursively', () => {
    expect(
      findForbiddenFields({
        libraryId: 'dpl',
        nested: { liveSeats: 12, borrowingHistory: ['book'], aadhaar: '1234' },
      })
    ).toEqual([
      'nested.liveSeats',
      'nested.borrowingHistory',
      'nested.aadhaar',
    ]);
  });

  it('validates source records, correction submissions, overrides, and follow-ups', () => {
    expect(
      validateSourceRecord({
        id: 'src-valid',
        title: 'Official Library Portal',
        jurisdiction: 'National',
        url: 'https://dpl.gov.in',
        lastVerifiedDate: '2026-12-20',
        dataKind: 'official_reference',
        status: 'verified',
      }).valid
    ).toBe(true);

    expect(
      validateSourceRecord({ id: 'Bad ID', title: '', jurisdiction: '', url: 'http://bad.test' }).valid
    ).toBe(false);

    const badCorr = validateCorrectionSubmission({
      libraryId: '',
      issueType: 'unknown',
      summary: 'short',
      evidenceUrl: 'http://insecure.example.com',
      observedDate: '2026-02-31',
      libraryCardNumber: 'LIB-123',
    });
    expect(badCorr.valid).toBe(false);
    expect(badCorr.errors.form).toContain('libraryCardNumber');
    expect(badCorr.errors.libraryId).toBeTruthy();
    expect(badCorr.errors.issueType).toBeTruthy();
    expect(badCorr.errors.summary).toBeTruthy();
    expect(badCorr.errors.evidenceUrl).toBeTruthy();
    expect(badCorr.errors.observedDate).toBeTruthy();

    const goodOverride = validateAdminOverride({
      libraryId: 'delhi-public-library-central',
      sourceUrl: 'https://dpl.gov.in/membership-rules',
      lastVerifiedDate: '2026-12-29',
      ownerRole: 'Delhi Library Maintainer',
      recordStatus: 'verified',
      wheelchairAccessible: 'available',
    });
    expect(goodOverride.valid).toBe(true);

    const badOverride = validateAdminOverride({
      libraryId: 'dpl',
      sourceUrl: 'javascript:alert(1)',
      lastVerifiedDate: 'invalid',
      ownerRole: 'x',
      recordStatus: 'bad',
      wheelchairAccessible: 'maybe',
      availableSeats: 5,
    });
    expect(badOverride.valid).toBe(false);
    expect(badOverride.errors.form).toContain('availableSeats');

    expect(
      validateFollowUpEntry({
        title: 'Call desk about ramp',
        intent: 'disability_access',
        status: 'preparing_documents',
        targetDate: '2026-12-31',
      }).valid
    ).toBe(true);
    expect(
      validateFollowUpEntry({
        title: 'ab',
        intent: 'invalid',
        status: 'invalid',
        targetDate: '2026-99-99',
      }).valid
    ).toBe(false);
  });
});

describe('privacy and sanitization', () => {
  it('redacts personal identifiers, library card IDs, and HTML markup', () => {
    const raw =
      '<script>alert(1)</script> Contact me at test@example.com or 9876543210. Library Card: ABC12345. Ref: CPGRAMS/2026/123456. Aadhaar 1234 5678 9012.';
    const clean = redactLibraryNote(raw);
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('test@example.com');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('ABC12345');
    expect(clean).not.toContain('CPGRAMS/2026/123456');
    expect(clean).not.toContain('1234 5678 9012');

    const warnings = detectPrivacyWarnings(raw);
    expect(warnings).toContain('email address');
    expect(warnings).toContain('phone number');
    expect(warnings).toContain('library card');
  });

  it('detects reading and borrowing history phrases', () => {
    expect(containsReadingHistoryReference('My borrowing history is missing a title')).toBe(true);
    expect(containsReadingHistoryReference('Ramp at main entrance is blocked')).toBe(false);
  });

  it('strips query strings and rejects non-HTTPS URLs', () => {
    expect(safeHttpsUrl('http://dpl.gov.in')).toBe('');
    expect(safeShareableHttpsUrl('https://dpl.gov.in/rules?token=secret#frag')).toBe(
      'https://dpl.gov.in/rules'
    );
  });

  it('escapes CSV formula-injection characters and quotes safely', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });
});

describe('storage resilience and corruption handling', () => {
  it('saves and loads redacted records via custom storage', () => {
    const store = createMemoryStorage();
    clearDirectoryState(store);
    const result = saveDirectoryState(
      {
        selectedLibraryId: 'anna-centenary-library-chennai',
        corrections: [
          {
            id: 'c1',
            libraryId: 'anna-centenary-library-chennai',
            libraryName: 'Anna Centenary Library',
            issueType: 'incorrect_fee',
            summary: 'Contact 9876543210 regarding fee mismatch',
            evidenceUrl: 'https://annacentenarylibrary.org/fees?debug=1',
            status: 'pending',
            submittedAt: '2026-12-29',
          },
        ],
      },
      store
    );
    expect(result.persisted).toBe(true);

    const loaded = loadDirectoryState(store);
    expect(loaded.corrupted).toBe(false);
    expect(loaded.state.corrections[0].summary).not.toContain('9876543210');
    expect(loaded.state.corrections[0].evidenceUrl).toBe('https://annacentenarylibrary.org/fees');
  });

  it('falls back safely on corrupted JSON or blocked storage', () => {
    const badJsonStore = createMemoryStorage();
    badJsonStore.setItem(STORAGE_KEY, '{corrupt json');
    const recovered = loadDirectoryState(badJsonStore);
    expect(recovered.corrupted).toBe(true);
    expect(recovered.state.selectedIntent).toBe('membership');

    const throwingStore = createMemoryStorage(true);
    const fallbackSave = saveDirectoryState({ selectedIntent: 'complaint' }, throwingStore);
    expect(fallbackSave.persisted).toBe(false);
    expect(fallbackSave.backend).toBe('memory');
  });
});
