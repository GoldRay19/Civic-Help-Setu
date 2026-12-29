import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  maskReferenceId,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCorrectionDraft,
  sanitizeTrackerEntry,
  stripForbiddenKeys,
} from './privacy.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

describe('safeHttpsUrl', () => {
  it('accepts allowlisted HTTPS official government hosts and subdomains', () => {
    expect(safeHttpsUrl('https://crsorgi.gov.in/')).toBe('https://crsorgi.gov.in/');
    expect(safeHttpsUrl('https://sub.crsorgi.gov.in/path')).toBe('https://sub.crsorgi.gov.in/path');
    expect(safeHttpsUrl('https://egazette.gov.in/')).toBe('https://egazette.gov.in/');
  });

  it('rejects HTTP, javascript:, credentials, and non-official hosts', () => {
    expect(safeHttpsUrl('http://crsorgi.gov.in/')).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@crsorgi.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://fake-crsorgi.gov.in.evil.example/')).toBeNull();
    expect(safeHttpsUrl('https://example.com/')).toBeNull();
    expect(safeHttpsUrl('')).toBeNull();
  });
});

describe('redactSensitiveText & maskReferenceId', () => {
  it('redacts common PII patterns and strips control characters', () => {
    const raw =
      'Hello\u0000 child: Rahul Sharma Aadhaar 1234 5678 9012 PAN ABCDE1234F EPIC ABC1234567 phone 9876543210 email a@b.com DOB: 01/02/2020 PIN 400001 https://u:p@example.com';
    const { text, redactedKinds } = redactSensitiveText(raw);
    expect(text).not.toContain('\u0000');
    expect(text).not.toContain('Rahul Sharma');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('ABC1234567');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('a@b.com');
    expect(text).not.toContain('01/02/2020');
    expect(text).not.toContain('400001');
    expect(text).not.toContain('u:p@');
    expect(redactedKinds.length).toBeGreaterThanOrEqual(8);
  });

  it('masks acknowledgement IDs to last 4 characters', () => {
    expect(maskReferenceId('BD/2026/009845')).toBe('********9845');
    expect(maskReferenceId('45')).toBe('****45');
    expect(maskReferenceId('')).toBe('');
  });
});

describe('sanitizeTrackerEntry, sanitizeCorrectionDraft, and stripForbiddenKeys', () => {
  it('validates and sanitizes tracker entries', () => {
    expect(sanitizeTrackerEntry({ label: '' }).entry).toBeNull();
    expect(
      sanitizeTrackerEntry({ label: 'Test', milestoneDate: 'not-a-date' }).errors.length,
    ).toBeGreaterThan(0);

    const res = sanitizeTrackerEntry({
      label: 'Ward enquiry',
      stateCode: 'MH',
      statusId: 'pending_jmfc_order',
      maskedRef: 'APP-2026-4455',
      milestoneDate: '2026-12-20',
      note: 'Call 9876543210 avoided',
      updatedAt: '2026-12-30',
    });
    expect(res.entry).not.toBeNull();
    expect(res.entry.maskedRef).toBe('********4455');
    expect(res.entry.note).toContain('[REDACTED-PHONE]');
    expect(res.redactedKinds).toContain('phone');
  });

  it('rejects non-official URLs and short summaries in correction drafts', () => {
    expect(
      sanitizeCorrectionDraft({
        sourceId: 'crs_orgi_portal',
        issueType: 'broken_or_moved_url',
        summary: 'short',
      }).errors.length,
    ).toBeGreaterThan(0);

    expect(
      sanitizeCorrectionDraft({
        sourceId: 'crs_orgi_portal',
        issueType: 'broken_or_moved_url',
        summary: 'Valid discrepancy description text',
        suggestedUrl: 'https://unofficial.example.com/form',
      }).errors.length,
    ).toBeGreaterThan(0);
  });

  it('strips forbidden personal keys', () => {
    const cleaned = stripForbiddenKeys({
      label: 'Keep',
      aadhaar: 'secret',
      dob: '2020-01-01',
      childName: 'Hidden',
      token: 'abc',
    });
    expect(cleaned).toEqual({ label: 'Keep' });
  });
});

describe('catalog integrity', () => {
  it('ensures every official source has required provenance fields and an allowlisted HTTPS URL', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(15);
    OFFICIAL_SOURCES.forEach((src) => {
      expect(src.id).toBeTruthy();
      expect(src.authority).toBeTruthy();
      expect(src.geography).toBeTruthy();
      expect(src.ruleVersion).toBeTruthy();
      expect(safeHttpsUrl(src.sourceUrl)).not.toBeNull();
      expect(src.fallbackChannel).toBeTruthy();
    });
  });
});

describe('storage fallback and clearing', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  it('saves, sanitizes, loads, and clears state safely', () => {
    const saved = saveWorkspaceState({
      checkedDocs: ['doc_nac', 'bad id!'],
      trackerEntries: [
        {
          id: 'item_1',
          label: 'Enquiry 1',
          stateCode: 'DL',
          statusId: 'checking_register',
          maskedRef: 'REF-9911',
          note: 'Email me at user@example.com',
          aadhaar: '1111 2222 3333',
        },
      ],
    });
    expect(saved.state.checkedDocs).toEqual(['doc_nac', 'badid']);
    expect(saved.state.trackerEntries[0].note).toContain('[REDACTED-EMAIL]');
    expect(saved.state.trackerEntries[0].aadhaar).toBeUndefined();

    const loaded = loadWorkspaceState();
    expect(loaded.state.trackerEntries).toHaveLength(1);

    const cleared = clearWorkspaceState();
    expect(cleared.state.checkedDocs).toHaveLength(0);
    expect(cleared.state.trackerEntries).toHaveLength(0);
  });
});
