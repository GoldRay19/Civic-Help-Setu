// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  isValidIsoDate,
  isOfficialHttpsUrl,
  validateSourceRecord,
  validateDecisionInput,
} from './schema.js';
import {
  stripDisallowedKeys,
  redactSensitiveText,
  detectSensitiveCategories,
  containsSensitiveData,
  cleanReferenceUrl,
} from './privacy.js';
import {
  STORAGE_KEY,
  saveGuideState,
  loadGuideState,
  clearGuideState,
  sanitizeSnapshot,
} from './storage.js';
import { OFFICIAL_SOURCES } from './catalog.js';
import { buildCorrectionReportDraft } from './engine.js';

describe('schema validation', () => {
  it('validates real calendar ISO dates including leap years', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('enforces HTTPS-only allow-listed official domains and blocks spoofed URLs', () => {
    expect(isOfficialHttpsUrl('https://samadhaan.ugc.ac.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://antiragging.in/')).toBe(true);

    expect(isOfficialHttpsUrl('http://pgportal.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isOfficialHttpsUrl('https://pgportal.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://random-blog.example.com/')).toBe(false);
  });

  it('validates every catalog OFFICIAL_SOURCES record cleanly', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(25);
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.valid, `Source ${source.id} errors: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates decision inputs and rejects bad dates or out-of-range days', () => {
    const bad = validateDecisionInput({
      incidentDate: '2026-02-30',
      daysSinceComplaint: '9999',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.incidentDate).toBeDefined();
    expect(bad.errors.daysSinceComplaint).toBeDefined();

    const good = validateDecisionInput({
      stateId: 'karnataka',
      areaType: 'rural',
      incidentDate: '2026-12-20',
      daysSinceComplaint: '12',
    });
    expect(good.valid).toBe(true);
    expect(good.data.daysSinceComplaint).toBe(12);
    expect(good.data.areaType).toBe('rural');
  });
});

describe('privacy & data minimization', () => {
  it('strips disallowed upload, credential, biometric, and direct-ID keys deeply', () => {
    const dirty = {
      stateId: 'delhi',
      file: 'hostel-photo.jpg',
      aadhaarNumber: '123456789012',
      roomNumber: 'B-204',
      rollNumber: '2026CS01',
      nested: {
        password: 'secret',
        otp: '123456',
        keepMe: true,
      },
    };
    const cleaned = stripDisallowedKeys(dirty);
    expect(cleaned.stateId).toBe('delhi');
    expect(cleaned.nested.keepMe).toBe(true);
    expect(cleaned.file).toBeUndefined();
    expect(cleaned.aadhaarNumber).toBeUndefined();
    expect(cleaned.roomNumber).toBeUndefined();
    expect(cleaned.rollNumber).toBeUndefined();
    expect(cleaned.nested.password).toBeUndefined();
    expect(cleaned.nested.otp).toBeUndefined();
  });

  it('redacts sensitive student, hostel, financial, identity, and contact text', () => {
    const raw =
      'Student: Aarav Sharma, Roll No: CS2026-99, Room 204B, phone 9876543210, email test@example.edu, Aadhaar 2345 6789 0123, PAN ABCDE1234F, ref UGC-2026-7788, OTP: 482910, UPI student@oksbi, IFSC SBIN0001234';
    const out = redactSensitiveText(raw);
    expect(out).not.toContain('Aarav Sharma');
    expect(out).not.toContain('CS2026-99');
    expect(out).not.toContain('204B');
    expect(out).not.toContain('9876543210');
    expect(out).not.toContain('test@example.edu');
    expect(out).not.toContain('2345 6789 0123');
    expect(out).not.toContain('ABCDE1234F');
    expect(out).not.toContain('UGC-2026-7788');
    expect(out).not.toContain('482910');
    expect(out).not.toContain('student@oksbi');
    expect(out).not.toContain('SBIN0001234');
    expect(detectSensitiveCategories(raw).length).toBeGreaterThanOrEqual(6);
    expect(containsSensitiveData(raw)).toBe(true);
  });

  it('blocks PII inside correction report drafts without echoing sensitive values', () => {
    const result = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      officialUrl: 'https://grievances.maharashtra.gov.in/',
      summary: 'Please update link, my phone is 9876543210 and Room 302 needs repair urgently.',
    });
    expect(result.ok).toBe(false);
    const joined = result.errors.join(' ');
    expect(joined).toContain('Sensitive personal data detected');
    expect(joined).not.toContain('9876543210');
    expect(joined).not.toContain('302');
  });

  it('strips query strings and fragments from reference URLs', () => {
    expect(cleanReferenceUrl('https://pgportal.gov.in/Status?id=12345#top')).toBe(
      'https://pgportal.gov.in/Status'
    );
  });
});

describe('consent-gated storage', () => {
  beforeEach(() => {
    clearGuideState();
    window.localStorage.clear();
  });

  it('writes zero data without explicit consent', () => {
    const res = saveGuideState({ stateId: 'delhi', notes: 'Water issue' }, { consent: false });
    expect(res.saved).toBe(false);
    expect(res.reason).toBe('consent_required');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('saves redacted snapshot when consent is granted and clears cleanly', () => {
    const res = saveGuideState(
      {
        stateId: 'karnataka',
        notes: 'Contact 9876543210 about Room 12B water leakage',
        photo: 'private.png',
      },
      { consent: true }
    );
    expect(res.saved).toBe(true);
    const storedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(storedRaw).not.toContain('9876543210');
    expect(storedRaw).not.toContain('12B');
    expect(storedRaw).not.toContain('private.png');

    const loaded = loadGuideState();
    expect(loaded.found).toBe(true);
    expect(loaded.data.stateId).toBe('karnataka');

    clearGuideState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadGuideState().found).toBe(false);
  });

  it('falls back safely to memory when localStorage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const res = saveGuideState({ stateId: 'odisha' }, { consent: true });
    expect(res.saved).toBe(true);
    expect(res.backend).toBe('memory');
    spy.mockRestore();
  });

  it('drops invalid dates in sanitizeSnapshot', () => {
    const snap = sanitizeSnapshot({ incidentDate: '2026-02-30', complaintFiledDate: '2026-12-01' });
    expect(snap.incidentDate).toBe('');
    expect(snap.complaintFiledDate).toBe('2026-12-01');
  });
});
