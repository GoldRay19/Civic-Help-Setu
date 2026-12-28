// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveFindings,
  hasDisallowedUpload,
  redactDraftObject,
  redactGuideText,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateSourceRecord,
} from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';

describe('RTI Second Appeal privacy, schema & storage (#6948)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  it('validates every catalog source record strictly', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('accepts only official HTTPS .gov.in / .nic.in URLs', () => {
    expect(isOfficialHttpsUrl('https://cic.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://dsscic.nic.in/online-appeal-application/onlineappealapplication')).toBe(true);
    expect(isOfficialHttpsUrl('https://sic.maharashtra.gov.in/')).toBe(true);

    expect(isOfficialHttpsUrl('http://cic.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/rti')).toBe(false);
    expect(isOfficialHttpsUrl('https://cic.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('data:text/html,hi')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@cic.gov.in/')).toBe(false);
  });

  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('detects disallowed uploads including base64 data URLs', () => {
    expect(hasDisallowedUpload({ notes: 'safe' })).toBe(false);
    expect(hasDisallowedUpload({ orderPdf: 'doc.pdf' })).toBe(true);
    expect(hasDisallowedUpload({ nested: { dataUrl: 'data:application/pdf;base64,JVBERi0=' } })).toBe(true);
    expect(hasDisallowedUpload({ nested: { attachment: 'data:image/png;base64,abcd' } })).toBe(true);
  });

  it('redacts personal identifiers, financial data, secrets, names, and RTI refs', () => {
    const raw = [
      'Aadhaar 2345 6789 0123',
      'PAN ABCDE1234F',
      'Phone 9876543210',
      'Email citizen@example.org',
      'OTP: 654321',
      'IFSC SBIN0001234',
      'UPI testuser@oksbi',
      'A/c No: 123456789012',
      'CIC/DOPT/A/2026/123456',
      'Diary No: DY-2026-9876',
      'Appellant: Rohan Verma',
      'password=supersecret',
    ].join(' | ');

    const findings = detectSensitiveFindings(raw);
    expect(findings.length).toBeGreaterThanOrEqual(5);

    const safe = redactGuideText(raw);
    expect(safe).not.toContain('2345 6789 0123');
    expect(safe).not.toContain('ABCDE1234F');
    expect(safe).not.toContain('9876543210');
    expect(safe).not.toContain('citizen@example.org');
    expect(safe).not.toContain('654321');
    expect(safe).not.toContain('SBIN0001234');
    expect(safe).not.toContain('testuser@oksbi');
    expect(safe).not.toContain('123456789012');
    expect(safe).not.toContain('CIC/DOPT/A/2026/123456');
    expect(safe).not.toContain('DY-2026-9876');
    expect(safe).not.toContain('Rohan Verma');
    expect(safe).not.toContain('supersecret');
  });

  it('strips upload keys and redacts strings inside draft objects', () => {
    const { draft, redactedFields } = redactDraftObject({
      notes: 'Phone 9876543210',
      attachment: 'secret.pdf',
      tierId: 'central',
    });
    expect(draft.attachment).toBeUndefined();
    expect(draft.notes).not.toContain('9876543210');
    expect(redactedFields).toContain('attachment');
    expect(redactedFields).toContain('notes');
  });

  it('gates local storage behind explicit opt-in consent and clears on withdrawal', () => {
    const blocked = saveGuideState({ notes: 'Draft note' }, { consentGiven: false });
    expect(blocked.saved).toBe(false);
    expect(blocked.reason).toBe('consent_required');
    expect(loadGuideState()).toBeNull();

    const saved = saveGuideState(
      { notes: 'Keep index ready, phone 9876543210', jurisdictionId: 'karnataka', tierId: 'district' },
      { consentGiven: true },
    );
    expect(saved.saved).toBe(true);
    expect(saved.storageMode).toBe('localStorage');
    expect(saved.redactedFields).toContain('notes');

    const loaded = loadGuideState();
    expect(loaded.consentGiven).toBe(true);
    expect(loaded.data.jurisdictionId).toBe('karnataka');
    expect(loaded.data.notes).not.toContain('9876543210');

    clearGuideState();
    expect(loadGuideState()).toBeNull();
  });
});
