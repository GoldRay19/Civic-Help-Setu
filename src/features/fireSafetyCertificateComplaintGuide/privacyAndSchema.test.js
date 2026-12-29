import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  cleanShareableUrl,
  detectSensitiveData,
  hasDisallowedUploadField,
  redactFireGuideText,
  stripUploadsAndRedactDraft,
} from './privacy.js';
import {
  isValidIsoDate,
  isValidOfficialGovUrl,
  validateSourceRecord,
} from './schema.js';
import {
  STORAGE_KEY,
  loadLocalDraft,
  purgeLocalDraft,
  saveLocalDraft,
} from './storage.js';

describe('schema & official URL validation', () => {
  it('validates every entry in OFFICIAL_SOURCES against strict provenance schema', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates strict calendar ISO dates', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('accepts clean HTTPS .gov.in/.nic.in URLs and rejects unsafe or tokenised URLs', () => {
    expect(isValidOfficialGovUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isValidOfficialGovUrl('https://dfs.delhigovt.nic.in/')).toBe(true);
    expect(isValidOfficialGovUrl('http://pgportal.gov.in/')).toBe(false);
    expect(isValidOfficialGovUrl('https://pgportal.gov.in/?token=abc')).toBe(false);
    expect(isValidOfficialGovUrl('https://pgportal.gov.in/#frag')).toBe(false);
    expect(isValidOfficialGovUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(isValidOfficialGovUrl('https://example.com/')).toBe(false);
    expect(isValidOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('privacy redaction and upload blocking', () => {
  it('detects and redacts PII, secrets, payment details, cert serials, tickets, and unit numbers', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, Phone 9876543210, Mail a@b.com, ' +
      'IFSC SBIN0001234, UPI user@okaxis, Card 4111 2222 3333 4444, ' +
      'Cert NOC/2026/MH/9988, Ticket IGRS/2026/7766, Flat A-12, OTP 654321, ' +
      'password=supersecret, 19.0760, 72.8777';

    const detection = detectSensitiveData(sample);
    expect(detection.hasSensitive).toBe(true);
    expect(detection.findings.length).toBeGreaterThanOrEqual(8);

    const redacted = redactFireGuideText(sample);
    for (const raw of [
      '1234 5678 9012',
      'ABCDE1234F',
      '9876543210',
      'a@b.com',
      'SBIN0001234',
      'user@okaxis',
      '4111 2222 3333 4444',
      'NOC/2026/MH/9988',
      'IGRS/2026/7766',
      'A-12',
      '654321',
      'supersecret',
      '19.0760',
    ]) {
      expect(redacted).not.toContain(raw);
    }
  });

  it('strips disallowed upload fields and strips query strings from URLs', () => {
    const dirty = {
      notes: 'Observed blocked exit at market <script>alert(1)</script>',
      file: { name: 'id.pdf' },
      attachments: ['a.png'],
      photo: 'data:image/png;base64,abc',
    };
    expect(hasDisallowedUploadField(dirty)).toBe(true);
    const cleaned = stripUploadsAndRedactDraft(dirty);
    expect(cleaned.file).toBeUndefined();
    expect(cleaned.attachments).toBeUndefined();
    expect(cleaned.photo).toBeUndefined();
    expect(cleaned.notes).not.toContain('<script>');
    expect(cleanShareableUrl('https://pgportal.gov.in/home?secret=1#top')).toBe(
      'https://pgportal.gov.in/home',
    );
  });
});

describe('consent-gated local storage', () => {
  beforeEach(() => {
    purgeLocalDraft();
    vi.restoreAllMocks();
  });

  it('never writes before explicit opt-in consent', () => {
    const result = saveLocalDraft({ notes: 'hello' }, { consented: false });
    expect(result.saved).toBe(false);
    expect(result.reason).toBe('consent_required');
    expect(loadLocalDraft().found).toBe(false);
  });

  it('redacts sensitive data on save and purges cleanly on withdrawal', () => {
    const saved = saveLocalDraft(
      {
        notes: 'Phone 9876543210, Flat 101',
        uploads: ['nope.pdf'],
      },
      { consented: true },
    );
    expect(saved.saved).toBe(true);
    expect(saved.data.notes).not.toContain('9876543210');
    expect(saved.data.uploads).toBeUndefined();

    const loaded = loadLocalDraft();
    expect(loaded.found).toBe(true);
    expect(loaded.consented).toBe(true);

    purgeLocalDraft();
    expect(loadLocalDraft().found).toBe(false);
  });

  it('falls back safely when localStorage throws', () => {
    const origWindow = globalThis.window;
    globalThis.window = {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('quota');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    };
    try {
      const saved = saveLocalDraft({ notes: 'safe note' }, { consented: true });
      expect(saved.saved).toBe(true);
      expect(saved.mode).toBe('memory');
      expect(STORAGE_KEY).toContain('fire_safety');
      purgeLocalDraft();
    } finally {
      globalThis.window = origWindow;
    }
  });
});
