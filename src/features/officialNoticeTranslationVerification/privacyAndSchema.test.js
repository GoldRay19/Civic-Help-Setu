// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_NOTICES } from './catalog.js';
import { validateNoticeEntry, validateSourceMetadata } from './schema.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  validateMaskedNoticeRef,
  validateOfficialUrl,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';

describe('privacy, link allowlist, catalog schema & storage (#7337)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearWorkflowState();
  });

  it('allows verified HTTPS official hosts and blocks spoofing, HTTP, credentials, shorteners, and IPs', () => {
    expect(validateOfficialUrl('https://egazette.gov.in/').valid).toBe(true);
    expect(validateOfficialUrl('https://www.indiacode.nic.in/').valid).toBe(true);
    expect(validateOfficialUrl('https://egazette.mahaonline.gov.in/').valid).toBe(true);

    expect(validateOfficialUrl('http://egazette.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://egazette.gov.in.evil.example/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@egazette.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/3xyz').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/notice').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('not-a-url').valid).toBe(false);
  });

  it('redacts sensitive PII and secrets and validates masked notice references', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, email user@example.com, phone 9876543210, OTP: 445566, IFSC: SBIN0001234, recipient: Ramesh Kumar';
    const result = redactSensitiveText(sample);
    expect(result.redacted).toBe(true);
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('user@example.com');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('445566');
    expect(result.sanitized).not.toContain('SBIN0001234');
    expect(result.sanitized).toContain('[REDACTED-NAME]');

    expect(validateMaskedNoticeRef('GAZ-2026-XX01').valid).toBe(true);
    expect(validateMaskedNoticeRef('9876543210').valid).toBe(false);
    expect(validateMaskedNoticeRef('123456789012').valid).toBe(false);
    expect(validateMaskedNoticeRef('bad space!').valid).toBe(false);
  });

  it('neutralizes CSV formula prefixes (CWE-1236)', () => {
    expect(escapeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(escapeCsvCell('-cmd')).toBe(`"'-cmd"`);
    expect(escapeCsvCell('safe "quoted"')).toBe('"safe ""quoted"""');
  });

  it('validates every catalog source and links every notice claim to a valid sourceId', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    expect(sourceIds.size).toBe(OFFICIAL_SOURCES.length);

    OFFICIAL_SOURCES.forEach((src) => {
      const check = validateSourceMetadata(src);
      expect(check.errors, `Source ${src.id}`).toEqual([]);
      if (src.sourceUrl !== null) {
        expect(validateOfficialUrl(src.sourceUrl).valid, `URL ${src.sourceUrl}`).toBe(true);
      }
    });

    SAMPLE_NOTICES.forEach((notice) => {
      const check = validateNoticeEntry(notice, sourceIds);
      expect(check.errors, `Notice ${notice.id}`).toEqual([]);
    });
  });

  it('blocks storage without consent, recovers from corrupt JSON, and clears cleanly', () => {
    const blocked = saveWorkflowState({
      consentGiven: false,
      drafts: [],
      checkedDocs: ['chk-1'],
      customVersions: [],
    });
    expect(blocked.persisted).toBe(false);
    expect(blocked.mode).toBe('blocked_no_consent');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    window.localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    expect(loadWorkflowState().drafts).toEqual([]);

    const saved = saveWorkflowState({
      consentGiven: true,
      drafts: [
        {
          id: 'd1',
          noticeRefMasked: 'GAZ-2026-XX01',
          stateCode: 'IN',
          tier: 'central',
          reviewStatus: 'draft',
          sourceUrl: 'https://egazette.gov.in/',
          lastVerifiedDate: '2026-12-10',
          plainEn: 'Valid English summary text here.',
          plainHi: 'सरल हिन्दी सारांश पाठ।',
          changeNote: 'Initial draft',
          precedenceAcknowledged: true,
        },
        {
          id: 'bad-url',
          noticeRefMasked: 'GAZ-BAD',
          stateCode: 'IN',
          tier: 'central',
          reviewStatus: 'draft',
          sourceUrl: 'https://evil.example/',
          lastVerifiedDate: '2026-12-10',
          plainEn: 'Should be dropped.',
          plainHi: 'हटाया जाना चाहिए।',
        },
      ],
      checkedDocs: ['chk-official-copy'],
      customVersions: [],
    });
    expect(saved.persisted).toBe(true);
    const loaded = loadWorkflowState();
    expect(loaded.drafts).toHaveLength(1);
    expect(loaded.drafts[0].noticeRefMasked).toBe('GAZ-2026-XX01');

    clearWorkflowState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
