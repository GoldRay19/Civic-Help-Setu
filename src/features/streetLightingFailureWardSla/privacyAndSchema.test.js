import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALLOWED_OFFICIAL_HOSTS,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
} from './schema.js';
import {
  maskReferenceId,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizeCorrectionDraftInput,
  sanitizeMapEntry,
  sanitizeTrackerEntry,
  stripForbiddenKeys,
} from './privacy.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';

describe('schema and catalog invariants', () => {
  it('validates real Gregorian calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('keeps every catalog official URL strictly HTTPS and allowlisted', () => {
    expect(ALLOWED_OFFICIAL_HOSTS.length).toBeGreaterThan(0);
    for (const source of OFFICIAL_SOURCES) {
      expect(safeHttpsUrl(source.sourceUrl)).not.toBeNull();
      expect(source.authority).toBeTruthy();
      expect(source.geography).toBeTruthy();
      expect(source.ruleVersion).toBeTruthy();
    }
    for (const profile of STATE_PROFILES) {
      expect(safeHttpsUrl(profile.portalUrl)).not.toBeNull();
    }
  });
});

describe('privacy safeguards', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  it('enforces credential-free HTTPS allowlisted URLs only', () => {
    expect(safeHttpsUrl('https://mohua.gov.in/')).toBe('https://mohua.gov.in/');
    expect(safeHttpsUrl('https://sub.chennaicorporation.gov.in/status')).toBe(
      'https://sub.chennaicorporation.gov.in/status',
    );
    expect(safeHttpsUrl('http://mohua.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://user:pass@mohua.gov.in/')).toBeNull();
    expect(safeHttpsUrl('https://mohua.gov.in.evil.example/')).toBeNull();
    expect(safeHttpsUrl('https://example.com/civic')).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('')).toBeNull();
  });

  it('redacts personal identifiers, multiline notes, PINs, unit addresses, and GPS coords', () => {
    const sample =
      'Caller: Priya Nair\nPhone +91 98765-43210 email test@example.org\nAadhaar 1234 5678 9012 PAN ABCDE1234F EPIC XYZ1234567 Passport A1234567\nFlat 4B near 400001 coords 19.0760, 72.8777 https://user:secret@mohua.gov.in/';
    const { text, redactedKinds } = redactSensitiveText(sample, 400);
    expect(text).not.toContain('Priya Nair');
    expect(text).not.toContain('98765-43210');
    expect(text).not.toContain('test@example.org');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('XYZ1234567');
    expect(text).not.toContain('A1234567');
    expect(text).not.toContain('Flat 4B');
    expect(text).not.toContain('400001');
    expect(text).not.toContain('19.0760, 72.8777');
    expect(text).not.toContain('user:secret@');
    expect(redactedKinds).toEqual(
      expect.arrayContaining([
        'url_credentials',
        'email',
        'aadhaar',
        'pan',
        'voter_id',
        'passport',
        'phone',
        'gps_coords',
        'pin_code',
        'unit_address',
        'personal_name',
      ]),
    );
  });

  it('masks official docket reference IDs to last 4 alphanumeric characters', () => {
    expect(maskReferenceId('BMC-2026-AB9812')).toBe('****9812');
    expect(maskReferenceId('42')).toBe('****42');
    expect(maskReferenceId('   ')).toBe('');
  });

  it('recursively strips forbidden personal/location keys', () => {
    const cleaned = stripForbiddenKeys({
      wardLabel: 'Ward 14',
      name: 'Should remove',
      gps: '19.0, 72.8',
      nested: [{ phone: '9999988888', poleOrFeederLabel: 'ST-1', photo: 'data:image/png' }],
    });
    expect(cleaned).toEqual({
      wardLabel: 'Ward 14',
      nested: [{ poleOrFeederLabel: 'ST-1' }],
    });
  });

  it('validates and sanitizes map observations and tracker entries', () => {
    const invalid = sanitizeMapEntry({ wardLabel: '', poleOrFeederLabel: '', reportedDate: '2026-02-30' });
    expect(invalid.entry).toBeNull();
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);

    const valid = sanitizeMapEntry({
      wardLabel: 'Ward 10',
      poleOrFeederLabel: 'ST-10A',
      publicLandmark: 'School Gate near 19.0760, 72.8777',
      failureType: 'dark_stretch_cluster',
      poleCount: 999,
      reportedDate: DEFAULT_REFERENCE_DATE,
      maskedRef: 'GCC-2026-7731',
      note: 'Contact: 9876543210',
    });
    expect(valid.entry).not.toBeNull();
    expect(valid.entry.poleCount).toBe(250);
    expect(valid.entry.maskedRef).toBe('****7731');
    expect(valid.entry.publicLandmark).not.toContain('19.0760');
    expect(valid.entry.note).not.toContain('9876543210');
    expect(valid.entry.transmitted).toBe(false);
    expect(valid.entry.officiallyConfirmed).toBe(false);

    const badTracker = sanitizeTrackerEntry({ wardCorridor: '', note: '' });
    expect(badTracker.entry).toBeNull();
    expect(badTracker.error).toBeTruthy();

    const goodTracker = sanitizeTrackerEntry({
      wardCorridor: 'Ward 10 Market',
      date: '2026-12-28',
      targetDueDate: '2026-12-31',
      maskedRef: 'TKT-99881234',
      status: 'acknowledged',
      note: 'resident: Amit Rao',
    });
    expect(goodTracker.entry.maskedRef).toBe('****1234');
    expect(goodTracker.entry.note).not.toContain('Amit Rao');
  });

  it('rejects non-official URLs and short summaries in correction drafts', () => {
    expect(
      sanitizeCorrectionDraftInput({ sourceId: 'mohua-urban', summary: 'too short' }).draft,
    ).toBeNull();
    expect(
      sanitizeCorrectionDraftInput({
        sourceId: 'mohua-urban',
        summary: 'Official circular moved to a new portal path.',
        suggestedUrl: 'https://unofficial.example.com/notice',
      }).draft,
    ).toBeNull();
    const ok = sanitizeCorrectionDraftInput({
      sourceId: 'mohua-urban',
      issueKind: 'broken_link',
      summary: 'Updated notice link hosted on MoHUA portal.',
      suggestedUrl: 'https://mohua.gov.in/',
    });
    expect(ok.draft?.suggestedUrl).toBe('https://mohua.gov.in/');
  });

  it('persists sanitized data with safe memory fallback in Node/non-browser env', () => {
    const saved = saveWorkspaceState({
      checkedDocs: ['doc_pole_stencil', 'doc_pole_stencil', 'bad id!'],
      localMapEntries: [
        {
          wardLabel: 'Ward 5',
          poleOrFeederLabel: 'FP-5',
          reportedDate: '2026-12-25',
          phone: '9876543210',
        },
      ],
      trackerEntries: [],
    });
    expect(saved.mode).toBe('memory');
    const loaded = loadWorkspaceState();
    expect(loaded.state.checkedDocs).toEqual(['doc_pole_stencil', 'badid']);
    expect(loaded.state.localMapEntries[0].phone).toBeUndefined();
    clearWorkspaceState();
    expect(loadWorkspaceState().state.localMapEntries).toEqual([]);
  });
});
