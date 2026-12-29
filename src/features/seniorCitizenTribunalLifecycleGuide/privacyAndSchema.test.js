// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  redactSensitiveText,
  sanitizeFollowUpEntry,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateFollowUpEntry,
  validateSourceRecord,
} from './schema.js';
import {
  clearGuideState,
  loadGuideState,
  saveGuideState,
  STORAGE_KEY,
} from './storage.js';

describe('privacy & URL safety', () => {
  it('redacts Aadhaar, PAN, IFSC, phone, email, and long numeric IDs', () => {
    const sample =
      'Aadhaar 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 Phone +91 9876543210 Email user@example.org Acct 12345678901234';
    const result = redactSensitiveText(sample);
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('user@example.org');
    expect(result.text).not.toContain('12345678901234');
    expect(result.redactedKinds.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects unsafe URL schemes and accepts http/https only', () => {
    expect(sanitizeOfficialUrl('https://socialjustice.gov.in/')).toBe(
      'https://socialjustice.gov.in/'
    );
    expect(sanitizeOfficialUrl('http://example.gov.in/')).toBe('http://example.gov.in/');
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeOfficialUrl('not-a-url')).toBe('');
  });

  it('sanitizes follow-up entries cleanly', () => {
    const { sanitized, redactedKinds } = sanitizeFollowUpEntry({
      title: 'Receipt from 9876543210',
      notes: 'PAN ABCDE1234F',
      stageId: 'stage-2-jurisdiction',
    });
    expect(sanitized.title).not.toContain('9876543210');
    expect(sanitized.notes).not.toContain('ABCDE1234F');
    expect(redactedKinds.length).toBe(2);
  });
});

describe('schema validation', () => {
  it('checks calendar validity strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('validates follow-up diary entries', () => {
    expect(validateFollowUpEntry({ title: 'Hi', stageId: '' }).ok).toBe(false);
    expect(
      validateFollowUpEntry({
        title: 'Filed application at SDM desk',
        stageId: 'stage-2-jurisdiction',
        date: '2026-12-29',
        nextActionDate: '2027-01-10',
      }).ok
    ).toBe(true);
  });

  it('requires URL for verified sources', () => {
    const res = validateSourceRecord({
      id: 'src-missing-url',
      title: 'Missing URL Source',
      authority: 'Test Dept',
      jurisdiction: 'Test State',
      url: '',
      lastVerifiedDate: '2026-12-29',
      dataStatus: 'verified',
      dataKind: 'official_reference',
    });
    expect(res.ok).toBe(false);
  });
});

describe('storage persistence & recovery', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  it('persists state and redacts sensitive fields before writing', () => {
    saveGuideState({
      stateId: 'delhi',
      applicantRole: 'authorised_rep',
      claimType: 'interim_support',
      residenceBasis: 'applicant_current',
      parallelClaim: 'none',
      immediateSafetyRisk: false,
      checkedChecklistIds: ['doc-age-identity'],
      followUpEntries: [
        {
          id: 'n1',
          stageId: 'stage-4-hearing-interim',
          title: 'Called 9876543210',
          notes: 'Aadhaar 1234 5678 9012',
        },
      ],
      adminDrafts: [],
    });

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('1234 5678 9012');

    const loaded = loadGuideState();
    expect(loaded.stateId).toBe('delhi');
    expect(loaded.applicantRole).toBe('authorised_rep');
    expect(loaded.checkedChecklistIds).toEqual(['doc-age-identity']);
  });

  it('recovers gracefully from corrupt JSON in localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const loaded = loadGuideState();
    expect(loaded.stateId).toBe('maharashtra');
    expect(loaded.followUpEntries).toEqual([]);
  });
});
