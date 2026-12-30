import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SEED_CHANNELS,
  SEED_OUTAGE_NOTICES,
} from './catalog.js';
import { buildSourceMap } from './engine.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  isCleanOfficialSourceUrl,
  redactText,
  safeOfficialUrl,
  sanitizeForAuditLog,
} from './privacy.js';
import {
  detectSpeculativeOrOperationalClaim,
  isValidIsoDate,
  isValidIsoTimestamp,
  validateChannelRecord,
  validateOfficialSource,
  validateOutageNotice,
} from './schema.js';
import {
  CARD_NOTES_STORAGE_KEY,
  DIRECTORY_STORAGE_KEY,
  loadCardNotesState,
  loadGuideState,
  saveCardNotesState,
  saveGuideState,
} from './storage.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('emergencyCommunicationOutageGuide/privacy', () => {
  it('redacts personal identifiers, credentials, coordinates, and HTML tags', () => {
    const raw =
      '<script>alert(1)</script>Call 9876543210 or mail user@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, OTP: 458912, ref DDMA-20261230, at 21.4934, 86.9135';
    const res = redactText(raw);
    expect(res.text).not.toContain('<script>');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('user@example.org');
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('SBIN0001234');
    expect(res.text).not.toContain('458912');
    expect(res.text).not.toContain('DDMA-20261230');
    expect(res.text).not.toContain('21.4934');
    expect(res.redactionCount).toBeGreaterThanOrEqual(7);
  });

  it('flags forbidden sensitive field keys and unredacted audit payloads', () => {
    const check = detectSensitiveData({ password: 'secret-value', homeAddress: '12 Main St' });
    expect(check.hasViolation).toBe(true);
    expect(check.findings.length).toBeGreaterThanOrEqual(2);

    const audited = sanitizeForAuditLog({
      reason: 'Check email admin@example.org',
      aadhaar: '123456789012',
    });
    expect(audited.aadhaar).toBe('[REDACTED_FIELD]');
    expect(audited.reason).not.toContain('admin@example.org');
  });

  it('accepts only clean HTTPS official government/statutory URLs', () => {
    expect(isCleanOfficialSourceUrl('https://sachet.ndma.gov.in/')).toBe(true);
    expect(isCleanOfficialSourceUrl('https://balasore.nic.in/disaster-management/')).toBe(true);
    expect(isCleanOfficialSourceUrl('https://www.osdma.org/emergency-contacts/')).toBe(true);

    expect(isCleanOfficialSourceUrl('http://ndma.gov.in/')).toBe(false);
    expect(isCleanOfficialSourceUrl('javascript:alert(1)')).toBe(false);
    expect(isCleanOfficialSourceUrl('https://ndma.gov.in/?token=abc')).toBe(false);
    expect(isCleanOfficialSourceUrl('https://ndma.gov.in/#section')).toBe(false);
    expect(isCleanOfficialSourceUrl('https://user:pass@ndma.gov.in/')).toBe(false);
    expect(isCleanOfficialSourceUrl('https://ndma.gov.in.evil.example/')).toBe(false);
    expect(isCleanOfficialSourceUrl('https://gov.in/')).toBe(false);

    expect(safeOfficialUrl('https://ndma.gov.in/notice?tracking=1')).toBe('https://ndma.gov.in/notice');
    expect(safeOfficialUrl('https://untrusted.example.com/')).toBe('');
  });

  it('neutralizes CSV formula injection and redacts PII in exported cells', () => {
    expect(escapeCsvCell('=HYPERLINK("https://evil.test")')).toBe('"\'=HYPERLINK(""https://evil.test"")"');
    expect(escapeCsvCell('+91 9876543210')).toBe('"[REDACTED_PHONE]"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
  });
});

describe('emergencyCommunicationOutageGuide/schema', () => {
  it('validates calendar ISO dates and timezone-qualified timestamps strictly', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);

    expect(isValidIsoTimestamp('2026-12-30T08:00:00Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30T13:30:00+05:30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-30T08:00:00')).toBe(false);
    expect(isValidIsoTimestamp('2026-02-30T08:00:00Z')).toBe(false);
  });

  it('rejects speculative restoration timelines and unqualified operational claims', () => {
    expect(detectSpeculativeOrOperationalClaim('Service will be restored by 6 pm today.').flagged).toBe(true);
    expect(detectSpeculativeOrOperationalClaim('ETA 3 hours for mobile data.').flagged).toBe(true);
    expect(detectSpeculativeOrOperationalClaim('Expected back online tonight.').flagged).toBe(true);
    expect(detectSpeculativeOrOperationalClaim('Network is fully operational.').flagged).toBe(true);

    expect(
      detectSpeculativeOrOperationalClaim('Do not assume the network is operational during an outage.').flagged
    ).toBe(false);
    expect(
      detectSpeculativeOrOperationalClaim('No restoration timeline is published by the authority.').flagged
    ).toBe(false);
  });

  it('validates every seeded official source, channel, and illustrative outage notice', () => {
    const sourceMap = buildSourceMap(OFFICIAL_SOURCES);
    for (const src of OFFICIAL_SOURCES) {
      expect(validateOfficialSource(src), `Source ${src.id}`).toEqual({ valid: true, errors: [] });
    }
    for (const ch of SEED_CHANNELS) {
      expect(validateChannelRecord(ch, { sourceMap }), `Channel ${ch.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }
    for (const nt of SEED_OUTAGE_NOTICES) {
      expect(validateOutageNotice(nt, { sourceMap }), `Notice ${nt.id}`).toEqual({
        valid: true,
        errors: [],
      });
    }
  });
});

describe('emergencyCommunicationOutageGuide/storage', () => {
  it('recovers safely from corrupt JSON, wrong schema version, and unavailable storage', () => {
    const corrupt = createMemoryStorage({ [DIRECTORY_STORAGE_KEY]: '{not-valid-json' });
    const recovered = loadGuideState(corrupt);
    expect(recovered.recoveredFromCorrupt).toBe(true);
    expect(recovered.channels.length).toBeGreaterThan(0);

    const wrongVersion = createMemoryStorage({
      [DIRECTORY_STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, channels: [], notices: [] }),
    });
    expect(loadGuideState(wrongVersion).recoveredFromCorrupt).toBe(true);

    const unavailable = loadGuideState(null);
    expect(unavailable.storageStatus).toBe('unavailable');
    expect(saveGuideState({ channels: [], notices: [], auditLog: [] }, null).ok).toBe(false);

    const throwing = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {},
    };
    expect(loadGuideState(throwing).recoveredFromCorrupt).toBe(true);
    expect(saveGuideState({ channels: [], notices: [], auditLog: [] }, throwing).ok).toBe(false);
  });

  it('redacts personal data before persisting local offline card notes', () => {
    const storage = createMemoryStorage();
    const res = saveCardNotesState(
      {
        notes: [
          {
            id: 'n1',
            districtCode: 'OD-BAL',
            label: 'Radio reminder',
            text: 'Call 9876543210 or email me@example.org for updates',
            createdAt: '2026-12-30T09:00:00Z',
          },
        ],
      },
      storage
    );
    expect(res.ok).toBe(true);
    const raw = storage.getItem(CARD_NOTES_STORAGE_KEY);
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('me@example.org');

    const loaded = loadCardNotesState(storage);
    expect(loaded.state.notes[0].isOfficialStatus).toBe(false);
    expect(loaded.state.notes[0].provenance).toBe('user_entered');
  });
});
